const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../../shared/core.js'), P = require('../../shared/plans.js'), { ops, empty } = require('../../shared/ops.js');
const now = '2026-12-27';
let n = 0;
const t = (acc, date, amount, desc = 'PAID IN') => ({ id: 'i' + ++n, acc, date, amount, desc });
const A = (more) => ({ id: 's', bank: 'NatWest', name: 'Saver', kind: 'regular', balance: 0, rate: 6, ...more });
const acc = (a, tx) => P.accrued(a, tx, B.markTransfers(tx, [a]), now);
test('interest building up in a saver that pays at the end', () => {
  // £200 for 87, 56 and 26 days at 6%: 20000 x 169 x 6% / 365 = 555.6p.
  const tx = [t('s', '2026-10-01', 20000), t('s', '2026-11-01', 20000), t('s', '2026-12-01', 20000)];
  assert.deepEqual(acc(A({ balance: 60000 }), tx), { pence: 556, from: '2026-10-01', sure: true });
  // One more £200 in the balance than was read: a pay-in on 1 September, for 117 days. 20000 x 286 x 6% / 365 = 940.3p.
  assert.deepEqual(acc(A({ balance: 80000 }), tx), { pence: 940, from: '2026-09-01', sure: false });
  assert.equal(acc(A({ balance: 20000 }), tx), null, 'money taken out that was not read'); assert.equal(acc(A({ balance: 400000 }), tx), null, 'older than a year');
  assert.equal(acc(A({ balance: 60000, rate: null }), tx), null); assert.equal(acc(A({ balance: 60000 }), []), null);
});
test('only counts from the last interest payment', () => {
  // £150.50 for 26 days, then £150 more for 7: (15050 x 26 + 15000 x 7) x 6% / 365 = 81.6p.
  const tx = [t('s', '2026-11-19', 15000), t('s', '2026-12-01', 50, 'INTER'), t('s', '2026-12-20', 15000)];
  assert.deepEqual(acc(A({ balance: 30050 }), tx), { pence: 82, from: '2026-12-01', sure: true });
});
test('the report adds up paid, building up and still to come', () => {
  const tx = [t('s', '2026-10-01', 20000), t('s', '2026-11-01', 20000), t('s', '2026-12-01', 20000), t('c', '2026-11-30', 133, 'INTEREST PAID'), t('d', '2026-12-05', -900, 'TESCO')];
  const accounts = [A({ balance: 60000 }), { id: 'c', name: 'FlexOne', kind: 'everyday', balance: 5000 }, { id: 'd', name: 'Plain', kind: 'everyday', balance: 5000 }, { id: 'p', name: 'Pot', kind: 'savings', balance: 100000, rate: 4 }, { id: 'u', name: 'New', kind: 'regular', balance: 900 }, { id: 'v', name: 'Stocks', kind: 'investments', balance: 1 }];
  const r = P.interestReport(accounts, tx, B.markTransfers(tx, accounts), now), by = Object.fromEntries(r.list.map((x) => [x.a.id, x]));
  assert.deepEqual(Object.keys(by).sort(), ['c', 'p', 's', 'u'], 'no current account without interest, and no investments');
  assert.deepEqual([r.paid, r.building, r.months[10].in, r.from], [133, 556, 133, '2026-11-30']); assert.deepEqual([by.p.future, by.p.toEnd, by.p.building], [4000, false, null]); assert.deepEqual(r.unknown.map((x) => x.a.id).sort(), ['p', 'u']);
  // The same total as the Savings screen gives.
  const p = P.saverPlan(accounts[0], tx, B.markTransfers(tx, accounts), now); assert.ok(Math.abs(p.interest - by.s.earned - by.s.future) <= 1); assert.equal(r.future, by.s.future);
  const done = P.interestReport([A({ balance: 60000, ends: '2026-12-10' })], tx, new Map(), now); assert.deepEqual([done.building, done.list[0].over, done.unknown.length, done.perDay], [0, true, 0, 0]);
});
test('investment growth leaves out money moved in', () => {
  const s = empty(); s.accounts = { v: { id: 'v', bank: 'Trading 212', name: 'Invest', kind: 'investments', balance: 190000, balanceAt: now }, c: { id: 'c', bank: 'Nationwide', name: 'FlexOne', kind: 'everyday', balance: 1 } };
  s.tx = [t('c', '2026-11-10', -5000, 'TRADING 212'), t('c', '2026-12-22', -10000, 'TRADING 212')];
  const g = () => P.growth(s.accounts.v, s.tx, B.markTransfers(s.tx, Object.values(s.accounts)), { '2026-12-20': { v: 178000 }, [now]: { v: 190000 } });
  assert.deepEqual(g(), { put: null, gain: null, found: 15000, first: '2026-12-20', change: 2000 });
  ops.setDetails(s, { id: 'v', putIn: 160000 }, '2026-12-20'); assert.deepEqual([g().put, g().gain], [170000, 20000], 'the later £100 counts as put in');
  ops.setDetails(s, { id: 'v', putIn: -5 }); assert.equal('putIn' in s.accounts.v || 'putInAt' in s.accounts.v, false);
});
