const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../../shared/core.js'), P = require('../../shared/plans.js'), { ops, empty } = require('../../shared/ops.js');
const now = '2026-12-27';
let n = 0;
const t = (acc, date, amount, desc) => ({ id: 'f' + ++n, acc, date, amount, desc });
const cur = { id: 'c', bank: 'Nationwide', name: 'FlexOne', kind: 'everyday', balance: 100000, balanceAt: now }, sav = { id: 'v', bank: 'Santander', name: 'Regular Saver', kind: 'regular', balance: 60000, ends: '2027-02-10', payDay: 5 };
const settings = { payday: 1, weekendsEarly: false, buffer: 0 };
// £35 on food each week for 16 weeks, one £500 week, and a £40 bill that's already listed.
const food = Array.from({ length: 16 }, (_, i) => t('c', B.addDays(now, -3 - i * 7), i === 4 ? -50000 : -3500, 'TESCO')), power = ['10', '11', '12'].map((m) => t('c', `2026-${m}-15`, -4000, 'POWER CO'));
const pays = ['2026-10-05', '2026-11-05', '2026-12-05'].flatMap((d) => [t('c', d, -20000, 'REGULAR SAVER'), t('v', d, 20000, 'FROM FLEXONE')]);
const run = (o = {}, w) => { const accounts = o.accounts || [cur], tx = o.tx || [...food, ...power, t('c', '2026-09-01', -100, 'START')]; return P.forecast({ accounts, tx, transfers: B.markTransfers(tx, accounts), bills: [{ id: 'b', name: 'Power Co', amount: 4000, day: 15 }], orders: [], settings, learned: {}, incomes: [], now, ...o }, w); };
test('usual spending leaves out bills and the dearest week', () => {
  const f = run(); assert.deepEqual([f.spend.daily, f.spend.swing, f.spend.weeks], [500, 0, 13]);
  // Not read for a fortnight: those days are unknown, not free.
  assert.equal(run({ accounts: [{ ...cur, balanceAt: B.addDays(now, -14) }] }).spend.daily, 500);
  assert.equal(run({ tx: [] }).spend.daily, 0);
});
test('every day adds up', () => {
  const f = run({}, { days: 31 });
  assert.deepEqual([f.points.length, f.points[0].total, f.points[1].total, f.end.date, f.end.total], [32, 100000, 99500, '2027-01-27', 100000 - 31 * 500 - 4000]);
  assert.deepEqual(f.months.map((m) => [m.month, m.in, m.out, m.daily, m.end]), [['2026-12', 0, 0, 2000, 98000], ['2027-01', 0, 4000, 13500, 80500]]);
  assert.deepEqual(f.months.map((m) => m.lowest.date), ['2026-12-31', '2027-01-27']);
  assert.deepEqual([f.lowest.date, f.below], ['2027-01-27', null]);
  const g = run({}, { days: 91, daily: 3000 }); assert.equal(g.below.date, '2027-01-29', '£1,000 less £40 is exactly £0 after 32 days at £30'); assert.equal(g.points[50].low, g.points[50].total, 'no range on a typed amount');
});
test('savers stop taking money when they end, and it comes back', () => {
  const o = { accounts: [cur, sav], tx: [...food, ...power, ...pays] }, f = run(o);
  assert.deepEqual(f.list.filter((e) => /Regular/.test(e.name)).map((e) => [e.date, e.amount]), [['2027-01-05', -20000], ['2027-02-05', -20000], ['2027-02-10', 100000]]);
  assert.equal(run(o, { savers: false }).end.total, f.end.total - 100000);
});
test('trying things out', () => {
  const base = run().end.total, x = (extra) => run({}, { extra }).end.total - base;
  assert.equal(x([{ date: '2027-02-10', amount: -30000, name: 'Trip' }]), -30000);
  assert.equal(x([{ date: '2027-01-31', amount: -1000, name: 'Gym', monthly: true }]), -2000, '31 Jan and 28 Feb');
  assert.equal(x([{ date: '2028-01-01', amount: -1, name: 'far' }]), 0);
});
test('income can be left out, and stops when you say', () => {
  const tx = [...food, ...['10', '11', '12'].map((m) => t('c', `2026-${m}-07`, 75000, 'STUDENT FUNDING'))], s = { ...empty(), incomes: [{ id: 'i', key: P.payer('STUDENT FUNDING'), name: 'Student Funding', acc: 'c' }] };
  const got = (w) => run({ tx, incomes: s.incomes }, w).list.filter((e) => e.pay).map((e) => e.date);
  assert.deepEqual(got(), ['2027-01-07', '2027-02-07', '2027-03-07']); assert.deepEqual(got({ use: { i: false } }), []);
  ops.endIncome(s, { id: 'i', ends: '2027-02-20' }); assert.deepEqual(got(), ['2027-01-07', '2027-02-07']);
  ops.endIncome(s, { id: 'i', ends: '' }); assert.equal(got().length, 3);
  // Pay that's only guessed at repeats each payday, and can be left out too.
  const w = [...food, t('c', '2026-11-01', 90000, 'ACME WAGES'), t('c', '2026-12-01', 90000, 'ACME WAGES')];
  assert.deepEqual(run({ tx: w }).list.filter((e) => e.pay).map((e) => e.date), ['2027-01-01', '2027-02-01', '2027-03-01']); assert.equal(run({ tx: w }, { use: { pay: false } }).list.filter((e) => e.pay).length, 0);
  ops.setDaily(s, { amount: 900 }); assert.equal(s.daily, 900); ops.setDaily(s, { amount: null }); assert.equal(s.daily, undefined);
});
