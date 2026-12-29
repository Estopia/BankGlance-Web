// Keeping on top of things: guesses to check, money to chase, and a tax year's records in one file.
(function (root) {
  const { today, addDays, daysBetween, merchant, categorise, isInterest, fmt } = root.BG, P = root.BGPlans, F = root.BGFun, W = root.BGWatch;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);

  // ---- tidy up ----
  // Every place whose category was only guessed, with the ones that couldn't be guessed at all first. Nothing you or a rule chose is in it.
  function tidyList(o, s) {
    const by = {}, done = { sure: 0, all: 0 };
    for (const t of P.realTx(o.tx, o.transfers, o.accounts)) {
      if (t.amount >= 0 || t.skip) continue;
      done.all++;
      if (t.parts?.length || root.BGWhy.chosenBy(t, s).by !== 'guess') { done.sure++; continue; }
      const key = merchant(t.desc); (by[key] ||= { key, list: [] }).list.push(t);
    }
    const list = Object.values(by).map((x) => { x.list.sort(byDate); const cat = categorise(x.list[0], o.learned); return { ...x, id: x.list[0].id, desc: x.list[0].desc, cat, lost: cat === 'Other', spent: sum(x.list, (t) => -t.amount), times: x.list.length, last: x.list[0].date }; });
    return { list: list.sort((a, b) => b.lost - a.lost || b.spent - a.spent || (a.key < b.key ? -1 : 1)), ...done };
  }

  // ---- chasing ----
  // Money that should have come by now, oldest first. `soon` is money that's expected but isn't late. Someone you've chased keeps the dates.
  function chase(o, s, now = today()) {
    const late = [], soon = [], real = P.realTx(o.tx, o.transfers, o.accounts), at = Object.fromEntries(o.accounts.map((a) => [a.id, a]));
    const add = (l, x) => { const on = s.chased?.[x.id] || []; l.push({ ...x, days: daysBetween(x.since, now), chased: on, last: on.at(-1) || null }); };
    for (const x of F.owed(o, s.debts)) if (x.left > 0) add(late, { id: `person|${x.key}|${x.since}`, kind: 'person', name: x.name, amount: x.left, since: x.since });
    for (const g of s.groups || []) for (const p of root.BGDays.groupSettle(o, g, s.debts).pays) if (p.mine?.dir === 1 && !p.link) add(late, { id: `group|${g.id}|${p.mine.person}`, kind: 'group', name: g.people.find((y) => y.id === p.mine.person)?.name, amount: p.amount, since: g.costs.filter((c) => !c.back).reduce((d, c) => (d && d < c.date ? d : c.date), null) || now, about: g.name });
    for (const i of P.invoiceList(s.invoices, real, s.names, now)) if (i.state !== 'paid') add(i.days < 0 ? late : soon, { id: `invoice|${i.id}`, kind: 'invoice', name: i.who, amount: i.amount, since: i.due, about: i.number || null, sent: i.sent, maybe: !!i.maybe });
    for (const r of W.refunds(o, s.refunds, now)) if (r.state !== 'back') add(r.by < now ? late : soon, { id: `refund|${r.id}`, kind: 'refund', desc: r.t.desc, amount: r.amount, since: r.by, bought: r.t.date, maybe: r.state === 'maybe' });
    // Pay: what an income expected, and any week a tracker says was missed. One that does both is only listed once.
    const tracked = (s.trackers || []).map((t) => ({ t, r: root.BGShift.tracker(o, t, now), is: P.paidBy([t.key], real, s.names, [t.name]) }));
    for (const { t, r } of tracked) for (const m of r.missed) if (daysBetween(m.due, now) <= 90) add(late, { id: `pay|${t.key}|${m.due}`, kind: 'pay', desc: t.name, amount: r.usual, since: m.due, read: true });
    for (const x of P.readyIncomes(s.incomes, real, o.accounts, s.learned, now, s.names)) if (x.late && !x.stopped && !tracked.some(({ is }) => is(x.name) || is(x.key))) add(late, { id: `pay|${x.key || x.id}|${x.late}`, kind: 'pay', desc: x.name, amount: x.usual || null, since: x.late, read: (at[x.acc]?.txAt || '') >= x.late, bank: at[x.acc]?.bank || null });
    const order = (a, b) => (a.since < b.since ? -1 : a.since > b.since ? 1 : 0);
    return { late: late.sort(order), soon: soon.sort(order), total: sum(late, (x) => x.amount || 0) };
  }
  const say = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long' });
  // Words to copy. Always with the real amount, as it's for them, and never with your bank details.
  function chaseText(x, { firm = false, name = x.name, now = today() } = {}) {
    const money = x.amount ? fmt(x.amount) : 'it', by = say(addDays(now, 7)), hi = `Hi ${['person', 'group'].includes(x.kind) ? String(name).split(' ')[0] : name},`;
    const lines = {
      person: firm ? `You still owe me ${money} from ${say(x.since)}. Please can you send it by ${by}?` : `Could you send me the ${money} from ${say(x.since)} when you get a chance?`,
      group: firm ? `You still owe me ${money} for ${x.about}. Please can you send it by ${by}?` : `Your part of ${x.about} comes to ${money}. Could you send it when you get a chance?`,
      invoice: firm ? `Invoice ${x.about ? `${x.about} ` : ''}for ${money} was due on ${say(x.since)} and I haven't had it yet. Please pay it by ${by}, or tell me if something is wrong with it.` : `A quick reminder that invoice ${x.about ? `${x.about} ` : ''}for ${money} was due on ${say(x.since)}. Could you let me know when it will be paid?`,
      refund: firm ? `I was due a refund of ${money} by ${say(x.since)} for something I bought on ${say(x.bought || x.since)}, and it hasn't arrived. Please pay it by ${by}, or tell me why it's late.` : `I'm waiting for a refund of ${money} for something I bought on ${say(x.bought || x.since)}. Could you check when it will be paid?`,
      pay: firm ? `My payment due on ${say(x.since)}${x.amount ? `, usually ${money},` : ''} still hasn't arrived. Please can you tell me by ${by} when it will be paid?` : `I was expecting a payment on ${say(x.since)}${x.amount ? `, usually ${money}` : ''}, and I can't see it yet. Could you check it for me?`,
    };
    return `${hi}\n\n${lines[x.kind]}\n\nThanks`;
  }

  // ---- how long your money lasts ----
  const YEAR = 365.25, MOST = 3653;
  // With nothing coming in but the income you've ticked. Uses the same accounts and usual month as Safety net, then takes yearly bills and big costs on their days.
  function cushion(o, s, now = today()) {
    const net = W.safetyNet(o, s.net, now), real = P.realTx(o.tx, o.transfers, o.accounts), costs = root.BGExtra.costsAhead(s, o.accounts, now), yearly = new Set((s.yearly || []).map((y) => y.id));
    const income = P.readyIncomes(s.incomes, real, o.accounts, s.learned, now, s.names).filter((x) => !x.stopped && x.month > 0).map((x) => ({ id: x.id, name: x.name, month: x.month, ends: x.ends || null, on: !!s.net?.keep?.[x.id] })), kept = income.filter((x) => x.on);
    // Bills and standing orders to other people over the next year, as a month's worth. Moving money to yourself isn't a bill.
    const out = P.moneyMoves({ ...o, now }, addDays(now, 365)).events.filter((e) => e.amount < 0 && !e.to && !e.into && !yearly.has(e.id)), bills = Math.round(sum(out, (e) => -e.amount) * 30.4375 / 365);
    const ones = {}; for (const c of [...costs.list, ...costs.later]) for (let on = c.on, n = 0; on >= now && daysBetween(now, on) <= MOST; on = c.yearly ? P.dayIn(`${+c.on.slice(0, 4) + ++n}-${c.on.slice(5, 7)}`, +c.on.slice(8)) : '') { (ones[on] ||= []).push(c); if (!c.yearly) break; }
    const run = (month) => {
      let left = net.have, in1 = null, d = now; const points = [{ date: now, total: left, sure: true }], hits = [];
      for (let i = 1; i <= MOST; i++) {
        d = addDays(now, i); left -= month / 30.4375; for (const x of kept) if (!x.ends || d <= x.ends) left += x.month / 30.4375;
        for (const c of ones[d] || []) { left -= c.amount; hits.push({ id: `${c.id}|${d}`, name: c.name, amount: c.amount, on: d }); }
        if (left < 0) { in1 = d; break; }
        if (d.endsWith('-01')) points.push({ date: d, total: Math.round(left), sure: true });
      }
      points.push({ date: d, total: in1 ? 0 : Math.round(left), sure: true });
      // Money that would last for ten years or more is only said to do that.
      return { month, points: points.filter((p) => in1 || p.date <= addDays(now, Math.ceil(YEAR * 5))), out: in1, days: in1 ? daysBetween(now, in1) : null, hits, short: net.goal == null ? 0 : net.short };
    };
    return { net, income, bills, normal: net.usual == null ? null : run(net.usual), lean: bills ? run(bills) : null };
  }

  // ---- cutting back ----
  // Your usual month for everything that isn't a bill, from whole months only. A budget covers a whole category, so `full` has its bills and subscriptions too.
  function cutBack(o, s, now = today()) {
    const real = P.realTx(o.tx, o.transfers, o.accounts), span = F.readDays(o.accounts, real), months = [];
    if (span) for (let m = +span.from.slice(8) <= 3 ? P.monthOf(span.from) : P.shiftMonth(P.monthOf(span.from), 1); m < P.monthOf(now) && addDays(P.shiftMonth(m, 1) + '-01', -1) <= span.to; m = P.shiftMonth(m, 1)) months.push(m);
    const last = months.slice(-6), listed = P.listedIn({ ...o, now }), subs = P.regulars(root.BG.findRecurring(real, o.transfers, now, s.learned), s.regular, s.cancelled).shown.filter((x) => !listed({ desc: x.name, amount: -x.amount }));
    const list = subs.map((x) => ({ id: x.id, name: x.name, amount: x.amount, cat: categorise({ desc: x.name, amount: -x.amount }, s.learned) }));
    if (last.length < 3) return { months: last.length, cats: [], subs: list };
    // Somewhere you also go all the time can have one payment that looks like a subscription. Only that one is left out there.
    const times = {}; for (const t of real) if (t.amount < 0) times[merchant(t.desc)] = (times[merchant(t.desc)] || 0) + 1;
    const inSub = (t) => subs.some((x) => merchant(x.name) === merchant(t.desc) && (times[merchant(t.desc)] <= x.times * 1.5 + 1 || Math.abs(-t.amount - x.amount) <= x.amount * 0.15)), loose = real.filter((t) => !inSub(t) && !listed(t)), all = last.map((m) => P.monthTotals(real, o.learned, m).cats), some = last.map((m) => P.monthTotals(loose, o.learned, m).cats);
    const usual = (l, cat) => { const v = l.map((t) => t[cat] || 0).sort((a, b) => a - b), k = v.length >> 1; return Math.round(v.length % 2 ? v[k] : (v[k - 1] + v[k]) / 2); };
    return { months: last.length, subs: list, cats: root.BG.categories(o.cats).filter((c) => !['Income', 'Interest', 'Bills', 'Transfer'].includes(c.id)).map(({ id: cat }) => ({ cat, usual: usual(some, cat), full: usual(all, cat), budget: s.budgets?.[cat] || null })).filter((x) => x.usual >= 100).sort((a, b) => b.usual - a.usual) };
  }
  // What you'd keep, with `to` the new amount for a category and `off` the subscriptions switched off.
  function cutTotals(c, to = {}, off = {}) {
    const cuts = c.cats.map((x) => ({ ...x, cut: Math.max(0, x.usual - (to[x.cat] ?? x.usual)) })), gone = c.subs.filter((x) => off[x.id]), month = sum(cuts, (x) => x.cut) + sum(gone, (x) => x.amount);
    return { month, year: month * 12, five: month * 60, budgets: cuts.map((x) => ({ cat: x.cat, amount: x.full - x.cut - sum(gone.filter((g) => g.cat === x.cat), (g) => g.amount), touched: x.cut > 0 || gone.some((g) => g.cat === x.cat) })).filter((x) => x.touched).map(({ cat, amount }) => ({ cat, amount: Math.max(100, amount) })) };
  }

  // ---- what something really costs ----
  // Every payment towards a thing you own, each counted once, less refunds and what you sold it for.
  function things(o, s, now = today()) {
    const by = new Map(o.tx.map((t) => [t.id, t])), real = P.realTx(o.tx, o.transfers, o.accounts), backs = W.refunds(o, s.refunds, now).filter((r) => r.state === 'back');
    return (s.things || []).map((x) => {
      const until = x.sold?.on || now, contract = (s.contracts || []).find((c) => c.id === x.contract) || null, keys = new Set([x.key, contract?.key].filter(Boolean)), seen = new Set(), list = [];
      for (const p of x.parts) { const t = by.get(p.tx); if (!t || seen.has(t.id)) continue; seen.add(t.id); const all = Math.abs(t.amount), n = Math.min(p.amount || all, all); list.push({ id: t.id, t, amount: t.amount < 0 ? n : -n, part: n < all, hand: true }); }
      for (const r of backs) { const p = list.find((y) => y.t.id === r.tx && y.amount > 0); if (p && !seen.has(r.got.id)) { seen.add(r.got.id); list.push({ id: r.got.id, t: r.got, amount: -Math.min(r.got.amount, p.amount), back: true }); } }
      for (const t of real) if (keys.size && t.amount < 0 && t.date >= x.from && t.date <= until && !seen.has(t.id) && keys.has(merchant(t.desc))) { seen.add(t.id); list.push({ id: t.id, t, amount: -t.amount, regular: true }); }
      list.sort((a, b) => byDate(a.t, b.t));
      const paid = sum(list, (y) => y.amount), total = paid - (x.sold?.amount || 0), months = Math.max(1, daysBetween(x.from, until) / (YEAR / 12));
      return { ...x, list, contract, paid, total, months, month: Math.round(total / months), each: x.uses ? Math.round(total / x.uses) : null };
    }).sort((a, b) => !!a.sold - !!b.sold || b.total - a.total);
  }

  // ---- gift cards and points ----
  function cards(list = [], now = today()) {
    return list.map((c) => {
      const used = sum(c.log || [], (x) => x.amount), left = Math.max(0, c.amount - used), days = c.ends ? daysBetween(now, c.ends) : null;
      // `each` is what 100 points are worth, in pence. Without it, points are just points.
      const value = c.kind === 'gift' ? left : c.each ? Math.round(left * c.each / 100) : null;
      return { ...c, log: [...(c.log || [])].sort((a, b) => (a.on < b.on ? 1 : a.on > b.on ? -1 : 0)), used, left, value, days, state: !left ? 'empty' : days != null && days < 0 ? 'over' : days != null && days <= c.remind ? 'soon' : 'on' };
    }).sort((a, b) => ['soon', 'on', 'over', 'empty'].indexOf(a.state) - ['soon', 'on', 'over', 'empty'].indexOf(b.state) || (a.ends || '9') .localeCompare(b.ends || '9') || (a.name < b.name ? -1 : 1));
  }

  // ---- a tax year's records ----
  // Letters a file's name can't have are taken out, on a Mac or on Windows.
  const fileName = (t) => String(t).replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90).replace(/[. ]+$/, '') || 'file';
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const plain = (p) => (p / 100).toFixed(2), long = (d) => `${say(d)} ${d.slice(0, 4)}`;
  // An invoice as a page on its own, which opens anywhere and prints.
  function invoicePage(me = {}, i) {
    const Wk = root.BGWork, br = (t) => esc(t).replace(/\n/g, '<br>'), cell = (t) => `<td class="n">${t}</td>`;
    return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Invoice ${esc(i.number || '')} ${esc(i.who)}</title><style>body{font:15px/1.5 system-ui,sans-serif;color:#131a2c;max-width:760px;margin:40px auto;padding:0 24px}header{display:flex;justify-content:space-between;gap:24px}header p{text-align:right}table{width:100%;border-collapse:collapse;margin:30px 0}td,th{text-align:left;padding:9px 0;border-top:1px solid #d5dae5}.n{text-align:right}.t td{font-weight:700;border-top:2px solid #131a2c}</style>
<header><div><h1>Invoice</h1>${i.number ? `Number ${esc(i.number)}` : ''}</div><p><strong>${esc(me.trading || me.name || '')}</strong>${[me.trading && me.name, me.address, me.email, me.phone].filter(Boolean).map((x) => `<br>${br(x)}`).join('')}</p></header>
<p>To<br><strong>${esc(i.who)}</strong>${i.address ? `<br>${br(i.address)}` : ''}</p><p>Invoice date: ${long(i.sent)}${i.supplied ? `<br>Work done on: ${long(i.supplied)}` : ''}<br>Pay by: ${long(i.due)}</p>
<table><tr><th>What</th><th class="n">How many</th><th class="n">Each</th><th class="n">Amount</th></tr>${i.lines.map((l) => `<tr><td>${esc(l.what)}</td>${cell(l.qty / 100)}${cell(fmt(l.price))}${cell(fmt(Wk.lineTotal(l)))}</tr>`).join('')}<tr class="t"><td colspan="3">Total to pay</td>${cell(fmt(i.amount))}</tr></table>
${me.sort || me.acc ? `<p>How to pay<br>${esc(me.bank || me.name || '')}<br>Sort code ${esc(me.sort)}, account ${esc(me.acc)}</p>` : ''}${[i.note, me.note].filter(Boolean).map((n) => `<p>${br(n)}</p>`).join('')}</html>\n`;
  }
  // Everything the Tax page counts for a year, as files. `photos` still need their pictures added. `name` gives a payment the name you use.
  function taxPack(o, s, year, name = (x) => x.name, now = today()) {
    const r = root.BGEarn.taxPot(o, s, year, now), dir = `BankGlance tax ${year} to ${year + 1}/`, files = [], add = (path, data) => files.push({ name: dir + path, data }), seen = {};
    const once = (path, end) => { const k = (path + end).toLowerCase(); seen[k] = (seen[k] || 0) + 1; return path + (seen[k] > 1 ? ` ${seen[k]}` : '') + end; };
    const receipts = s.receipts || [], of = (c) => receipts.find((x) => x.tx && x.tx === c.id) || null;
    const costs = r.costs.filter((c) => !c.trip), missing = costs.filter((c) => !of(c)?.photo), photos = costs.filter((c) => of(c)?.photo).map((c) => ({ id: of(c).id, name: dir + once(`Receipts/${c.date} ${fileName(name(c))} ${plain(c.amount)}`, '.jpg') }));
    // Invoices belong to the year they were paid in, as that's how the Tax page counts them.
    const paid = new Set(r.income.map((x) => x.id)), mine = P.invoiceList(s.invoices, P.realTx(o.tx, o.transfers, o.accounts), s.names, now).filter((i) => i.state === 'paid' && (paid.has(i.t?.id) || paid.has(i.id)));
    const made = mine.filter((i) => i.lines?.length), rows = [...r.income].reverse();
    const interest = o.tx.filter((t) => isInterest(t) && t.amount > 0 && t.date >= r.from && t.date <= r.to).sort(byDate).reverse(), accs = Object.fromEntries(o.accounts.map((a) => [a.id, a]));
    const keep = `31 January ${year + 7}`;
    add('Summary.txt', [`Tax year ${year} to ${year + 1} (${long(r.from)} to ${long(r.to)})`, `Saved from BankGlance on ${long(now)}`, '', `Work income: ${fmt(r.gross)} from ${rows.length} payment${rows.length === 1 ? '' : 's'}`, `Costs: ${fmt(r.spent)}, including ${fmt(r.travel.worth)} for travel`, `Profit: ${fmt(r.profit)}`, ...(r.bill ? ['', `Tax and National Insurance on it, about: ${fmt(r.bill.total)}`, r.way === 'allowance' ? "This takes off the £1,000 trading allowance instead of your costs. You can't use both." : r.way === 'costs' ? 'This takes off your costs instead of the £1,000 trading allowance. You can\'t use both.' : 'Work income of £1,000 or less in a tax year is tax-free.'] : []),
      '', `Interest read from your banks: ${fmt(sum(interest, (t) => t.amount))}`, '', missing.length ? `Costs with no receipt photo (${missing.length}):` : costs.length ? 'Every cost has a receipt photo.' : 'No costs were counted.', ...missing.map((c) => `  ${c.date}  ${fmt(c.amount)}  ${name(c)}`),
      '', `Keep these until at least ${keep}. HMRC asks for 5 years after the 31 January deadline.`, "These are your own records and an estimate. They aren't a tax return, and nothing has been sent to HMRC.", 'This file is not locked. Your invoices can have your address and bank details in them.', ''].join('\r\n'));
    add('Income.csv', W.csv(['Date', 'From', 'Amount (£)', 'Invoice'], rows.map((x) => [x.date, name(x), plain(x.amount), mine.filter((i) => i.t?.id === x.id || i.id === x.id).map((i) => i.number || 'Yes').join(', ')])));
    add('Costs.csv', W.csv(['Date', 'To', 'Amount (£)', 'Receipt photo'], [...costs].reverse().map((c) => [c.date, name(c), plain(c.amount), of(c)?.photo ? 'Yes' : 'No'])));
    if (r.travel.list.length) add('Travel.csv', W.csv(['Date', 'Where', 'Miles', 'By', 'Worth (£)'], [...r.travel.list].reverse().map((t) => [t.on, t.where, (t.far / 10).toFixed(1), t.by, plain(t.worth || 0)])));
    if (interest.length) add('Interest.csv', W.csv(['Date', 'Bank', 'Account', 'ISA', 'Amount (£)'], interest.map((t) => [t.date, accs[t.acc]?.bank || '', accs[t.acc]?.name || '', P.isIsa(accs[t.acc] || {}) ? 'Yes' : 'No', plain(t.amount)])));
    for (const i of made) add(once(`Invoices/${i.number ? `${fileName(i.number)} ` : ''}${fileName(i.who)}`, '.html'), invoicePage(s.me || {}, i));
    return { r, files, photos, missing, costs, invoices: made, plain: mine.length - made.length, interest, keep, file: `bankglance-tax-${year}-to-${year + 1}.zip` };
  }

  // A zip file, with nothing squashed, as photos already are. Each file is `{ name, data }`, with words or bytes.
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  function zip(files, when = new Date()) {
    const enc = new TextEncoder(), out = [], list = []; let at = 0;
    const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1), day = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
    const pack = (parts) => { const b = new Uint8Array(parts.reduce((n, [, size]) => n + size, 0)), v = new DataView(b.buffer); let i = 0; for (const [n, size] of parts) { size === 2 ? v.setUint16(i, n, true) : v.setUint32(i, n >>> 0, true); i += size; } return b; };
    const put = (b) => { out.push(b); at += b.length; };
    for (const f of files) {
      const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data; let c = 0xffffffff;
      for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 255] ^ (c >>> 8);
      // 0x800 says the names are in UTF-8.
      const same = [[20, 2], [0x800, 2], [0, 2], [time, 2], [day, 2], [(c ^ 0xffffffff) >>> 0, 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]], from = at;
      put(pack([[0x04034b50, 4], ...same])); put(name); put(data);
      list.push([pack([[0x02014b50, 4], [20, 2], ...same, [0, 2], [0, 2], [0, 2], [0, 4], [from, 4]]), name]);
    }
    const start = at; for (const [head, name] of list) { put(head); put(name); }
    put(pack([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [at - start, 4], [start, 4], [0, 2]]));
    const all = new Uint8Array(at); let i = 0; for (const b of out) { all.set(b, i); i += b.length; } return all;
  }

  root.BGTidy = { tidyList, chase, chaseText, fileName, invoicePage, taxPack, zip, cushion, cutBack, cutTotals, things, cards };
  if (typeof module !== 'undefined') module.exports = root.BGTidy;
})(globalThis);
