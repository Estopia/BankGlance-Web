const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../../shared/core.js'), { ops, empty } = require('../../shared/ops.js'), P = require('../../shared/plans.js'), F = require('../../shared/fun.js'), W = require('../../shared/watch.js');
const now = '2026-12-27', day = (n) => B.addDays(now, -n);
const make = (rows) => { const s = empty(); s.accounts.c = { id: 'c', name: 'FlexOne', bank: 'Nationwide', kind: 'everyday', balance: 100000, balanceAt: now }; s.tx = rows.map(([date, amount, desc], i) => ({ id: 't' + i, acc: 'c', date, amount, desc })); return s; };
const I = (s) => { const accounts = Object.values(s.accounts), tx = B.settle(s); return { ...s, accounts, tx, transfers: B.markTransfers(tx, accounts) }; };
const odd = (rows, fine) => W.odd(I(make(rows)), fine, now).map((x) => x.id);

test('odd: the same place and amount within a day, once', () => {
  assert.deepEqual(odd([[day(5), -1250, 'PIZZA PLACE'], [day(4), -1250, 'PIZZA PLACE']]), ['twice|t1']);
  assert.deepEqual(odd([[day(6), -1250, 'PIZZA PLACE'], [day(4), -1250, 'PIZZA PLACE']]), [], 'two days apart');
  assert.deepEqual(odd([[day(5), -1250, 'PIZZA PLACE'], [day(5), -1251, 'PIZZA PLACE']]), []);
  assert.deepEqual(odd([[day(5), -1250, 'PIZZA PLACE'], [day(5), -1250, 'BOOKSHOP']]), []);
  assert.deepEqual(odd([[day(32), -1250, 'PIZZA PLACE'], [day(31), -1250, 'PIZZA PLACE']]), [], 'too long ago');
  assert.deepEqual(odd([[day(5), -1250, 'PIZZA PLACE'], [day(4), -1250, 'PIZZA PLACE']], { 'twice|t1': true }), [], "that's fine");
});
test('odd: bus fares there and back stop being flagged', () => {
  const rides = [20, 15, 10, 5].flatMap((n) => [[day(n), -220, 'CITY BUSES'], [day(n), -220, 'CITY BUSES']]);
  assert.deepEqual(odd(rides).sort(), ['twice|t1', 'twice|t3'], 'only until it is clear you do it often');
});
test('odd: at least three times the usual, and £15 more', () => {
  const at = (usual, last, n = 5) => odd([...Array.from({ length: n }, (_, i) => [day(60 - i * 5), -usual, 'CORNER SHOP']), [day(2), -last, 'CORNER SHOP']]);
  assert.deepEqual(at(1000, 3000), ['big|t5']); assert.deepEqual(at(1000, 2999), []);
  assert.deepEqual(at(500, 2000), ['big|t5']); assert.deepEqual(at(500, 1999), [], 'under £15 more');
  assert.deepEqual(at(1000, 9000, 4), [], 'needs five earlier ones');
});
test('odd: £100 or more somewhere new, once there is history', () => {
  const old = (n) => [[day(n + 2), -300, 'CORNER SHOP']];
  assert.deepEqual(odd([...old(60), [day(2), -10000, 'BIKE SHOP']]), ['new|t1']); assert.deepEqual(odd([...old(60), [day(2), -9999, 'BIKE SHOP']]), []);
  assert.deepEqual(odd([...old(59), [day(2), -10000, 'BIKE SHOP']]), [], 'too little history');
  assert.deepEqual(odd([...old(60), [day(40), -500, 'BIKE SHOP'], [day(2), -10000, 'BIKE SHOP']]), [], 'been before');
});
test('refunds: sure ones tick themselves off, the rest ask', () => {
  const s = make([[day(20), -4000, 'SHOE SHOP'], [day(20), -4000, 'HAT SHOP'], [day(20), -4000, 'COAT SHOP'], [day(20), -4000, 'BAG SHOP'], [day(5), 4000, 'REFUND SHOE SHOP'], [day(5), 2500, 'HAT SHOP']]);
  for (const [i, by] of [[0, day(6)], [1, day(6)], [2, day(1)], [3, now]]) ops.addRefund(s, { tx: 't' + i, amount: 4000, by });
  const at = () => W.refunds(I(s), s.refunds, now), state = () => at().map((r) => r.state);
  assert.deepEqual(state(), ['back', 'maybe', 'late', 'waiting']); assert.equal(at()[1].maybe.id, 't5');
  ops.answerRefund(s, { id: s.refunds[1].id, no: 't5' }); assert.equal(state()[1], 'late');
  ops.answerRefund(s, { id: s.refunds[1].id, got: 't5' }); assert.equal(state()[1], 'back');
  assert.throws(() => ops.addRefund(s, { tx: 't0', amount: 4001, by: now }), /no more/); assert.throws(() => ops.addRefund(s, { tx: 't0', amount: 100, by: day(30) }), /after/); assert.throws(() => ops.addRefund(s, { tx: 't4', amount: 100, by: now }), /sent back/);
  ops.deleteTx(s, { id: 't0' }); assert.equal(s.refunds.length, 3, 'goes when its payment does');
});
test('refunds: one payment back only settles one', () => {
  const s = make([[day(20), -4000, 'SHOE SHOP'], [day(10), -4000, 'SHOE SHOP'], [day(5), 4000, 'SHOE SHOP']]);
  for (const tx of ['t0', 't1']) ops.addRefund(s, { tx, amount: 4000, by: day(1) });
  assert.deepEqual(W.refunds(I(s), s.refunds, now).map((r) => r.state), ['back', 'late']);
});
test('trials and cancelling', () => {
  const s = make([[day(40), -999, 'STREAMBOX'], [day(10), -999, 'STREAMBOX'], [day(3), -500, 'STREAMBOX'], [day(1), -799, 'MUSICLY']]);
  ops.addTrial(s, { name: 'Musicly', ends: day(1), amount: 799 }); ops.addTrial(s, { name: 'Newsly', ends: B.addDays(now, 2), amount: 300 });
  assert.deepEqual(W.trials(I(s), s.trials, now).map((x) => [x.name, x.days, x.paid?.id]), [['Musicly', -1, 't3'], ['Newsly', 2, undefined]]);
  assert.throws(() => ops.addTrial(s, { name: 'X', ends: 'soon', amount: 1 }), /day/);
  const key = B.merchant('STREAMBOX'); ops.addBill(s, { name: 'Streambox', amount: 999, day: 5, key });
  assert.equal(ops.cancelSub(s, { key, name: 'STREAMBOX', amount: 999 }, day(10)).bills, 1); assert.equal(s.bills.length, 0);
  const again = () => W.cancelled(I(s), s.cancelled, s.fine)[0].again.map((t) => t.id);
  assert.deepEqual(again(), ['t2'], 'a charge on the day itself is not after it'); ops.markFine(s, { id: 'again|t2' }); assert.deepEqual(again(), []);
  assert.equal(P.regulars([{ key, name: 'S', amount: 999 }], {}, s.cancelled).shown.length, 0); ops.uncancelSub(s, { key }); assert.deepEqual(s.cancelled, {});
});
test('yearly: suggested when a year apart, or once if it looks yearly', () => {
  const ideas = (rows, more = {}) => W.yearlyIdeas(I(make(rows)), more, now).map((x) => x.amount);
  assert.deepEqual(ideas([[day(370), -5000, 'GOLF CLUB'], [day(10), -5500, 'GOLF CLUB']]), [5500]);
  assert.deepEqual(ideas([[day(359), -5000, 'GOLF CLUB'], [day(10), -5000, 'GOLF CLUB']]), [], '349 days'); assert.deepEqual(ideas([[day(360), -5000, 'GOLF CLUB'], [day(10), -5000, 'GOLF CLUB']]), [5000], '350 days');
  assert.deepEqual(ideas([[day(370), -5000, 'GOLF CLUB'], [day(10), -9000, 'GOLF CLUB']]), [], 'price nearly doubled');
  assert.deepEqual(ideas([[day(370), -5000, 'GOLF CLUB'], [day(100), -5000, 'GOLF CLUB'], [day(10), -5000, 'GOLF CLUB']]), []);
  assert.deepEqual(ideas([[day(60), -30000, 'BIKE INSURANCE CO']]), [30000]); assert.deepEqual(ideas([[day(39), -30000, 'BIKE INSURANCE CO']]), [], 'could be monthly'); assert.deepEqual(ideas([[day(60), -30000, 'BIKE SHOP']]), []);
  assert.deepEqual(ideas([[day(60), -30000, 'BIKE INSURANCE CO']], { yearlyNo: { [B.merchant('BIKE INSURANCE CO')]: true } }), []);
});
test('yearly: next date, 29 February and what to put aside', () => {
  const s = make([[day(5), -12000, 'BIKE INSURANCE CO']]), key = B.merchant('BIKE INSURANCE CO');
  ops.saveYearly(s, { name: 'Bike', amount: 12000, date: '2026-01-10', key }); ops.saveYearly(s, { name: 'Leap', amount: 1200, date: '2024-02-29' }); ops.saveYearly(s, { name: 'Soon', amount: 3000, date: '2025-12-30' });
  const plan = W.yearlyPlan(s, now); assert.deepEqual(plan.map((y) => [y.name, y.on]), [['Soon', '2026-12-30'], ['Leap', '2027-02-28'], ['Bike', '2028-01-10']], 'paid 19 days early counts');
  assert.equal(plan[0].perMonth, 3000); assert.equal(plan[1].perMonth, 600);
  assert.deepEqual(P.yearlyNext({ yearly: s.yearly.slice(1, 2), tx: [] }, '2028-02-01')[0].on, '2028-02-29');
});
test('yearly: comes off safe to spend only when due before payday, and joins the forecast once', () => {
  const s = make([[day(5), -100, 'CORNER SHOP']]); ops.saveYearly(s, { name: 'Bike', amount: 12000, date: '2025-02-10' });
  const spend = (payday) => { const o = I(s); return B.safeToSpend({ accounts: o.accounts, bills: P.upcoming(o.accounts, o.tx, o.transfers, P.billsOf(s, now), now).list, payday, weekendsEarly: false, buffer: 0, now }).dueTotal; };
  assert.equal(spend(28), 0); s.yearly[0].date = '2025-12-29'; assert.equal(spend(5), 12000);
  const f = P.forecast({ ...I(s), bills: P.billsOf(s, now), now }, { days: 91 }); assert.deepEqual(f.list.filter((e) => e.name === 'Bike').map((e) => [e.date, e.amount]), [['2026-12-29', -12000]]);
});
test('alerts for the new checks: off until ticked, amounts hidden', () => {
  const s = make([[day(5), -1250, 'PIZZA PLACE'], [day(4), -1250, 'PIZZA PLACE'], [day(20), -4000, 'SHOE SHOP'], [day(3), -999, 'STREAMBOX']]);
  ops.addRefund(s, { tx: 't2', amount: 4000, by: day(1) }); ops.addTrial(s, { name: 'Newsly', ends: B.addDays(now, 1), amount: 300 }); ops.saveYearly(s, { name: 'Bike', amount: 12000, date: '2025-12-30' }); ops.cancelSub(s, { key: B.merchant('STREAMBOX'), name: 'STREAMBOX', amount: 999 }, day(10));
  assert.deepEqual(F.alerts(s, now), []); const kinds = ['odd', 'refund', 'trial', 'cancelled', 'yearly'];
  for (const kind of kinds) { ops.setAlerts(s, { kind, on: true }); const a = F.alerts(s, now); assert.deepEqual(a.map((x) => x.id.split('|')[0]), [kind]); assert.doesNotMatch(a.map((x) => x.title + x.text).join(), /£|Shoe|Newsly|Bike|Stream/i); ops.setAlerts(s, { kind, on: false }); }
  for (const kind of [...kinds, 'amounts']) ops.setAlerts(s, { kind, on: true });
  const all = F.alerts(s, now), said = all.map((x) => x.text).join(); assert.equal(all.length, 5); for (const w of [/£12\.50/, /owes you £40\.00/, /Newsly or it will charge you £3\.00/, /£9\.99/, /Bike, £120\.00/]) assert.match(said, w);
  ops.told(s, { ids: all.map((x) => x.id) }, now); assert.deepEqual(F.alerts(s, now), []);
});
test('a backup keeps the new lists and drops broken ones', () => {
  const s = make([[day(20), -4000, 'SHOE SHOP']]); ops.addRefund(s, { tx: 't0', amount: 4000, by: now }); ops.addTrial(s, { name: 'Newsly', ends: now, amount: 300 }); ops.saveYearly(s, { name: 'Bike', amount: 1, date: now }); ops.cancelSub(s, { key: 'x', name: 'X' }, now); ops.markFine(s, { id: 'a' });
  const data = structuredClone(s); data.refunds.push({ id: 'b', tx: 'gone', amount: 1, by: now }, 5); data.trials.push({ id: 'z' }); data.yearly.push(null); data.cancelled.bad = 1; data.fine.b = 'x';
  const t = empty(); ops.restore(t, { data }); assert.deepEqual([t.refunds, t.trials, t.yearly, t.cancelled, t.fine], [s.refunds, s.trials, s.yearly, s.cancelled, s.fine]);
});
// 27 Dec 2026 is a Sunday.
const weeksOf = (n, each) => Array.from({ length: n * 7 }, (_, i) => i).flatMap((i) => each(day(i), i)).filter(Boolean);
const wd = (d) => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7;
const SHOPS = ['BUTCHER', 'BAKER', 'GROCER', 'FISHMONGER', 'BOOKSHOP', 'FLORIST', 'CHEMIST'];
test('habits: need 8 weeks, and find the dearest day, payday weeks and small buys', () => {
  const s = (n, each) => { const x = make(weeksOf(n, each)); x.settings = { payday: 28, weekendsEarly: false, buffer: 0 }; return x; };
  const flat = (d) => [[d, wd(d) === 4 ? -3000 : -500, SHOPS[wd(d)]]];
  assert.equal(W.habits(I(s(8, flat)), now).ready, false, 'today is not over yet');
  const h = W.habits(I(s(10, flat)), now); assert.deepEqual([h.ready, h.weeks, h.top, h.days[4], h.days[0], h.rest], [true, 9, 4, 3000, 500, 500]);
  assert.equal(h.small.count, 54); assert.equal(h.small.total, 27000); assert.equal(h.small.part, 27000 / h.total);
  const paid = W.habits(I(s(14, (d) => [[d, +d.slice(8) >= 28 || +d.slice(8) <= 3 ? -2000 : -1000, SHOPS[wd(d)]]])), now); assert.ok(paid.pay.times >= 2 && paid.pay.after > 13000 && paid.pay.usual < 7500, JSON.stringify(paid.pay));
});
test('week: against the usual, a week still going against the same days', () => {
  const s = make(weeksOf(10, (d, i) => [[d, i < 7 ? -900 : -500, SHOPS[wd(d)]]])); s.settings = { payday: 28, weekendsEarly: false };
  const w = W.week(I(s), now, now); assert.deepEqual([w.start, w.end, w.spent, w.usual, w.going, w.days.length], ['2026-12-21', now, 6300, 3500, true, 7]);
  const mid = W.week(I(s), '2026-12-23', '2026-12-22'); assert.deepEqual([mid.start, mid.usual, mid.going], ['2026-12-21', 1000, true]);
  assert.equal(W.week(I(s), day(70), now).usual, null, 'nothing before it to go by'); assert.equal(W.week(I(s), day(100), now).read, false);
});
test('safety net: usual month, what counts and the target', () => {
  const s = make(['07', '08', '09', '10', '11'].flatMap((m, i) => [[`2026-${m}-01`, -100, 'BAKER'], [`2026-${m}-10`, -99900 - (i === 2 ? 500000 : 0), 'BUTCHER']]));
  const acc = (id, kind, balance) => (s.accounts[id] = { id, name: id, bank: 'X', kind, balance, balanceAt: now }); acc('sav', 'savings', 200000); acc('reg', 'regular', 50000); acc('inv', 'investments', 70000); acc('bon', 'bonds', 50000);
  let n = W.safetyNet(I(s), s.net, now); assert.deepEqual([n.have, n.usual, n.months, n.covers, n.goal, n.short], [350000, 100000, 5, 3.5, 300000, 0], 'one dear month does not move it');
  ops.setNet(s, { target: 6 }); ops.setNet(s, { id: 'reg', on: true }); ops.setNet(s, { id: 'bon', on: false }); n = W.safetyNet(I(s), s.net, now); assert.deepEqual([n.have, n.short], [350000, 250000]);
  assert.throws(() => ops.setNet(s, { target: 0 }), /between/); assert.equal(W.safetyNet(I(make([[day(3), -100, 'BAKER']])), {}, now).usual, null);
});
test('home: order and widths are kept, broken layouts refused', () => {
  const s = make([]); ops.setHome(s, { cards: [{ id: 'safe', wide: true, x: 1 }, { id: 'latest' }, { id: 'safe' }] }); assert.deepEqual(s.home, [{ id: 'safe', wide: true }, { id: 'latest' }]);
  assert.throws(() => ops.setHome(s, { cards: [{}] })); ops.setNet(s, { target: 4 }); const t = empty(); ops.restore(t, { data: structuredClone(s) }); assert.deepEqual([t.home, t.net.target], [s.home, 4]); ops.restore(t, { data: { ...structuredClone(s), home: [5], net: { target: 99 } } }); assert.deepEqual([t.home, t.net], [undefined, { count: {} }]);
  ops.setHome(s, { cards: [] }); assert.deepEqual(s.home, []); ops.resetHome(s); assert.equal(s.home, undefined);
});
test('week alert: Mondays only, once', () => {
  const s = make(weeksOf(5, (d) => [[d, -500, SHOPS[wd(d)]]])); ops.setAlerts(s, { kind: 'week', on: true });
  assert.deepEqual(F.alerts(s, now), []); const a = F.alerts(s, '2026-12-28'); assert.deepEqual(a.map((x) => x.id), ['week|2026-12-21']); assert.doesNotMatch(a[0].text, /£/);
  ops.setAlerts(s, { kind: 'amounts', on: true }); assert.match(F.alerts(s, '2026-12-28')[0].text, /You spent £35\.00 last week, against a usual £35\.00/); ops.told(s, { ids: ['week|2026-12-21'] }, '2026-12-28'); assert.deepEqual(F.alerts(s, '2026-12-28'), []);
});
