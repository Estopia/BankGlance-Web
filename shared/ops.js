// Every change to the saved data. Plain functions on a state object, so they can be tested without a browser.
(function (root) {
  const { mergeTx, merchant, norm, today, isBalanceLine, ALERTS, CATEGORIES, categories, fits, oldMerchant } = root.BG;
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const uid = () => root.crypto.randomUUID();

  const empty = () => ({
    v: 1, accounts: {}, keys: {}, pending: {}, tx: [], learned: {}, budgets: {}, bills: [], orders: [], incomes: [], goals: [], regularSet: true, snapshots: {},
    settings: { payday: 28, weekendsEarly: true, buffer: 0, setUp: false },
  });

  // A category's new name, unless another one has it.
  function catLabel(s, name, id = null) {
    name = String(name || '').trim().slice(0, 30);
    if (!name) throw new Error('Give the category a name.');
    if ([...categories(s.cats), { id: 'Transfer', name: 'Transfer' }].some((c) => c.id !== id && norm(c.name) === norm(name))) throw new Error(`You already have a category called ${name}.`);
    return name;
  }
  const untag = (s, id, tag) => { if (!s.tagged?.[id]) return; s.tagged[id] = s.tagged[id].filter((t) => t !== tag); if (!s.tagged[id].length) delete s.tagged[id]; };
  // Anything kept about a payment goes when the payment does.
  function tidy(s) {
    const kept = new Set(s.tx.map((t) => t.id));
    for (const e of s.gifts || []) for (const p of e.people) for (const x of p.items) if (x.tx && !kept.has(x.tx)) x.tx = null;
    for (const l of s.lists || []) if (l.tx && !kept.has(l.tx)) l.tx = null;
    const tags = new Set((s.tags || []).map((t) => t.id)); for (const k in s.tripPlans) { if (!tags.has(k)) delete s.tripPlans[k]; else for (const b of s.tripPlans[k].bookings) b.txs = b.txs.filter((id) => kept.has(id)); }
    for (const v of s.vehicles || []) for (const f of [...v.fills, ...v.costs]) if (f.tx && !kept.has(f.tx)) f.tx = null;
    for (const d of s.docs || []) if (d.cost && !(s.costs || []).some((c) => c.id === d.cost)) d.cost = null;
    if (s.mine) s.mine = s.mine.filter((x) => x.on !== 'acc' || s.accounts[x.key]);
    for (const k in s.saverTo) if (!(s.accounts[k] || s.saverTries?.some((t) => t.id === k)) || !(s.saverTo[k] === 'spend' || s.accounts[s.saverTo[k]])) delete s.saverTo[k];
    if (s.stickies) s.stickies = s.stickies.filter((n) => n.on !== 'acc' || s.accounts[n.key]);
    for (const k of ['tagged', 'notes', 'split']) for (const id in s[k]) if (!kept.has(id)) delete s[k][id];
    const owed = new Set((s.debts || []).map((d) => d.id));
    for (const g of s.groups || []) { g.links = (g.links || []).filter((l) => owed.has(l.debt)); for (const c of g.costs) if (c.tx && !kept.has(c.tx)) delete c.tx; }
    for (const k in s.uses) if (k.startsWith('tx:') && !kept.has(k.slice(3))) delete s.uses[k];
    for (const id in s.tax?.costs) if (!kept.has(id)) delete s.tax.costs[id];
    for (const w of s.wishes || []) if (w.bought?.tx && !kept.has(w.bought.tx)) w.bought.tx = null;
    for (const i of s.invoices || []) if (i.paid?.tx && !kept.has(i.paid.tx)) i.paid.tx = null;
    for (const r of s.receipts || []) if (r.tx && !kept.has(r.tx)) r.tx = null;
    for (const x of s.things || []) x.parts = x.parts.filter((p) => kept.has(p.tx));
    if (s.refunds) { s.refunds = s.refunds.filter((r) => kept.has(r.tx)); for (const r of s.refunds) if (r.got && !kept.has(r.got)) delete r.got; }
  }

  const okQuest = (q) => (['visits', 'less', 'quiet', 'run', 'save'].includes(q?.kind) && (['visits', 'less'].includes(q.kind) ? ['Eating out', 'Shopping', 'Fun'].includes(q.cat) : q.cat == null) && Number.isInteger(q.target) && q.target >= 0 && Number.isInteger(q.usual) && q.usual >= 0 ? { id: `${q.kind}|${q.cat || ''}`, kind: q.kind, cat: q.cat || null, usual: q.usual, target: q.target } : null);
  const okQuests = (l) => { const x = Array.isArray(l) ? l.map(okQuest) : []; return x.length === 3 && x.every(Boolean) && new Set(x.map((q) => q.id)).size === 3 ? x : null; }, MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
  const okBuilding = (b) => ['milestone', 'goal', 'saver', 'budget', 'quiet', 'battle', 'fountain'].includes(b?.kind) && typeof b.id === 'string' && b.id.startsWith(`${b.kind}|`) && DAY.test(b.on || '') && (typeof b.about === 'string' || Number.isInteger(b.about));

  // Money only goes out on these, so Income and Interest aren't among them.
  const canSpendOn = (s, cat) => !['Income', 'Interest'].includes(cat) && categories(s.cats).some((c) => c.id === cat);
  const positive = (n) => Number.isInteger(n) && n > 0;
  const okParts = (s, t, parts) => Array.isArray(parts) && parts.length > 0 && parts.length <= 12 && parts.every((p) => positive(p?.amount) && canSpendOn(s, p.cat)) && parts.reduce((n, p) => n + p.amount, 0) <= -t.amount;
  // Anything left at normal isn't stored. `own` is a colour of your own, used when the accent is 'own'.
  const LOOK = { space: ['compact', 'roomy'], size: ['small', 'large', 'huge'], round: ['square', 'round'], theme: ['ocean', 'forest', 'sunset', 'berry', 'paper', 'mono'] }, HEX = /^#[0-9a-f]{6}$/;
  const extraLook = (l) => ({ ...Object.fromEntries(Object.keys(LOOK).filter((k) => LOOK[k].includes(l?.[k])).map((k) => [k, l[k]])), ...(HEX.test(l?.own || '') && { own: l.own }) });
  const okLook = (l) => ['auto', 'light', 'dark', 'black'].includes(l?.mode) && /^[a-z]{3,12}$/.test(l?.accent) && (l.accent !== 'own' || HEX.test(l.own || '')) && (l.icons === undefined || ['emoji', 'tiles', 'lines', 'off'].includes(l.icons));
  // One emoji and nothing else.
  const okEmoji = (v) => typeof v === 'string' && v.length <= 16 && /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u.test(v) && [...new Intl.Segmenter().segment(v)].length === 1;

  // Links open in a new tab when pressed, so only ordinary secure web addresses are kept.
  const safeLink = (v) => { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password && u.href.length <= 2000 ? u.href : null; } catch { return null; } };
  // A screen, or one of its tabs.
  const PAGE = /^[a-z]{2,20}(\/[a-z]{2,20})?$/;
  const PETS = ['cat', 'dog', 'rabbit'];
  const LOAN_EVERY = ['week', '2weeks', '4weeks', 'month'];
  const ISAS = ['cash', 'stocks', 'lifetime', 'junior'], STEP = [100, 500];
  // Monday of that week.
  const monday = (d) => root.BG.addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7));

  const keyOf = (bank, x) => `${bank}|${x.last4 || norm(x.name || '') || '?'}`;
  const guessKind = (name = '', bank) =>
    /premium bond/i.test(name) ? 'bonds'
    : /invest|fund|stocks|shares|portfolio/i.test(name) || bank === 'Trading 212' ? 'investments'
    : /\b(regular|monthly)\b.*\bsav(er|ings?)\b/i.test(name) ? 'regular'
    : /saver|saving|isa\b|monthly|vault|pocket|\bbonds?\b/i.test(name) ? 'savings'
    : bank === 'NS&I' ? 'bonds' : 'everyday';

  function setBalance(s, id, pence, now) {
    const a = s.accounts[id];
    if (!a || !Number.isInteger(pence)) return;
    a.balance = pence;
    a.balanceAt = now;
    (s.snapshots[now] ||= {})[id] = pence;
  }
  // Keeps each rate from the day it was first seen. Bank and typed ones are told apart, as one can't show a change in the other.
  function keepRate(a, rate, from, now) {
    if (!(rate > 0)) return;
    const list = (a.rates || []).filter((r) => !(r.on === now && r.from === from)), last = list.filter((r) => r.from === from).at(-1);
    if (last?.rate !== rate) list.push({ on: now, rate, from });
    a.rates = list.slice(-60);
  }
  function apply(s, id, item, now) {
    const a = s.accounts[id], before = a?.balanceAt;
    if (item.balance != null) setBalance(s, id, item.balance, now);
    if (item.rate && a) {
      // The rate from before rates were kept, on the last day it was read.
      if (!a.rates?.length && a.seenRate && a.seenRate !== item.rate && before && before < now) keepRate(a, a.seenRate, 'bank', before);
      a.seenRate = item.rate; keepRate(a, item.rate, 'bank', now);
    }
    if (!item.rows?.length) return 0;
    if (s.accounts[id]) s.accounts[id].txAt = now;
    const r = mergeTx(s.tx, item.rows, id);
    s.tx = r.tx;
    return r.added.length;
  }

  // Standing orders on a bank's own list. Reading it again updates them, and one you removed stays removed.
  const EVERY = ['week', '2weeks', '4weeks', 'month', 'quarter', 'half', 'year'];
  const near = (a, b) => { const off = Math.abs(a - b); return Math.min(off, 31 - off) <= 3; };
  const dayOf = (o) => o.day || (o.next ? +o.next.slice(8) : null);
  function takeOrders(s, bank, list, now) {
    list = list.filter((o) => typeof o.name === 'string' && Number.isInteger(o.amount) && o.amount > 0);
    if (!list.length) return 0;
    const all = (s.orders ||= []), used = new Set(), left = [];
    const update = (old, o) => {
      used.add(old);
      if (old.source === 'bank' && old.amount !== o.amount) { old.was = old.amount; old.since = now; }
      Object.assign(old, { source: 'bank', bank, name: o.name, ref: o.ref || '', amount: o.amount, every: EVERY.includes(o.every) ? o.every : null, next: o.next || null, day: o.day || dayOf(o) || old.day || null, from: o.from || old.from || null, toLast4: o.to || null, seenAt: now });
    };
    const same = (x, o) => x.source === 'bank' && x.bank === bank && (x.from === o.from || !x.from || !o.from) && norm(x.name) === norm(o.name) && norm(x.ref || '') === norm(o.ref || '');
    const guess = (x, o) => x.source !== 'bank' && (!x.bank || x.bank === bank) && x.amount === o.amount && dayOf(x) && dayOf(o) && near(dayOf(x), dayOf(o));
    for (const o of list) { const old = all.find((x) => !used.has(x) && same(x, o) && x.amount === o.amount && (!dayOf(x) || !dayOf(o) || near(dayOf(x), dayOf(o)))); if (old) update(old, o); else left.push(o); }
    // Then changed amounts, then ones you'd accepted as an estimate, and anything left is new.
    for (const o of left) {
      const old = all.find((x) => !used.has(x) && same(x, o)) || all.find((x) => !used.has(x) && guess(x, o));
      if (old) update(old, o); else { const x = { id: uid() }; all.push(x); update(x, o); }
    }
    return list.length;
  }

  // ---- work and home ----
  // ---- shapes of the newest things, for saving and for old backups ----
  const okSaveUp = (c) => {
    const k = root.BGKeep.SAVE_UPS[c?.kind], chart = c?.kind === 'chart', n = chart ? c.squares : k?.squares;
    if (!k || !text(c.name, 40) || !DAY.test(c.start || '') || (chart && !(positive(c.target) && Number.isInteger(n) && n >= 5 && n <= 400 && c.target >= n))) return null;
    const f = c.from, from = f && DAY.test(f.on || '') && Number.isInteger(f.balance) && Number.isInteger(f.had) && f.had >= 0 ? { on: f.on, balance: f.balance, had: f.had } : null;
    return { kind: c.kind, name: text(c.name, 40), start: c.start, back: !chart && !!c.back, ...(chart && { target: c.target, squares: n }), done: Object.fromEntries(Object.entries(c.done || {}).filter(([i, d]) => /^\d+$/.test(i) && +i < n && DAY.test(d))), acc: from && typeof c.acc === 'string' ? c.acc : null, from: from && typeof c.acc === 'string' ? from : null };
  };
  const okGift = (x) => (x?.id && text(x.what, 80) && (x.amount == null || positive(x.amount)) ? { id: x.id, what: text(x.what, 80), amount: x.amount ?? null, bought: !!x.bought, tx: x.bought && typeof x.tx === 'string' ? x.tx : null } : null);
  const okPerson = (p) => (p?.id && text(p.name, 40) && Number.isInteger(p.budget) && p.budget >= 0 ? { id: p.id, name: text(p.name, 40), budget: p.budget, items: (Array.isArray(p.items) ? p.items : []).map(okGift).filter(Boolean) } : null);
  const okEvent = (e) => (e?.id && text(e.name, 40) && DAY.test(e.date || '') ? { id: e.id, name: text(e.name, 40), date: e.date, cost: typeof e.cost === 'string' ? e.cost : null, people: (Array.isArray(e.people) ? e.people : []).map(okPerson).filter(Boolean) } : null);
  const okPick = (p) => (p && ((['budget', 'less'].includes(p.type) && typeof p.cat === 'string' && positive(p.amount)) || (p.type === 'quiet' && positive(p.amount) && p.amount <= 30)) ? { type: p.type, amount: p.amount, ...(p.type !== 'quiet' && { cat: p.cat }) } : null);
  const text = (v, n) => String(v ?? '').trim().slice(0, n), MINE = { name: 80, trading: 80, address: 300, email: 120, phone: 40, bank: 80, sort: 12, acc: 12, note: 200 };
  // Quantities are in hundredths, so 1.5 hours is 150.
  function okLines(l) { if (!Array.isArray(l) || !l.length || l.length > 40) return null; const out = l.map((x) => ({ what: text(x?.what, 200), qty: x?.qty, price: x?.price })); return out.every((x) => positive(x.qty) && x.qty <= 1e7 && Number.isInteger(x.price) && Math.abs(x.price) <= 1e9) ? out : null; }
  function okPay(p) {
    const n = p?.pension; if (!positive(p?.salary) || !root.BGWork.taxCode(p.code) || !root.BGWork.FREQ[p.freq]) return null;
    if (n && !((n.percent > 0 && n.percent <= 100) || positive(n.amount))) return null;
    return { salary: p.salary, code: root.BGWork.taxCode(p.code).code, freq: p.freq, letter: ['A', 'B', 'C', 'H', 'M', 'V', 'Z'].includes(p.letter) ? p.letter : 'A', loans: (Array.isArray(p.loans) ? p.loans : []).filter((x, i, l) => ['1', '2', '4', '5', 'post'].includes(x) && l.indexOf(x) === i), pension: n ? { ...(n.percent > 0 ? { percent: n.percent } : { amount: n.amount }), how: ['net', 'relief', 'sacrifice'].includes(n.how) ? n.how : 'net' } : null, payer: typeof p.payer === 'string' && p.payer ? p.payer : null,
      start: okStart(p.start), paid: (Array.isArray(p.paid) ? p.paid : []).filter(okPaid).map((x) => ({ on: x.on, gross: x.gross, basic: !!x.basic })).sort((a, b) => (a.on < b.on ? 1 : -1)) };
  }
  const okStart = (x) => (DAY.test(x?.on || '') && [x.pay, x.tax].every((n) => Number.isInteger(n) && n >= 0) && x.tax <= x.pay ? { on: x.on, pay: x.pay, tax: x.tax } : null);
  // A payday that differs: its whole pay before tax. `basic` means the pension leaves out the extra.
  const okPaid = (x) => DAY.test(x?.on || '') && Number.isInteger(x.gross) && x.gross >= 0 && x.gross <= 1e9;
  // Miles are in tenths. `paid` is what an employer gave you for the trip.
  const okTrip = (t) => (DAY.test(t?.on || '') && text(t.where, 80) && positive(t.miles) && t.miles <= 100000 && ['own', 'job'].includes(t.kind) && ['car', 'motorbike', 'bike'].includes(t.by) && !(t.kind === 'own' && t.by === 'bike') ? { on: t.on, where: text(t.where, 80), miles: t.miles, back: !!t.back, kind: t.kind, by: t.by, ...(t.kind === 'job' && positive(t.paid) && { paid: t.paid }) } : null);
  const okPrice = (p) => DAY.test(p?.from || '') && p.unit > 0 && p.unit < 1000 && p.standing >= 0 && p.standing < 10000;
  function okMeter(m) {
    if (!text(m?.name, 40) || !['electric', 'gas'].includes(m.fuel) || !Array.isArray(m.readings) || !Array.isArray(m.prices)) return null;
    const gas = m.fuel === 'gas', cv = m.cv == null ? 39.5 : m.cv; if (gas && !(cv >= 30 && cv <= 50)) return null;
    return { name: text(m.name, 40), fuel: m.fuel, unit: gas ? (m.unit === 'ft3' ? 'ft3' : 'm3') : 'kwh', cv: gas ? cv : null, dd: positive(m.dd) ? m.dd : null, readings: m.readings.filter((r) => DAY.test(r?.on || '') && r.value >= 0 && r.value < 1e7).map((r) => ({ on: r.on, value: r.value, ...(r.fresh && { fresh: true }) })), prices: m.prices.filter(okPrice).map(({ from, unit, standing }) => ({ from, unit, standing })) };
  }

  // ---- jobs, shifts and payments you expect ----
  const TIME = /^([01]\d|2[0-3]):[0-5]\d$/, PAID = ['week', '2weeks', '4weeks', 'month'], cents = (n) => positive(n) && n <= 100000;
  const okRate = (r) => (DAY.test(r?.from || '') && cents(r.hour) ? { from: r.from, hour: r.hour, ...Object.fromEntries(['night', 'sunday', 'over'].filter((k) => cents(r[k])).map((k) => [k, r[k]])) } : null);
  function okJob(j) {
    const rates = (Array.isArray(j?.rates) ? j.rates : []).map(okRate).filter(Boolean).sort((a, b) => (a.from < b.from ? -1 : 1)), gap = DAY.test(j?.end || '') && DAY.test(j?.paid || '') ? root.BG.daysBetween(j.end, j.paid) : -99;
    if (!text(j?.name, 40) || !rates.length || !PAID.includes(j.every) || gap < -31 || gap > 62) return null;
    const fixed = j.hours === 'fixed'; if (fixed && !(j.days > 0 && j.days <= 7)) return null;
    return { name: text(j.name, 40), payer: text(j.payer, 80) || null, age: ['21', '18', 'under', 'app'].includes(j.age) ? j.age : '21', every: j.every, end: j.end, paid: j.paid, hours: fixed ? 'fixed' : 'vary', days: fixed ? j.days : null, holiday: ['top', 'in'].includes(j.holiday) && !fixed ? j.holiday : 'no',
      leaveFrom: /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(j.leaveFrom || '') ? j.leaveFrom : '01-01', night: TIME.test(j.night?.from || '') && TIME.test(j.night?.to || '') && j.night.from !== j.night.to ? { from: j.night.from, to: j.night.to } : null, overAfter: j.overAfter > 0 && j.overAfter <= 100 ? j.overAfter : null, rates };
  }
  const okShift = (x) => (DAY.test(x?.on || '') && TIME.test(x.start || '') && TIME.test(x.end || '') && x.start !== x.end && typeof x.job === 'string' && Number.isInteger(x.break ?? 0) && (x.break ?? 0) >= 0 && (x.break ?? 0) < 720 ? { job: x.job, on: x.on, start: x.start, end: x.end, break: x.break ?? 0 } : null);
  const okLeave = (x) => (DAY.test(x?.on || '') && typeof x.job === 'string' && x.n > 0 && x.n <= 400 && ['h', 'd'].includes(x.unit) ? { job: x.job, on: x.on, n: Math.round(x.n * 100) / 100, unit: x.unit } : null);
  const okOff = (x) => DAY.test(x?.from || '') && DAY.test(x?.to || '') && x.to >= x.from;
  const okTracker = (t) => (text(t?.name, 60) && text(t.key, 80) && PAID.includes(t.every) && DAY.test(t.first || '') && (!t.until || (DAY.test(t.until) && t.until >= t.first && root.BG.daysBetween(t.first, t.until) <= 1100)) ? { name: text(t.name, 60), key: text(t.key, 80), every: t.every, first: t.first, until: t.until || null, amount: positive(t.amount) ? t.amount : null, off: (Array.isArray(t.off) ? t.off : []).filter(okOff).slice(0, 60).map((x) => ({ from: x.from, to: x.to, name: text(x.name, 40) })).sort((a, b) => (a.from < b.from ? -1 : 1)) } : null);
  const okOffer = (j) => { const n = (v, most) => v >= 0 && v <= most; return text(j?.name, 40) && ['hour', 'year'].includes(j.kind) && positive(j.pay) && j.pay <= (j.kind === 'hour' ? 100000 : 1e9) && j.hours > 0 && j.hours <= 100 && j.days > 0 && j.days <= 7 && Number.isInteger(j.cost) && n(j.cost, 1e6) && n(j.break, 600) && n(j.travel, 1000) && n(j.pension, 100) ? Object.fromEntries(['kind', 'pay', 'hours', 'days', 'cost', 'break', 'travel', 'pension'].map((k) => [k, j[k]]).concat([['name', text(j.name, 40)]])) : null; };
  const okItem = (x) => (text(x?.name, 40) && ['in', 'out'].includes(x.way) && ['once', 'week', 'month'].includes(x.every) && DAY.test(x.date || '') && (x.amount == null || (positive(x.amount) && x.amount <= 1e9)) ? { name: text(x.name, 40), amount: x.amount ?? null, way: x.way, every: x.every, date: x.date, until: x.every !== 'once' && DAY.test(x.until || '') ? x.until : null } : null);
  const okIf = (p) => { const items = (Array.isArray(p?.items) ? p.items : []).map(okItem); return text(p?.name, 40) && items.length <= 40 && items.every(Boolean) ? { name: text(p.name, 40), items, stops: (Array.isArray(p.stops) ? p.stops : []).filter((x) => typeof x?.id === 'string' && x.id && DAY.test(x.from || '')).slice(0, 20).map((x) => ({ id: x.id, from: x.from })) } : null; };
  const okHome = (h) => { const big = (n) => positive(n) && n <= 1e10, day = (d) => (DAY.test(d || '') ? d : null); return big(h?.deposit) && Array.isArray(h.accs) ? { price: big(h.price) ? h.price : null, deposit: h.deposit, by: day(h.by), accs: h.accs.filter((x) => typeof x === 'string'), monthly: big(h.monthly) ? h.monthly : null, born: day(h.born), opened: day(h.opened), lisa: !!h.lisa, costs: (Array.isArray(h.costs) ? h.costs : []).filter((c) => text(c?.name, 40) && (c.amount == null || big(c.amount))).slice(0, 30).map((c) => ({ name: text(c.name, 40), amount: c.amount ?? null })) } : null; };
  const okContract = (c) => { const days = (n) => Number.isInteger(n) && n > 0 && n <= 366; return text(c?.name, 60) && DAY.test(c.ends || '') ? { name: text(c.name, 60), kind: root.BGAhead.KINDS[c.kind] ? c.kind : 'other', ends: c.ends, now: positive(c.now) ? c.now : null, after: positive(c.after) ? c.after : null, each: c.each === 'year' ? 'year' : 'month', notice: days(c.notice) ? c.notice : null, remind: days(c.remind) ? c.remind : 40, key: text(c.key, 80) || null, yearly: typeof c.yearly === 'string' ? c.yearly : null } : null; };
  const okMenu = (m) => { const l = (v) => (Array.isArray(v) && v.length <= 60 && v.every((x) => typeof x === 'string' && PAGE.test(x)) ? [...new Set(v)] : null), pins = l(m?.pins), order = l(m?.order); return pins && order ? { pins, order } : null; };
  // Adds one, or changes the one with that id.
  const okThing = (x) => { const sold = x?.sold && DAY.test(x.sold.on || '') && Number.isInteger(x.sold.amount) && x.sold.amount >= 0 && x.sold.on >= x.from ? { on: x.sold.on, amount: x.sold.amount } : null; return text(x?.name, 60) && DAY.test(x.from || '') && (!x.sold || sold) ? { name: text(x.name, 60), from: x.from, key: text(x.key, 80) || null, contract: text(x.contract, 60) || null, sold, uses: Number.isInteger(x.uses) && x.uses > 0 ? Math.min(x.uses, 99999) : 0, parts: (Array.isArray(x.parts) ? x.parts : []).filter((p) => typeof p?.tx === 'string' && p.tx && (p.amount == null || positive(p.amount))).map((p) => ({ tx: p.tx, amount: p.amount || null })).slice(0, 500) } : null; };
  // Eight digits or more is a card number, whatever is between them.
  const LONG = /(?:\d[ -]?){8,}/;
  // A note stuck to a page, an account, a shop or a person. `back` is the day it asks to be looked at again.
  const okSticky = (x) => (['page', 'acc', 'shop', 'person'].includes(x?.on) && text(x.key, 200) && (x.on !== 'page' || PAGE.test(x.key)) && text(x.text, 500) ? { on: x.on, key: text(x.key, 200), name: text(x.name, 80), text: text(x.text, 500), back: DAY.test(x.back || '') ? x.back : null, made: DAY.test(x.made || '') ? x.made : null } : null);
  // A regular saver you're thinking about, a student loan, and an alert you make yourself.
  const okTry = (x) => (text(x?.name, 40) && positive(x.each) && x.each <= 1e7 && x.rate >= 0 && x.rate <= 30 && Number.isInteger(x.months) && x.months >= 2 && x.months <= 60 && DAY.test(x.start || '') ? { name: text(x.name, 40), each: x.each, rate: x.rate, months: x.months, start: x.start } : null);
  const okStudent = (x) => { const ls = (Array.isArray(x?.loans) ? x.loans : []).filter((l) => ['1', '2', '4', '5', 'post'].includes(l?.plan) && positive(l.left) && l.left <= 5e7 && Number.isInteger(l.due) && l.due >= 1990 && l.due <= 2060).map((l) => ({ plan: l.plan, left: l.left, due: l.due, old: l.old === true && ['1', '4'].includes(l.plan) })), pc = (v) => typeof v === 'number' && v >= 0 && v <= 15; return ls.length && ls.length === x.loans.length && ls.filter((l) => l.plan === 'post').length <= 1 && ls.filter((l) => l.plan !== 'post').length <= 1 && Number.isInteger(x.pay) && x.pay >= 0 && x.pay <= 1e9 && pc(x.raise) && pc(x.lift) && (!ls.some((l) => l.old) || /^\d{4}-\d{2}$/.test(x.born || '')) ? { loans: ls, pay: x.pay, raise: x.raise, lift: x.lift, born: ls.some((l) => l.old) ? x.born : null } : null; };
  const okMine = (x) => (['shop', 'cat', 'acc', 'person'].includes(x?.on) && text(x.key, 200) && text(x.name, 120) && ['over', 'under'].includes(x.way) && positive(x.amount) && x.amount <= 1e9 && ['one', 'week', 'month'].includes(x.per) && DAY.test(x.made || '') ? { on: x.on, key: text(x.key, 200), name: text(x.name, 120), way: x.way, amount: x.amount, per: x.per, flow: x.flow === 'in' && ['acc', 'person'].includes(x.on) ? 'in' : 'out', made: x.made, seen: (Array.isArray(x.seen) ? x.seen : []).filter((k) => typeof k === 'string').slice(-200), off: x.off === true } : null);
  // Shopping lists, trips, vehicles and dates that matter. None of them take a long number, so a card or passport number can't end up here.
  const plain = (v, n) => { const t = text(v, n); return LONG.test(t) ? '' : t; }, maybe = (n, most = 1e8) => (Number.isInteger(n) && n >= 0 && n <= most ? n : null), day = (d) => (DAY.test(d || '') ? d : null), rows = (l, ok, most) => (Array.isArray(l) ? l : []).filter((x) => x?.id && ok(x)).map((x) => ({ id: String(x.id), ...ok(x) })).slice(0, most), txOf = (v) => (typeof v === 'string' && v ? v : null);
  const okGood = (x) => (plain(x?.name, 60) && Number.isInteger(x.qty) && x.qty >= 1 && x.qty <= 99 ? { name: plain(x.name, 60), qty: x.qty, price: maybe(x.price, 1e7), got: x.got === true } : null);
  const okList = (x) => (plain(x?.name, 40) && day(x.on) ? { name: plain(x.name, 40), on: x.on, done: day(x.done), tx: txOf(x.tx), items: rows(x.items, okGood, 200) } : null);
  const okBooking = (x) => (plain(x?.name, 60) && positive(x.cost) && x.cost <= 1e8 ? { name: plain(x.name, 60), kind: ['travel', 'stay', 'do', 'eat', 'other'].includes(x.kind) ? x.kind : 'other', cost: x.cost, cash: maybe(x.cash) || 0, on: day(x.on), due: day(x.due), txs: (Array.isArray(x.txs) ? x.txs : []).filter((t) => typeof t === 'string' && t).slice(0, 50) } : null);
  const okMoney = (x) => (/^[A-Z]{3}$/.test(x?.code || '') && x.rate > 0 && x.rate <= 1e6 && x.fee >= 0 && x.fee <= 20 && day(x.on) ? { code: x.code, rate: x.rate, fee: x.fee, on: x.on } : null);
  const okPlan = (x) => ({ bookings: rows(x?.bookings, okBooking, 200), money: okMoney(x?.money), count: x?.count !== false });
  const okFill = (x) => (day(x?.on) && positive(x.cost) && x.cost <= 1e6 ? { on: x.on, cost: x.cost, litres: positive(x.litres) && x.litres <= 100000 ? x.litres : null, miles: positive(x.miles) && x.miles <= 2e6 ? x.miles : null, full: x.full === true, missed: x.missed === true, tx: txOf(x.tx) } : null);
  const okRun = (x) => (day(x?.on) && positive(x.amount) && x.amount <= 1e8 && ['mot', 'tax', 'insurance', 'repair', 'parking', 'other'].includes(x.kind) ? { on: x.on, kind: x.kind, name: plain(x.name, 60), amount: x.amount, miles: positive(x.miles) && x.miles <= 2e6 ? x.miles : null, tx: txOf(x.tx) } : null);
  const okVehicle = (x) => (plain(x?.name, 40) ? { name: plain(x.name, 40), kind: ['car', 'bike', 'van'].includes(x.kind) ? x.kind : 'car', mot: day(x.mot), tax: day(x.tax), insurance: day(x.insurance), fills: rows(x.fills, okFill, 3000), costs: rows(x.costs, okRun, 1000) } : null);
  const okDoc = (x) => (plain(x?.name, 60) && day(x.ends) && ['passport', 'licence', 'railcard', 'card', 'other'].includes(x.kind) ? { name: plain(x.name, 60), kind: x.kind, ends: x.ends, remind: Number.isInteger(x.remind) && x.remind >= 1 && x.remind <= 730 ? x.remind : 30, renew: positive(x.renew) && x.renew <= 1e8 ? x.renew : null, cost: txOf(x.cost) } : null);
  const noLong = (...v) => { if (v.some((x) => LONG.test(String(x ?? '')))) throw new Error("Leave long numbers out. A name is enough, and it's safer."); };
  const oneOf = (l, id, what) => { const x = (l || []).find((y) => y.id === id); if (!x) throw new Error(`That ${what} is gone.`); return x; };
  // For fun: capsules, and where things stand in the town.
  const okCapsule = (x) => (day(x?.made) && day(x.opens) && x.opens > x.made && (text(x.note, 2000) || x.guess?.total != null || x.guess?.savings != null || x.guess?.shop) ? { made: x.made, opens: x.opens, note: plain(x.note, 2000), seen: x.seen === true, guess: { total: Number.isInteger(x.guess?.total) && Math.abs(x.guess.total) <= 1e11 ? x.guess.total : null, savings: maybe(x.guess?.savings, 1e11), shop: text(x.guess?.shop?.key, 200) && text(x.guess.shop.desc, 200) ? { key: text(x.guess.shop.key, 200), desc: text(x.guess.shop.desc, 200) } : null } } : null);
  const okSpot = (p) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isInteger(n) && n >= 0) && p[0] < 12 && p[1] < 200, clean = (o, ok) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => k !== '__proto__' && ok(v)));
  const okTown = (m) => ({ at: clean(m?.at, okSpot), names: Object.fromEntries(Object.entries(clean(m?.names, (v) => plain(v, 30))).map(([k, v]) => [k, plain(v, 30)])), bits: rows(m?.bits, (b) => (['path', 'tree', 'lamp', 'flowers'].includes(b.kind) ? { kind: b.kind } : null), 1000) });
  // Moving one thing writes down where everything is, so nothing else shifts to fill the gap.
  const settled = (s) => { const m = (s.townMap ||= okTown({})), plan = root.BGAlbum.townPlan(s, s.town || []); for (const b of plan.items) m.at[b.id] = [b.x, b.y]; return { m, plan }; };
  const whole = (s) => { const accounts = Object.values(s.accounts), tx = root.BG.settle(s); return { ...s, accounts, tx, transfers: root.BG.markTransfers(tx, accounts) }; };
  const okBig = (x) => (Array.isArray(x?.cards) && x.cards.length && x.cards.length <= 30 && x.cards.every((c) => typeof c === 'string' && c && c.length <= 60) && [1, 2, 3].includes(x.at) && [10, 20, 30, 60].includes(x.every) ? { cards: [...new Set(x.cards)], at: x.at, every: x.every } : null);
  const okSet = (x) => (text(x?.name, 40) && Array.isArray(x.pages) && [2, 3].includes(x.pages.length) && x.pages.every((p) => typeof p === 'string' && /^[a-z]{2,20}(\/[a-z]{2,20})?$/.test(p)) ? { name: text(x.name, 40), pages: [...x.pages] } : null);
  const okCard = (x) => (text(x?.name, 60) && !LONG.test(x.name) && ['gift', 'points'].includes(x.kind) && positive(x.amount) && x.amount <= 1e9 ? { name: text(x.name, 60), kind: x.kind, amount: x.amount, each: x.kind === 'points' && positive(x.each) && x.each <= 100000 ? x.each : null, ends: DAY.test(x.ends || '') ? x.ends : null, remind: Number.isInteger(x.remind) && x.remind > 0 && x.remind <= 366 ? x.remind : 30, log: (Array.isArray(x.log) ? x.log : []).filter((l) => l?.id && DAY.test(l.on || '') && positive(l.amount) && !LONG.test(l.what || '')).map((l) => ({ id: String(l.id), on: l.on, amount: l.amount, what: text(l.what, 60) })).slice(-500) } : null);
  function put(s, where, id, v) { const l = (s[where] ||= []), at = l.findIndex((x) => x.id === id); if (at >= 0) { l[at] = { id, ...v }; return { id }; } const to = uid(); l.push({ id: to, ...v }); return { id: to }; }

  // ---- searches and charts you keep ----
  const okSearch = (x) => (['words', 'acc', 'cat', 'tag'].every((k) => typeof x[k] === 'string') && ['all', 'week', 'month', 'last', 'd30', 'd90', 'year', 'tax', 'own'].includes(x.range) && ['from', 'to'].every((k) => x[k] === '' || DAY.test(x[k])) && !(x.from && x.to && x.to < x.from) ? { name: x.name, words: x.words, acc: x.acc, cat: x.cat, tag: x.tag, range: x.range, from: x.range === 'own' ? x.from : '', to: x.range === 'own' ? x.to : '' } : null);
  // Balances and spending are never on the same chart.
  function okChart(x) {
    if (!Array.isArray(x.of) || ![3, 6, 12].includes(x.span) || !['week', 'month'].includes(x.by) || !['bars', 'line'].includes(x.draw)) return null;
    const seen = new Set(), of = x.of.filter((p) => ['cat', 'shop', 'tag', 'acc'].includes(p?.type) && typeof p.key === 'string' && p.key && !seen.has(p.type + p.key) && seen.add(p.type + p.key)).slice(0, 6).map(({ type, key }) => ({ type, key }));
    return of.some((p) => p.type === 'acc') && of.some((p) => p.type !== 'acc') ? null : { name: x.name, of, span: x.span, by: x.by, draw: x.draw };
  }
  function keepOne(s, where, id, v, most, card, cards) {
    const list = (s[where] ||= []), old = list.find((x) => x.id === id);
    if (!old && list.length >= most) throw new Error(`You can keep ${most} of these. Remove one first.`);
    const to = old ? id : uid(); if (old) list[list.indexOf(old)] = { id, ...v }; else list.push({ id: to, ...v });
    if (Array.isArray(cards) && !cards.some((c) => c.id === `${card}:${to}`)) ops.setHome(s, { cards: [...cards, { id: `${card}:${to}` }] });
    return { id: to };
  }
  const offHome = (s, id) => { if (s.home) s.home = s.home.filter((c) => c.id !== id); };

  const ops = {
    // A read from a bank page. Accounts you've confirmed update straight away; anything new waits for you.
    capture(s, { bank, page }, now = today()) {
      const items = page.tiles.map((t) => ({ ...t, rows: [] }));
      const real = (r) => !isBalanceLine(r.desc);
      if (page.txPage) items.push({ ...page.txPage, rows: page.txPage.rows.filter(real) });
      // Clear out balance headings that earlier versions read as payments.
      if (!s.tx.every(real)) s.tx = s.tx.filter(real);
      let added = 0;
      // Some pages name the account for certain but may show only some of its payments, so those don't replace anything saved.
      const sure = !!page.exact && !page.roughRows;
      // A page read by a bank's own reader replaces earlier guesses that never had an account number.
      if (page.exact) for (const k in s.pending) if (s.pending[k].bank === bank && !s.pending[k].last4 && !s.pending[k].named) delete s.pending[k];
      for (let it of items) {
        let key = keyOf(bank, it);
        if (!s.keys[key] && it.name) {
          // The same account can show its number on one page and only its name on another.
          const same = Object.values(s.accounts).filter((a) => a.bank === bank && norm(a.seenAs || a.name) === norm(it.name) && (!a.last4 || !it.last4));
          if (same.length === 1) { s.keys[key] = same[0].id; same[0].last4 ||= it.last4 || null; }
        }
        if (!s.keys[key] && it.name) {
          // The same goes for one still waiting to be saved: keep it as one card, under its number.
          const twins = Object.values(s.pending).filter((p) => p.key !== key && p.bank === bank && norm(p.name) === norm(it.name) && (!p.last4 || !it.last4));
          if (twins.length === 1) {
            const [p] = twins;
            if (!it.last4) { key = p.key; it = { ...it, last4: p.last4 }; }
            else if (!s.pending[key]) { delete s.pending[p.key]; s.pending[key] = { ...p, key, last4: it.last4 }; }
          }
        }
        const id = s.keys[key];
        if (id === 'ignore') continue;
        // With no name or number there's no telling two accounts apart, so always ask.
        if (id && s.accounts[id] && !key.endsWith('|?')) {
          // The first time a bank's own reader sees an account, it replaces what the general reader made of the same days.
          // The oldest day may be cut off by "View more", so that one is only added to.
          if (sure && it.rows.length && !s.accounts[id].exact) {
            const from = it.rows.reduce((d, r) => (r.date < d ? r.date : d), it.rows[0].date);
            s.tx = s.tx.filter((t) => t.acc !== id || t.date <= from);
            s.accounts[id].exact = true;
          }
          added += apply(s, id, it, now);
          continue;
        }
        const old = sure && it.rows.length && !s.pending[key]?.exact ? null : s.pending[key];
        const rows = old ? mergeTx(old.rows.map((r) => ({ ...r, acc: 'p' })), it.rows, 'p').tx.map(({ date, amount, desc, guessed }) => ({ date, amount, desc, guessed })) : it.rows;
        const guessed = (old?.guessed || 0) + (old ? 0 : it.rows.filter((r) => r.guessed).length);
        s.pending[key] = { key, bank, name: it.name || old?.name || `${bank} account`, last4: it.last4 || null, balance: it.balance ?? old?.balance ?? null, rate: it.rate ?? old?.rate ?? null, rows: rows.filter(real), guessed, kind: guessKind(it.name, bank), exact: (sure && it.rows.length > 0) || !!old?.exact, named: !!page.exact || !!old?.named };
      }
      return { added, orders: takeOrders(s, bank, page.orders || [], now) };
    },
    accept(s, { key, accountId, name, kind, flip }, now = today()) {
      const p = s.pending[key];
      if (!p) return;
      let id = accountId;
      if (!id) {
        id = uid();
        s.accounts[id] = { id, bank: p.bank, name: name || p.name, seenAs: p.name, last4: p.last4, kind: kind || p.kind, balance: null, balanceAt: null, exact: p.exact };
      }
      if (flip) p.rows = p.rows.map((r) => ({ ...r, amount: -r.amount }));
      if (!key.endsWith('|?')) s.keys[key] = id;
      const added = apply(s, id, p, now);
      delete s.pending[key];
      return { id, added };
    },
    ignore(s, { key }) { s.keys[key] = 'ignore'; delete s.pending[key]; },
    dismiss(s, { key }) { delete s.pending[key]; },
    unignore(s) { for (const k in s.keys) if (s.keys[k] === 'ignore') delete s.keys[k]; },
    addAccount(s, { name, bank, kind, balance }, now = today()) {
      const id = uid();
      s.accounts[id] = { id, bank: bank || '', name, last4: null, kind, balance: null, balanceAt: null, manual: true };
      setBalance(s, id, balance, now);
      return { id };
    },
    editAccount(s, { id, ...ch }, now = today()) {
      const a = s.accounts[id];
      if (!a) return;
      for (const k of ['name', 'kind']) if (ch[k]) a[k] = ch[k];
      if (ch.balance != null) setBalance(s, id, ch.balance, now);
    },
    // Interest rate (percent), end date, monthly limit and pay-in day. An empty value clears it.
    setDetails(s, { id, ...ch }, now = today()) {
      const a = s.accounts[id];
      if (!a) return;
      if ('isa' in ch) a.isa = !!ch.isa;
      // What you've put into an investment, as of today.
      if ('putIn' in ch) { if (Number.isInteger(ch.putIn) && ch.putIn >= 0) Object.assign(a, { putIn: ch.putIn, putInAt: now }); else { delete a.putIn; delete a.putInAt; } }
      for (const k of ['rate', 'ends', 'limit', 'payDay']) if (k in ch) { if (ch[k]) a[k] = ch[k]; else delete a[k]; }
      if (ch.rate) keepRate(a, ch.rate, 'typed', now);
    },
    // Regular savers became their own type in 0.4. Moves existing ones over once, then leaves your choices alone.
    upgrade(s) {
      if (s.regularSet) return;
      for (const a of Object.values(s.accounts)) if (a.kind === 'savings' && [a.name, a.seenAs].some((n) => guessKind(n || '', a.bank) === 'regular')) a.kind = 'regular';
      s.regularSet = true;
    },
    saveGoal(s, { id, name, target, by, accs }) {
      s.goals ||= [];
      const g = { id: id || uid(), name, target, by: by || null, accs };
      const i = s.goals.findIndex((x) => x.id === g.id);
      if (i < 0) s.goals.push(g); else s.goals[i] = g;
    },
    removeGoal(s, { id }) { s.goals = (s.goals || []).filter((g) => g.id !== id); },
    removeAccount(s, { id }) {
      for (const g of s.goals || []) g.accs = g.accs.filter((a) => a !== id);
      for (const p of (s.pots || []).filter((x) => x.acc === id)) ops.removePot(s, p);
      for (const x of s.share || []) if (x.to === id) x.to = null;
      if (s.costsFrom === `acc:${id}`) delete s.costsFrom;
      for (const c of s.saveUps || []) if (c.acc === id) c.acc = c.from = null;
      if (s.tax?.from === `acc:${id}`) delete s.tax.from;
      for (const f of s.offers || []) if (f.acc === id) f.acc = null;
      delete s.accounts[id];
      s.tx = s.tx.filter((t) => t.acc !== id);
      if (s.debts) { const kept = new Set(s.tx.map((t) => t.id)); s.debts = s.debts.filter((d) => !d.tx || kept.has(d.tx)); }
      tidy(s);
      for (const k in s.keys) if (s.keys[k] === id) delete s.keys[k];
      s.orders = (s.orders || []).filter((o) => o.source === 'bank' || (o.acc !== id && o.to !== id));
      for (const o of [...s.orders, ...(s.incomes || [])]) if (o.acc === id) o.acc = null;
      for (const d in s.snapshots) delete s.snapshots[d][id];
    },
    importRows(s, { id, rows }, now = today()) {
      if (!s.accounts[id]) return;
      const r = mergeTx(s.tx, rows, id);
      s.tx = r.tx;
      return { added: r.added.length, found: rows.length };
    },
    // Changing one shop's category changes them all, past and future.
    setCategory(s, { id, cat }) {
      const t = s.tx.find((x) => x.id === id);
      if (t) { delete t.cat; s.learned[merchant(t.desc)] = cat; }
    },
    // ---- your own rules, categories and tags ----
    // A new rule takes over from categories picked before for the names it fits.
    // An answer in Tidy up. With `one` it's only for that payment, otherwise it's for everything from the same place.
    tidyCat(s, { id, cat, one }) {
      const t = s.tx.find((x) => x.id === id); if (!t) throw new Error('That payment is gone.');
      if (cat === 'Transfer' || !categories(s.cats).some((c) => c.id === cat)) throw new Error('Pick a category.');
      if (one) t.cat = cat; else ops.setCategory(s, { id, cat });
    },
    // Several budgets at once, so one Undo takes them all back.
    setBudgets(s, { list }, now = today()) {
      const l = (Array.isArray(list) ? list : []).filter((x) => canSpendOn(s, x?.cat) && positive(x.amount)); if (!l.length) throw new Error('Move a slider first.');
      for (const x of l) ops.setBudget(s, x, now); return { count: l.length };
    },
    // Things you own, and what goes towards them.
    saveThing(s, { id, ...x }) { const old = (s.things || []).find((y) => y.id === id), v = okThing({ parts: old?.parts, uses: old?.uses, ...x }); if (!v) throw new Error(!text(x.name, 60) ? 'Give it a name.' : 'Check the dates and what you sold it for.'); return put(s, 'things', id, v); },
    removeThing(s, { id }) { s.things = (s.things || []).filter((x) => x.id !== id); },
    // `amount` is only given for part of a payment.
    partThing(s, { id, tx, amount, off }) {
      const x = (s.things || []).find((y) => y.id === id), t = s.tx.find((y) => y.id === tx); if (!x) throw new Error('That thing is gone.');
      if (off) { x.parts = x.parts.filter((p) => p.tx !== tx); return; }
      if (!t || t.amount === 0) throw new Error('That payment is gone.'); if (amount != null && !(positive(amount) && amount <= Math.abs(t.amount))) throw new Error("The part can't be more than the payment.");
      x.parts = [...x.parts.filter((p) => p.tx !== tx), { tx, amount: amount || null }].slice(-500);
    },
    useThing(s, { id, by = 1 }) { const x = (s.things || []).find((y) => y.id === id); if (x && Number.isInteger(by) && Math.abs(by) <= 1000) x.uses = Math.max(0, Math.min(99999, (x.uses || 0) + by)); },
    // Gift cards and points. Never the number or the PIN.
    saveCard(s, { id, ...x }) { const old = (s.cards || []).find((y) => y.id === id); if (LONG.test(x.name || '')) throw new Error('Leave the card number out. A nickname is enough.'); const v = okCard({ log: old?.log, ...x }); if (!v) throw new Error(!text(x.name, 60) ? 'Give it a nickname.' : 'Add how much is on it.'); return put(s, 'cards', id, v); },
    // ---- games, seasons and quests ----
    saveHigher(s, { streak }) { if (Number.isInteger(streak) && streak > 0 && streak < 1e5 && streak > (s.higher || 0)) s.higher = streak; },
    setSeasons(s, { on }) { if (on) delete s.seasonsOff; else s.seasonsOff = true; },
    // Only the day and month, never the year.
    setBirthday(s, { day, month }) { if (!day && !month) { delete s.birthday; return; } const d = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`; if (!DAY.test(`2024-${d}`) || root.BG.addDays(`2024-${d}`, 0) !== `2024-${d}`) throw new Error('Pick a day and a month.'); s.birthday = d; },
    // This month's three are kept from the first time they're seen, so they can't change under you.
    startQuests(s, { month, list }, now = today()) { const l = okQuests(list); if (month !== now.slice(0, 7) || s.quests?.[month] || !l) return; (s.quests ||= {})[month] = { list: l }; },
    swapQuest(s, { id, to }, now = today()) { const q = s.quests?.[now.slice(0, 7)], n = okQuest(to), i = q?.list.findIndex((x) => x.id === id) ?? -1; if (!q || q.swapped) throw new Error("You've already swapped one this month."); if (i < 0 || !n || q.list.some((x) => x.id === n.id)) throw new Error("That one can't be swapped."); q.list[i] = n; q.swapped = true; },
    endQuests(s, { month, won = [] }, now = today()) { const q = s.quests?.[month]; if (q && !q.won && month < now.slice(0, 7)) q.won = q.list.filter((x) => won.includes(x.id)).map((x) => x.id); },
    // ---- shortcuts, the big screen and sticky notes ----
    // The key pressed after G for one page. An empty one means none, and a key only ever opens one page.
    setShortcut(s, { id, key = '' }) { key = String(key).toLowerCase(); if (!PAGE.test(id || '') || !/^[a-z0-9]?$/.test(key)) throw new Error('Use one letter or number.'); const k = (s.shortcuts ||= {}); if (key) for (const x in k) if (k[x] === key) k[x] = ''; k[id] = key; },
    resetShortcuts(s) { delete s.shortcuts; },
    setKeys(s, { on }) { if (on) delete s.keysOff; else s.keysOff = true; },
    saveBig(s, x) { const v = okBig(x); if (!v) throw new Error('Pick at least one card.'); s.big = v; },
    saveSticky(s, { id, ...x }, now = today()) { const old = (s.stickies || []).find((n) => n.id === id), v = okSticky({ made: now, ...old, ...x }); if (!v) throw new Error(text(x.text, 500) ? "That note can't go there." : 'Write something first.'); if (!old && (s.stickies || []).length >= 300) throw new Error('You can keep 300 notes. Remove one first.'); return put(s, 'stickies', id, v); },
    // ---- shopping lists ----
    // From an old list, everything comes back unticked, at the last price you typed for it.
    saveList(s, { id, name, from }, now = today()) {
      noLong(name); const old = (s.lists || []).find((l) => l.id === id), src = (s.lists || []).find((l) => l.id === from), price = (i) => s.prices?.[root.BGPlus.priceKey(i.name)]?.price ?? i.price;
      const v = okList({ on: now, items: src ? src.items.map((i) => ({ ...i, id: uid(), got: false, price: price(i) })) : [], ...old, name }); if (!v) throw new Error('Give the list a name.');
      if (!old && (s.lists || []).length >= 200) throw new Error('You can keep 200 lists. Remove one first.'); return put(s, 'lists', id, v);
    },
    removeList(s, { id }) { s.lists = (s.lists || []).filter((l) => l.id !== id); },
    saveItem(s, { list, id, name, price, qty }, now = today()) {
      noLong(name); const l = oneOf(s.lists, list, 'list'), old = l.items.find((i) => i.id === id), key = root.BGPlus.priceKey(name || old?.name || ''), v = okGood({ ...old, name: name ?? old?.name, qty: qty ?? old?.qty ?? 1, price: price === undefined ? old?.price ?? s.prices?.[key]?.price : price, got: old?.got }); if (!v) throw new Error('Type what it is, and how many up to 99.');
      if (!old && l.items.length >= 200) throw new Error('That list is full.');
      if (v.price != null && price != null && key && key !== '__proto__') (s.prices ||= {})[key] = { name: v.name, price: v.price, on: now };
      return put(l, 'items', id, v);
    },
    removeItem(s, { list, id }) { const l = oneOf(s.lists, list, 'list'); l.items = l.items.filter((i) => i.id !== id); },
    tickItem(s, { list, id, on }) { oneOf(oneOf(s.lists, list, 'list').items, id, 'thing').got = !!on; },
    finishList(s, { id, on }, now = today()) { const l = oneOf(s.lists, id, 'list'); l.done = on ? now : null; if (!on) l.tx = null; },
    linkList(s, { id, tx }) { const l = oneOf(s.lists, id, 'list'); l.tx = s.tx.some((t) => t.id === tx) ? tx : null; },
    // ---- trips ----
    saveBooking(s, { trip, id, ...x }) { noLong(x.name); oneOf(s.tags, trip, 'trip'); const p = ((s.tripPlans ||= {})[trip] ||= { bookings: [], money: null, count: true }), v = okBooking({ ...p.bookings.find((b) => b.id === id), ...x }); if (!v) throw new Error('Add what it is and what it costs.'); return put(p, 'bookings', id, v); },
    removeBooking(s, { trip, id }) { const p = s.tripPlans?.[trip]; if (p) p.bookings = p.bookings.filter((b) => b.id !== id); },
    // A payment pays for one booking only, and joins the trip's tag so it's counted there.
    linkBooking(s, { trip, id, tx, on }) { const p = s.tripPlans?.[trip], b = oneOf(p?.bookings, id, 'booking'); for (const q of Object.values(s.tripPlans)) for (const c of q.bookings) c.txs = c.txs.filter((t) => t !== tx); if (on && s.tx.some((t) => t.id === tx)) { b.txs.push(tx); ops.tagTx(s, { tag: trip, ids: [tx], on: true }); } },
    saveMoney(s, { trip, off, ...x }, now = today()) { oneOf(s.tags, trip, 'trip'); const p = ((s.tripPlans ||= {})[trip] ||= { bookings: [], money: null, count: true }), v = off ? null : okMoney({ on: now, ...x }); if (!off && !v) throw new Error('Add the currency, like EUR, and how many you get for a pound.'); p.money = v; },
    countTrip(s, { trip, on }) { oneOf(s.tags, trip, 'trip'); ((s.tripPlans ||= {})[trip] ||= { bookings: [], money: null, count: true }).count = !!on; },
    // ---- a car or bike ----
    saveVehicle(s, { id, ...x }) { noLong(x.name); const v = okVehicle({ fills: [], costs: [], ...(s.vehicles || []).find((y) => y.id === id), ...x }); if (!v) throw new Error('Give it a name.'); if (!id && (s.vehicles || []).length >= 10) throw new Error('You can have 10 of these.'); return put(s, 'vehicles', id, v); },
    removeVehicle(s, { id }) { s.vehicles = (s.vehicles || []).filter((v) => v.id !== id); },
    saveFill(s, { vehicle, id, ...x }) { const c = oneOf(s.vehicles, vehicle, 'vehicle'), v = okFill({ ...c.fills.find((f) => f.id === id), ...x }); if (!v) throw new Error('Add the day and what it cost.'); return put(c, 'fills', id, v); },
    saveRun(s, { vehicle, id, ...x }) { noLong(x.name); const c = oneOf(s.vehicles, vehicle, 'vehicle'), v = okRun({ ...c.costs.find((f) => f.id === id), ...x }); if (!v) throw new Error('Add the day and what it cost.'); return put(c, 'costs', id, v); },
    removeRun(s, { vehicle, id }) { const c = oneOf(s.vehicles, vehicle, 'vehicle'); c.fills = c.fills.filter((f) => f.id !== id); c.costs = c.costs.filter((f) => f.id !== id); },
    notFuel(s, { tx }) { if (typeof tx === 'string') s.notFuel = [...new Set([...(s.notFuel || []), tx])].slice(-2000); },
    // ---- important dates ----
    // Its renewal is one big cost, kept in step with it, so it's never there twice.
    saveDoc(s, { id, budget, ...x }) {
      noLong(x.name); const old = (s.docs || []).find((d) => d.id === id), v = okDoc({ ...old, ...x }); if (!v) throw new Error('Add what it is and the day it runs out.'); if (!old && (s.docs || []).length >= 100) throw new Error('You can keep 100 of these.');
      const c = v.cost && s.costs?.find((y) => y.id === v.cost), keep = budget ?? !!c;
      if (keep && !v.renew) throw new Error('Add about what it costs to renew first.');
      if (keep) { const cost = { name: `Renew ${v.name}`.slice(0, 60), amount: v.renew, date: v.ends, yearly: false }; if (c) Object.assign(c, cost); else { v.cost = uid(); (s.costs ||= []).push({ id: v.cost, ...cost }); } } else { if (c) s.costs = s.costs.filter((y) => y !== c); v.cost = null; }
      return put(s, 'docs', id, v);
    },
    removeDoc(s, { id }) { const d = (s.docs || []).find((y) => y.id === id); if (d?.cost) s.costs = (s.costs || []).filter((c) => c.id !== d.cost); s.docs = (s.docs || []).filter((y) => y.id !== id); },
    setSaverTo(s, { id, to }) { if (!s.accounts[id] && !s.saverTries?.some((t) => t.id === id)) return; if (to === 'spend' || (s.accounts[to] && to !== id)) (s.saverTo ||= {})[id] = to; else if (s.saverTo) delete s.saverTo[id]; },
    saveTry(s, { id, ...x }) { const v = okTry(x); if (!v) throw new Error('Add a name, an amount a month, a rate and how many months it lasts.'); if (!id && (s.saverTries || []).length >= 10) throw new Error('You can try 10 at once. Remove one first.'); return put(s, 'saverTries', id, v); },
    removeTry(s, { id }) { s.saverTries = (s.saverTries || []).filter((x) => x.id !== id); if (s.saverTo) delete s.saverTo[id]; },
    saveStudent(s, x) { const v = okStudent(x); if (!v) throw new Error('Check the plan, how much is left, the year you start repaying and your pay.'); s.student = v; },
    removeStudent(s) { delete s.student; },
    // Whatever it already matches isn't news, so it's noted as seen.
    saveMine(s, { id, ...x }, now = today()) {
      const old = (s.mine || []).find((y) => y.id === id), v = okMine({ ...old, ...x, made: now, seen: [] }); if (!v) throw new Error('Pick what to watch and an amount.');
      if (!old && (s.mine || []).length >= 40) throw new Error('You can have 40 of these. Remove one first.');
      v.seen = root.BGPlus.hitsOf(whole(s), v, now, root.BG.addDays(now, -35)).map((h) => h.id); if (!old) (s.alerts ||= {}).own = true; return put(s, 'mine', id, v);
    },
    seenMine(s, { id, hit }) { const x = (s.mine || []).find((y) => y.id === id); if (x && typeof hit === 'string' && !x.seen.includes(hit)) x.seen = [...x.seen, hit].slice(-200); },
    removeMine(s, { id }) { s.mine = (s.mine || []).filter((x) => x.id !== id); },
    removeSticky(s, { id }) { s.stickies = (s.stickies || []).filter((x) => x.id !== id); },
    // It came back on its day and you've seen it. The note itself stays.
    seenSticky(s, { id }) { const n = (s.stickies || []).find((x) => x.id === id); if (n) n.back = null; },
    // ---- the diary, pages side by side and quick looks ----
    setDiary(s, { on, text: v }, now = today()) { if (!DAY.test(on || '') || on > now) throw new Error('Pick a day up to today.'); v = text(v, 500); if (v) (s.diary ||= {})[on] = v; else if (s.diary) delete s.diary[on]; },
    saveSet(s, { id, ...x }) { const v = okSet(x); if (!v) throw new Error(!text(x.name, 40) ? 'Give it a name.' : 'Open two or three pages first.'); return put(s, 'sets', id, v); },
    removeSet(s, { id }) { s.sets = (s.sets || []).filter((x) => x.id !== id); },
    setPeek(s, { on }) { if (on) delete s.peekOff; else s.peekOff = true; },
    removeCard(s, { id }) { s.cards = (s.cards || []).filter((x) => x.id !== id); },
    useCard(s, { id, amount, what, on }, now = today()) {
      const c = (s.cards || []).find((x) => x.id === id); if (!c) throw new Error('That card is gone.');
      const left = c.amount - c.log.reduce((n, x) => n + x.amount, 0); if (!positive(amount)) throw new Error('Type how much you used.'); if (amount > left) throw new Error("That's more than is left on it.");
      if (LONG.test(what || '')) throw new Error('Leave the card number out.'); c.log = [...c.log, { id: uid(), on: DAY.test(on || '') ? on : now, amount, what: text(what, 60) }].slice(-500);
    },
    unuseCard(s, { id, log }) { const c = (s.cards || []).find((x) => x.id === id); if (c) c.log = c.log.filter((x) => x.id !== log); },
    // The days you've chased someone for money.
    chased(s, { id, on = today(), not }) {
      if (!text(id, 200) || !DAY.test(on)) return;
      const c = (s.chased ||= {}), l = new Set(c[id] || []);
      if (not) l.delete(on); else l.add(on);
      if (l.size) c[id] = [...l].sort().slice(-20); else delete c[id];
    },
    addRule(s, { text, cat, skip }) {
      text = String(text || '').trim().slice(0, 60);
      if (norm(text).length < 2) throw new Error('Type at least two letters or numbers to look for.');
      if (!skip && !categories(s.cats).some((c) => c.id === cat)) throw new Error('Pick a category.');
      for (const t of s.tx) if (fits(text, t.desc, s.names)) { delete t.cat; delete s.learned[merchant(t.desc)]; delete s.learned[oldMerchant(t.desc)]; }
      s.rules = [...(s.rules || []).filter((r) => norm(r.text) !== norm(text)), { id: uid(), text, ...(skip ? { skip: true } : { cat }) }];
    },
    removeRule(s, { id }) { s.rules = (s.rules || []).filter((r) => r.id !== id); },
    addCat(s, { name }) { name = catLabel(s, name); const id = 'own:' + uid(); ((s.cats ||= {}).own ||= []).push({ id, name }); return { id }; },
    renameCat(s, { id, name }) {
      const own = s.cats?.own?.find((c) => c.id === id);
      if (own) own.name = catLabel(s, name, id);
      else if (CATEGORIES.includes(id)) { const names = ((s.cats ||= {}).names ||= {}); if (!String(name || '').trim() || name.trim() === id) delete names[id]; else names[id] = catLabel(s, name, id); }
    },
    hideCat(s, { id, on }) { const c = categories(s.cats).find((x) => x.id === id); if (!c || c.fixed) return; const hide = ((s.cats ||= {}).hide ||= {}); if (on) hide[id] = true; else delete hide[id]; },
    // Its payments go back to being sorted automatically.
    removeCat(s, { id }) {
      if (!s.cats?.own?.some((c) => c.id === id)) return;
      s.cats.own = s.cats.own.filter((c) => c.id !== id); delete s.cats.hide?.[id]; delete s.icons?.cats?.[id];
      for (const k in s.learned) if (s.learned[k] === id) delete s.learned[k];
      for (const t of s.tx) if (t.cat === id) delete t.cat;
      delete s.budgets[id]; delete s.budgetNo?.[id]; delete s.rolls?.[id]; if (s.limit) s.limit.cats = s.limit.cats.filter((c) => c !== id);
      for (const k in s.split) { s.split[k] = s.split[k].filter((p) => p.cat !== id); if (!s.split[k].length) delete s.split[k]; }
      for (const x of s.cash?.log || []) if (x.cat === id) x.cat = 'Other';
      for (const k of ['rules', 'challenges', 'guesses', 'bosses']) if (s[k]) s[k] = s[k].filter((x) => x.cat !== id);
    },
    // `budget` is only for ones with dates. Leaving it out keeps what was there.
    saveTag(s, { id, name, from, to, budget }) {
      name = String(name || '').trim().slice(0, 40);
      if (!name) throw new Error('Give the tag a name.');
      if ((s.tags ||= []).some((t) => t.id !== id && norm(t.name) === norm(name))) throw new Error(`You already have a tag called ${name}.`);
      if ((from || to) && !(DAY.test(from || '') && DAY.test(to || '') && from <= to)) throw new Error('Add both dates, with the first one earlier.');
      const i = s.tags.findIndex((x) => x.id === id), money = budget === undefined ? s.tags[i]?.budget : budget;
      if (budget && !positive(budget)) throw new Error('Check the budget.');
      const t = { id: id || uid(), name, from: from || null, to: to || null, ...(from && positive(money) && { budget: money }) };
      if (i < 0) s.tags.push(t); else s.tags[i] = t;
      return { id: t.id };
    },
    removeTag(s, { id }) { if (s.tripPlans) delete s.tripPlans[id]; s.tags = (s.tags || []).filter((t) => t.id !== id); for (const k in s.tagged) untag(s, k, id); },
    tagTx(s, { tag, ids, on }) {
      if (!(s.tags || []).some((t) => t.id === tag)) throw new Error('That tag is gone. Pick another.');
      const real = new Set(s.tx.map((t) => t.id)), all = (s.tagged ||= {});
      for (const id of ids) if (!on) untag(s, id, tag); else if (real.has(id) && !all[id]?.includes(tag)) (all[id] ||= []).push(tag);
    },
    // One change to many payments, so one Undo takes it all back. A category goes by name, the same as changing one.
    // `moved` are the ones counting as transfers now, which stop being transfers when they get a category.
    editMany(s, { ids, cat, moved = [], tag, note }) {
      const pick = new Set(ids), list = s.tx.filter((t) => pick.has(t.id));
      if (!list.length) throw new Error('Tick some payments first.');
      if (cat && cat !== 'Transfer' && !categories(s.cats).some((c) => c.id === cat)) throw new Error('Pick a category.');
      const off = new Set(moved);
      if (cat === 'Transfer') for (const t of list) t.transfer = true;
      else if (cat) for (const t of list) { if (off.has(t.id)) t.transfer = false; ops.setCategory(s, { id: t.id, cat }); }
      if (tag) ops.tagTx(s, { tag, ids: list.map((t) => t.id), on: true });
      if (note != null && String(note).trim()) for (const t of list) ops.setNote(s, { id: t.id, text: note });
      return { count: list.length };
    },
    // ---- notes, splitting a payment up, and cash ----
    setNote(s, { id, text }) {
      text = String(text || '').trim().replace(/\s+/g, ' ').slice(0, 200);
      if (text && s.tx.some((t) => t.id === id)) (s.notes ||= {})[id] = text; else delete s.notes?.[id];
    },
    // What parts of a payment were for. The rest stays in its own category. No parts puts it back to one piece.
    splitTx(s, { id, parts }) {
      const t = s.tx.find((x) => x.id === id && x.amount < 0);
      if (!t) throw new Error('That payment is gone.');
      if (!parts?.length) { delete s.split?.[id]; return; }
      if (parts.some((p) => !positive(p?.amount) || !canSpendOn(s, p.cat))) throw new Error('Give each part a category and an amount.');
      if (!okParts(s, t, parts)) throw new Error('The parts add up to more than the payment.');
      (s.split ||= {})[id] = parts.map((p) => ({ cat: p.cat, amount: p.amount }));
    },
    startCash(s, { amount, from }, now = today()) {
      if (!Number.isInteger(amount) || amount < 0) throw new Error('Type how much cash you have, or 0.');
      if (from != null && (!DAY.test(from) || from > now)) throw new Error('Pick today or an earlier day.');
      s.cash = { log: [], got: [], ...s.cash, from: from || now, start: amount };
    },
    spendCash(s, { id, amount, cat, what, date }, now = today()) {
      if (!s.cash) throw new Error('Start your cash pot first.');
      if (!positive(amount) || !canSpendOn(s, cat)) throw new Error('Add an amount and a category.');
      if (!DAY.test(date || '') || date > now) throw new Error('Pick today or an earlier day.');
      if (date < s.cash.from) throw new Error('That is before your cash pot started.');
      s.cash.log = [...s.cash.log.filter((x) => x.id !== id), { id: id || uid(), date, amount, cat, what: String(what || '').trim().slice(0, 60) }];
    },
    getCash(s, { amount, who, date }, now = today()) {
      if (!s.cash) throw new Error('Start your cash pot first.');
      if (!positive(amount)) throw new Error('Add how much you were given.');
      if (!DAY.test(date || '') || date > now || date < s.cash.from) throw new Error('Pick a day since your cash pot started.');
      s.cash.got.push({ id: uid(), date, amount, who: String(who || '').trim().slice(0, 60) });
    },
    removeCash(s, { id }) { if (s.cash) for (const k of ['log', 'got']) s.cash[k] = s.cash[k].filter((x) => x.id !== id); },
    // Every withdrawal goes back to counting as Cash.
    endCash(s) { delete s.cash; },
    setLook(s, { mode, accent, icons, ...more }) { const l = { mode: mode || s.look?.mode || 'auto', accent: accent || s.look?.accent || 'yellow', icons: icons || s.look?.icons || 'emoji', ...extraLook({ ...s.look, ...more }) }; if (okLook(l)) s.look = l; },
    // Your own emoji for a category, or for a shop by its name's key. Without one it goes back to normal.
    setIcon(s, { cat, shop, icon }) {
      if (icon && !okEmoji(icon)) throw new Error('Pick or type one emoji.');
      if (cat ? !categories(s.cats).some((c) => c.id === cat) : !(typeof shop === 'string' && shop)) return;
      const to = ((s.icons ||= {})[cat ? 'cats' : 'shops'] ||= {}); if (icon) to[cat || shop] = icon; else delete to[cat || shop];
    },
    // ---- ISAs, round-ups and the wish list ----
    // No type means it isn't an ISA. `extra` is what you paid in this tax year that hasn't been read; null clears it.
    setIsa(s, { id, type, flex, extra, year }) {
      const a = s.accounts[id];
      if (!a) return;
      if (type !== undefined) { a.isa = ISAS.includes(type); if (a.isa) a.isaType = type; else delete a.isaType; }
      if (flex !== undefined) { if (flex) a.flex = true; else delete a.flex; }
      if (extra !== undefined) { if (extra == null) delete a.isaExtra; else if (Number.isInteger(extra) && extra >= 0 && Number.isInteger(year)) a.isaExtra = { year, amount: extra }; else throw new Error('Type the amount you paid in, or 0.'); }
    },
    // Changing the step starts from this week, so weeks you've already moved stay as they were.
    setRoundUp(s, { to }, now = today()) {
      if (!STEP.includes(to)) throw new Error('Pick £1 or £5.');
      const r = (s.roundup ||= { steps: [], moved: {} }), from = monday(now);
      r.steps = [...r.steps.filter((x) => x.from < from), { from, to }];
    },
    movedRoundUp(s, { weeks }) { if (s.roundup) for (const [w, n] of Object.entries(weeks || {})) if (DAY.test(w) && positive(n)) s.roundup.moved[w] = (s.roundup.moved[w] || 0) + n; },
    endRoundUp(s) { delete s.roundup; },
    saveWish(s, { id, name, price, link }, now = today()) {
      name = String(name || '').trim().slice(0, 80); link = String(link || '').trim();
      if (!name || !positive(price)) throw new Error('Add a name and a price.');
      if (link && !safeLink(link)) throw new Error('The link has to start with https://');
      const w = (s.wishes ||= []).find((x) => x.id === id), v = { name, price, link: link ? safeLink(link) : null };
      if (w) Object.assign(w, v); else s.wishes.push({ id: uid(), ...v, added: now });
    },
    // Up is -1 and down is 1, past the next one still wanted.
    moveWish(s, { id, by }) {
      const l = s.wishes || [], i = l.findIndex((w) => w.id === id), step = by < 0 ? -1 : 1;
      let j = i + step; while (l[j]?.bought) j += step;
      if (i >= 0 && l[j]) [l[i], l[j]] = [l[j], l[i]];
    },
    removeWish(s, { id }) { s.wishes = (s.wishes || []).filter((w) => w.id !== id); },
    boughtWish(s, { id, tx }, now = today()) {
      const w = (s.wishes || []).find((x) => x.id === id), t = tx && s.tx.find((x) => x.id === tx && x.amount < 0);
      if (!w) return;
      if (tx && !t) throw new Error('That payment is gone. Pick another.');
      w.bought = { on: t ? t.date : now, tx: t ? t.id : null, paid: t ? -t.amount : w.price };
    },
    unbuyWish(s, { id }) { const w = (s.wishes || []).find((x) => x.id === id); if (w) delete w.bought; },
    // ---- hours of work, streaks and reminders ----
    // What an hour of work pays you after tax. Nothing switches it off.
    setTerm(s, { date }) { if (!date) { delete s.term; return; } if (!DAY.test(date)) throw new Error('Pick a date.'); s.term = date; },
    setHourly(s, { amount }) { if (positive(amount)) s.hourly = amount; else delete s.hourly; },
    setStreak(s, { goal }) { if (positive(goal) && goal <= 365) s.streakGoal = goal; else delete s.streakGoal; },
    // How many days before you're told a bank is out of date. 0 is never.
    setStale(s, { bank, days }) { if (typeof bank === 'string' && bank && Number.isInteger(days) && days >= 0 && days <= 90) (s.stale ||= {})[bank] = days; },
    // ---- invoices and low balances ----
    // `lines` come from one made here, and the amount is always what they add up to.
    saveInvoice(s, { id, who, number, amount, sent, due, lines, address, supplied, note }) {
      who = String(who || '').trim().slice(0, 80); number = String(number || '').trim().slice(0, 30);
      const old = (s.invoices || []).find((x) => x.id === id), full = lines ? okLines(lines) : old?.lines; if (lines && !full) throw new Error('Check the amounts on each line.');
      if (full) amount = full.reduce((n, l) => n + root.BGWork.lineTotal(l), 0);
      if (!who || !positive(amount)) throw new Error('Add who it is for and the amount.');
      if (!DAY.test(sent || '') || !DAY.test(due || '') || due < sent) throw new Error('Add the day you sent it and a later day it is due.');
      if (number && (s.invoices || []).some((i) => i.id !== id && norm(i.number || '') === norm(number))) throw new Error(`You already have an invoice ${number}.`);
      const i = (s.invoices ||= []).find((x) => x.id === id), v = { who, number, amount, sent, due, ...(lines && { lines: full, address: text(address, 300), supplied: DAY.test(supplied || '') ? supplied : null, note: text(note, 300) }) };
      if (i) { Object.assign(i, v); return { id }; } const to = uid(); s.invoices.push({ id: to, ...v }); return { id: to };
    },
    // `got` is the payment that was it, `no` one that wasn't, and `on` a day it was paid some other way.
    answerInvoice(s, { id, got, no, on }) {
      const i = (s.invoices || []).find((x) => x.id === id), t = got && s.tx.find((x) => x.id === got && x.amount > 0);
      if (!i) return;
      if (got && !t) throw new Error('That payment is gone. Pick another.');
      if (t) i.paid = { tx: t.id, on: t.date }; else if (DAY.test(on || '')) i.paid = { tx: null, on };
      else { delete i.paid; if (no && !i.no?.includes(no)) (i.no ||= []).push(no); }
    },
    // Your own details for the top of an invoice. Everything is optional.
    setMe(s, me) { const v = Object.fromEntries(Object.entries(MINE).map(([k, n]) => [k, text(me[k], n)]).filter(([, x]) => x)); if (Object.keys(v).length) s.me = v; else delete s.me; },
    // ---- payslip, travel and meters ----
    setPayslip(s, { salary, code, freq, pension, loans, letter, payer, start = null }) {
      if (start && !okStart(start)) throw new Error('Check the day of your first payday, and that the tax so far is less than the pay.');
      const v = okPay({ salary, code, freq, pension, loans, letter, payer, start, paid: s.payslip?.paid }); if (!positive(salary)) throw new Error('Type your yearly pay before tax, like 24000.');
      if (!root.BGWork.taxCode(code)) throw new Error("That isn't a tax code I know. Copy it from your payslip, like 1257L."); if (!v) throw new Error('Check the pension amount.'); s.payslip = v;
    },
    clearPayslip(s) { delete s.payslip; },
    // One for each pay period, so typing it again replaces it.
    setPayday(s, { on, gross, basic }) {
      const p = s.payslip, K = root.BGWork; if (!p) throw new Error('Fill in your usual pay first.');
      if (!okPaid({ on, gross })) throw new Error('Add the day and the pay before tax.'); if (!K.PAY[root.BGPlans.taxYear(on)]) throw new Error('There are no tax figures for that year.');
      s.payslip = okPay({ ...p, paid: [...K.without(p, on).paid, { on, gross, basic: !!basic }] });
    },
    removePayday(s, { on }) { if (s.payslip) s.payslip.paid = (s.payslip.paid || []).filter((x) => x.on !== on); },
    saveTrip(s, t) {
      const v = okTrip({ ...t, where: text(t.where, 80) }); if (!v) throw new Error(!text(t.where, 80) ? 'Say where you went.' : t.kind === 'own' && t.by === 'bike' ? "There's no set rate for cycling for your own work." : 'Add the day and how many miles.');
      const x = (s.trips ||= []).find((y) => y.id === t.id); if (x) s.trips[s.trips.indexOf(x)] = { id: x.id, ...v }; else s.trips.push({ id: uid(), ...v });
    },
    removeTrip(s, { id }) { s.trips = (s.trips || []).filter((t) => t.id !== id); },
    // `rate` is added to the ones before it, so shifts already worked keep the pay they had.
    saveJob(s, { id, rate, ...j }) {
      const old = (s.jobs || []).find((x) => x.id === id), one = okRate(rate); if (!one) throw new Error('Type what an hour pays, like 12.71, and the day it started.');
      const v = okJob({ ...j, rates: [...(old?.rates || []).filter((r) => r.from !== one.from), one] }); if (!v) throw new Error(!text(j.name, 40) ? 'Give the job a name.' : j.hours === 'fixed' && !(j.days > 0 && j.days <= 7) ? 'Say how many days a week you work.' : 'Check the last day of a pay period and the day it is paid.');
      if (!old && (s.jobs || []).length >= 12) throw new Error('You can keep 12 jobs. Remove one first.');
      return put(s, 'jobs', id, v);
    },
    removeRate(s, { id, from }) { const j = (s.jobs || []).find((x) => x.id === id); if (!j || j.rates.length < 2) throw new Error('A job needs at least one rate.'); j.rates = j.rates.filter((r) => r.from !== from); },
    removeJob(s, { id }) { for (const k of ['shifts', 'leave']) s[k] = (s[k] || []).filter((x) => x.job !== id); s.jobs = (s.jobs || []).filter((x) => x.id !== id); },
    saveShift(s, { id, ...x }) {
      const v = okShift(x); if (!v) throw new Error('Check the day and the times.'); if (!(s.jobs || []).some((j) => j.id === v.job)) throw new Error('Add the job first.');
      const len = (+v.end.slice(0, 2) * 60 + +v.end.slice(3) - +v.start.slice(0, 2) * 60 - +v.start.slice(3) + 1440) % 1440; if (v.break >= len) throw new Error('The break is longer than the shift.');
      if ((s.shifts || []).some((y) => y.id !== id && y.job === v.job && y.on === v.on && y.start === v.start)) throw new Error('That shift is already there.');
      return put(s, 'shifts', id, v);
    },
    removeShift(s, { id }) { s.shifts = (s.shifts || []).filter((x) => x.id !== id); },
    // Copies the week before `week`, a Monday, leaving out any already there.
    repeatWeek(s, { week }) {
      const from = root.BG.addDays(week, -7), had = new Set((s.shifts || []).map((x) => `${x.job}|${x.on}|${x.start}`)); let added = 0;
      for (const x of (s.shifts || []).filter((y) => y.on >= from && y.on < week)) { const on = root.BG.addDays(x.on, 7); if (had.has(`${x.job}|${on}|${x.start}`)) continue; s.shifts.push({ ...x, id: uid(), on }); added++; }
      if (!added) throw new Error('Nothing to copy from the week before.'); return { added };
    },
    saveLeave(s, { id, ...x }) { const v = okLeave(x); if (!v || !(s.jobs || []).some((j) => j.id === v.job)) throw new Error('Add the day and how much you took off.'); return put(s, 'leave', id, v); },
    removeLeave(s, { id }) { s.leave = (s.leave || []).filter((x) => x.id !== id); },
    saveTracker(s, { id, ...t }) {
      const old = (s.trackers || []).find((x) => x.id === id), v = okTracker({ ...t, off: t.off || old?.off }); if (!v) throw new Error(!text(t.key, 80) ? 'Pick who pays you.' : 'Check the first day and the last day.');
      if (!old && (s.trackers || []).length >= 12) throw new Error('You can keep 12 of these. Remove one first.'); return put(s, 'trackers', id, v);
    },
    trackerOff(s, { id, from, to, name }) { const t = (s.trackers || []).find((x) => x.id === id); if (!t) return; if (!okOff({ from, to })) throw new Error('Check the first and last day off.'); t.off = okTracker({ ...t, off: [...t.off, { from, to, name }] }).off; },
    trackerOn(s, { id, from, to }) { const t = (s.trackers || []).find((x) => x.id === id); if (t) t.off = t.off.filter((x) => x.from !== from || x.to !== to); },
    removeTracker(s, { id }) { s.trackers = (s.trackers || []).filter((x) => x.id !== id); },
    saveWhatIf(s, { id, ...p }) { const v = okIf(p); if (!v) throw new Error(!text(p.name, 40) ? 'Give the plan a name.' : 'Check each amount and date.'); if (!(s.whatifs || []).some((x) => x.id === id) && (s.whatifs || []).length >= 12) throw new Error('You can keep 12 plans. Remove one first.'); return put(s, 'whatifs', id, v); },
    removeWhatIf(s, { id }) { s.whatifs = (s.whatifs || []).filter((x) => x.id !== id); },
    setFirstHome(s, h) { const v = okHome(h); if (!v) throw new Error('Type the deposit you want, like 20000.'); s.firstHome = v; },
    clearFirstHome(s) { delete s.firstHome; },
    // A contract made from a yearly bill only points at it, so the bill is still counted once, by the yearly bill.
    saveContract(s, { id, ...c }) { const v = okContract(c); if (!v) throw new Error(!text(c.name, 60) ? 'Give it a name.' : 'Add the day it ends.'); if (v.yearly && !(s.yearly || []).some((y) => y.id === v.yearly)) v.yearly = null; return put(s, 'contracts', id, v); },
    removeContract(s, { id }) { s.contracts = (s.contracts || []).filter((x) => x.id !== id); },
    setCompare(s, { jobs }) { const l = (Array.isArray(jobs) ? jobs : []).map(okOffer); if (l.length !== 2 || l.some((x) => !x)) throw new Error('Fill in the pay, hours and days for both jobs.'); s.compare = l; },
    saveMeter(s, { id, name, fuel, unit, cv, dd }) {
      const x = (s.meters ||= []).find((m) => m.id === id), v = okMeter({ name: text(name, 40) || (fuel === 'gas' ? 'Gas' : 'Electricity'), fuel, unit, cv, dd, readings: x?.readings || [], prices: x?.prices || [] }); if (!v) throw new Error('Check the calorific value. It is on your bill, usually 38 to 41.');
      if (x) Object.assign(x, v); else { const to = uid(); s.meters.push({ id: to, ...v }); return { id: to }; }
    },
    removeMeter(s, { id }) { s.meters = (s.meters || []).filter((m) => m.id !== id); },
    // `fresh` is the first reading on a new meter, or one that has gone past all the nines.
    addReading(s, { id, on, value, fresh }, now = today()) {
      const m = s.meters?.find((x) => x.id === id); if (!m) return;
      if (!DAY.test(on || '') || on > now) throw new Error('Pick the day you read it, not one to come.'); if (!(value >= 0 && value < 1e7)) throw new Error('Type the number on the meter.');
      const rest = m.readings.filter((r) => r.on !== on).sort((a, b) => (a.on < b.on ? -1 : 1)), was = rest.findLast((r) => r.on < on), next = rest.find((r) => r.on > on);
      if (was && value < was.value && !fresh) throw new Error(`That's lower than ${was.value} on ${was.on.split('-').reverse().join('/')}. If you have a new meter, tick New meter.`); if (next && !next.fresh && value > next.value) throw new Error(`That's higher than the reading after it, ${next.value}.`);
      m.readings = [...rest, { on, value, ...(fresh && was && { fresh: true }) }].sort((a, b) => (a.on < b.on ? -1 : 1));
    },
    removeReading(s, { id, on }) { const m = s.meters?.find((x) => x.id === id); if (!m) return; const l = m.readings, k = l.findIndex((r) => r.on === on); if (k < 0) return; if (l[k + 1] && (l[k].fresh || (l[k - 1] && l[k + 1].value < l[k - 1].value))) l[k + 1].fresh = true; l.splice(k, 1); if (l[0]) delete l[0].fresh; },
    // Both in pence. A price counts from its date, so an old bill never changes.
    savePrice(s, { id, from, unit, standing }) {
      const m = s.meters?.find((x) => x.id === id); if (!m) return;
      if (!DAY.test(from || '')) throw new Error('Pick the day the price started.'); if (!okPrice({ from, unit, standing })) throw new Error('Type both prices in pence, like 24.5 and 55.');
      m.prices = [...m.prices.filter((p) => p.from !== from), { from, unit, standing }].sort((a, b) => (a.from < b.from ? -1 : 1));
    },
    removePrice(s, { id, from }) { const m = s.meters?.find((x) => x.id === id); if (m) m.prices = m.prices.filter((p) => p.from !== from); },
    removeInvoice(s, { id }) { s.invoices = (s.invoices || []).filter((i) => i.id !== id); },
    // Warn when an everyday account is heading under this much within so many days.
    setLow(s, { under, days }) { if (!(Number.isInteger(under) && under >= 0) || !(Number.isInteger(days) && days >= 1 && days <= 14)) throw new Error('Type an amount, or 0, and pick how many days.'); s.low = { under, days }; },
    // ---- payday, pots, money you owe and big costs ----
    // Your own lines on the payday checklist. With an account, it ticks itself off once that much has gone in.
    saveShare(s, { id, name, amount, to }) {
      name = String(name || '').trim().slice(0, 60);
      if (!name || !positive(amount)) throw new Error('Add what it is for and an amount.');
      const x = (s.share ||= []).find((y) => y.id === id), v = { name, amount, to: s.accounts[to] ? to : null };
      if (x) Object.assign(x, v); else s.share.push({ id: uid(), ...v });
    },
    removeShare(s, { id }) { s.share = (s.share || []).filter((x) => x.id !== id); },
    savePot(s, { id, acc, name, amount, target }) {
      name = String(name || '').trim().slice(0, 40);
      const p = (s.pots ||= []).find((x) => x.id === id); acc = p?.acc || acc;
      if (!s.accounts[acc]) throw new Error('Pick an account.');
      if (!name || !Number.isInteger(amount) || amount < 0) throw new Error('Add a name and an amount.');
      const others = s.pots.reduce((n, x) => n + (x.acc === acc && x !== p ? x.amount : 0), 0);
      if (amount > (p?.amount || 0) && others + amount > (s.accounts[acc].balance || 0)) throw new Error("There isn't that much left in the account.");
      const v = { name, amount, target: positive(target) ? target : null };
      if (p) Object.assign(p, v); else s.pots.push({ id: uid(), acc, ...v });
    },
    removePot(s, { id }) { s.pots = (s.pots || []).filter((p) => p.id !== id); if (s.costsFrom === `pot:${id}`) delete s.costsFrom; },
    saveLoan(s, { id, name, who, left, pay, every, next, rate }, now = today()) {
      name = String(name || '').trim().slice(0, 60); who = String(who || '').trim().slice(0, 60) || name;
      if (!name || !positive(left) || !positive(pay)) throw new Error('Add what it is, how much is left and what each payment is.');
      if (!LOAN_EVERY.includes(every) || !DAY.test(next || '')) throw new Error('Add how often you pay and the next date.');
      if (rate && !(rate > 0 && rate < 200)) throw new Error('Check the interest rate.');
      const l = (s.loans ||= []).find((x) => x.id === id), v = { name, who, left, pay, every, next, rate: rate || null, from: now, paid: [] };
      // Changing one starts it again from what you say is left today.
      if (l) Object.assign(l, v); else s.loans.push({ id: uid(), ...v });
    },
    payLoan(s, { id, amount, on }, now = today()) {
      const l = (s.loans || []).find((x) => x.id === id);
      if (!l) return;
      if (!positive(amount) || !DAY.test(on || '') || on > now || on < l.from) throw new Error('Add an amount, and a day since you added this.');
      (l.paid ||= []).push({ id: uid(), on, amount });
    },
    // A payment that wasn't for this after all.
    notLoan(s, { id, tx }) { const l = (s.loans || []).find((x) => x.id === id); if (!l) return; if (l.paid?.some((p) => p.id === tx)) l.paid = l.paid.filter((p) => p.id !== tx); else (l.no ||= []).push(tx); },
    removeLoan(s, { id }) { s.loans = (s.loans || []).filter((l) => l.id !== id); },
    saveCost(s, { id, name, amount, date, yearly }) {
      name = String(name || '').trim().slice(0, 60);
      if (!name || !positive(amount) || !DAY.test(date || '')) throw new Error('Add a name, an amount and a date.');
      const c = (s.costs ||= []).find((x) => x.id === id), v = { name, amount, date, yearly: !!yearly };
      if (c) Object.assign(c, v); else s.costs.push({ id: uid(), ...v });
    },
    removeCost(s, { id }) { s.costs = (s.costs || []).filter((c) => c.id !== id); for (const e of s.gifts || []) if (e.cost === id) e.cost = null; },
    // ---- savings challenges ----
    // Nothing is moved: this only keeps which squares are ticked. Linking an account notes its balance, to see if it keeps up.
    saveSaveUp(s, { id, kind, name, start, back, target, squares, acc }, now = today()) {
      const x = (s.saveUps ||= []).find((c) => c.id === id), K = root.BGKeep, a = s.accounts[acc], v = okSaveUp({ ...(x || { kind, start: start || now, back, target, squares, done: {} }), name: text(name, 40) || K.SAVE_UPS[x?.kind || kind]?.name, acc: null, from: null });
      if (!v) throw new Error(kind === 'chart' ? 'Add a total and between 5 and 400 squares, worth at least 1p each.' : 'Pick a challenge and the day it starts.');
      if (a) { v.acc = acc; v.from = x?.acc === acc ? x.from : { on: now, balance: a.balance || 0, had: K.saveUp({ ...v, id: '-' }, [], now).saved }; }
      if (x) Object.assign(x, v); else { const to = uid(); s.saveUps.push({ id: to, ...v }); return { id: to }; }
    },
    removeSaveUp(s, { id }) { s.saveUps = (s.saveUps || []).filter((c) => c.id !== id); },
    tickSquares(s, { id, list, on }, now = today()) {
      const c = s.saveUps?.find((x) => x.id === id); if (!c || !Array.isArray(list)) return;
      const n = root.BGKeep.SAVE_UPS[c.kind].squares || c.squares;
      for (const i of list) if (Number.isInteger(i) && i >= 0 && i < n) { if (on) c.done[i] ||= now; else delete c.done[i]; }
    },
    // ---- gifts ----
    saveEvent(s, { id, name, date, cost }) {
      name = text(name, 40); if (!name || !DAY.test(date || '')) throw new Error('Add what it is for and the day.');
      const v = { name, date, cost: s.costs?.some((c) => c.id === cost) ? cost : null }, x = (s.gifts ||= []).find((e) => e.id === id);
      if (x) { Object.assign(x, v); return { id }; } const to = uid(); s.gifts.push({ id: to, ...v, people: [] }); return { id: to };
    },
    removeEvent(s, { id }) { s.gifts = (s.gifts || []).filter((e) => e.id !== id); },
    // The same people and budgets a year later, with nothing bought. The old one stays to look back on.
    againEvent(s, { id }, now = today()) {
      const e = s.gifts?.find((x) => x.id === id); if (!e) return; let date = e.date; while (date <= now || date === e.date) date = date.slice(5) === '02-29' ? `${+date.slice(0, 4) + 1}-02-28` : +date.slice(0, 4) + 1 + date.slice(4);
      const to = uid(); s.gifts.push({ id: to, name: e.name, date, cost: e.cost, people: e.people.map((p) => ({ id: uid(), name: p.name, budget: p.budget, items: [] })) }); return { id: to };
    },
    savePerson(s, { event, id, name, budget }) {
      const e = s.gifts?.find((x) => x.id === event), v = okPerson({ id: id || uid(), name, budget }); if (!e) return; if (!v) throw new Error('Add a name and a budget, such as 30.');
      const p = e.people.find((x) => x.id === id); if (p) { p.name = v.name; p.budget = v.budget; } else e.people.push(v);
    },
    removePerson(s, { event, id }) { const e = s.gifts?.find((x) => x.id === event); if (e) e.people = e.people.filter((p) => p.id !== id); },
    // `tx` is the payment it was bought with. Its amount is used when you haven't typed one.
    saveGift(s, { event, person, id, what, amount, bought, tx }) {
      const p = s.gifts?.find((x) => x.id === event)?.people.find((x) => x.id === person), t = bought && tx ? s.tx.find((x) => x.id === tx) : null; if (!p) return;
      const v = okGift({ id: id || uid(), what, amount: amount ?? (t ? Math.abs(t.amount) : null), bought, tx: t?.id }); if (!v) throw new Error('Say what the gift is.'); if (v.bought && !v.amount) throw new Error('Add what it cost, or pick the payment.');
      const x = p.items.find((y) => y.id === id); if (x) Object.assign(x, v); else p.items.push(v);
    },
    removeGift(s, { event, person, id }) { const p = s.gifts?.find((x) => x.id === event)?.people.find((x) => x.id === person); if (p) p.items = p.items.filter((x) => x.id !== id); },
    // ---- monthly check-in ----
    // Finishes it, and starts the one thing you picked, so a single undo takes back both.
    finishCheck(s, { month, pick }, now = today()) {
      if (month !== root.BGKeep.checkMonth(now)) throw new Error('A new month has started. Refresh the page.');
      const p = pick ? okPick(pick) : null; if (pick && !p) throw new Error('Type an amount like 200.');
      if (p?.cat && !canSpendOn(s, p.cat)) throw new Error('Pick a category.');
      if (p?.type === 'budget') ops.setBudget(s, { cat: p.cat, amount: p.amount }, now); else if (p) ops.addChallenge(s, { type: p.type, cat: p.cat, target: p.amount, from: now, to: root.BG.addDays(now, 29) });
      (s.checkins ||= {})[month] = { on: now, pick: p };
    },
    // Where the money for them is kept: 'acc:' or 'pot:' and its id.
    setCostsFrom(s, { from }) { const [k, id] = String(from || '').split(/:(.*)/s); if ((k === 'acc' && s.accounts[id]) || (k === 'pot' && s.pots?.some((p) => p.id === id))) s.costsFrom = from; else delete s.costsFrom; },
    // ---- receipts, the pet and the quiz ----
    // The photo itself is kept apart from everything else, under the same id, so it isn't copied with every change.
    saveReceipt(s, { id, name, tx, on, amount, back, cover, photo }) {
      name = String(name || '').trim().slice(0, 80);
      const t = tx && s.tx.find((x) => x.id === tx);
      if (!name || !DAY.test(on || '')) throw new Error('Add what it is and the day you bought it.');
      for (const d of [back, cover]) if (d && (!DAY.test(d) || d < on)) throw new Error('The last day to return it and the end of the warranty come after you bought it.');
      const r = (s.receipts ||= []).find((x) => x.id === id), v = { name, tx: t ? t.id : null, on, amount: positive(amount) ? amount : t ? Math.abs(t.amount) : null, back: back || null, cover: cover || null };
      if (r) { Object.assign(r, v); if (photo !== undefined) r.photo = !!photo; return { id: r.id }; }
      const n = { id: uid(), ...v, photo: !!photo }; s.receipts.push(n); return { id: n.id };
    },
    removeReceipt(s, { id }) { s.receipts = (s.receipts || []).filter((r) => r.id !== id); },
    setPet(s, { name, kind }) { name = String(name ?? s.pet?.name ?? '').trim().slice(0, 20); s.pet = { ...s.pet, name, kind: PETS.includes(kind) ? kind : s.pet?.kind || 'cat' }; },
    // Clothes it has earned stay, even if what earned them goes. One thing in each place.
    ownOutfits(s, { list = [] }) { const all = root.BGKeep.OUTFITS, own = new Set([...(s.pet?.owned || []), ...list]); s.pet = { name: '', kind: 'cat', ...s.pet, owned: all.filter((x) => own.has(x.id)).map((x) => x.id) }; },
    dressPet(s, { spot, id }) { const x = root.BGKeep.OUTFITS.find((y) => y.id === id && y.spot === spot); if (!['hat', 'eyes', 'neck'].includes(spot) || (id && !(x && s.pet?.owned?.includes(id)))) return; s.pet = { name: '', kind: 'cat', ...s.pet, wear: { ...s.pet?.wear, [spot]: id || null } }; },
    saveQuiz(s, { right }) { if (!Number.isInteger(right) || right < 0 || right > 5) return; const q = (s.quiz ||= { played: 0, best: 0, right: 0 }); q.played++; q.right += right; q.best = Math.max(q.best, right); },
    // ---- home screen and safety net ----
    // The cards on Home, in order. The website knows what each one is.
    setHome(s, { cards }) {
      if (!Array.isArray(cards) || cards.length > 60 || cards.some((c) => typeof c?.id !== 'string' || !c.id || c.id.length > 60)) throw new Error("That layout didn't work.");
      const seen = new Set(); s.home = cards.filter((c) => !seen.has(c.id) && seen.add(c.id)).map((c) => ({ id: c.id, ...(c.wide && { wide: true }) }));
    },
    resetHome(s) { delete s.home; },
    // Your own order for the menu, and the pages kept at the top.
    setMenu(s, m) { const v = okMenu(m); if (!v) throw new Error("That order didn't work."); s.menu = v; },
    resetMenu(s) { delete s.menu; },
    setNet(s, { target, id, on, keep }) {
      const net = (s.net ||= {});
      if (target != null) { if (!(Number.isInteger(target) && target >= 1 && target <= 24)) throw new Error('Pick between 1 and 24 months.'); net.target = target; }
      if (id && s.accounts[id]) (net.count ||= {})[id] = !!on;
      // Income that would carry on, for Cushion.
      if (keep && (s.incomes || []).some((x) => x.id === keep)) { net.keep ||= {}; if (on) net.keep[keep] = true; else delete net.keep[keep]; }
    },
    // ---- things to keep an eye on ----
    // Something you've looked at and don't need telling about again.
    markFine(s, { id }) { (s.fine ||= {})[id] = true; },
    addRefund(s, { tx, amount, by }) {
      const t = s.tx.find((x) => x.id === tx && x.amount < 0);
      if (!t) throw new Error('Pick the payment you sent back.');
      if (!(Number.isInteger(amount) && amount > 0 && amount <= -t.amount)) throw new Error('The refund has to be more than nothing and no more than you paid.');
      if (!DAY.test(by) || by < t.date) throw new Error('Pick a day after you paid.');
      s.refunds = [...(s.refunds || []).filter((r) => r.tx !== tx), { id: uid(), tx, amount, by }];
    },
    // `got` is the payment that was it, `no` one that wasn't.
    answerRefund(s, { id, got, no }) { const r = (s.refunds || []).find((x) => x.id === id); if (!r) return; if (got) r.got = got; if (no) (r.no ||= []).push(no); },
    removeRefund(s, { id }) { s.refunds = (s.refunds || []).filter((r) => r.id !== id); },
    addTrial(s, { name, ends, amount }) {
      name = String(name || '').trim().slice(0, 60);
      if (!name || !DAY.test(ends || '') || !(Number.isInteger(amount) && amount > 0)) throw new Error('Add a name, the day it ends and what it will cost.');
      (s.trials ||= []).push({ id: uid(), name, ends, amount });
    },
    removeTrial(s, { id }) { s.trials = (s.trials || []).filter((t) => t.id !== id); },
    // Stops counting something you've cancelled, bill included, and keeps watch for it charging again.
    cancelSub(s, { key, name, amount }, now = today()) {
      if (!key) return;
      (s.cancelled ||= {})[key] = { name: String(name || key), amount: Number.isInteger(amount) ? amount : null, on: now };
      const had = s.bills.length; s.bills = s.bills.filter((b) => b.key !== key && merchant(b.name) !== key);
      return { bills: had - s.bills.length };
    },
    uncancelSub(s, { key }) { delete s.cancelled?.[key]; },
    saveYearly(s, { id, name, amount, date, key }) {
      name = String(name || '').trim().slice(0, 60);
      if (!name || !(Number.isInteger(amount) && amount > 0) || !DAY.test(date || '')) throw new Error('Add a name, an amount and the day it is due.');
      s.yearly = [...(s.yearly || []).filter((y) => y.id !== id && !(key && y.key === key)), { id: id || uid(), name, amount, date, key: key || null }];
    },
    removeYearly(s, { id }) { const y = (s.yearly || []).find((x) => x.id === id); s.yearly = (s.yearly || []).filter((x) => x.id !== id); if (y?.key) (s.yearlyNo ||= {})[y.key] = true; },
    refuseYearly(s, { key }) { (s.yearlyNo ||= {})[key] = true; },
    setTransfer(s, { id, on }) { const t = s.tx.find((x) => x.id === id); if (t) t.transfer = on; },
    deleteTx(s, { id }) { s.tx = s.tx.filter((t) => t.id !== id); s.debts = (s.debts || []).filter((d) => d.tx !== id); tidy(s); },
    setBudget(s, { cat, amount }, now = today()) {
      const r = s.rolls?.[cat], month = now.slice(0, 7);
      if (!amount) { delete s.budgets[cat]; delete s.rolls?.[cat]; return; }
      s.budgets[cat] = amount;
      // Only from this month on, so what was carried from earlier ones stays right.
      if (r) r.list = [...r.list.filter((x) => x.month !== month), { month, amount }];
    },
    // `again` clears what's been carried and starts from this month.
    rollBudget(s, { cat, on, again }, now = today()) {
      const month = now.slice(0, 7);
      if (!s.budgets[cat]) throw new Error('Set a budget first.');
      if (!on && !again) { delete s.rolls?.[cat]; return; }
      (s.rolls ||= {})[cat] = { from: month, list: [{ month, amount: s.budgets[cat] }] };
    },
    setLimit(s, { amount, cats = [] }) {
      if (!amount) { delete s.limit; return; }
      if (!positive(amount)) throw new Error('Type an amount like 60.');
      s.limit = { amount, cats: cats.filter((c) => canSpendOn(s, c)) };
    },
    // ---- tax on your own work ----
    setTax(s, { place, pay, from, registered }) {
      const t = (s.tax ||= {});
      if (['scotland', 'uk'].includes(place)) t.place = place;
      if (pay === null) delete t.pay; else if (Number.isInteger(pay) && pay >= 0) t.pay = pay;
      if (from !== undefined) { const [k, id] = String(from || '').split(/:(.*)/s); if ((k === 'acc' && s.accounts[id]) || (k === 'pot' && s.pots?.some((p) => p.id === id))) t.from = from; else delete t.from; }
      if (registered != null) t.registered = !!registered;
    },
    taxPayer(s, { key, keys = [key], on }) { const t = (s.tax ||= {}); t.payers = (t.payers || []).filter((k) => k !== key && !keys.includes(k)); if (on && key) t.payers.push(String(key)); },
    // `always` is for every payment to that shop, and one payment's own answer wins over it.
    taxCost(s, { id, on, always }) {
      const x = s.tx.find((t) => t.id === id && t.amount < 0), t = (s.tax ||= {}); if (!x) return;
      if (always) { const shop = merchant(x.desc); if (on) (t.shops ||= {})[shop] = true; else delete t.shops?.[shop]; if (t.costs) delete t.costs[id]; } else (t.costs ||= {})[id] = !!on;
    },
    // ---- switch offers ----
    saveOffer(s, { id, bank, bonus, by, from, payIn, debits, other, acc }, now = today()) {
      bank = String(bank || '').trim().slice(0, 60); other = String(other || '').trim().slice(0, 120);
      if (!bank || !positive(bonus)) throw new Error('Add the bank and the bonus.');
      if (!DAY.test(by || '')) throw new Error('Add the last day to do everything by.');
      from = DAY.test(from || '') ? from : now; if (by < from) throw new Error('The last day is before you started.');
      const v = { bank, bonus, by, from, payIn: positive(payIn) ? payIn : null, debits: positive(debits) && debits <= 20 ? debits : null, other: other || null, acc: s.accounts[acc] ? acc : null }, f = (s.offers ||= []).find((x) => x.id === id);
      if (f) Object.assign(f, v); else s.offers.push({ id: uid(), ...v });
    },
    tickOffer(s, { id, step, on }) { const f = s.offers?.find((x) => x.id === id); if (f && ['payIn', 'debits', 'other', 'bonus'].includes(step)) { f.ticks = { ...f.ticks, [step]: !!on }; if (!on) delete f.ticks[step]; } },
    removeOffer(s, { id }) { s.offers = (s.offers || []).filter((x) => x.id !== id); },
    addBill(s, { name, amount, day, key }) { s.bills.push({ id: uid(), name, amount, day, key }); },
    removeBill(s, { id }) { s.bills = s.bills.filter((b) => b.id !== id); },
    // An estimate you've said is a real standing order, or one that isn't.
    acceptOrder(s, { key, name, amount, day, every, acc, to, pay }) {
      if (!(Number.isInteger(amount) && amount > 0) || !(day >= 1 && day <= 31) || (s.orders ||= []).some((o) => o.key === key)) return;
      s.orders.push({ id: uid(), source: 'you', key, name: String(name), amount, day, next: null, every: EVERY.includes(every) ? every : 'month', acc: acc || null, bank: s.accounts[acc]?.bank || null, to: to || null, pay: pay || null });
    },
    refuseOrder(s, { key, name }) { (s.orderNo ||= {})[key] = name; },
    unrefuseOrders(s) { s.orderNo = {}; for (const o of s.orders || []) delete o.hide; },
    removeOrder(s, { id }) {
      const o = (s.orders || []).find((x) => x.id === id);
      if (!o) return;
      if (o.source === 'bank') o.hide = true;
      else { s.orders = s.orders.filter((x) => x !== o); (s.orderNo ||= {})[o.key] = o.name; }
    },
    setOrderFrom(s, { id, acc }) { const o = (s.orders || []).find((x) => x.id === id); if (o) o.acc = s.accounts[acc] ? acc : null; },
    // Income: a suggestion you've said yes to, or one typed in.
    acceptIncome(s, { key, name, acc }) { if (key && !(s.incomes ||= []).some((x) => x.key === key)) s.incomes.push({ id: uid(), key, name: String(name), acc: acc || null }); },
    addIncome(s, { key, name, amount, every, next, acc }) {
      if (!key || !(Number.isInteger(amount) && amount > 0) || (s.incomes ||= []).some((x) => x.key === key)) return { added: false };
      s.incomes.push({ id: uid(), key, name: String(name), acc: acc || null, amount, every: EVERY.includes(every) ? every : 'varies', next: next || null, hand: true });
      return { added: true };
    },
    // Names you've said aren't the same, so they're not suggested again.
    refuseMerge(s, { id }) { if (typeof id === 'string' && id && id.length < 4000) (s.mergeNo ||= {})[id] = true; },
    refuseIncome(s, { key, name }) { (s.incomeNo ||= {})[key] = name; },
    unrefuseIncomes(s) { s.incomeNo = {}; },
    removeIncome(s, { id }) {
      const x = (s.incomes || []).find((y) => y.id === id);
      if (!x) return;
      s.incomes = s.incomes.filter((y) => y !== x);
      if (!x.hand) (s.incomeNo ||= {})[x.key] = x.name;
    },
    // How much of it the payday plan counts on: the usual amount ('low'), the average, or none.
    countIncome(s, { id, count }) { const x = (s.incomes || []).find((y) => y.id === id); if (x && ['low', 'avg', 'none'].includes(count)) x.count = count; },
    // How often it comes, when what was worked out is wrong. Empty goes back to working it out.
    paceIncome(s, { id, every }) { const x = (s.incomes || []).find((y) => y.id === id); if (!x) return; if (['week', '2weeks', '4weeks', 'month'].includes(every)) x.often = every; else delete x.often; },
    // The last day an income is expected, such as the end of a college year. Empty clears it.
    endIncome(s, { id, ends }) { const x = (s.incomes || []).find((y) => y.id === id); if (x) { if (/^\d{4}-\d{2}-\d{2}$/.test(ends || '')) x.ends = ends; else delete x.ends; } },
    // Day-to-day spending for the forecast, in pence a day. Empty goes back to working it out.
    setDaily(s, { amount }) { if (Number.isInteger(amount) && amount >= 0) s.daily = amount; else delete s.daily; },
    // Ticks on the payday plan. Old ones are cleared out as new ones are made.
    tick(s, { key, on }, now = today()) {
      const t = (s.ticks ||= {});
      for (const k in t) if (t[k] < root.BG.addDays(now, -60)) delete t[k];
      if (on) t[key] = now; else delete t[key];
    },
    setAllowance(s, { amount }) { if (Number.isInteger(amount) && amount >= 0) s.allowance = amount; },
    // Your say on a regular payment: take it off the list, put it back, or settle whether a changed price is here to stay.
    setRegular(s, { key, name, hide, price, was, once }) {
      const r = (s.regular ||= { hide: {}, price: {}, once: {} });
      if (hide === true) r.hide[key] = name || key;
      if (hide === false) delete r.hide[key];
      if (once) r.once[key] = once;
      if (price > 0) {
        r.price[key] = price;
        for (const b of s.bills) if ((b.key === key || merchant(b.name) === key) && b.amount === was) b.amount = price;
      }
    },
    // Your own name for whoever a payment is with. Only what's shown changes. Empty goes back to the bank's.
    // Gives several names one name, so they count as one everywhere. An empty name takes them apart again. `was` is how charts knew each shop.
    merge(s, { keys, name, was = [] }) {
      const list = [...new Set((Array.isArray(keys) ? keys : []).filter((k) => typeof k === 'string' && k && !['__proto__', 'constructor', 'prototype'].includes(k)))].slice(0, 2000), v = String(name || '').trim().slice(0, 60);
      if (!list.length) throw new Error('Pick something to merge.');
      const n = (s.names ||= {}); for (const k of list) if (v) n[k] = v; else delete n[k];
      const to = v ? `yours: ${v.toLowerCase()}` : list[0], old = new Set([...list, ...(Array.isArray(was) ? was : [])]);
      for (const c of s.charts || []) { const seen = new Set(); c.of = c.of.map((p) => (p.type === 'shop' && old.has(p.key) ? { ...p, key: to } : p)).filter((p) => !seen.has(p.type + p.key) && seen.add(p.type + p.key)); }
    },
    rename(s, { key, name }) { const n = (s.names ||= {}), v = String(name || '').trim().slice(0, 60); if (key && v) n[key] = v; else delete n[key]; },
    addChallenge(s, { type, cat, target, from, to }) {
      if (!['quiet', 'less', 'save'].includes(type) || !(Number.isInteger(target) && (target > 0 || (type === 'less' && target === 0))) || !DAY.test(from) || !DAY.test(to) || to < from) throw new Error('Check the challenge and try again.');
      (s.challenges ||= []).push({ id: uid(), type, target, from, to, ...(type === 'less' && { cat }) });
    },
    removeChallenge(s, { id }) { s.challenges = (s.challenges || []).filter((c) => c.id !== id); },
    // What a payment to or from someone was: a loan, partly one, a gift or neither. Without a type it goes back to unmarked.
    markDebt(s, { tx, type, amount }) {
      const t = s.tx.find((x) => x.id === tx), old = (s.debts ||= []).find((d) => d.tx === tx && !d.who);
      if (!t || (type && !['loan', 'split', 'gift', 'none'].includes(type))) return;
      if (type === 'split' && !(Number.isInteger(amount) && amount > 0 && amount <= Math.abs(t.amount))) throw new Error("The share has to be more than nothing and no more than the payment.");
      const d = { id: old?.id || uid(), tx, type, ...(type === 'split' && { amount }) };
      s.debts = s.debts.filter((x) => x !== old);
      if (type) s.debts.push(d);
    },
    // Someone's share of something you bought, something added by hand, or settling up.
    addDebt(s, { who, type, tx, amount, dir, date, note }) {
      who = String(who || '').trim().slice(0, 120);
      if (!who || !(Number.isInteger(amount) && amount > 0)) throw new Error('Add a name and an amount.');
      const d = { id: uid(), who, type, amount };
      if (type === 'share') {
        const t = s.tx.find((x) => x.id === tx && x.amount < 0), taken = (s.debts || []).reduce((n, x) => n + (x.tx === tx && x.who ? x.amount : 0), 0);
        if (!t) throw new Error('Pick the payment to split.');
        if (taken + amount > -t.amount) throw new Error("The shares add up to more than the payment.");
        d.tx = tx;
      } else if (['hand', 'settled'].includes(type) && DAY.test(date)) { d.date = date; if (type === 'hand') { d.dir = dir < 0 ? -1 : 1; d.note = String(note || '').trim().slice(0, 60); } }
      else throw new Error('Pick a date.');
      (s.debts ||= []).push(d); return { id: d.id };
    },
    removeDebt(s, { id }) { s.debts = (s.debts || []).filter((d) => d.id !== id); tidy(s); },
    // ---- groups ----
    // You're always in it, as 'me'. Everyone else is a name you typed, 12 people at most.
    saveGroup(s, { id, name, people = [] }) {
      name = String(name || '').trim().slice(0, 60);
      const g = (s.groups ||= []).find((x) => x.id === id), had = new Set((g?.people || []).map((p) => p.id)), list = people.map((p) => ({ id: had.has(p.id) && p.id !== 'me' ? p.id : uid(), name: String(p.name || '').trim().slice(0, 60) })).filter((p) => p.name);
      if (!name) throw new Error('Give the group a name.');
      if (!list.length) throw new Error('Add at least one other person.');
      if (list.length > 11) throw new Error('A group can have 12 people at most, counting you.');
      if (new Set(list.map((p) => norm(p.name))).size < list.length) throw new Error('Two people have the same name. Add a surname or initial.');
      const kept = new Set(['me', ...list.map((p) => p.id)]), used = g && g.people.find((p) => !kept.has(p.id) && (g.costs.some((c) => c.by === p.id || c.who.includes(p.id)) || (g.links || []).some((l) => l.person === p.id)));
      if (used) throw new Error(`${used.name} is part of a cost, so remove that first.`);
      const v = { name, people: [{ id: 'me', name: 'You' }, ...list] };
      if (g) { Object.assign(g, v); return { id }; }
      const made = { id: uid(), ...v, costs: [], links: [] }; s.groups.push(made); return { id: made.id };
    },
    removeGroup(s, { id }) { s.groups = (s.groups || []).filter((g) => g.id !== id); },
    // `shares` is for unequal amounts. `back` is one person paying another back.
    saveShared(s, { group, id, what, amount, by, who = [], shares, date, tx, back }, now = today()) {
      const g = s.groups?.find((x) => x.id === group); if (!g) throw new Error("That group isn't there any more.");
      const ids = new Set(g.people.map((p) => p.id)), c = { what: String(what || '').trim().slice(0, 80) || (back ? 'Paid back' : ''), amount, by, who: [...new Set(who)].filter((x) => ids.has(x)), date: DAY.test(date || '') ? date : now };
      if (!c.what || !positive(amount) || amount > 1e9) throw new Error('Add what it was and how much.');
      if (!ids.has(by)) throw new Error('Say who paid.');
      if (shares) { c.shares = Object.fromEntries(Object.entries(shares).filter(([k, n]) => ids.has(k) && positive(n))); c.who = Object.keys(c.shares); if (Object.values(c.shares).reduce((n, x) => n + x, 0) !== amount) throw new Error("Those amounts don't add up to the total."); }
      if (!c.who.length) throw new Error('Pick who shared it.');
      if (back) { if (c.who.length !== 1 || c.who[0] === by) return; c.back = true; }
      if (tx && s.tx.some((t) => t.id === tx)) c.tx = tx;
      const at = g.costs.findIndex((x) => x.id === id); if (at >= 0) g.costs[at] = { id, ...c }; else g.costs.push({ id: uid(), ...c });
    },
    removeShared(s, { group, id }) { const g = s.groups?.find((x) => x.id === group); if (g) g.costs = g.costs.filter((c) => c.id !== id); },
    // Puts your part of settling up in Who owes who. `replace` is an older one for the same person that hasn't been paid.
    groupOwe(s, { group, person, who, amount, dir, replace }, now = today()) {
      const g = s.groups?.find((x) => x.id === group), p = g?.people.find((x) => x.id === person && x.id !== 'me'); if (!p) return;
      if (replace) { s.debts = (s.debts || []).filter((d) => d.id !== replace); g.links = g.links.filter((l) => l.debt !== replace); }
      const { id } = ops.addDebt(s, { who: who || p.name, type: 'hand', amount, dir, date: now, note: g.name }); (g.links ||= []).push({ person, debt: id, amount, dir: dir < 0 ? -1 : 1 });
    },
    // ---- was it worth it? ----
    used(s, { key }, now = today()) { if (typeof key !== 'string' || !key || (key.startsWith('tx:') && !s.tx.some((t) => t.id === key.slice(3)))) return; s.usesFrom ||= now; const u = ((s.uses ||= {})[key] ||= { on: [] }); u.on = [...u.on, now].sort().slice(-1000); delete u.hide; },
    unused(s, { key }) { const u = s.uses?.[key]; if (!u) return; u.on = u.on.slice(0, -1); if (!u.on.length && !u.hide) delete s.uses[key]; },
    hideUse(s, { key, on }) { if (typeof key !== 'string' || !key) return; const u = ((s.uses ||= {})[key] ||= { on: [] }); if (on) u.hide = true; else delete u.hide; if (!u.on.length && !u.hide) delete s.uses[key]; },
    // ---- battles and the town ----
    // The month's boss, kept so that payments read later can't swap it for another.
    meetBoss(s, { month, cat, usual }, now = today()) { if (month === now.slice(0, 7) && canSpendOn(s, cat) && positive(usual) && !(s.bosses ||= []).some((b) => b.month === month)) s.bosses.push({ month, cat, usual }); },
    build(s, { list = [] }) { s.town ||= []; for (const b of list) if (okBuilding(b) && !s.town.some((x) => x.id === b.id) && s.town.length < 500) s.town.push({ kind: b.kind, id: b.id, on: b.on, about: b.about }); },
    moveTown(s, { id, x, y }) {
      if (!okSpot([x, y])) throw new Error("That's off the edge of town."); const { m, plan } = settled(s), it = oneOf(plan.items, id, 'thing'), there = plan.items.find((b) => b.x === x && b.y === y && b.id !== id); if (y >= plan.rows) throw new Error("That's off the edge of town.");
      if (there) m.at[there.id] = [it.x, it.y]; m.at[id] = [x, y];
    },
    nameTown(s, { id, name }) { noLong(name); oneOf(s.town, id, 'building'); const { m } = settled(s), n = plain(name, 30); if (n) m.names[id] = n; else delete m.names[id]; },
    addTown(s, { kind }) { if (!root.BGAlbum.BITS.includes(kind)) return; if (!root.BGAlbum.pieces(whole(s), s).left) throw new Error('Earn a badge or finish a quest to get more pieces.'); const { m } = settled(s), id = uid(); m.bits.push({ id, kind }); settled(s); return { id }; },
    removeTown(s, { id }) { const { m } = settled(s); if (!m.bits.some((b) => b.id === id)) return; m.bits = m.bits.filter((b) => b.id !== id); delete m.at[id]; },
    // ---- cards, cases and capsules ----
    shine(s, { key, on }) {
      const a = root.BGAlbum.album(whole(s), s), here = new Set(a.cards.filter((c) => !c.earned).map((c) => c.key)), list = (s.shiny || []).filter((k) => here.has(k) && k !== key);
      if (on) { if (!here.has(key)) return; if (list.length >= a.points) throw new Error('Finish a quest to make another card shiny.'); list.push(key); } s.shiny = list;
    },
    saveCase(s, { score }) { if (!Number.isInteger(score) || score < 0 || score > 5) return; const c = (s.cases ||= { played: 0, solved: 0, points: 0, best: 0 }); c.played++; c.solved += +(score > 0); c.points += score; c.best = Math.max(c.best, score); },
    saveCapsule(s, { note, opens, guess }, now = today()) { noLong(note); if (!(day(opens) > now) || opens > root.BG.addDays(now, 3660)) throw new Error('Pick a day from tomorrow on, up to ten years away.'); const v = okCapsule({ made: now, opens, note, guess }); if (!v) throw new Error('Write a note, or make a guess.'); if ((s.capsules || []).length >= 100) throw new Error('You can keep 100 capsules. Remove one first.'); return put(s, 'capsules', null, v); },
    openCapsule(s, { id }, now = today()) { const c = oneOf(s.capsules, id, 'capsule'); if (c.opens <= now) c.seen = true; },
    removeCapsule(s, { id }) { s.capsules = (s.capsules || []).filter((c) => c.id !== id); },
    // A suggested budget you didn't want. It stays away unless your spending changes a lot.
    // Screens you've switched off. Their data stays.
    setModule(s, { id, on }) { if (!PAGE.test(id)) return; if (on) delete s.off?.[id]; else (s.off ||= {})[id] = true; },
    // ---- searches and charts you keep ----
    // `cards` is what's on Home now, to put it there too.
    saveSearch(s, { id, name, words, acc, cat, tag, range, from, to, cards }) {
      name = String(name || '').trim().slice(0, 60);
      if (!name) throw new Error('Give the search a name.');
      const v = okSearch({ name, words: String(words || '').trim().slice(0, 80), acc: acc || '', cat: cat || '', tag: tag || '', range: range || 'all', from: from || '', to: to || '' }); if (!v) throw new Error('Check the dates and try again.');
      return keepOne(s, 'searches', id, v, 30, 'search', cards);
    },
    removeSearch(s, { id }) { s.searches = (s.searches || []).filter((x) => x.id !== id); offHome(s, `search:${id}`); },
    saveChart(s, { id, name, of, span, by, draw, cards }) {
      const v = okChart({ name: String(name || '').trim().slice(0, 60), of, span, by, draw });
      if (!v?.name) throw new Error('Give the chart a name.');
      if (!v.of.length) throw new Error('Pick at least one thing to show.');
      return keepOne(s, 'charts', id, v, 20, 'chart', cards);
    },
    removeChart(s, { id }) { s.charts = (s.charts || []).filter((x) => x.id !== id); offHome(s, `chart:${id}`); },
    // The setup guide has been opened, so it won't open by itself again. Its answers are one change of their own.
    metSetup(s) { s.started = true; },
    setUp(s, { off, look, pay, home }) {
      s.started = true;
      if (off) s.off = Object.fromEntries(Object.keys(off).filter((k) => PAGE.test(k) && off[k] === true).map((k) => [k, true]));
      if (look) ops.setLook(s, look);
      if (pay) { if (!(Number.isInteger(pay.payday) && pay.payday >= 1 && pay.payday <= 31 && Number.isInteger(pay.buffer) && pay.buffer >= 0)) throw new Error('Check your payday and what you keep back.'); ops.setSettings(s, { payday: pay.payday, buffer: pay.buffer, weekendsEarly: !!pay.weekendsEarly }); }
      if (home) ops.setHome(s, { cards: home });
    },
    skipBudget(s, { cat, amount }) { if (Number.isInteger(amount)) (s.budgetNo ||= {})[cat] = amount; },
    // One guess for each category in a week, and it can't be changed after seeing the answer.
    saveGuess(s, { week, cat, guess }) { if (DAY.test(week) && Number.isInteger(guess) && guess >= 0 && !(s.guesses ||= []).some((g) => g.week === week && g.cat === cat)) s.guesses.push({ week, cat, guess }); },
    setBonds(s, { since, rate }) { const b = (s.bonds ||= {}); if (since !== undefined) b.since = DAY.test(since || '') ? since : null; if (rate !== undefined) b.rate = rate > 0 && rate < 30 ? rate : null; },
    addPrize(s, { date, amount }) { if (DAY.test(date) && Number.isInteger(amount) && amount > 0) (s.prizes ||= []).push({ id: uid(), date, amount }); },
    removePrize(s, { id }) { s.prizes = (s.prizes || []).filter((p) => p.id !== id); },
    setAlerts(s, { kind, on }) { if ([...ALERTS, 'amounts'].includes(kind)) (s.alerts ||= {})[kind] = !!on; },
    // Remembers what's been shown, so nothing comes up twice.
    told(s, { ids }, now = today()) { const t = (s.told ||= {}); for (const k in t) if (t[k] < root.BG.addDays(now, -200)) delete t[k]; for (const id of ids) t[id] = now; },
    backedUp(s, _, now = today()) { s.backupAt = now; },
    setSettings(s, ch) { Object.assign(s.settings, ch, { setUp: true }); },
    restore(s, { data }) {
      if (data?.v !== 1 || !data.accounts || !Array.isArray(data.tx)) throw new Error('That file is not a BankGlance backup.');
      for (const k in s) delete s[k];
      Object.assign(s, empty(), data);
      s.names = Object.fromEntries(Object.entries(data.names || {}).filter(([, v]) => typeof v === 'string'));
      // Newer parts, checked one by one so a damaged file can't break a screen.
      const list = (v, ok) => (Array.isArray(v) ? v.filter((x) => x && ok(x)) : []), whole = Number.isInteger;
      s.challenges = list(data.challenges, (c) => c.id && ['quiet', 'less', 'save'].includes(c.type) && whole(c.target) && DAY.test(c.from) && DAY.test(c.to));
      s.debts = list(data.debts, (d) => d.id && ['loan', 'split', 'gift', 'none', 'share', 'hand', 'settled'].includes(d.type) && (!('amount' in d) || (whole(d.amount) && d.amount > 0)) && (d.who ? typeof d.who === 'string' && whole(d.amount) && (d.type === 'share' ? !!d.tx : DAY.test(d.date)) && (d.type !== 'hand' || Math.abs(d.dir) === 1) : !!d.tx && (d.type !== 'split' || whole(d.amount))));
      s.off = Object.fromEntries(Object.entries(data.off || {}).filter(([k, v]) => PAGE.test(k) && v === true)); s.started = true;
      s.budgetNo = Object.fromEntries(Object.entries(data.budgetNo || {}).filter(([, v]) => whole(v)));
      const words = (v) => typeof v === 'string' && !!v.trim(), texts = (v) => Object.fromEntries(Object.entries(v || {}).filter(([, x]) => words(x)));
      s.cats = { own: list(data.cats?.own, (c) => /^own:[\w-]+$/.test(c.id) && words(c.name)), names: texts(data.cats?.names), hide: Object.fromEntries(Object.entries(data.cats?.hide || {}).filter(([k, v]) => v === true && !['Income', 'Interest', 'Other'].includes(k))) };
      s.rules = list(data.rules, (r) => r.id && words(r.text) && (r.skip === true || categories(s.cats).some((c) => c.id === r.cat)));
      s.tags = list(data.tags, (t) => t.id && words(t.name) && (t.from == null ? t.to == null : DAY.test(t.from) && DAY.test(t.to))).map(({ budget, ...t }) => ({ ...t, ...(t.from && positive(budget) && { budget }) }));
      const real = new Set(s.tags.map((t) => t.id));
      s.tagged = Object.fromEntries(Object.entries(data.tagged || {}).map(([k, v]) => [k, list(v, (x) => real.has(x))]).filter(([, v]) => v.length));
      s.refunds = list(data.refunds, (r) => r.id && r.tx && whole(r.amount) && r.amount > 0 && DAY.test(r.by) && (r.no == null || Array.isArray(r.no)));
      s.trials = list(data.trials, (t) => t.id && words(t.name) && DAY.test(t.ends) && whole(t.amount) && t.amount > 0);
      s.yearly = list(data.yearly, (y) => y.id && words(y.name) && DAY.test(y.date) && whole(y.amount) && y.amount > 0 && (y.key == null || words(y.key)));
      s.cancelled = Object.fromEntries(Object.entries(data.cancelled || {}).filter(([, c]) => words(c?.name) && DAY.test(c.on)));
      delete s.home; delete s.net;
      if (Array.isArray(data.home)) { try { ops.setHome(s, { cards: data.home }); } catch { delete s.home; } }
      if (data.net && typeof data.net === 'object') s.net = { ...(Number.isInteger(data.net.target) && data.net.target >= 1 && data.net.target <= 24 && { target: data.net.target }), count: Object.fromEntries(Object.entries(data.net.count || {}).filter(([id, v]) => s.accounts[id] && typeof v === 'boolean')), ...(data.net.keep && typeof data.net.keep === 'object' && { keep: Object.fromEntries(Object.entries(data.net.keep).filter(([id, v]) => v === true && typeof id === 'string' && id.length <= 80)) }) };
      s.notes = Object.fromEntries(Object.entries(data.notes || {}).filter(([, v]) => words(v)).map(([k, v]) => [k, v.slice(0, 200)]));
      const paid = new Map(s.tx.map((t) => [t.id, t]));
      s.split = Object.fromEntries(Object.entries(data.split || {}).filter(([k, v]) => paid.get(k)?.amount < 0 && okParts(s, paid.get(k), v)));
      delete s.cash; delete s.look;
      if (DAY.test(data.cash?.from) && whole(data.cash.start) && data.cash.start >= 0) s.cash = { from: data.cash.from, start: data.cash.start, log: list(data.cash.log, (x) => x.id && DAY.test(x.date) && positive(x.amount) && canSpendOn(s, x.cat)), got: list(data.cash.got, (x) => x.id && DAY.test(x.date) && positive(x.amount)) };
      if (okLook(data.look)) s.look = { mode: data.look.mode, accent: data.look.accent, icons: data.look.icons || 'emoji', ...extraLook(data.look) };
      s.icons = Object.fromEntries(['cats', 'shops'].map((k) => [k, Object.fromEntries(Object.entries(data.icons?.[k] || {}).filter(([, v]) => okEmoji(v)))]));
      for (const a of Object.values(s.accounts)) { if (!ISAS.includes(a.isaType)) delete a.isaType; if (!(whole(a.isaExtra?.year) && whole(a.isaExtra.amount) && a.isaExtra.amount >= 0)) delete a.isaExtra; }
      delete s.roundup;
      const steps = list(data.roundup?.steps, (x) => DAY.test(x.from) && monday(x.from) === x.from && STEP.includes(x.to));
      if (steps.length) s.roundup = { steps, moved: Object.fromEntries(Object.entries(data.roundup.moved || {}).filter(([k, v]) => DAY.test(k) && positive(v))) };
      s.wishes = list(data.wishes, (w) => w.id && words(w.name) && positive(w.price) && (w.bought == null || (DAY.test(w.bought.on) && positive(w.bought.paid)))).map((w) => ({ ...w, link: w.link ? safeLink(w.link) : null }));
      for (const [k, ok] of [['hourly', positive], ['term', (d) => DAY.test(d)], ['streakGoal', (n) => positive(n) && n <= 365]]) if (!ok(data[k])) delete s[k];
      s.stale = Object.fromEntries(Object.entries(data.stale || {}).filter(([, v]) => whole(v) && v >= 0 && v <= 90));
      for (const a of Object.values(s.accounts)) { if (!DAY.test(a.txAt || '')) delete a.txAt; if (a.rates) a.rates = list(a.rates, (r) => DAY.test(r.on) && r.rate > 0 && r.rate < 100 && ['bank', 'typed'].includes(r.from)).slice(-60); }
      s.invoices = list(data.invoices, (i) => i.id && words(i.who) && positive(i.amount) && DAY.test(i.sent) && DAY.test(i.due) && (i.number == null || typeof i.number === 'string') && (i.no == null || Array.isArray(i.no)) && (i.paid == null || DAY.test(i.paid.on)));
      s.share = list(data.share, (x) => x.id && words(x.name) && positive(x.amount)).map((x) => ({ ...x, to: s.accounts[x.to] ? x.to : null }));
      s.pots = list(data.pots, (p) => p.id && words(p.name) && s.accounts[p.acc] && whole(p.amount) && p.amount >= 0 && (p.target == null || positive(p.target)));
      s.loans = list(data.loans, (l) => l.id && words(l.name) && words(l.who) && positive(l.left) && positive(l.pay) && LOAN_EVERY.includes(l.every) && DAY.test(l.next) && DAY.test(l.from) && (l.rate == null || (l.rate > 0 && l.rate < 200)) && (l.no == null || Array.isArray(l.no))).map((l) => ({ ...l, paid: list(l.paid, (p) => p.id && DAY.test(p.on) && positive(p.amount)) }));
      delete s.photos; delete s.pet; delete s.quiz;
      s.receipts = list(data.receipts, (r) => /^[\w-]{1,64}$/.test(r.id) && words(r.name) && DAY.test(r.on) && [r.back, r.cover].every((d) => d == null || DAY.test(d)) && (r.amount == null || positive(r.amount)));
      if (data.pet && typeof data.pet.name === 'string') { ops.setPet(s, data.pet); if (Array.isArray(data.pet.owned)) { ops.ownOutfits(s, { list: data.pet.owned }); for (const [spot, id] of Object.entries(data.pet.wear || {})) if (id) ops.dressPet(s, { spot, id }); } }
      if (['played', 'best', 'right'].every((k) => whole(data.quiz?.[k]) && data.quiz[k] >= 0)) s.quiz = { played: data.quiz.played, best: Math.min(5, data.quiz.best), right: data.quiz.right };
      s.costs = list(data.costs, (c) => c.id && words(c.name) && positive(c.amount) && DAY.test(c.date));
      ops.setCostsFrom(s, { from: data.costsFrom });
      if (!(whole(data.low?.under) && data.low.under >= 0 && whole(data.low.days) && data.low.days >= 1 && data.low.days <= 14)) delete s.low;
      s.groups = list(data.groups, (g) => g.id && words(g.name) && Array.isArray(g.people) && g.people.length > 1 && g.people.length <= 12 && g.people[0]?.id === 'me' && g.people.every((p) => words(p?.id) && words(p.name)) && Array.isArray(g.costs)).map((g) => {
        const ids = new Set(g.people.map((p) => p.id));
        return { id: g.id, name: g.name, people: g.people.map(({ id, name }) => ({ id, name })), links: list(g.links, (l) => ids.has(l.person) && l.person !== 'me' && words(l.debt) && positive(l.amount) && [1, -1].includes(l.dir)),
          costs: list(g.costs, (c) => c.id && words(c.what) && positive(c.amount) && ids.has(c.by) && DAY.test(c.date) && Array.isArray(c.who) && c.who.length && new Set(c.who).size === c.who.length && c.who.every((x) => ids.has(x)) && (!c.back || (c.who.length === 1 && c.who[0] !== c.by)) && (!c.shares || (Object.keys(c.shares).every((k) => ids.has(k) && positive(c.shares[k])) && Object.values(c.shares).reduce((n, x) => n + x, 0) === c.amount))) };
      });
      s.uses = Object.fromEntries(Object.entries(data.uses || {}).filter(([, u]) => Array.isArray(u?.on)).map(([k, u]) => [k, { on: u.on.filter((d) => DAY.test(d)).sort(), ...(u.hide === true && { hide: true }) }])); s.usesFrom = DAY.test(data.usesFrom || '') ? data.usesFrom : null;
      s.town = list(data.town, okBuilding); s.townMap = okTown(data.townMap); s.capsules = rows(data.capsules, okCapsule, 100); s.shiny = list(data.shiny, (k) => typeof k === 'string' && k).slice(0, 1000); delete s.cases; if (['played', 'solved', 'points', 'best'].every((k) => maybe(data.cases?.[k]) != null)) s.cases = { played: data.cases.played, solved: data.cases.solved, points: data.cases.points, best: Math.min(5, data.cases.best) };
      // The words on an invoice are checked too, and a made one with bad lines keeps just its amount.
      for (const i of s.invoices) { const l = i.lines && okLines(i.lines); if (l && l.reduce((n, x) => n + root.BGWork.lineTotal(x), 0) === i.amount) Object.assign(i, { lines: l, address: text(i.address, 300), supplied: DAY.test(i.supplied || '') ? i.supplied : null, note: text(i.note, 300) }); else for (const k of ['lines', 'address', 'supplied', 'note']) delete i[k]; }
      delete s.me; if (data.me && typeof data.me === 'object') ops.setMe(s, data.me); delete s.payslip; if (okPay(data.payslip)) s.payslip = okPay(data.payslip);
      s.jobs = list(data.jobs, (j) => j.id && okJob(j)).map((j) => ({ id: j.id, ...okJob(j) })); { const has = (x) => s.jobs.some((j) => j.id === x.job); s.shifts = list(data.shifts, (x) => x.id && okShift(x) && has(x)).map((x) => ({ id: x.id, ...okShift(x) })); s.leave = list(data.leave, (x) => x.id && okLeave(x) && has(x)).map((x) => ({ id: x.id, ...okLeave(x) })); }
      s.whatifs = list(data.whatifs, (x) => x.id && okIf(x)).map((x) => ({ id: x.id, ...okIf(x) })); s.contracts = list(data.contracts, (x) => x.id && okContract(x)).map((x) => ({ id: x.id, ...okContract(x) })); delete s.firstHome; if (okHome(data.firstHome)) s.firstHome = okHome(data.firstHome);
      s.chased = Object.fromEntries(Object.entries(data.chased || {}).filter(([k, l]) => text(k, 200) && Array.isArray(l) && l.some((d) => DAY.test(d))).map(([k, l]) => [k, l.filter((d) => DAY.test(d)).sort().slice(-20)]));
      if (!positive(data.higher)) delete s.higher; if (data.seasonsOff === true) s.seasonsOff = true; else delete s.seasonsOff; delete s.birthday; if (/^\d\d-\d\d$/.test(data.birthday || '')) try { ops.setBirthday(s, { month: +data.birthday.slice(0, 2), day: +data.birthday.slice(3) }); } catch { /* Not a real day. */ }
      s.quests = Object.fromEntries(Object.entries(data.quests || {}).filter(([m, x]) => MONTH.test(m) && okQuests(x?.list)).map(([m, x]) => { const l = okQuests(x.list); return [m, { list: l, ...(x.swapped === true && { swapped: true }), ...(Array.isArray(x.won) && { won: l.filter((q) => x.won.includes(q.id)).map((q) => q.id) }) }]; }));
      s.diary = Object.fromEntries(Object.entries(data.diary || {}).filter(([k, v]) => DAY.test(k) && words(v)).map(([k, v]) => [k, text(v, 500)])); s.sets = list(data.sets, (x) => x.id && okSet(x)).map((x) => ({ id: x.id, ...okSet(x) })); if (data.peekOff === true) s.peekOff = true; else delete s.peekOff;
      s.lists = rows(data.lists, okList, 200); s.vehicles = rows(data.vehicles, okVehicle, 10); s.docs = rows(data.docs, okDoc, 100); s.notFuel = list(data.notFuel, (x) => typeof x === 'string');
      s.prices = Object.fromEntries(Object.entries(data.prices || {}).filter(([k, v]) => k !== '__proto__' && plain(v?.name, 60) && maybe(v.price, 1e7) != null && DAY.test(v.on || '')).map(([k, v]) => [k, { name: plain(v.name, 60), price: v.price, on: v.on }])); s.tripPlans = Object.fromEntries(Object.entries(data.tripPlans || {}).filter(([k]) => real.has(k)).map(([k, v]) => [k, okPlan(v)]));
      s.saverTries = list(data.saverTries, (x) => x.id && okTry(x)).map((x) => ({ id: String(x.id), ...okTry(x) })); s.saverTo = Object.fromEntries(Object.entries(data.saverTo || {}).filter(([, v]) => typeof v === 'string')); s.mine = list(data.mine, (x) => x.id && okMine(x)).map((x) => ({ id: String(x.id), ...okMine(x) })); delete s.student; if (okStudent(data.student)) s.student = okStudent(data.student);
      s.stickies = list(data.stickies, (x) => x.id && okSticky(x)).map((x) => ({ id: x.id, ...okSticky(x) })); s.shortcuts = Object.fromEntries(Object.entries(data.shortcuts || {}).filter(([k, v]) => PAGE.test(k) && /^[a-z0-9]?$/.test(v))); if (!Object.keys(s.shortcuts).length) delete s.shortcuts; if (data.keysOff === true) s.keysOff = true; else delete s.keysOff; delete s.big; if (okBig(data.big)) s.big = okBig(data.big);
      s.things = list(data.things, (x) => x.id && okThing(x)).map((x) => ({ id: x.id, ...okThing(x) })); s.cards = list(data.cards, (x) => x.id && okCard(x)).map((x) => ({ id: x.id, ...okCard(x) }));
      delete s.menu; if (okMenu(data.menu)) s.menu = okMenu(data.menu);
      s.trackers = list(data.trackers, (t) => t.id && okTracker(t)).map((t) => ({ id: t.id, ...okTracker(t) })); delete s.compare; if (Array.isArray(data.compare) && data.compare.length === 2 && data.compare.every(okOffer)) s.compare = data.compare.map(okOffer);
      s.trips = list(data.trips, (t) => t.id && okTrip(t)).map((t) => ({ id: t.id, ...okTrip(t) })); s.meters = list(data.meters, (m) => m.id && okMeter(m)).map((m) => ({ id: m.id, ...okMeter(m) }));
      s.saveUps = list(data.saveUps, (c) => c.id && okSaveUp(c)).map((c) => { const v = { id: c.id, ...okSaveUp(c) }; if (!s.accounts[v.acc]) v.acc = v.from = null; return v; });
      s.gifts = list(data.gifts, okEvent).map(okEvent).map((e) => ({ ...e, cost: s.costs.some((c) => c.id === e.cost) ? e.cost : null }));
      s.checkins = Object.fromEntries(Object.entries(data.checkins || {}).filter(([m, x]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && DAY.test(x?.on || '')).map(([m, x]) => [m, { on: x.on, pick: okPick(x.pick) }]));
      s.searches = list(data.searches, (x) => x.id && words(x.name) && okSearch(x)).map((x) => ({ id: x.id, ...okSearch(x) })); s.charts = list(data.charts, (x) => x.id && words(x.name) && okChart(x)?.of.length).map((x) => ({ id: x.id, ...okChart(x) }));
      const month = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '');
      s.budgets = Object.fromEntries(Object.entries(data.budgets || {}).filter(([, v]) => positive(v)));
      s.rolls = Object.fromEntries(Object.entries(data.rolls || {}).filter(([k, r]) => s.budgets[k] && month(r?.from) && Array.isArray(r.list)).map(([k, r]) => [k, { from: r.from, list: list(r.list, (x) => month(x.month) && positive(x.amount)).sort((a, b) => (a.month < b.month ? -1 : 1)) }]).filter(([, r]) => r.list.length));
      s.bosses = list(data.bosses, (b) => month(b.month) && canSpendOn(s, b.cat) && positive(b.usual));
      delete s.limit; if (positive(data.limit?.amount)) ops.setLimit(s, { amount: data.limit.amount, cats: list(data.limit.cats, words) });
      delete s.tax; if (data.tax && typeof data.tax === 'object') { const t = data.tax, yes = (v) => Object.fromEntries(Object.entries(v || {}).filter(([, x]) => typeof x === 'boolean')); ops.setTax(s, { place: t.place, pay: t.pay, from: t.from, registered: !!t.registered }); s.tax.payers = list(t.payers, words); s.tax.costs = yes(t.costs); s.tax.shops = yes(t.shops); }
      s.offers = list(data.offers, (f) => f.id && words(f.bank) && positive(f.bonus) && DAY.test(f.by) && DAY.test(f.from) && [f.payIn, f.debits].every((n) => n == null || positive(n))).map((f) => ({ ...f, other: words(f.other) ? f.other : null, acc: s.accounts[f.acc] ? f.acc : null, ticks: Object.fromEntries(Object.entries(f.ticks || {}).filter(([, v]) => v === true)) }));
      for (const k of ['fine', 'yearlyNo', 'mergeNo']) s[k] = Object.fromEntries(Object.entries(data[k] || {}).filter(([, v]) => v === true));
      tidy(s);
      s.guesses = list(data.guesses, (g) => DAY.test(g.week) && typeof g.cat === 'string' && whole(g.guess));
      s.prizes = list(data.prizes, (p) => p.id && DAY.test(p.date) && whole(p.amount) && p.amount > 0);
      s.bonds = { since: DAY.test(data.bonds?.since || '') ? data.bonds.since : null, rate: data.bonds?.rate > 0 && data.bonds.rate < 30 ? data.bonds.rate : null };
      for (const k of ['alerts', 'told']) if (!s[k] || typeof s[k] !== 'object') delete s[k];
      s.regularSet = !!data.regularSet;
      ops.upgrade(s);
    },
    wipe(s) { for (const k in s) delete s[k]; Object.assign(s, empty()); },
  };

  // Changes that can't be taken back: readings, reminders already shown, a guess, and starting again. The rest are, and these say what they were.
  const FINAL = ['capture', 'told', 'backedUp', 'upgrade', 'metSetup', 'saveGuess', 'saveQuiz', 'meetBoss', 'build', 'saveCase', 'openCapsule', 'ownOutfits', 'saveHigher', 'startQuests', 'endQuests', 'wipe', 'restore'];
  const WAS = {
    moveTown: 'moving something in town', nameTown: "the building's name", addTown: 'the piece you put in town', removeTown: 'taking something out of town', shine: 'the shiny card', saveCapsule: 'the time capsule', removeCapsule: 'removing a time capsule',
    saveList: 'the shopping list', removeList: 'removing a shopping list', saveItem: 'the shopping', removeItem: 'removing something from the list', tickItem: 'the tick', finishList: 'finishing the list', linkList: 'the linked payment', saveBooking: 'the booking', removeBooking: 'removing a booking', linkBooking: 'the linked payment', saveMoney: 'the exchange rate', countTrip: 'what Forecast counts', saveVehicle: 'the vehicle', removeVehicle: 'removing a vehicle', saveFill: 'the fill-up', saveRun: 'the running cost', removeRun: 'removing a running cost', notFuel: 'leaving out a payment', saveDoc: 'the date', removeDoc: 'removing a date',
    setSaverTo: 'where that money goes', saveTry: 'the saver you tried', removeTry: 'removing the saver you tried', saveStudent: 'your student loan', removeStudent: 'removing your student loan', saveMine: 'the alert', removeMine: 'removing an alert', seenMine: 'marking an alert as seen',
    setShortcut: 'the shortcut', resetShortcuts: 'putting the shortcuts back', setKeys: 'the change to shortcuts', saveBig: 'the big screen cards', saveSticky: 'the note', removeSticky: 'removing a note', seenSticky: 'marking a note as seen',
    setSeasons: 'the change to seasons', setBirthday: 'your birthday', swapQuest: 'swapping a quest', setDiary: 'the diary note', saveSet: 'the set of pages', removeSet: 'removing a set of pages', setPeek: 'the change to quick looks', setBudgets: 'the new budgets', saveThing: 'the thing you own', removeThing: 'removing a thing', partThing: 'the payment on a thing', useThing: 'the use', saveCard: 'the card', removeCard: 'removing a card', useCard: 'what you used', unuseCard: 'removing what you used',
    tidyCat: 'the category you picked', chased: 'the day you chased that',
    setMenu: 'the menu order', resetMenu: 'putting the menu back to normal',
    saveWhatIf: 'the what-if', removeWhatIf: 'removing a what-if', setFirstHome: 'the first home plan', clearFirstHome: 'clearing the first home plan', saveContract: 'the contract', removeContract: 'removing a contract',
    setTerm: 'the end of term', saveJob: 'the job', removeRate: 'removing an hourly rate', removeJob: 'removing a job', saveShift: 'the shift', removeShift: 'removing a shift', repeatWeek: 'copying a week of shifts', saveLeave: 'the time off', removeLeave: 'removing time off', saveTracker: 'the payment tracker', trackerOff: 'the weeks off', trackerOn: 'removing weeks off', removeTracker: 'removing a payment tracker', setCompare: 'the jobs you compared',
    ignore: 'ignoring an account', dismiss: 'putting a new account off', unignore: 'bringing back an ignored account', addAccount: 'the new account', setDetails: 'the account details', addCat: 'the new category', renameCat: "the category's name", hideCat: 'hiding or showing a category', startCash: 'starting your cash wallet', spendCash: 'the cash you spent', getCash: 'the cash you got', removeCash: 'removing cash', endCash: 'closing your cash wallet', setIsa: 'the ISA change', setRoundUp: 'the round-ups change', movedRoundUp: 'the round-ups you moved', endRoundUp: 'stopping round-ups', moveWish: 'the order of your wish list', unbuyWish: 'marking something as not bought', setHourly: "what an hour's work pays", setStreak: 'the streak change', setStale: 'when a bank counts as out of date', setLow: 'the low balance line', notLoan: "saying something isn't a loan", setCostsFrom: 'where big costs are paid from', resetHome: 'putting Home back to normal', setNet: 'what counts in your total', markFine: 'saying a gap is fine', addRefund: 'the refund you are waiting for', answerRefund: 'your answer about a refund', removeRefund: 'removing a refund', addTrial: 'the free trial', removeTrial: 'removing a free trial', uncancelSub: 'bringing back a subscription', saveYearly: 'the yearly bill', removeYearly: 'removing a yearly bill', refuseYearly: "saying something isn't yearly", setTransfer: 'whether a payment is a transfer', acceptOrder: 'the new standing order', refuseOrder: "saying something isn't a standing order", unrefuseOrders: 'bringing back standing orders', setOrderFrom: 'which account a standing order leaves', acceptIncome: 'the new income', addIncome: 'the income you added', refuseIncome: "saying something isn't income", unrefuseIncomes: 'bringing back removed income', countIncome: 'how much of an income the plan counts on', endIncome: 'when an income ends', paceIncome: 'how often an income comes', setDaily: 'the daily amount', setAllowance: 'the interest allowance', setRegular: 'the change to a subscription', addChallenge: 'the new challenge', removeChallenge: 'removing a challenge', markDebt: 'who owes who for a payment', skipBudget: 'skipping a suggested budget', setBonds: 'the Premium Bonds details', addPrize: 'the prize you added', removePrize: 'removing a prize', setAlerts: 'which notifications you get', setSettings: 'the settings change', refuseMerge: "saying two names aren't the same",
    saveGroup: 'the group', removeGroup: 'removing a group', saveShared: 'the shared cost', removeShared: 'removing a shared cost', groupOwe: 'the amount owed', used: 'the use', unused: 'taking back a use', hideUse: 'hiding that', rollBudget: 'the change to that budget', setLimit: 'the weekly limit', setTax: 'the tax change', taxPayer: 'who counts as work', taxCost: 'the work cost', saveOffer: 'the switch offer', tickOffer: 'the tick', removeOffer: 'removing a switch offer', editMany: 'the change to those payments', setCategory: 'the category change', deleteTx: 'deleting a payment', removeAccount: 'removing an account', accept: 'saving an account', importRows: 'the file you added', editAccount: 'the account change', setBudget: 'the budget change', splitTx: 'splitting a payment', setNote: 'the note',
    addRule: 'the new rule', removeRule: 'removing a rule', removeCat: 'removing a category', tagTx: 'the tag', removeTag: 'removing a tag', removeBill: 'removing a bill', addBill: 'the new bill', removeGoal: 'removing a goal', saveGoal: 'the goal', removeWish: 'removing something from your wish list', saveWish: 'the wish list change', boughtWish: 'marking something as bought',
    saveTag: 'the tag', saveReceipt: 'the receipt', removeReceipt: 'removing a receipt', setPet: 'the change to your pet',
    saveShare: 'the payday line', removeShare: 'removing a payday line', savePot: 'the pot', removePot: 'removing a pot', saveLoan: 'what you owe', payLoan: 'the payment you added', removeLoan: 'removing something you owe', saveCost: 'the big cost', removeCost: 'removing a big cost', saveSaveUp: 'the savings challenge', removeSaveUp: 'removing a savings challenge', tickSquares: 'the tick', saveEvent: 'the gift list', removeEvent: 'removing a gift list', againEvent: 'the new gift list', savePerson: 'the person', removePerson: 'removing someone', saveGift: 'the gift', removeGift: 'removing a gift', finishCheck: 'your check-in', dressPet: 'the outfit',
    removeInvoice: 'removing an invoice', saveInvoice: 'the invoice', answerInvoice: 'your answer about an invoice', rename: 'the new name', merge: 'the merge', removeOrder: 'removing a standing order', removeIncome: 'removing an income', cancelSub: 'cancelling a subscription', setHome: 'the change to Home', setModule: 'switching a screen on or off', addDebt: 'the amount owed', removeDebt: 'removing an amount owed', tick: 'the tick', setLook: 'the change of look', setIcon: 'the icon', setUp: 'your setup', setMe: 'your details', setPayslip: 'your pay details', clearPayslip: 'clearing your pay details', setPayday: 'that payday', removePayday: 'removing a payday', saveTrip: 'the trip', removeTrip: 'removing a trip', saveMeter: 'the meter', removeMeter: 'removing a meter', addReading: 'the reading', removeReading: 'removing a reading', savePrice: 'the price', removePrice: 'removing a price', saveSearch: 'the search', removeSearch: 'removing a search', saveChart: 'the chart', removeChart: 'removing a chart',
  };
  const canUndo = (name) => Object.hasOwn(ops, name) && !FINAL.includes(name), whatWas = (name) => WAS[name] || 'your last change';

  // What a change was about, for the list of changes: a payment's name as the bank has it (`desc`), or a name of yours (`text`).
  function aboutOf(args, ...states) {
    const id = args?.id ?? args?.tx, has = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 80) : null);
    for (const s of states) {
      const t = id && s.tx.find((x) => x.id === id); if (t) return { desc: t.desc, ...(has(args.cat) && { cat: args.cat }) };
      const x = id && (s.accounts[id] || Object.values(s).filter(Array.isArray).flat().find((y) => y?.id === id)), n = has(x?.name) || has(x?.title) || has(x?.text) || has(x?.who);
      if (n) return { text: n };
    }
    const n = has(args?.name) || has(args?.text) || has(args?.title) || has(args?.who);
    return { ...(n && { text: n }), ...(has(args?.cat) && { cat: args.cat }) };
  }

  root.BGOps = { empty, ops, keyOf, guessKind, canUndo, whatWas, aboutOf, tidy };
  if (typeof module !== 'undefined') module.exports = root.BGOps;
})(globalThis);
