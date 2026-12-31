const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../../shared/core.js'), P = require('../../shared/plans.js'), { ops, empty, guessKind } = require('../../shared/ops.js');
const now = '2026-12-27';
let n = 0;
const t = (acc, date, amount, desc = 'J SMITH') => ({ id: ++n, acc, date, amount, desc });
const saver = { id: 's', bank: 'Nationwide', name: 'Flex Regular Saver 7', kind: 'regular', balance: 100000, rate: 6.5, ends: '2027-03-04', limit: 20000 };
const main = { id: 'm', bank: 'Nationwide', name: 'FlexOne', kind: 'everyday', balance: 50000 };
const ins = ['2026-08-03', '2026-09-01', '2026-10-01', '2026-11-02', '2026-12-01'].map((d) => t('s', d, 20000));
test('pay-in day looks past weekends and New Year', () => {
  const p = P.saverPlan(saver, ins, new Map(), now);
  assert.deepEqual([p.day, p.times, p.sure, p.paid, p.left, p.next, p.toCome, p.daysLeft], [1, 5, true, 20000, 0, '2027-01-04', 3, 67]);
});
test('interest', () => {
  // By hand: £200 at 6.5% for 766 days in all so far-paid months plus 93 for the three to come, up to the end date.
  const p = P.saverPlan(saver, ins, new Map(), now);
  assert.deepEqual([p.interest, p.partial, p.atEnd], [Math.round(20000 * 0.065 * 859 / 365), false, 100000 + 60000 + 3059]);
  const q = P.saverPlan({ ...saver, balance: 150000 }, ins, new Map(), now);
  assert.deepEqual([q.partial, q.interest], [true, Math.round((150000 * 67 + 20000 * 93) * 0.065 / 365)]);
  assert.equal(P.saverPlan({ ...saver, rate: null }, ins, new Map(), now).interest, null);
  assert.deepEqual(P.simpleInterest({ balance: 500000, rate: 4 }, now), { pence: 20000, toEnd: false });
  assert.deepEqual(P.simpleInterest({ balance: 500000, rate: 4, ends: '2027-01-06' }, now), { pence: 548, toEnd: true });
});
test('savers with little, missing or finished information', () => {
  const plan = (a, tx = [], x = new Map()) => P.saverPlan({ id: 's', balance: 5, ...a }, tx, x, now);
  assert.deepEqual([plan({}).day, plan({}).next, plan({}).missed], [null, null, false]);
  assert.deepEqual([plan({}, [t('s', '2026-11-10', 500)]).sure, plan({}, [t('s', '2026-11-10', 500)]).missed], [false, true]);
  assert.deepEqual([plan({ payDay: 31 }).next, plan({ payDay: 31 }).sure], ['2026-12-31', true]);
  const over = plan({ ends: '2026-12-01', payDay: 1, rate: 5 }); assert.deepEqual([over.over, over.next, over.interest, over.missed], [true, null, null, false]);
  assert.equal(plan({ limit: 20000 }, [t('s', '2026-12-02', 5000)]).left, 15000);
  assert.equal(P.payIns({ id: 's' }, [t('s', '2026-12-02', 123, 'INTEREST PAID')], new Map()).length, 0);
});
test('end date and limit are worked out from the payments', () => {
  const plan = (a, tx) => P.saverPlan({ id: 's', balance: 0, ...a }, tx, new Map(), now);
  let p = plan({ balance: 100000 }, ins);
  assert.deepEqual([p.ends, p.endsFrom, p.limit, p.limitFrom, p.left, p.toCome], ['2027-08-03', 'first', 20000, 'most', 0, 7], '12 payments in all');
  // Only the last two were read, but the balance is 11 payments and some interest.
  p = plan({ balance: 221450 }, ins.slice(3));
  assert.deepEqual([p.ends, p.endsFrom, p.toCome], ['2027-02-01', 'guess', 1]);
  p = plan({ balance: 900000 }, ins); assert.deepEqual([p.ends, p.over, p.next], [null, false, '2027-01-04'], 'too much for 12 months');
  p = plan({ balance: 5 }, []); assert.deepEqual([p.ends, p.limit, p.left], [null, null, null]);
  p = plan({ balance: 100000, ends: '2027-05-05', limit: 30000 }, ins); assert.deepEqual([p.ends, p.endsFrom, p.left, p.limitFrom], ['2027-05-05', 'typed', 10000, 'typed']);
  // Split payments add up, and a smaller month still shows room.
  p = plan({ balance: 45000 }, [t('s', '2026-11-02', 10000), t('s', '2026-11-20', 15000), t('s', '2026-12-01', 20000)]); assert.deepEqual([p.limit, p.left], [25000, 5000]);
  p = plan({ balance: 100000, rate: 6.5 }, ins); assert.ok(p.interest > 0 && !p.partial, 'interest needs only the rate');
  p = plan({ balance: 20000 }, [t('s', '2026-02-02', 20000)]); assert.equal(p.toCome, 1, 'January, but not a 13th in February');
});
test('interest is never a pay-in', () => {
  // Like NatWest: £150 a month on the 19th, with interest shortened to INTER on the same day.
  const pays = ['2026-10-19', '2026-11-19', '2026-12-19'].map((d) => t('s', d, 15000, 'J SMITH')), inter = [t('s', '2026-11-19', 200, 'INTER'), t('s', '2026-12-19', 397, 'INTER 19DEC')];
  const p = P.saverPlan({ id: 's', balance: 45597, rate: 5 }, [...pays, ...inter], new Map(), now);
  assert.deepEqual([p.paid, p.limit, p.left, p.amount, p.day, p.ends, p.endsFrom, p.earned, p.partial], [15000, 15000, 0, 15000, 19, '2027-10-19', 'first', 597, false]);
  assert.equal(p.atEnd, 45597 + 9 * 15000 + p.interest - 597, 'interest already in the balance is not added twice');
  assert.deepEqual([B.categorise(inter[0]), B.categorise(t('s', now, 5, 'GROSS INTEREST')), B.categorise(t('s', now, 5, 'INTER-ACCOUNT TRANSFER')), B.isInterest(t('m', now, -5, 'INTEREST')), B.isInterest(t('m', now, 5, 'INTERNATIONAL PAY'))], ['Interest', 'Interest', 'Income', false, false]);
  assert.equal(B.markTransfers(inter, [saver]).size, 0);
});
test('finds the interest rate', () => {
  // Build a saver day by day at 5.5%, paying interest on the 19th, and check the rate comes back out.
  const make = (rate) => { const tx = []; let bal = 0, owed = 0; for (let d = '2026-06-19'; d <= now; d = B.addDays(d, 1)) { if (d.endsWith('-19')) { const i = Math.round(owed); if (i) { tx.push(t('s', d, i, 'INTER')); bal += i; owed = 0; } tx.push(t('s', d, 15000)); bal += 15000; } owed += bal * rate / 36500; } return { tx, balance: bal }; };
  for (const rate of [5.5, 7, 1.2]) {
    const { tx, balance } = make(rate), a = { id: 's', balance };
    const whole = P.rateOf(a, tx), part = P.rateOf(a, tx.filter((x) => x.date > '2026-08-20'));
    assert.equal(whole.from, 'worked'); assert.ok(Math.abs(whole.rate - rate) <= 0.1, `${rate} gave ${whole.rate}`); assert.ok(Math.abs(part.rate - rate) <= 0.1, `${rate} from part gave ${part.rate}`);
  }
  const { tx, balance } = make(5.5);
  assert.deepEqual([P.rateOf({ id: 's', balance, seenRate: 6 }, tx), P.rateOf({ id: 's', balance, seenRate: 6, rate: 7 }, tx)], [{ rate: 6, from: 'bank' }, { rate: 7, from: 'typed' }]);
  assert.ok(P.saverPlan({ id: 's', balance }, tx, new Map(), now).interest > 0, 'the estimate works with nothing typed');
  assert.equal(P.rateOf({ id: 's', balance: 100000 }, ins).rate, null, 'no interest paid yet');
  assert.equal(P.rateOf({ id: 's', balance: 1500000 }, [t('s', '2026-12-19', 397, 'INTER')]).rate, null, 'one payment and no start');
});
test('a bill that is really your own money moving on to a saver', () => {
  // £200 leaves the main account under your own name, reaches Santander, then goes into the saver there.
  const accs = [{ id: 'm', name: 'FlexOne', kind: 'everyday', balance: 100000 }, { id: 'x', name: '123 MINI', bank: 'Santander', kind: 'everyday', balance: 0 }, { id: 's', name: 'Monthly Saver', bank: 'Bank of Scotland', kind: 'regular', balance: 60000 }];
  const hop = (m, d = 21) => [t('m', `2026-${m}-${d}`, -20000, 'JAY SMITH'), t('x', `2026-${m}-${d}`, 20000, 'JAY SMITH'), t('x', `2026-${m}-${d + 1}`, -20000, 'MONTHLY SAVER'), t('s', `2026-${m}-${d + 1}`, 20000, 'JAY SMITH')];
  const bill = { id: 'b', name: 'JAY SMITH', key: B.merchant('JAY SMITH'), amount: 20000, day: 21 }, rent = { id: 'r', name: 'Rent', amount: 39500, day: 1 };
  const up = (tx, bills = [bill, rent], a = accs) => P.upcoming(a, tx, B.markTransfers(tx, a), bills, now);
  const names = (r) => r.list.map((b) => b.name);
  let r = up([...hop('10'), ...hop('11'), ...hop('12')]);
  assert.deepEqual(names(r), ['Rent', 'Into Monthly Saver']); assert.deepEqual([...r.own], ['b']);
  assert.deepEqual(names(up(hop('12'))), ['Rent', 'Into Monthly Saver'], 'one month is enough when the bill backs it up');
  assert.deepEqual(names(up([...hop('11'), ...hop('12')], [{ ...bill, key: undefined }])), ['Into Monthly Saver'], 'typed in by hand');
  // Nothing known past Santander: it is still in an everyday account.
  assert.deepEqual(names(up([...hop('11'), ...hop('12')].filter((x) => x.acc !== 's' && x.desc !== 'MONTHLY SAVER'), [bill], accs.slice(0, 2))), []);
  // The other side never read, or a different person paid the same amount: still a bill.
  assert.deepEqual(names(up([t('m', '2026-11-21', -20000, 'JAY SMITH'), t('m', '2026-12-21', -20000, 'JAY SMITH')], [bill], accs.slice(0, 2))), ['JAY SMITH']);
  // Straight into ordinary savings: not a saver with a day, but not free to spend either.
  const pot = [accs[0], { id: 'p', name: 'Holiday Pot', kind: 'savings', balance: 1 }], pays = ['11', '12'].flatMap((m) => [t('m', `2026-${m}-21`, -20000, 'JAY SMITH'), t('p', `2026-${m}-21`, 20000, 'JAY SMITH')]);
  assert.deepEqual(names(up(pays, [bill], pot)), ['JAY SMITH']);
});
test('your say on regular payments', () => {
  const ops = require('../../shared/ops.js').ops, s = { bills: [{ id: '1', name: 'H3G', key: 'h3g', amount: 1200, day: 2 }, { id: '2', name: 'Rent', amount: 1200, day: 1 }] };
  const h3g = { key: 'h3g', name: 'H3G', amount: 1200, yearly: 14400, was: null, jump: 2400, jumpOn: '2026-12-02' }, gym = { key: 'gym', name: 'GYM', amount: 1800, jump: null };
  const see = (list = [h3g, gym]) => P.regulars(list, s.regular).shown.map((x) => [x.name, x.amount, x.was ?? null, x.jump]);
  assert.deepEqual(see(), [['H3G', 1200, null, 2400], ['GYM', 1800, null, null]]);
  ops.setRegular(s, { key: 'h3g', once: '2026-12-02' }); assert.deepEqual(see([h3g]), [['H3G', 1200, null, null]]);
  assert.equal(see([{ ...h3g, jumpOn: '2027-01-02' }])[0][3], 2400, 'the next jump asks again');
  ops.setRegular(s, { key: 'h3g', price: 2400, was: 1200 }); assert.deepEqual(see([h3g]), [['H3G', 2400, 1200, null]]); assert.deepEqual(s.bills.map((b) => b.amount), [2400, 1200], 'its bill follows, others do not');
  ops.setRegular(s, { key: 'gym', name: 'GYM', hide: true }); assert.equal(see().length, 1); assert.deepEqual(P.regulars([], s.regular).hidden, [{ key: 'gym', name: 'GYM' }]);
  ops.setRegular(s, { key: 'gym', hide: false }); assert.equal(see().length, 2);
});
test('pay-ins seen only from the paying account, and never counted twice', () => {
  const outs = [t('m', '2026-11-02', -20000, 'FLEX REGULAR SAVER'), t('m', '2026-12-01', -20000, 'FLEX REGULAR SAVER')];
  const accs = [saver, main];
  assert.equal(P.payIns(saver, outs, B.markTransfers(outs, accs)).length, 2);
  const both = [...outs, t('s', '2026-11-02', 20000), t('s', '2026-12-01', 20000)];
  assert.equal(P.payIns(saver, both, B.markTransfers(both, accs)).length, 2);
});
test('saver payments due before payday come off what is safe to spend', () => {
  const bills = P.saverBills([saver, main], ins, new Map(), [], now);
  assert.deepEqual(bills.map((b) => [b.name, b.amount, b.on]), [['Into Flex Regular Saver 7', 20000, '2027-01-04']]);
  const safe = (b) => B.safeToSpend({ accounts: [saver, main], bills: b, payday: 15, weekendsEarly: true, now });
  assert.deepEqual([safe(bills).left, safe([]).left], [30000, 50000]);
  assert.equal(P.saverBills([saver], ins, new Map(), [{ amount: 20000, day: 2 }], now).length, 0, 'already typed in as a bill');
  assert.equal(P.saverBills([saver], ins.slice(4), new Map(), [], now).length, 0, 'one pay-in is only a guess');
});
test('past totals come from undoing payments', () => {
  const a = { id: 'm', name: 'FlexOne', kind: 'everyday', balance: 10000, balanceAt: now }, b = { id: 's', name: 'Flex Regular Saver', kind: 'regular', balance: 30000, balanceAt: now }, c = { id: 'p', name: 'Bonds', balance: 500, balanceAt: now };
  const tx = [t('m', '2026-12-20', 50000, 'ACME WAGES'), t('m', '2026-12-22', -20000, 'FLEX REGULAR SAVER'), t('m', '2026-12-26', -1000, 'TESCO')];
  const snaps = { [now]: { m: 10000, s: 30000, p: 500 } };
  const run = (accs, tx, snaps) => P.history(accs, tx, B.markTransfers(tx, accs), snaps, now);
  const total = (h, d) => h.points.find((p) => p.date === d)?.total;
  let h = run([a, b, c], tx, snaps);
  // The saver's page was never read, but the payment into it was, so moving money there doesn't change the total.
  assert.deepEqual(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-25', '2026-12-26', now].map((d) => total(h, d)), [41500, 41500, 41500, 41500, 40500, 40500]);
  assert.equal(h.points[0].date, '2026-12-20'); assert.deepEqual([h.points[0].sure, h.points.at(-1).sure], [false, true]);
  assert.deepEqual(h.held.map((x) => x.name), ['Flex Regular Saver', 'Bonds']);
  h = run([a], tx, snaps); assert.ok(h.points.every((p) => p.sure)); assert.equal(h.held.length, 0); assert.equal(total(h, '2026-12-21'), 31000);
  // Reading both sides gives the same totals, not double.
  h = run([a, b, c], [...tx, t('s', '2026-12-22', 20000)], snaps); assert.equal(total(h, '2026-12-22'), 41500);
  // A balance the bank really showed on a day beats working backwards.
  h = run([a], tx, { '2026-12-23': { m: 12345 }, ...snaps }); assert.equal(total(h, '2026-12-23'), 12345); assert.equal(total(h, '2026-12-21'), 32345);
  assert.equal(run([a], [], snaps).points.length, 1); assert.deepEqual(run([], [], {}).points, []);
  assert.equal(run([a], [t('m', '2022-01-01', 5)], snaps).points.length, 366);
  // All time goes back to the oldest payment of any account, and agrees with the shorter one.
  const old = [t('m', '2022-01-01', 5), t('m', '2024-06-01', 1000), t('s', '2026-12-22', 20000)], ever = P.history([a, b], old, new Map(), snaps, now, true), year = run([a, b], old, snaps); assert.equal(ever.points[0].date, '2022-01-01'); assert.deepEqual([total(ever, '2022-01-01'), total(ever, '2024-05-31'), total(ever, '2024-06-01'), total(ever, now)], [19000, 19000, 20000, 40000]);
  assert.deepEqual(ever.points.slice(-year.points.length), year.points); assert.deepEqual(ever.held, [{ name: 'Flex Regular Saver', from: '2026-12-22' }]);
});
test('goals', () => {
  const accs = [{ id: 'a', balance: 500000 }, { id: 'b', balance: 100000 }], g = (o) => P.goalPlan({ target: 800000, accs: ['a', 'b'], ...o }, accs, now);
  assert.deepEqual([g({ by: '2027-06-30' }).left, g({ by: '2027-06-30' }).months, g({ by: '2027-06-30' }).perMonth], [200000, 6, 33334]);
  assert.deepEqual([g({}).perMonth, g({ target: 1 }).done, g({ by: '2026-12-01' }).late, g({ by: '2026-12-30' }).perMonth], [null, true, true, 200000]);
});
test('month totals leave out transfers and savings moves', () => {
  const tx = [t('m', '2026-12-05', 90000, 'ACME WAGES'), t('m', '2026-12-06', -1000, 'TESCO'), t('m', '2026-12-28', -500, 'TESCO'), t('m', '2026-12-07', -20000, 'FLEX REGULAR SAVER'), t('s', '2026-12-07', 20000), t('s', '2026-12-08', 777, 'CASH'), t('s', '2026-12-09', 50, 'INTEREST'), t('m', '2026-11-09', -300, 'GREGGS')];
  const real = P.realTx(tx, B.markTransfers(tx, [saver, main]), [saver, main]);
  const d = P.monthTotals(real, {}, '2026-12', 27);
  assert.deepEqual([d.in, d.out, d.kept, d.cats], [90050, 1000, 89050, { Groceries: 1000 }]);
  assert.equal(P.monthTotals(real, {}, '2026-11').out, 300); assert.deepEqual([P.shiftMonth('2026-01', -1), P.shiftMonth('2026-12', 1)], ['2025-12', '2027-01']);
});
test('subscriptions: price rises, two at one shop, and no false ones', () => {
  const subs = (...tx) => B.findRecurring(tx, new Map(), now).map((x) => [x.amount, x.was, x.since, x.yearly]);
  assert.deepEqual(subs(t('m', '2026-10-20', -799, 'NETFLIX'), t('m', '2026-11-20', -799, 'NETFLIX'), t('m', '2026-12-20', -999, 'NETFLIX')), [[999, 799, '2026-12-20', 11988]]);
  assert.deepEqual(subs(...[10, 11, 12].flatMap((m) => [t('m', `2026-${m}-03`, -99, 'APPLE.COM/BILL'), t('m', `2026-${m}-15`, -1099, 'APPLE.COM/BILL')])), [[1099, null, null, 13188], [99, null, null, 1188]]);
  assert.deepEqual(subs(t('m', '2026-11-20', -2300, 'TESCO'), t('m', '2026-12-20', -2300, 'TESCO')), [], 'food shops');
  assert.deepEqual(subs(t('m', '2026-08-20', -799, 'NETFLIX'), t('m', '2026-09-20', -799, 'NETFLIX')), [], 'cancelled');
  assert.deepEqual(subs(...Array.from({ length: 12 }, (_, i) => t('m', B.addDays('2026-12-24', -3 * i), -1000, 'AMAZON'))), [], 'somewhere used all the time');
});
test('regular saver type, details and old data', () => {
  assert.deepEqual(['Flex Regular Saver 7', 'Digital Regular Saver', 'REGULAR SAVER', 'Monthly Saver', 'Rainy Cash Saver', 'Junior ISA'].map((x) => guessKind(x, 'X')), ['regular', 'regular', 'regular', 'regular', 'savings', 'savings']);
  const s = empty(); delete s.regularSet; delete s.goals;
  s.accounts = { a: { id: 'a', name: 'Monthly Saver', kind: 'savings' }, b: { id: 'b', name: 'Rainy Cash', kind: 'savings' }, c: { id: 'c', name: 'Pot', seenAs: 'REGULAR SAVER', kind: 'savings' } };
  ops.upgrade(s); assert.deepEqual(Object.values(s.accounts).map((a) => a.kind), ['regular', 'savings', 'regular']);
  ops.editAccount(s, { id: 'a', kind: 'savings' }); ops.upgrade(s); assert.equal(s.accounts.a.kind, 'savings', 'only once');
  ops.setDetails(s, { id: 'a', rate: 6.5, ends: '2027-03-04', limit: 20000, payDay: 1 }); ops.setDetails(s, { id: 'a', limit: null });
  assert.deepEqual([s.accounts.a.rate, 'limit' in s.accounts.a, s.accounts.a.payDay], [6.5, false, 1]);
  ops.saveGoal(s, { name: 'Trip', target: 5, accs: ['a', 'b'] }); ops.saveGoal(s, { id: s.goals[0].id, name: 'Trip 2', target: 6, accs: ['a', 'b'] });
  ops.removeAccount(s, { id: 'a' }); assert.deepEqual([s.goals.length, s.goals[0].name, s.goals[0].accs], [1, 'Trip 2', ['b']]);
  ops.removeGoal(s, { id: s.goals[0].id }); assert.equal(s.goals.length, 0);
});
test('pay from a shop still counts when that shop has a spending category', () => {
  const now = '2026-12-27', acc = [{ id: 'c', kind: 'everyday', bank: 'Nationwide', name: 'FlexOne', balance: 1 }], days = ['01-20', '02-20', '03-20', '04-20', '05-20', '06-19', '07-20', '08-20', '09-18', '10-20', '11-20', '12-18'];
  // The wording changed after April, and the new one has the category picked for shopping there. In June a rule set it instead.
  const tx = days.map((d, i) => ({ id: 'p' + i, acc: 'c', date: `2026-${d}`, amount: 40000 + i * 1000, desc: i < 4 ? 'H&M RETAIL' : 'H&M STORES', ...(i === 5 && { cat: 'Shopping' }) })), learned = { [B.merchant('H&M STORES')]: 'Shopping' }, inc = [{ id: 'i', key: P.payer('H&M RETAIL'), name: 'H&M RETAIL' }];
  tx.push({ id: 'r', acc: 'c', date: '2026-12-21', amount: 900, desc: 'H&M STORES REFUND' }, { id: 's', acc: 'c', date: '2026-12-22', amount: -900, desc: 'H&M STORES' });
  const [x] = P.readyIncomes(inc, tx, acc, learned, now); assert.deepEqual([x.last, x.stopped, x.paid.length], ['2026-12-18', false, 12], 'and refunds stay out');
  // Before you've said yes it's only suggested when it's who your payslip is from.
  const late = tx.filter((t) => t.desc !== 'H&M RETAIL'); assert.equal(P.incomeGuesses([], late, acc, learned, {}, now).length, 0);
  const [g] = P.incomeGuesses([], late, acc, learned, {}, now, {}, 'h m'); assert.deepEqual([g.key, g.last, g.paid.length], ['h m', '2026-12-18', 8]); assert.equal(P.incomeGuesses([], late, acc, learned, { 'h m': 'H&M' }, now, {}, 'h m').length, 0, 'no stays no');
});
