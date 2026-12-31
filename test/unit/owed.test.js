const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../../shared/core.js'), P = require('../../shared/plans.js'), F = require('../../shared/fun.js'), { ops, empty } = require('../../shared/ops.js');
const now = '2026-12-27', cur = { id: 'c', bank: 'Nationwide', name: 'FlexOne', kind: 'everyday', balance: 100000, balanceAt: now };
let n = 0;
const t = (date, amount, desc, acc = 'c') => ({ id: 'o' + ++n, acc, date, amount, desc });
const S = (tx, accs = [cur]) => Object.assign(empty(), { tx, accounts: Object.fromEntries(accs.map((a) => [a.id, a])) });
const I = (s) => { const accounts = Object.values(s.accounts); return { ...s, accounts, transfers: B.markTransfers(s.tx, accounts) }; };
const paul = (s) => F.owed(I(s), s.debts).find((x) => x.key === 'paul brownlee');
test('a loan goes down as it is paid back, and never past nothing', () => {
  const lent = t('2026-11-01', -4000, 'PAUL BROWNLEE LOAN'), s = S([t('2026-10-01', 5000, 'PAUL BROWNLEE'), lent, t('2026-11-10', 1500, 'PAUL BROWNLEE'), t('2026-11-12', -900, 'PAUL BROWNLEE')]);
  assert.equal(paul(s), undefined, 'nothing marked, nothing owed');
  ops.markDebt(s, { tx: lent.id, type: 'loan' }); let x = paul(s);
  // The £50 before the loan and the £9 sent later aren't repayments.
  assert.deepEqual([x.left, x.since, x.events.map((e) => e.change)], [2500, '2026-11-01', [-1500, 4000]]);
  s.tx.push(t('2026-12-01', 9000, 'PAUL BROWNLEE')); x = paul(s); assert.deepEqual([x.left, x.since, x.events[0].change], [0, null, -2500]);
  // Saying a payment was a gift stops it counting.
  ops.markDebt(s, { tx: s.tx[4].id, type: 'gift' }); assert.equal(paul(s).left, 2500); ops.markDebt(s, { tx: s.tx[4].id }); assert.equal(paul(s).left, 0); assert.equal(s.debts.length, 1);
});
test('borrowing works the other way round', () => {
  const got = t('2026-11-01', 6000, 'PAUL BROWNLEE'), s = S([got, t('2026-11-05', -2000, 'PAUL BROWNLEE'), t('2026-11-06', 1000, 'PAUL BROWNLEE')]);
  ops.markDebt(s, { tx: got.id, type: 'loan' }); assert.equal(paul(s).left, -4000); ops.markDebt(s, { tx: got.id, type: 'split', amount: 2500 }); assert.equal(paul(s).left, -500);
  assert.throws(() => ops.markDebt(s, { tx: got.id, type: 'split', amount: 6001 }), /share/);
});
test('splitting a shop payment, by hand, settling up, and merged names', () => {
  const pizza = t('2026-12-01', -4000, 'DOMINOS PIZZA'), s = S([pizza, t('2026-12-02', -100, 'PAUL BROWNLEE'), t('2026-12-03', -100, 'P BROWNLEE')]);
  ops.addDebt(s, { who: 'PAUL BROWNLEE', type: 'share', tx: pizza.id, amount: 2000 }); ops.addDebt(s, { who: 'Sam Lee', type: 'share', tx: pizza.id, amount: 1000 }); assert.throws(() => ops.addDebt(s, { who: 'Ann Roy', type: 'share', tx: pizza.id, amount: 1001 }), /more than the payment/);
  ops.addDebt(s, { who: 'P BROWNLEE', type: 'hand', dir: 1, amount: 500, date: '2026-12-04', note: 'Cash' });
  assert.deepEqual(F.owed(I(s), s.debts).map((x) => [x.key, x.left]).sort(), [['p brownlee', 500], ['paul brownlee', 2000], ['sam lee', 1000]]);
  s.names = { [P.nameKey('P BROWNLEE')]: 'Paul Brownlee' }; assert.equal(paul(s).left, 2500);
  ops.addDebt(s, { who: 'PAUL BROWNLEE', type: 'settled', amount: 2500, date: now }); assert.equal(paul(s).left, 0);
  // Something older added after settling up is still owed.
  ops.addDebt(s, { who: 'PAUL BROWNLEE', type: 'hand', dir: 1, amount: 700, date: '2026-11-20' }); assert.equal(paul(s).left, 700);
  assert.throws(() => ops.addDebt(s, { who: ' ', type: 'hand', dir: 1, amount: 700, date: now }), /name/); assert.throws(() => ops.addDebt(s, { who: 'X', type: 'hand', dir: 1, amount: 700, date: 'soon' }), /date/);
  ops.deleteTx(s, { id: pizza.id }); assert.equal(s.debts.filter((d) => d.tx).length, 0);
  const copy = empty(); ops.restore(copy, { data: { ...JSON.parse(JSON.stringify(s)), debts: [...s.debts, { id: 'bad', type: 'hand', who: 'X', amount: 'lots', date: now, dir: 1 }, 7] } }); assert.deepEqual(copy.debts, s.debts);
});
test('suggested budgets use the middle whole month', () => {
  const s = S([t('2026-08-20', -99900, 'TESCO'), ...[['09', 5200], ['10', 6100], ['11', 30000]].map(([m, a]) => t(`2026-${m}-10`, -a, 'TESCO')), t('2026-10-11', -700, 'GREGGS'), t('2026-12-05', -80000, 'TESCO')]);
  let r = F.suggestBudgets(I(s), {}, {}, now); assert.deepEqual(r.map((x) => [x.cat, x.usual, x.amount, x.low, x.high, x.months]), [['Groceries', 6100, 6500, 5200, 30000, 3]], 'part months and one-offs left out');
  assert.deepEqual(F.suggestBudgets(I(s), { Groceries: 6000 }, {}, now), []); assert.equal(F.suggestBudgets(I(s), { Groceries: 3000 }, {}, now)[0].now, 3000);
  ops.skipBudget(s, { cat: 'Groceries', amount: 6500 }); assert.deepEqual(F.suggestBudgets(I(s), {}, s.budgetNo, now), []);
  assert.deepEqual(F.suggestBudgets(I(S([t('2026-11-20', -100, 'TESCO')])), {}, {}, now), []);
});
test('when savers end, and what comes back', () => {
  const reg = { id: 'r', kind: 'regular', name: 'Monthly Saver', bank: 'Santander', balance: 110000, rate: 5, ends: '2027-01-10', payDay: 2, limit: 10000 }, tx = Array.from({ length: 11 }, (_, i) => t(`${P.shiftMonth('2026-02', i)}-02`, 10000, 'FROM CURRENT', 'r'));
  const s = S(tx, [cur, reg, { id: 'f', kind: 'savings', name: 'Fixed', balance: 100000, rate: 3.65, ends: '2027-04-06' }, { id: 'z', kind: 'savings', name: 'Old', balance: 5000, ends: '2026-12-20' }, { id: 'y', kind: 'savings', name: 'Older', balance: 5000, ends: '2026-10-20' }, { id: 'w', kind: 'savings', name: 'Open', balance: 5000 }]);
  const e = P.endings(I(s), now); assert.deepEqual(e.map((x) => [x.a.id, x.over, x.days]), [['z', true, -7], ['r', false, 14], ['f', false, 100]]);
  assert.equal(e[1].back, P.saverPlan(reg, tx, new Map(), now).atEnd); assert.ok(e[1].back > 120000 && e[1].back < 123500); assert.equal(e[2].back, 101000); assert.equal(e[0].back, 5000);
  for (const kind of ['ends', 'owed']) ops.setAlerts(s, { kind, on: true }); ops.addDebt(s, { who: 'Sam Lee', type: 'hand', dir: 1, amount: 700, date: '2026-11-20' }); ops.addDebt(s, { who: 'Ann Roy', type: 'hand', dir: 1, amount: 700, date: '2026-12-20' });
  const a = F.alerts(s, now); assert.deepEqual(a.map((x) => x.id.split('|')[0]), ['owed', 'ends']); assert.doesNotMatch(a.map((x) => x.title + x.text).join(), /£|Sam|Monthly/);
  ops.setAlerts(s, { kind: 'amounts', on: true }); assert.match(F.alerts(s, now).map((x) => x.text).join(), /Sam Lee has owed you £7\.00 since 20\/11\/2026.*Monthly Saver finishes in 14 days\. You should get about £1,2/);
});
