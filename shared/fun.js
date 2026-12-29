// Looking back, shops, the calendar and whether you can afford something. No page and no saving, so it can all be tested alone.
(function (root) {
  const { merchant, categorise, partsOf, isInterest, addDays, daysBetween, today, fmt } = root.BG, P = root.BGPlans;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const REFUND = /\b(refund(ed)?|reversal|returned)\b/gi;

  // How far an account's payments are known. Seeing only its balance doesn't show what was bought; accounts last read before 0.23 go by the balance.
  const readTo = (a, last) => { const at = a.txAt || a.balanceAt; return at > last ? at : last; };
  // Which days have been read, going by the everyday account you spend from most.
  function readDays(accounts, real) {
    const n = {};
    for (const t of real) if (t.amount < 0) n[t.acc] = (n[t.acc] || 0) + 1;
    const a = accounts.filter((x) => x.kind === 'everyday' && n[x.id]).sort((x, y) => n[y.id] - n[x.id])[0];
    if (!a) return null;
    const d = real.filter((t) => t.acc === a.id).map((t) => t.date).sort();
    return { from: d[0], to: readTo(a, d[d.length - 1]) };
  }
  // Something you chose to buy, not a bill, subscription or standing order.
  function choice(o) {
    const listed = P.listedIn(o);
    return (t) => t.amount < 0 && !listed(t) && !['Bills', 'Subscriptions'].includes(categorise(t, o.learned));
  }
  const realOf = (o) => P.realTx(o.tx, o.transfers, o.accounts);
  // How much of a payment went on one category.
  const partIn = (t, cat, learned) => (t.amount < 0 ? partsOf(t, learned).find((p) => p.cat === cat)?.amount || 0 : 0);

  // Every day in a year: what went out, and whether it was read at all. The level is 0 to 4, by where it falls among your own days.
  function calendar(o, year, now = today()) {
    const real = realOf(o), span = readDays(o.accounts, real), chose = choice(o), by = {};
    for (const t of real) if (t.amount < 0 && t.date.startsWith(`${year}-`)) (by[t.date] ||= []).push(t);
    const days = [];
    for (let d = `${year}-01-01`; d.startsWith(`${year}-`); d = addDays(d, 1)) {
      const list = (by[d] || []).sort((a, b) => a.amount - b.amount);
      days.push({ date: d, list, spent: sum(list, (t) => -t.amount), bought: sum(list.filter(chose), (t) => -t.amount), read: list.length > 0 || !!(span && d >= span.from && d <= span.to && d <= now) });
    }
    const v = days.filter((d) => d.spent).map((d) => d.spent).sort((a, b) => a - b), cut = [0.25, 0.5, 0.75].map((q) => v[Math.floor(q * v.length)]);
    for (const d of days) d.level = d.spent ? 1 + cut.filter((c) => d.spent >= c).length : 0;
    return days;
  }
  // The longest run of read days with nothing bought. Today isn't over, so it only counts once it is.
  function quiet(days, now = today()) {
    let best = null, run = null;
    for (const d of days) {
      if (d.date > now || (d.date === now && !d.bought)) break;
      if (d.read && !d.bought && d.date < now) { run = run ? { ...run, to: d.date, days: run.days + 1 } : { from: d.date, to: d.date, days: 1 }; if (!best || run.days > best.days) best = run; } else run = null;
    }
    return { best, now: run };
  }

  // Two places you've given the same name count as one.
  const shopKey = (o, desc) => { const n = o.names?.[P.nameKey(desc)]; return n ? 'yours: ' + n.toLowerCase() : merchant(desc); };
  // One shop's payments, and its refunds.
  const shopTx = (o, key) => realOf(o).filter((t) => { const back = t.amount > 0 && t.desc.search(REFUND) >= 0; return (t.amount < 0 || back) && shopKey(o, back ? t.desc.replace(REFUND, ' ') : t.desc) === key; });
  // Every place you've paid, dearest first. Refunds come off the total.
  function shops(o, from = null, now = today()) {
    const by = {}, month = P.monthOf(now), months = Array.from({ length: 12 }, (_, i) => P.shiftMonth(month, i - 11));
    for (const t of realOf(o)) {
      const back = t.amount > 0 && t.desc.search(REFUND) >= 0;
      if ((t.amount > 0 && !back) || (from && t.date < from)) continue;
      const key = shopKey(o, back ? t.desc.replace(REFUND, ' ') : t.desc), x = (by[key] ||= { key, desc: null, total: 0, times: 0, last: null, first: null, back: 0, by: {}, keys: {} }); x.keys[P.nameKey(back ? t.desc.replace(REFUND, ' ') : t.desc)] = t.desc;
      x.total -= t.amount; x.by[P.monthOf(t.date)] = (x.by[P.monthOf(t.date)] || 0) - t.amount;
      if (back) { x.back += t.amount; continue; }
      x.times++;
      if (!x.last || t.date >= x.last) { x.last = t.date; x.desc = t.desc; x.cat = categorise(t, o.learned); }
      if (!x.first || t.date < x.first) x.first = t.date;
    }
    return Object.values(by).filter((x) => x.times).map(({ by: m, keys, ...x }) => ({ ...x, keys: Object.keys(keys), average: Math.round((x.total + x.back) / x.times), months: months.map((k) => ({ month: k, spent: m[k] || 0 })) })).sort((a, b) => b.total - a.total || b.times - a.times);
  }

  // ---- people: what you've given someone, and what they've given you ----
  const TITLE = /^(mr|mrs|miss|ms|mx|dr)\b\.?\s*/i;
  // Just the person, without how it was sent or what it was for: "BILL PAYMENT TO MR JOHN BROWN REFERENCE LUNCH" is John Brown.
  function personName(o, desc) {
    const own = o.names?.[P.nameKey(desc)];
    if (own) return own;
    const s = P.payerName(desc).replace(/^.*?\b(?:payments?|transfers?|sent|paid|received|fp[io])\b.*?\b(?:to|from)\s+/i, '').replace(/^(?:to|from|fp[io]|transfer|payment)\s+/i, '').replace(/[\s,]+(?:reference|ref|mandate)\b.*$/i, '').replace(TITLE, '').trim();
    const w = s.split(/[\s,]+/).filter(Boolean);
    // A second initial belongs to the name: "J A Smith".
    return w.slice(0, w[0]?.length === 1 && w[1]?.length === 1 ? 3 : 2).join(' ') || s || desc;
  }
  const personKey = (o, desc) => personName(o, desc).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  // Everyone who isn't clearly a shop or company. `sure` ones look like a person: an initial or title, or a full name that has paid you.
  function people(o, from = null, now = today()) {
    const real = new Set(realOf(o).map((t) => t.id)), pay = new Set((o.incomes || []).map((x) => x.key)), by = {}, month = P.monthOf(now), months = Array.from({ length: 12 }, (_, i) => P.shiftMonth(month, i - 11));
    for (const t of o.tx) {
      if (isInterest(t) || t.skip || (from && t.date < from)) continue;
      const key = personKey(o, t.desc), x = (by[key] ||= { key, name: personName(o, t.desc), given: 0, got: 0, list: [], aside: [], initial: false, paid: false, no: false, descs: {} });
      // Moves between your own accounts often carry a name too, so they're kept apart but never hidden.
      if (!real.has(t.id)) { x.aside.push(t); continue; }
      x.list.push(t); const k = P.nameKey(t.desc); if (!x.descs[k] || t.desc.search(REFUND) < 0) x.descs[k] = t.desc;
      if (t.amount < 0) x.given -= t.amount; else x.got += t.amount;
      // Judged on the name alone. A reference such as "lunch" or "rent" says nothing about who it is.
      const cat = categorise({ amount: -1, desc: x.name }, {});
      x.paid ||= t.amount > 0 && !/\b(refund(ed)?|reversal|returned)\b/i.test(t.desc);
      x.initial ||= TITLE.test(P.payerName(t.desc)) || /^[a-z] /i.test(x.name);
      x.no ||= P.COMPANY.test(x.name) || !['Other', 'Gifts'].includes(cat) || /\b(refund|cash|cashback|atm|prize|dividend)\b/i.test(x.name) || /\b(ltd|limited|plc|llp|inv|invoice|wages?|salary|payroll|dwp|hmrc)\b/i.test(t.desc) || pay.has(P.payer(t.desc));
    }
    return Object.values(by).map(({ initial, paid, no, descs, ...x }) => {
      const full = /^\p{L}[\p{L}'.-]*( \p{L}[\p{L}'.-]*)+$/u.test(x.name), m = {};
      for (const t of x.list) { const k = P.monthOf(t.date); (m[k] ||= { in: 0, out: 0 })[t.amount < 0 ? 'out' : 'in'] += Math.abs(t.amount); }
      x.list.sort((a, b) => (a.date < b.date ? 1 : -1));
      return { ...x, descs: Object.values(descs), left: x.given - x.got, last: x.list[0]?.date || null, first: x.list[x.list.length - 1]?.date || null, maybe: full && !no && x.list.length > 0, sure: full && !no && x.list.length > 0 && (initial || paid), months: months.map((k) => ({ month: k, in: m[k]?.in || 0, out: m[k]?.out || 0 })) };
    }).sort((a, b) => b.given + b.got - a.given - a.got);
  }
  // Everyone who has paid you, most first. A shop only counts if it sent more than refunds.
  const payers = (o) => people(o).map((p) => ({ ...p, paid: p.list.filter((t) => t.amount > 0 && t.desc.search(REFUND) < 0) })).filter((p) => p.paid.length).map((p) => ({ ...p, total: p.paid.reduce((n, t) => n + t.amount, 0) })).sort((a, b) => b.total - a.total);
  // Everything that can be merged: every name in your payments, whoever they are. On Shops, each place comes first as it's shown there, then everyone else.
  function mergeable(o, shopsFirst = false) {
    const list = shopsFirst ? shops(o).map((x) => ({ id: x.key, desc: x.desc, keys: x.keys, times: x.times, out: x.total, in: 0 })) : [], seen = new Set(list.flatMap((x) => x.keys));
    for (const p of people(o)) { const keys = p.descs.map((d) => P.nameKey(d)).filter((k, i) => !seen.has(k) && !(shopsFirst && seen.has(P.nameKey(p.descs[i].replace(REFUND, ' '))))); if (keys.length) list.push({ id: `name:${p.key}`, desc: p.descs.find((d) => keys.includes(P.nameKey(d)) && d.search(REFUND) < 0) || p.descs.find((d) => keys.includes(P.nameKey(d))), name: p.name, keys, times: p.list.length, out: p.given, in: p.got }); }
    return list;
  }
  // Names that might be the same person written another way, such as P Brown, Paul Brown and Paul James Brown. Only ever suggested.
  function sameAs(x, all) {
    const w = (p) => p.key.split(' '), a = w(x);
    return all.filter((y) => {
      const b = w(y);
      if (y.key === x.key || !y.maybe || a.length < 2 || b.length < 2 || !(a[0] === b[0] || ((a[0].length === 1 || b[0].length === 1) && a[0][0] === b[0][0]))) return false;
      const more = (p) => [...p.key.split(' '), ...p.list.flatMap((t) => personWords(t.desc))].slice(1);
      return more(y).includes(a[a.length - 1]) || more(x).includes(b[b.length - 1]);
    });
  }
  const personWords = (desc) => P.payerName(desc).toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim().split(' ').slice(0, 4);

  // ---- who owes who ----
  // Each debt is one of: a payment to or from someone marked as a loan, a share of it, a gift or neither; a share of something you bought (`who` and `tx`);
  // something added by hand (`who`, `dir`); or settling up (`who`). Above zero they owe you, below zero you owe them.
  // Unmarked payments the other way pay it off by themselves, but only down to nothing.
  function owed(o, debts = []) {
    // A payment that never counts as spending can still be owed.
    const real = new Map(realOf({ ...o, tx: o.tx.map((t) => (t.skip ? { ...t, skip: false } : t)) }).map((t) => [t.id, t])), marked = new Set(), by = {}, sum1 = (t) => Math.abs(t.amount);
    const put = (desc, e) => { const key = personKey(o, desc); (by[key] ||= { key, name: personName(o, desc), who: desc, events: [] }).events.push(e); };
    debts.forEach((d, n) => {
      const t = d.tx ? real.get(d.tx) : null;
      if (d.tx && !t) return;
      if (t && !d.who) {
        marked.add(t.id);
        if (['loan', 'split'].includes(d.type)) put(t.desc, { id: d.id, n, tx: t, kind: d.type, date: t.date, change: (t.amount < 0 ? 1 : -1) * (d.type === 'split' ? Math.min(d.amount, sum1(t)) : sum1(t)) });
      } else if (d.type === 'settled') put(d.who, { id: d.id, n, kind: 'settled', date: d.date, most: d.amount });
      else if (t) put(d.who, { id: d.id, n, tx: t, kind: 'share', date: t.date, change: Math.min(d.amount, sum1(t)) });
      else put(d.who, { id: d.id, n, kind: 'hand', date: d.date, note: d.note, change: d.dir * d.amount });
    });
    for (const t of real.values()) if (!marked.has(t.id) && !isInterest(t)) { const x = by[personKey(o, t.desc)]; if (x) x.events.push({ tx: t, kind: 'auto', date: t.date, n: Infinity, most: sum1(t) }); }
    return Object.values(by).map((x) => {
      let left = 0, since = null;
      const events = [];
      for (const e of x.events.sort((a, b) => (a.date === b.date ? (a.n === b.n ? 0 : a.n - b.n) : a.date < b.date ? -1 : 1))) {
        const was = left;
        if (e.most != null) {
          // Money coming in pays off what they owe. Money going out pays off what you owe.
          if (!left || (e.kind === 'auto' && e.tx.amount > 0 !== left > 0)) continue;
          e.change = -Math.sign(left) * Math.min(e.most, Math.abs(left));
        }
        left += e.change;
        if (Math.sign(left) !== Math.sign(was)) since = left ? e.date : null;
        events.push({ ...e, left });
      }
      return { ...x, left, since, events: events.reverse() };
    });
  }

  // ---- suggested budgets ----
  // The middle month of up to the last six that were read from start to finish, rounded up a little. One odd month doesn't move it.
  function suggestBudgets(o, budgets = {}, no = {}, now = today()) {
    const real = realOf(o), span = readDays(o.accounts, real);
    if (!span) return [];
    const months = [];
    for (let m = +span.from.slice(8) <= 3 ? P.monthOf(span.from) : P.shiftMonth(P.monthOf(span.from), 1); m < P.monthOf(now) && addDays(P.shiftMonth(m, 1) + '-01', -1) <= span.to; m = P.shiftMonth(m, 1)) months.push(m);
    const last = months.slice(-6);
    if (last.length < 2) return [];
    const totals = last.map((m) => P.monthTotals(real, o.learned, m).cats), near = (a, b) => b && Math.abs(a - b) <= b * 0.25;
    return root.BG.categories(o.cats).filter((c) => !c.hidden && !['Income', 'Interest'].includes(c.id)).map(({ id: cat }) => {
      const v = totals.map((t) => t[cat] || 0).sort((a, b) => a - b), k = v.length >> 1, usual = Math.round(v.length % 2 ? v[k] : (v[k - 1] + v[k]) / 2), step = usual < 10000 ? 500 : 1000;
      return { cat, usual, amount: Math.ceil(usual / step) * step, low: v[0], high: v[v.length - 1], months: v.length, now: budgets[cat] || null };
    }).filter((x) => x.usual >= 300 && !near(x.amount, x.now) && !near(x.amount, no[x.cat])).sort((a, b) => b.usual - a.usual);
  }

  // The year in cards. Anything without enough behind it is null, so it gets left out.
  function wrapped(o, year, now = today()) {
    const real = realOf(o).filter((t) => t.date.startsWith(`${year}-`)), y = P.yearReview(year, real, o.learned, now);
    if (!y.read) return null;
    const chose = choice(o), days = calendar(o, year, now), places = {};
    for (const t of real) if (chose(t)) { const k = shopKey(o, t.desc), x = (places[k] ||= { key: k, desc: t.desc, spent: 0, times: 0, cat: categorise(t, o.learned) }); x.spent -= t.amount; x.times++; }
    const list = Object.values(places), top = (l, f) => [...l].sort((a, b) => f(b) - f(a) || b.spent - a.spent)[0] || null;
    const food = top(list.filter((x) => x.cat === 'Eating out'), (x) => x.times), day = top(days.filter((d) => d.bought).map((d) => ({ ...d, list: d.list.filter(chose) })), (d) => d.bought), run = quiet(days, now).best;
    const interest = sum(real.filter(isInterest), (t) => t.amount), prizes = real.filter((t) => t.amount > 0 && /\bprize\b/i.test(t.desc));
    return {
      year, in: y.in, out: y.out, kept: y.kept, payments: real.filter((t) => t.amount < 0).length, months: y.months.filter((m) => m.in || m.out).map((m) => m.month), from: y.from, whole: y.read === 12,
      shop: top(list, (x) => x.spent), food: food?.times >= 3 ? food : null, day, streak: run?.days >= 2 ? run : null, best: y.whole >= 2 ? y.best : null, cats: y.cats.slice(0, 5),
      earned: interest || prizes.length ? { interest, prizes: sum(prizes, (t) => t.amount), wins: prizes.length } : null,
    };
  }

  // Yes, wait or no, keeping back what you always keep back. Goes by the lowest your money is expected to get after buying it.
  // `points` is a forecast's days. The last four weeks only check that money isn't short soon after.
  function afford(points, price, buffer = 0) {
    const look = points.length - 29, after = Array(points.length);
    for (let i = points.length - 1, low = null; i >= 0; i--) after[i] = low = !low || points[i].total <= low.total ? points[i] : low;
    const at = after.findIndex((p, i) => i <= look && p.total - price >= buffer), low = after[Math.max(at, 0)];
    return { answer: at === 0 ? 'yes' : at > 0 ? 'wait' : 'no', on: at > 0 ? points[at].date : null, lowest: { date: low.date, total: low.total - price }, short: at < 0 ? buffer + price - Math.max(...after.slice(0, look + 1).map((p) => p.total)) : 0 };
  }

  // Every day from the first payment read up to today.
  function allDays(o, now = today()) {
    const span = readDays(o.accounts, realOf(o));
    if (!span) return [];
    const out = [];
    for (let y = +span.from.slice(0, 4); y <= +now.slice(0, 4); y++) out.push(...calendar(o, y, now));
    return out;
  }

  // ---- challenges ----
  // { type: 'quiet', target: days } { type: 'less', cat, target: pence } { type: 'save', target: pence }, each with from and to.
  // Every move between your everyday accounts and your savings or investments. Money taken back out is positive.
  function putAway(o, from, to) {
    const kind = Object.fromEntries(o.accounts.map((a) => [a.id, a.kind]));
    return o.tx.filter((t) => { const x = o.transfers.get(t.id); return x && kind[t.acc] === 'everyday' && t.date >= from && t.date <= to && (x.other ? kind[x.other] !== 'everyday' : x.why === 'savings'); });
  }
  function challenge(o, c, days, now = today()) {
    const span = readDays(o.accounts, realOf(o)), over = c.to < now, unread = over && (!span || span.to < c.to);
    const left = Math.max(0, daysBetween(now, c.to) + (over ? 0 : 1));
    let have = 0, state;
    if (c.type === 'quiet') {
      const own = days.filter((d) => d.date >= c.from && d.date <= c.to && d.read && d.date <= now);
      have = own.filter((d) => !d.bought && d.date < now).length;
      const today_ = own.find((d) => d.date === now);
      state = have >= c.target ? 'won' : unread ? 'waiting' : have + left - (today_?.bought ? 1 : 0) < c.target ? 'lost' : 'going';
    } else if (c.type === 'less') {
      have = spentOn(o, c.cat, c.from, c.to);
      state = have > c.target ? 'lost' : unread ? 'waiting' : over ? 'won' : 'going';
    } else {
      // What left your everyday accounts for savings, less anything taken back out.
      have = Math.max(0, sum(putAway(o, c.from, c.to), (t) => -t.amount));
      state = have >= c.target ? 'won' : unread ? 'waiting' : over ? 'lost' : 'going';
    }
    return { ...c, have, left, state, part: c.target ? Math.min(1, have / c.target) : have ? 1 : 0 };
  }

  // ---- guess your spending ----
  const NOT_FUN = new Set(['Bills', 'Subscriptions', 'Income', 'Interest', 'Cash', 'Other']);
  const weekOf = (d) => addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7));
  // What went out in each category, Monday to Sunday. The key is "week|category".
  function byWeek(o, real = realOf(o)) {
    const m = {};
    for (const t of real) if (t.amount < 0) for (const p of partsOf(t, o.learned)) { const k = weekOf(t.date) + '|' + p.cat; m[k] = (m[k] || 0) + p.amount; }
    return m;
  }
  // Every question left to ask, newest first: a category in a whole, fully read week from the last six months.
  // Only things you buy often, only weeks you bought some, and never one you've already guessed.
  function guessRounds(o, guesses = [], now = today()) {
    const real = realOf(o), span = readDays(o.accounts, real), done = new Set(guesses.map((g) => g.week + '|' + g.cat)), end = weekOf(now), start = addDays(end, -7 * 26), often = {};
    if (!span) return [];
    const all = Object.keys(byWeek(o, real)).map((k) => { const [week, cat] = k.split('|'); return { week, cat, to: addDays(week, 6) }; }).filter((r) => !NOT_FUN.has(r.cat) && r.week >= start && r.week < end && r.week >= span.from && r.to <= span.to);
    for (const r of all) often[r.cat] = (often[r.cat] || 0) + 1;
    return all.filter((r) => often[r.cat] >= 3 && !done.has(r.week + '|' + r.cat)).sort((a, b) => (a.week === b.week ? (a.cat < b.cat ? -1 : 1) : a.week < b.week ? 1 : -1));
  }
  const spentOn = (o, cat, from, to) => sum(realOf(o).filter((t) => t.date >= from && t.date <= to), (t) => partIn(t, cat, o.learned));
  // 100 for spot on. Being £5 out matters less on a big week than a small one.
  const score = (guess, actual) => Math.max(0, Math.round(100 - (Math.abs(guess - actual) / Math.max(actual, 1000)) * 100));
  // Your guesses and how close they were, latest guess first.
  function guessResults(o, guesses = []) {
    const spent = byWeek(o);
    return guesses.map((g) => { const actual = spent[g.week + '|' + g.cat] || 0; return { ...g, actual, score: score(g.guess, actual) }; }).reverse();
  }

  // ---- Premium Bonds ----
  // Prize fund rate (%) and odds against each £1 by draw, from nsandi.com/historical-interest-rates on 27 Dec 2026. Add new ones as they change.
  const DRAWS = [['2023-09', 4.65, 21000], ['2024-03', 4.4, 21000], ['2024-12', 4.15, 22000], ['2025-01', 4, 22000], ['2025-04', 3.8, 22000], ['2025-08', 3.6, 22000], ['2026-04', 3.3, 23000], ['2026-07', 3.8, 22000], ['2026-09', 4.35, 21000]];
  const isPrize = (t) => t.amount > 0 && /\bprize\b/i.test(t.desc);
  // Assumes what you hold now was held since `since`. Bonds go in the draw after being held for a whole calendar month.
  function bondsLuck({ accounts, tx }, { since, prizes = [], rate = null }, now = today()) {
    const held = sum(accounts.filter((a) => a.kind === 'bonds' && a.balance > 0), (a) => a.balance);
    if (!held || !since) return { held, draws: 0 };
    const first = [P.shiftMonth(P.monthOf(since), since.endsWith('-01') ? 1 : 2), DRAWS[0][0]].sort()[1], won = [...tx.filter(isPrize).map((t) => ({ id: t.id, date: t.date, amount: t.amount, read: true })), ...prizes].filter((p) => P.monthOf(p.date) >= first).sort((a, b) => (a.date < b.date ? 1 : -1));
    let expected = 0, none = 1, draws = 0;
    for (let m = first; m <= P.monthOf(now); m = P.shiftMonth(m, 1)) {
      const [, r, odds] = [...DRAWS].reverse().find(([d]) => d <= m);
      expected += (held * r) / 100 / 12; none *= (1 - 1 / odds) ** Math.floor(held / 100); draws++;
    }
    const got = sum(won, (p) => p.amount);
    return { held, draws, first, won, got, expected: Math.round(expected), none, savings: rate ? Math.round(((held * rate) / 100 / 12) * draws) : null, cut: first === DRAWS[0][0] && P.monthOf(since) < '2023-07', now: DRAWS[DRAWS.length - 1] };
  }

  // ---- badges ----
  function badges({ best, challenges, guesses, races = 0 }) {
    const won = challenges.filter((c) => c.state === 'won'), saved = Math.max(0, ...won.filter((c) => c.type === 'save').map((c) => c.target)), run = best?.days || 0, sharp = Math.max(0, ...guesses.map((g) => g.score));
    return [['3 quiet days', '3 days in a row with nothing bought', run >= 3], ['A quiet week', '7 days in a row with nothing bought', run >= 7], ['A quiet fortnight', '14 days in a row with nothing bought', run >= 14],
      ['First win', 'Win a challenge', won.length >= 1], ['On a roll', 'Win 5 challenges', won.length >= 5], ['Beat yourself', 'Win a spend less challenge', won.some((c) => c.type === 'less')], ['Put away £100', 'Win a saving challenge of £100 or more', saved >= 10000], ['Put away £500', 'Win a saving challenge of £500 or more', saved >= 50000],
      ['Good guess', 'Score 90 or more on a guess', sharp >= 90], ['Know yourself', 'Make 10 guesses', guesses.length >= 10], ['Photo finish', 'Spend less in a whole month than in the one before', races >= 1]].map(([name, how, got]) => ({ name, how, got }));
  }

  // ---- notifications ----
  // What's worth telling you about now, for the kinds you've switched on. Each has an id, so it's only ever shown once.
  function alerts(saved, now = today()) {
    const state = { ...saved, tx: root.BG.settle(saved), bills: P.billsOf(saved, now) }, W = root.BGWatch, on = state.alerts || {}, out = [];
    if (!root.BG.ALERTS.some((k) => on[k])) return out;
    const accounts = Object.values(state.accounts), transfers = root.BG.markTransfers(state.tx, accounts), money = (p) => (on.amounts ? fmt(p) : null), named = (s) => state.names?.[P.nameKey(s)] || P.payerName(s);
    const add = (kind, id, title, text) => out.push({ id: `${kind}|${id}`, title, text });
    if (on.move || on.late) {
      const plan = P.paydayPlan({ ...state, accounts, transfers, now });
      if (on.move) for (const s of plan.steps) if (!state.ticks?.[s.key] && s.by <= addDays(now, 1)) add('move', s.key, s.by <= now ? 'Money to move today' : 'Money to move tomorrow', on.amounts ? `Move ${money(s.amount)} to ${s.to.name}.` : 'Open BankGlance to see what and where.');
      if (on.late) for (const x of plan.income) if (x.late && !x.stopped) add('late', `${x.id}|${x.late}`, "Pay hasn't shown up", on.amounts ? `${named(x.name)} was expected by now, usually ${money(x.usual)}. Log in to your bank to check.` : 'Something you were expecting is late. Log in to your bank to check.');
    }
    if (on.price) for (const x of P.regulars(root.BG.findRecurring(state.tx, transfers, now, state.learned), state.regular, state.cancelled).shown) {
      // A big change waits for your say, so it's kept apart from the usual amount. A smaller one already is the usual amount.
      const [was, to, day] = x.jump ? [x.amount, x.jump, x.jumpOn] : [x.was, x.amount, x.since];
      if (was && to > was && daysBetween(day, now) <= 21) add('price', `${x.key}|${day}`, 'A price has gone up', on.amounts ? `${named(x.name)} was ${money(was)} and is now ${money(to)}.` : 'A regular payment went up. Open BankGlance to see which.');
    }
    const input = { ...state, accounts, transfers };
    const E = root.BGEarn;
    if (on.limit) { const w = E.weekLimit(input, state.limit, now); if (w && w.part >= 0.8) add('limit', w.start, w.left < 0 ? 'Over your weekly limit' : 'Most of your weekly limit is gone', on.amounts ? (w.left < 0 ? `${fmt(-w.left)} over, until Sunday.` : `${fmt(w.left)} left until Sunday.`) : 'Open BankGlance to see what is left.'); }
    if (on.offer) for (const f of E.offerList(input, state.offers, now)) if (f.state === 'open' && f.days <= 7) add('offer', `${f.id}|${f.by}`, 'A switch offer is running out', `${on.amounts ? `${f.bank}'s ${fmt(f.bonus)} bonus` : 'One of them'} still needs something doing${f.days ? `, with ${f.days} day${f.days === 1 ? '' : 's'} left` : ' today'}.`);
    if (on.rate) for (const r of E.rateList(input, now)) if (r.change < 0 && r.days <= 14) add('rate', `${r.a.id}|${r.on}`, 'An interest rate has dropped', on.amounts ? `${r.a.name} went from ${r.was}% to ${r.rate}%.` : 'Open BankGlance to see which account.');
    if (on.tax) { const t = E.taxPot(input, state, P.taxYear(now), now); if (t.over && !t.registered) add('tax', t.year, 'Your own work has passed the tax-free amount', `Register with HMRC by 5 October ${t.year + 1}, unless you already have.`); }
    if (on.checkin && root.BGKeep.checkDue(state, now)) add('checkin', root.BGKeep.checkMonth(now), 'Your monthly check-in is ready', 'Six short steps, a couple of minutes.');
    if (on.meter) for (const m of state.meters || []) { const last = m.readings.reduce((d, r) => (r.on > d ? r.on : d), ''); if (last && daysBetween(last, now) >= 30) add('meter', `${m.id}|${last}`, 'Time to read your meter', on.amounts ? `${m.name} was last read ${daysBetween(last, now)} days ago.` : 'One of your meters hasn\'t been read for a month.'); }
    if (on.contract) for (const c of root.BGAhead.contractList(input, state.contracts, now)) if (c.state === 'soon') add('contract', `${c.id}|${c.ends}`, 'A contract is about to end', on.amounts ? `${c.name} ends in ${c.days} day${c.days === 1 ? '' : 's'}${c.after ? `, then costs ${fmt(c.after)}` : ''}.${c.by && c.toNotice >= 0 ? ` Give notice by ${c.by.split('-').reverse().join('/')}.` : ''}` : 'Open BankGlance to see which.');
    if (on.shift) for (const j of state.jobs || []) for (const p of root.BGShift.payPeriods(input, state, j, now)) if (p.off != null && p.off < -200 && daysBetween(p.pay, now) >= 0 && daysBetween(p.pay, now) <= 14) add('shift', `${j.id}|${p.pay}`, 'Your pay is less than your shifts say', on.amounts ? `${j.name} paid ${fmt(p.came)}. Your shifts come to about ${fmt(p.net)}.` : 'Open BankGlance to compare them.');
    // Old gaps aren't news.
    if (on.gap) for (const g of root.BGDays.missing(input, state.fine, now).gaps) if (daysBetween(g.to, now) <= 21) add('gap', `${g.a.id}|${g.to}`, 'A payment may be missing', on.amounts ? `${g.a.name}'s balance and payments are ${fmt(Math.abs(g.amount))} apart. Log in and open its payments.` : 'A balance and its payments don\'t add up. Open BankGlance to see which.');
    if (on.owed) for (const x of owed(input, state.debts)) if (x.left > 0 && daysBetween(x.since, now) >= 30) add('owed', `${x.key}|${x.since}`, "You're still owed money", on.amounts ? `${x.name} has owed you ${fmt(x.left)} since ${x.since.split('-').reverse().join('/')}.` : 'Someone has owed you for a month or more. Open BankGlance to see who.');
    if (on.ends) for (const x of P.endings(input, now)) if (!x.over && x.days <= 14) add('ends', `${x.a.id}|${x.ends}`, 'A saver is about to finish', on.amounts ? `${x.a.name} finishes in ${x.days} day${x.days === 1 ? '' : 's'}.${x.back ? ` You should get about ${fmt(x.back)} back.` : ''}` : 'One of your savers finishes in the next two weeks. Open BankGlance to see which.');
    const short = (d) => d.split('-').reverse().join('/'), look = 'Open BankGlance to see which.';
    if (on.odd) for (const x of W.odd(input, state.fine, now)) if (daysBetween(x.t.date, now) <= 14) add('odd', x.id, { twice: 'Charged twice?', big: 'Much more than usual', new: 'A big payment somewhere new' }[x.kind], on.amounts ? `${named(x.t.desc)}, ${fmt(-x.t.amount)} on ${short(x.t.date)}.` : look);
    if (on.refund) for (const r of W.refunds(input, state.refunds, now)) if (r.state === 'late') add('refund', r.id, "A refund hasn't arrived", on.amounts ? `${named(r.t.desc)} still owes you ${fmt(r.amount)}.` : look);
    if (on.trial) for (const x of W.trials(input, state.trials, now)) if (x.days >= 0 && x.days <= 2) add('trial', `${x.id}|${x.ends}`, `A free trial ends ${['today', 'tomorrow', 'in 2 days'][x.days]}`, on.amounts ? `Cancel ${x.name} or it will charge you ${fmt(x.amount)}.` : look);
    if (on.cancelled) for (const x of W.cancelled(input, state.cancelled, state.fine)) if (x.again[0]) add('cancelled', x.again[0].id, 'Something you cancelled charged you', on.amounts ? `${named(x.name)} took ${fmt(-x.again[0].amount)} on ${short(x.again[0].date)}.` : look);
    if (on.yearly) for (const y of W.yearlyPlan(state, now)) if (y.days <= 14) add('yearly', `${y.id}|${y.on}`, 'A yearly bill is due soon', on.amounts ? `${named(y.name)}, ${fmt(y.amount)} on ${short(y.on)}.` : look);
    if (on.week && new Date(now + 'T00:00:00Z').getUTCDay() === 1) { const w = W.week({ ...input, settings: state.settings }, addDays(now, -7), now); if (w.read) add('week', w.start, 'Your week is ready', on.amounts ? `You spent ${fmt(w.spent)} last week${w.usual == null ? '' : `, against a usual ${fmt(w.usual)}`}.` : 'Open BankGlance for a look back at last week.'); }
    if (on.roundup && state.roundup && new Date(now + 'T00:00:00Z').getUTCDay() === 1) { const r = root.BGMore.roundUps(input, state.roundup, now), w = r.weeks[1]; if (w?.due) add('roundup', w.start, 'Your round-ups are ready', on.amounts ? `${fmt(w.due)} of spare change from last week. Move it to your savings, then tick it off.` : 'Open BankGlance to see how much spare change to move.'); }
    // Only while it's news. One passed before that never shows.
    if (on.milestone) { const m = root.BGMore.milestones(input, now).passed[0]; if (m?.sure && daysBetween(m.on, now) <= 14) add('milestone', m.amount, 'You reached a savings milestone', on.amounts ? `You've got ${fmt(m.amount, { dp: 0 })} saved.` : 'Open BankGlance to see which.'); }
    if (on.invoice) for (const i of P.invoiceList(state.invoices, P.realTx(state.tx, transfers, accounts), state.names, now)) if (i.state === 'late') add('invoice', `${i.id}|${i.due}`, 'An invoice is late', on.amounts ? `${i.who} hasn't paid ${i.number ? `invoice ${i.number}, ` : ''}${fmt(i.amount)}. It was due on ${short(i.due)}.` : look);
    if (on.note) for (const n of state.stickies || []) if (n.back && n.back <= now && n.back >= root.BG.addDays(now, -7)) add('note', `${n.id}|${n.back}`, 'A note for today', on.amounts ? n.text.slice(0, 120) : look);
    // One you made yourself is worth its own words, since you chose them.
    if (on.own) for (const x of root.BGPlus.ownAlerts(input, state.mine, now)) for (const h of x.fresh) add('own', `${x.id}|${h.id}`, on.amounts ? x.name : 'One of your alerts', on.amounts ? (h.t ? `${named(h.t.desc)}, ${fmt(h.amount)} on ${short(h.on)}.` : `${fmt(h.amount)} in the ${x.per} from ${short(h.start)}.`) : look);
    if (on.doc) for (const d of root.BGPlus.docDates(state.docs, now)) if (d.state === 'soon' || (d.days < 0 && d.days >= -14)) add('doc', `${d.id}|${d.ends}|${d.days < 0 ? 'over' : 'soon'}`, d.days < 0 ? 'Something has run out' : 'Something runs out soon', on.amounts ? `${d.name} ${d.days < 0 ? 'ran' : 'runs'} out on ${short(d.ends)}.` : look);
    if (on.capsule) for (const c of state.capsules || []) if (c.opens <= now && !c.seen && c.opens >= addDays(now, -30)) add('capsule', c.id, 'A time capsule is ready to open', 'You left it for today. See what you said.');
    if (on.vehicle) for (const v of state.vehicles || []) for (const [k, n] of [['mot', 'MOT'], ['tax', 'tax'], ['insurance', 'insurance']]) if (v[k] && daysBetween(now, v[k]) <= 30 && daysBetween(now, v[k]) >= -14) add('vehicle', `${v.id}|${k}|${v[k]}`, 'MOT, tax or insurance is due', on.amounts ? `${v.name}: ${n} by ${short(v[k])}.` : look);
    if (on.card) for (const c of root.BGTidy.cards(state.cards, now)) if (c.state === 'soon') add('card', `${c.id}|${c.ends}`, 'A gift card is about to run out', on.amounts ? `${c.name} runs out on ${short(c.ends)}${c.value ? `, with ${fmt(c.value)} left` : ''}.` : look);
    if (on.receipt) for (const r of root.BGExtra.receiptList(state.receipts, state.tx, now)) if (r.warn) add('receipt', `${r.id}|${r.warn}|${r[r.warn]}`, r.warn === 'back' ? 'Last chance to return something' : 'A warranty is about to end', on.amounts ? `${r.name}: ${r.warn === 'back' ? 'the last day to take it back is' : 'the warranty ends on'} ${short(r[r.warn])}.` : look);
    if (on.record) for (const r of root.BGPlay.records(input, root.BGMore.streak(input, now).days, now)) if (r.fresh) add('record', `${r.key}|${r.to}`, 'You beat your record', on.amounts ? `${r.name}: ${r.days ? `${r.value} days` : fmt(r.value)}, from ${r.days ? r.was : fmt(r.was)} before.` : 'Open BankGlance to see which.');
    // At most once a week for each account.
    if (on.low) for (const x of root.BGExtra.lowSoon(input, state.low, now)) add('low', `${x.a.id}|${W.monday(now)}`, x.already ? 'An account is running low' : 'An account is about to run low', on.amounts ? `${x.a.name} ${x.already ? `has ${fmt(x.a.balance)}` : `could be down to about ${fmt(x.total)} on ${short(x.on)}`}${x.names.length ? `, with ${x.names.map(named).slice(0, 2).join(' and ')} still to go out` : ''}.` : 'Open BankGlance to see which, and what to move.');
    if (on.stale) {
      const by = {};
      for (const a of accounts) if (a.bank && a.balanceAt && a.kind !== 'bonds' && !(by[a.bank] < a.balanceAt)) by[a.bank] = a.balanceAt;
      // One each, so each can open its own login page. 0 days means never.
      for (const [bank, d] of Object.entries(by).sort((a, b) => (a[1] < b[1] ? -1 : 1))) { const wait = state.stale?.[bank] ?? 7, n = daysBetween(d, now); if (wait && n >= wait) add('stale', `${bank}|${d}`, `${bank} is out of date`, `Last read ${n} days ago. ${root.BG.LOGIN[bank] ? 'Press this to open its login page.' : 'Log in to it to refresh your numbers.'}`); }
    }
    if (on.backup && accounts.length && (!state.backupAt || daysBetween(state.backupAt, now) > 30)) add('backup', `${state.backupAt || 'never'}|${P.monthOf(now)}`, 'Time for a backup', 'Your BankGlance backup is missing or over a month old. Save one in Settings.');
    return out.filter((a) => !state.told?.[a.id]);
  }

  root.BGFun = { shopTx, putAway, readTo, allDays, challenge, guessRounds, spentOn, score, guessResults, bondsLuck, isPrize, people, sameAs, payers, mergeable, personKey, owed, suggestBudgets, badges, alerts, readDays, choice, calendar, quiet, shopKey, shops, wrapped, afford };
  if (typeof module !== 'undefined') module.exports = root.BGFun;
})(globalThis);
