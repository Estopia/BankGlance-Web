const test = require('node:test'), assert = require('node:assert/strict');
const P = require('../../shared/plans.js'), { ops, empty } = require('../../shared/ops.js');
const now = '2026-12-27', acc = [{ id: 'c', bank: 'Nationwide', name: 'FlexOne', kind: 'everyday', balance: 10000 }];
let n = 0;
const t = (date, amount, desc) => ({ id: 'i' + ++n, acc: 'c', date, amount, desc });
const pat = (rows) => P.incomePattern(rows.map(([date, amount]) => ({ date, amount })), now);
test('who a payment is from', () => {
  assert.equal(P.payer('ACME DESIGN LTD INV 0042 NOV'), P.payer('ACME DESIGN LTD INV 0043 DEC'));
  assert.equal(P.payer('FASTER PAYMENTS RECEIPT REF.INVOICE 12 FROM BRIGHT STUDIO'), 'bright studio');
  assert.equal(P.incomeGuesses([], inv, acc, {}, {}, now)[0].name, 'BRIGHT STUDIO');
  assert.equal(P.payer('AB123456C ACME PAY'), 'acme pay'); assert.equal(P.payer('BANK GIRO CREDIT REF ACME WAGES'), 'acme wages');
});
test('monthly pay on the 25th, early at weekends', () => {
  // 25 October 2026 is a Sunday, so it came on Friday the 23rd.
  const p = pat([['2026-09-25', 120000], ['2026-10-23', 120000], ['2026-11-25', 121000], ['2026-12-25', 120000]]);
  assert.deepEqual([p.every, p.day, p.early, p.steady, p.skips, p.coming[0]], ['month', 25, true, true, false, { from: '2027-01-25', to: '2027-01-25' }]);
});
test('invoices every two weeks, with one missed, and amounts that change', () => {
  const p = pat([['2026-10-02', 30000], ['2026-10-16', 45000], ['2026-10-31', 36000], ['2026-11-27', 60000], ['2026-12-11', 39000]]);
  assert.deepEqual([p.every, p.skips, p.low, p.high, p.avg, p.steady], ['2weeks', true, 30000, 60000, 42000, false]);
  // Last paid the 11th, and up to a day out, so the 25th has gone by and the next is around the 8th.
  assert.deepEqual(p.coming[0], { from: '2027-01-07', to: '2027-01-09' });
  // £2,100 over 70 days and the two weeks after: £25 a day.
  assert.equal(p.month, Math.round(210000 / 84 * 30.44));
});
test('no pattern gives a wide range, and two odd payments give nothing', () => {
  const p = pat([['2026-09-01', 10000], ['2026-09-20', 20000], ['2026-10-30', 5000], ['2026-12-10', 25000]]);
  assert.deepEqual([p.every, p.coming], ['varies', [{ from: '2026-12-29', to: '2027-01-20' }]]);
  assert.equal(pat([['2026-12-01', 5000], ['2026-12-10', 5000]]), null); assert.equal(pat([['2026-12-01', 5000]]), null); assert.equal(pat([]), null);
  assert.equal(pat([['2026-09-04', 5], ['2026-10-02', 5], ['2026-10-30', 5], ['2026-11-27', 5], ['2026-12-25', 5]]).every, '4weeks');
  assert.equal(pat([['2026-12-04', 5], ['2026-12-11', 5], ['2026-12-18', 5]]).every, 'week');
  const late = pat([['2026-10-10', 5], ['2026-11-10', 5]]); assert.deepEqual([late.late, late.coming[0].from, late.stopped], ['2026-12-10', '2027-01-10', false], 'a payment on a Saturday shows it never comes early');
  assert.equal(pat([['2026-05-10', 5], ['2026-06-10', 5]]).stopped, true);
});
const inv = [['2026-11-13', 30000], ['2026-11-27', 45000], ['2026-12-11', 36000], ['2026-12-25', 39000]].map(([d, a], i) => t(d, a, `BRIGHT STUDIO INV ${i + 10}`));
const pay = ['2026-10-01', '2026-11-01', '2026-12-01'].map((d) => t(d, 100000, 'TESCO STORES WAGES'));
const other = [t('2026-12-02', 1500, 'REFUND AMAZON'), t('2026-11-02', 1500, 'REFUND AMAZON'), ...['2026-10-05', '2026-11-05', '2026-12-05'].map((d) => t(d, 5000, 'AMAZON')), ...['2026-10-06', '2026-11-06', '2026-12-06'].map((d) => t(d, 100, 'J FRIEND'))];
test('a bigger first payment is set-up money, and the usual amount wins', () => {
  // Double at the start, then monthly on the 7th or the Friday before.
  let p = pat([['2026-08-24', 90000], ['2026-09-07', 45000], ['2026-10-07', 45000], ['2026-11-06', 45000], ['2026-12-07', 45000]]);
  assert.deepEqual([p.every, p.day, p.usual, p.steady, p.setup.amount, p.month, p.times, p.coming[0].to], ['month', 7, 45000, true, 90000, 45000, 4, '2027-01-07']);
  // Three benefit payments: months of back pay, then every four weeks.
  p = P.incomePattern([['2026-10-12', 200000], ['2026-11-19', 30000], ['2026-12-17', 30000]].map(([date, amount]) => ({ date, amount, desc: 'ZZ123456C DWP PIP 12ZZ123456C00001' })), now);
  assert.deepEqual([p.every, p.usual, p.coming[0].to, p.month], ['4weeks', 30000, '2027-01-14', Math.round(30000 * 30.44 / 28)]);
  // Usually £180, once less: the usual is used, not the lowest. An old summer break doesn't count as skipping.
  p = pat([['2026-05-14', 18000], ['2026-05-28', 18000], ['2026-09-03', 18000], ['2026-09-17', 18000], ['2026-10-01', 12000], ['2026-10-15', 18000], ['2026-10-29', 18000], ['2026-11-12', 18000], ['2026-11-26', 18000], ['2026-12-10', 18000]]);
  assert.deepEqual([p.every, p.skips, p.usual, p.low, p.setup], ['2weeks', false, 18000, 12000, null]);
  assert.equal(P.payerName('ZZ123456C DWP PIP 12ZZ123456C00001'), 'DWP PIP'); assert.equal(P.payerName('SOME COLLEGE HE 1234567'), 'SOME COLLEGE HE');
});
test('weekly council pay that moves for bank holidays', () => {
  // Mondays, apart from after Easter, May and August holidays, and Christmas Eve in place of Monday the 28th.
  const days = '02-02 02-09 02-16 02-23 03-02 03-09 03-16 03-23 03-30 04-09 04-13 04-20 04-27 05-05 05-11 05-18 05-26 06-01 06-08 06-15 06-22 06-29 07-06 07-13 07-20 07-27 08-03 08-10 08-17 08-24 09-01 09-07 09-14 09-21 09-28 10-05 10-12 10-19 10-26 11-02 11-09 11-16 11-23 11-30 12-07 12-14 12-21 12-24'.split(' ');
  const rows = days.map((d) => t('2026-' + d, d < '04' ? 7000 : 7500, 'ACORN COUNCIL-PAYAB')), [g] = P.incomeGuesses([], rows, acc, {}, {}, now);
  assert.deepEqual([g.name, g.every, g.skips, g.usual, g.steady, g.setup, g.month], ['ACORN COUNCIL', 'week', false, 7500, true, null, Math.round(7500 * 30.44 / 7)]);
  assert.deepEqual(g.coming.slice(0, 2), [{ from: '2027-01-04', to: '2027-01-04' }, { from: '2027-01-11', to: '2027-01-11' }]);
  // The same answer whichever week it's looked at.
  for (let i = 8; i <= rows.length; i++) { const p = P.incomePattern(rows.slice(0, i), rows[i - 1].date); assert.equal(p.every, 'week', rows[i - 1].date); assert.equal(new Date(p.coming[0].to).getUTCDay(), 1, rows[i - 1].date); }
});
test('suggestions, yes, no and typed in', () => {
  const real = [...inv, ...pay, ...other], g = (s) => P.incomeGuesses(s.incomes, real, acc, {}, s.incomeNo, now).map((x) => x.key);
  const s = empty(); s.accounts.c = acc[0];
  assert.deepEqual(g(s), ['tesco stores', 'bright studio'], 'no refunds, shops or pennies');
  ops.acceptIncome(s, { key: 'bright studio', name: 'Bright Studio', acc: 'c' }); ops.refuseIncome(s, { key: 'tesco stores', name: 'x' }); assert.deepEqual(g(s), []);
  assert.deepEqual(P.readyIncomes(s.incomes, real, acc, {}, now).map((x) => [x.every, x.low, x.high, x.count]), [['2weeks', 30000, 45000, 'low']]);
  assert.equal(ops.addIncome(s, { key: 'bright studio', name: 'again', amount: 5 }).added, false);
  ops.addIncome(s, { key: 'new client', name: 'New Client', amount: 20000, every: '2weeks', next: '2027-01-05' });
  assert.deepEqual(P.readyIncomes(s.incomes, real, acc, {}, now)[1].coming.slice(0, 2).map((w) => w.to), ['2027-01-05', '2027-01-19']);
  ops.removeIncome(s, { id: s.incomes[0].id }); assert.deepEqual(g(s), []); ops.unrefuseIncomes(s); assert.equal(g(s).length, 2);
});
test('the plan counts the lowest amount, and never counts pay twice', () => {
  const tx = [...inv, ...pay], plan = (o) => P.paydayPlan({ accounts: acc, tx, transfers: new Map(), bills: [], orders: [], settings: { payday: 1, weekendsEarly: false }, now, ...o }), ins = (p) => p.events.filter((e) => e.pay).map((e) => [e.name, e.date, e.amount]);
  assert.deepEqual(ins(plan()), [['Pay', '2027-01-01', 100000]]);
  const bright = { id: 'b', key: 'bright studio', name: 'Bright', acc: 'c' }, tesco = { id: 'w', key: 'tesco stores', name: 'Tesco', acc: 'c' };
  assert.deepEqual(ins(plan({ incomes: [bright] })), [['Pay', '2027-01-01', 100000], ['Bright', '2027-01-08', 30000], ['Bright', '2027-01-22', 30000]]);
  assert.deepEqual(ins(plan({ incomes: [bright, tesco] })).filter((x) => x[2] === 100000), [['Tesco', '2027-01-01', 100000]]);
  assert.deepEqual(ins(plan({ incomes: [{ ...bright, count: 'avg' }], incomeNo: { 'tesco stores': 'x' } })).map((x) => x[2]), [37500, 37500]);
  assert.equal(ins(plan({ incomes: [{ ...bright, count: 'none' }] })).length, 1);
});

test('four-weekly benefits that look monthly', () => {
  const ben = (dates, desc = 'DWP PIP', said) => P.incomePattern(dates.map((date, i) => ({ date, amount: i || dates.length < 3 ? 30000 : 200000, desc })), '2026-12-30', said);
  // Moved by Christmas, back pay on an odd day, and both.
  for (const d of [['2026-11-04', '2026-12-02', '2026-12-29'], ['2026-11-04', '2026-12-01', '2026-12-29'], ['2026-11-04', '2026-12-03', '2026-12-30'], ['2026-11-04', '2026-12-04', '2026-12-29']]) { const p = ben(d); assert.equal(p.every, '4weeks', d.join()); assert.ok(p.coming[0].from >= '2027-01-22' && p.coming[0].to <= '2027-01-31', JSON.stringify(p.coming[0])); }
  // A payment three days early doesn't move the ones after it.
  assert.deepEqual(P.incomePattern(['2026-10-07', '2026-11-04', '2026-12-02', '2026-12-27'].map((date) => ({ date, amount: 5, desc: 'DWP PIP' })), '2026-12-30').coming[0], { from: '2027-01-27', to: '2027-01-27' });
  // Universal Credit and wages stay monthly, and so does a benefit that has kept to one day of the month.
  assert.equal(ben(['2026-10-05', '2026-11-05', '2026-12-04'], 'DWP UNIVERSAL CREDIT').every, 'month'); assert.equal(ben(['2026-10-30', '2026-11-30', '2026-12-29'], 'ACME WAGES').every, 'month');
  assert.equal(P.incomePattern(['07', '08', '09', '10', '11', '12'].map((m) => ({ date: `2026-${m}-05`, amount: 5, desc: 'DWP ESA' })), '2026-12-30').every, 'month');
});
test('saying how often wins over what was worked out', () => {
  const real = ['2026-10-05', '2026-11-03', '2026-12-01', '2026-12-29'].slice(1).map((d) => t(d, 30000, 'ACORN WAGES')), s = empty(), got = () => P.readyIncomes(s.incomes, real, acc, {}, '2026-12-30')[0];
  s.accounts.c = acc[0]; ops.acceptIncome(s, { key: P.payer('ACORN WAGES'), name: 'Acorn', acc: 'c' }); const id = s.incomes[0].id;
  ops.paceIncome(s, { id, every: 'month' }); assert.equal(got().every, 'month');
  ops.paceIncome(s, { id, every: '4weeks' }); assert.deepEqual([got().every, got().coming[0].to, got().month, got().count], ['4weeks', '2027-01-26', Math.round(30000 * 30.44 / 28), 'low']);
  ops.paceIncome(s, { id, every: '2weeks' }); assert.equal(got().coming[0].to, '2027-01-12');
  for (const bad of ['', 'constructor', 5]) { ops.paceIncome(s, { id, every: bad }); assert.equal('often' in s.incomes[0], false); }
});
