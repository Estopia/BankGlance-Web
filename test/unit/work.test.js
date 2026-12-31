const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['text', 'core', 'plans', 'fun', 'watch', 'more', 'extra', 'play', 'days', 'earn', 'work']) require(`../../shared/${f}.js`);
const { ops, empty } = require('../../shared/ops.js'), K = globalThis.BGWork, E = globalThis.BGEarn;
const slip = (salary, more = {}) => { const r = K.payslip({ salary: salary * 100, code: '1257L', ...more }, 2026); return r && [r.tax, r.ni, r.net]; };

test('take-home pay, worked out by hand', () => {
  // 2,500 a month: 1,048.25 is free, so 1,451 is taxed at 20%. National Insurance is 8% of 1,452.
  assert.deepEqual(slip(30000), [29020, 11616, 209364]);
  // 5,000: 3,951 taxed, of which 3,141.66 at 20% and the rest at 40%. National Insurance is 8% up to 4,189 then 2%.
  assert.deepEqual(slip(60000), [Math.floor(314166.67 * 0.2 + (395100 - 314166.67) * 0.4), Math.round(314100 * 0.08 + 81100 * 0.02), 500000 - 95206 - 26750]);
  assert.deepEqual(slip(12000), [0, 0, 100000]); assert.deepEqual(slip(12576), [0, 0, 104800]);
  // Scotland: 330.58 at 19%, 1,082.42 at 20%, 38 at 21%.
  assert.equal(slip(30000, { code: 'S1257L' })[0], Math.floor(396700 / 12 * 0.19 + (1695600 - 396700) / 12 * 0.2 + (145100 - 1695600 / 12) * 0.21)); assert.equal(slip(30000, { code: 'C1257L' })[0], 29020);
  // Weekly: 500 a week, 241.91 free, 258 taxed. National Insurance is 8% of 258.
  assert.deepEqual(slip(26000, { freq: 'week' }), [5160, 2064, 42776]); assert.equal(slip(26000, { freq: 'four' })[1], 8256);
});
test('every kind of tax code', () => {
  const tax = (code, y = 30000) => slip(y, { code })?.[0];
  assert.equal(tax('BR'), 50000); assert.equal(tax('D0'), 100000); assert.equal(tax('D1'), 112500); assert.equal(tax('SD0'), 52500); assert.equal(tax('SD3'), 120000); assert.equal(tax('NT'), 0); assert.equal(tax('0T'), 50000);
  // K100 adds 1,009 a year: 84.09 a month, so 2,584 is taxed. And never more than half your pay.
  assert.equal(tax('K100'), 51680); assert.equal(tax('K9999', 6000), 25000); assert.equal(tax('1257 L W1/M1'), 29020); assert.equal(K.taxCode('1257L X').emergency, true); assert.equal(K.taxCode('1257L').emergency, false);
  for (const bad of ['', 'L1257', '1257', 'D2', 'CD3', 'K12L', 'hello', null]) assert.equal(K.taxCode(bad), null, String(bad));
  assert.equal(K.payslip({ salary: 3000000, code: '1257L' }, 2027), null, 'no figures for that year');
});
test('pensions and student loans', () => {
  const r = (more) => K.payslip({ salary: 3000000, code: '1257L', ...more }, 2026);
  const net = r({ pension: { percent: 5, how: 'net' } }); assert.deepEqual([net.pension, net.tax, net.ni], [12500, 26520, 11616]);
  const relief = r({ pension: { percent: 5, how: 'relief' } }); assert.deepEqual([relief.pension, relief.tax, relief.ni], [10000, 29020, 11616]);
  const give = r({ pension: { amount: 12500, how: 'sacrifice' } }); assert.deepEqual([give.pension, give.tax, give.ni], [12500, 26520, 10616]);
  // Plan 2 on 2,500: 9% of 51.25 is 4.61, so 4. With plan 1 too, only once from the lower start.
  assert.equal(r({ loans: ['2'] }).loan, 400); assert.equal(r({ loans: ['1', '2'] }).loan, 2300); assert.equal(r({ loans: ['4'] }).loan, 0); assert.equal(r({ loans: ['post'] }).post, 4500);
});
const trip = (on, miles, more = {}) => ({ id: on + miles, on, where: 'Client', miles: miles * 10, back: false, kind: 'own', by: 'car', ...more });
test('miles across 10,000 and the April change', () => {
  const t = [trip('2026-04-05', 100), trip('2026-04-06', 100), trip('2026-05-01', 9850), trip('2026-05-02', 50, { back: true }), trip('2026-06-01', 10, { by: 'motorbike' }), trip('2026-06-02', 10, { kind: 'job', by: 'bike' }), trip('2026-06-03', 20, { kind: 'job', paid: 500 })];
  assert.equal(K.travel(t, 2025).own.worth, 4500); const r = K.travel(t, 2026);
  // 50 of the last 100 miles are at the full rate, and 50 at 25p.
  assert.deepEqual(r.own.list.map((x) => x.worth), [5500, 541750, 2750 + 1250, 240]); assert.deepEqual([r.job.worth, r.job.paid, r.job.claim], [200 + 1100, 500, 800]); assert.equal(K.travel([trip('2028-05-01', 10)], 2028).own.list[0].worth, null);
  const costs = [{ t: { desc: 'SHELL FORTH ROAD' } }, { t: { desc: 'STAPLES' } }]; assert.equal(K.fuelTwice(t, costs).length, 1); assert.equal(K.fuelTwice([trip('2026-06-02', 10, { kind: 'job' })], costs).length, 0);
  const o = { accounts: [{ id: 'a', kind: 'everyday' }], tx: [{ id: 'i', acc: 'a', date: '2026-06-01', amount: 900000, desc: 'CLIENT LTD' }], transfers: new Map() }, pot = E.taxPot(o, { tax: { payers: [globalThis.BGPlans.payer('CLIENT LTD')] }, trips: t }, 2026, '2026-12-29'); assert.equal(pot.spent, r.own.worth); assert.equal(pot.profit, 900000 - r.own.worth); assert.match(E.taxRows(pot, (x) => x.name).map((x) => x[2]).join(), /Travel: Client, 9850 miles/);
});
test('meters: gas into kWh, prices from their date, new meters', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} and ${b}`); near(K.kwh({ unit: 'm3', cv: 39.5 }, 100), 1122.06); near(K.kwh({ unit: 'ft3', cv: 39.5 }, 10), 317.54);
  const s = empty(), now = '2026-12-29', { id } = ops.saveMeter(s, { fuel: 'electric', dd: 6000 }), read = (on, value, fresh) => ops.addReading(s, { id, on, value, fresh }, now);
  read('2026-11-01', 1000); read('2026-11-11', 1100); ops.savePrice(s, { id, from: '2026-01-01', unit: 20, standing: 50 }); let m = K.meter(s.meters[0], now); assert.deepEqual([m.parts[0].used, m.parts[0].cost, m.year, m.wait], [100, 2500, null, 18]);
  read('2026-12-01', 1300); ops.savePrice(s, { id, from: '2026-11-21', unit: 30, standing: 60 }); m = K.meter(s.meters[0], now); assert.equal(m.parts[0].cost, 10 * (10 * 20 + 50) + 10 * (10 * 30 + 60), 'each price from its own day'); assert.equal(m.parts[1].cost, 2500, 'the old one is as it was'); assert.deepEqual([m.each, m.year, m.month, m.short, m.rough], [10, 131400, 10950, 4950, true]);
  assert.throws(() => read('2026-12-20', 5), /New meter/); assert.throws(() => read('2026-11-05', 1200), /higher/); assert.throws(() => read('2027-01-01', 2000), /to come/); read('2026-12-20', 5, true); read('2026-12-28', 85); m = K.meter(s.meters[0], now); assert.equal(m.parts[1].fresh, true); assert.deepEqual([m.each, m.days], [10, 38], 'the days before the new meter are left out');
  ops.removeReading(s, { id, on: '2026-12-20' }); assert.equal(s.meters[0].readings.at(-1).fresh, true); assert.equal(K.meter(s.meters[0], now).days, 30); assert.throws(() => ops.saveMeter(s, { fuel: 'gas', cv: 4 }), /calorific/);
  const tell = { ...s, accounts: {}, alerts: { meter: true } }; assert.equal(globalThis.BGFun.alerts(tell, '2027-01-20').length, 0); const [a] = globalThis.BGFun.alerts(tell, '2027-01-28'); assert.match(a.id, /^meter\|/); assert.equal(globalThis.BGFun.alerts({ ...tell, told: { [a.id]: 1 } }, '2027-01-29').length, 0);
});
test('invoices made here, and everything in a backup', () => {
  const s = empty(), base = { who: 'Client Ltd', number: '7', sent: '2026-12-01', due: '2026-12-15' }, lines = [{ what: 'Website', qty: 150, price: 4000 }, { what: 'Discount', qty: 100, price: -1000 }];
  const { id } = ops.saveInvoice(s, { ...base, amount: 1, lines, address: '1 Test Street', supplied: '2026-11-30' }); assert.equal(s.invoices[0].amount, 5000); ops.saveInvoice(s, { ...base, id, amount: 99, due: '2026-12-20' }); assert.deepEqual([s.invoices[0].amount, s.invoices[0].due, s.invoices[0].lines.length], [5000, '2026-12-20', 2]);
  assert.throws(() => ops.saveInvoice(s, { ...base, number: '8', lines: [{ what: 'x', qty: 0, price: 5 }] }), /line/);
  ops.setMe(s, { name: 'Test Person', address: '2 Test Street', email: 'me@example.com', evil: 'x' }); assert.deepEqual(Object.keys(s.me), ['name', 'address', 'email']); assert.deepEqual(K.invoiceGaps(s.me, s.invoices[0]), []); assert.equal(K.invoiceGaps({}, {}).length, 10);
  ops.setPayslip(s, { salary: 2400000, code: 's1257l m1', freq: 'month', loans: ['4', '9'], pension: { percent: 5, how: 'net' } }); assert.deepEqual([s.payslip.code, s.payslip.loans], ['S1257LM1', ['4']]); assert.throws(() => ops.setPayslip(s, { salary: 1, code: 'ABC', freq: 'month' }), /tax code/);
  ops.saveTrip(s, { on: '2026-12-01', where: 'Leeds', miles: 405, back: true, kind: 'own', by: 'car', paid: 5 }); assert.equal(s.trips[0].paid, undefined); assert.throws(() => ops.saveTrip(s, { on: '2026-12-01', where: 'Leeds', miles: 5, kind: 'own', by: 'bike' }), /cycling/); ops.saveMeter(s, { fuel: 'gas', unit: 'ft3' });
  const copy = JSON.parse(JSON.stringify(s)), back = empty(); ops.restore(back, { data: copy }); for (const k of ['me', 'payslip', 'trips', 'meters', 'invoices']) assert.deepEqual(back[k], s[k], k);
  const bad = empty(); ops.restore(bad, { data: { ...copy, me: 5, payslip: { code: 'x' }, trips: [{ id: 1 }], meters: [{ id: 'z', name: 'x', fuel: 'coal' }], invoices: [{ ...copy.invoices[0], lines: [{ qty: 1, price: 1 }] }] } }); assert.deepEqual([bad.me, bad.payslip, bad.trips, bad.meters, bad.invoices[0].lines], [undefined, undefined, [], [], undefined]);
});
const paid = (list, more = {}) => ({ salary: 3000000, code: '1257L', freq: 'month', paid: list.map(([on, gross, basic]) => ({ on, gross, basic })), ...more });
test('overtime and bonuses, worked out by hand on the running total', () => {
  // Month 9, 1,000 extra. To date 23,500 less nine lots of 1,048.26 is 14,065: tax 2,813.00. To month 8 it was 2,322.60.
  const r = K.payday(paid([['2026-12-24', 350000]]), '2026-12-24'); assert.deepEqual([r.n, r.tax, r.ni, r.net, r.extra], [9, 49040, 19616, 281344, 100000]);
  // 5,000 extra in month 1 pays some 40% tax. Month 2 gives 47.53 of it back, as the bands have caught up.
  const y = K.payYear(paid([['2026-04-28', 750000]]), 2026); assert.deepEqual([y[0].tax, y[1].tax], [195206, -4753]); assert.equal(y[1].net, 250000 + 4753 - 11616);
  // National Insurance only ever looks at the one payday: 8% up to 4,189, then 2%.
  assert.equal(y[0].ni, Math.round(314100 * 0.08 + 331100 * 0.02)); assert.equal(y[1].ni, 11616);
  // Over the year it's the tax on 35,000 less 12,579.12, whenever the extra was paid.
  const all = (l, more) => K.payYear(paid(l, more), 2026).reduce((n, x) => n + x.tax, 0); assert.equal(all([['2026-04-28', 750000]]), 448400); assert.equal(all([['2027-03-28', 750000]]), 448400);
  // An emergency code never looks back, so nothing is given back.
  const e = K.payYear(paid([['2026-04-28', 750000]], { code: '1257L M1' }), 2026); assert.deepEqual([e[0].tax, e[1].tax], [195206, 29020]);
  // Unpaid leave: nothing earned, and tax comes back.
  const none = K.payday(paid([['2026-08-28', 0]]), '2026-08-28'); assert.ok(none.tax === 0 && none.net === 0 || none.tax < 0); assert.equal(none.ni, 0);
});
test('the pension can leave out the extra, and tax never takes more than half', () => {
  const pen = { pension: { percent: 5, how: 'net' } }; assert.equal(K.payday(paid([['2026-12-24', 350000]], pen), '2026-12-24').pension, 17500); assert.equal(K.payday(paid([['2026-12-24', 350000, true]], pen), '2026-12-24').pension, 12500);
  const k = K.payYear({ salary: 600000, code: 'K9999', freq: 'month' }, 2026); assert.ok(k.every((x) => x.tax === 25000));
});
test('which payday a date is', () => {
  const n = (freq, on) => { const p = K.periodOf(freq, on); return [p.year, p.n]; };
  assert.deepEqual(n('month', '2026-04-06'), [2026, 1]); assert.deepEqual(n('month', '2026-05-05'), [2026, 1]); assert.deepEqual(n('month', '2026-05-06'), [2026, 2]); assert.deepEqual(n('month', '2027-01-05'), [2026, 9]); assert.deepEqual(n('month', '2027-04-05'), [2026, 12]); assert.deepEqual(n('month', '2026-04-05'), [2025, 12]);
  assert.deepEqual(n('week', '2026-04-12'), [2026, 1]); assert.deepEqual(n('week', '2026-04-13'), [2026, 2]); assert.deepEqual(n('week', '2027-04-05'), [2026, 53]); assert.deepEqual(n('two', '2026-04-08'), [2026, 1]); assert.deepEqual(n('two', '2026-04-22'), [2026, 2]); assert.deepEqual(n('two', '2027-04-05'), [2026, 27]); assert.deepEqual(n('four', '2026-05-01'), [2026, 1]);
  // A 53rd week is worked out by itself, as week 1.
  const w = { salary: 2600000, code: '1257L', freq: 'week' }; assert.equal(K.payday(w, '2027-04-05').tax, 5160); assert.equal(K.payday(w, '2026-04-05'), null, 'no figures for the year before');
});
test('comparing with what arrived, and the pay that would explain it', () => {
  const o = (l) => ({ accounts: [{ id: 'a', kind: 'everyday' }], transfers: new Map(), tx: l.map(([date, amount], i) => ({ id: String(i), acc: 'a', date, amount, desc: 'SHOP LTD' })) }), key = globalThis.BGPlans.payer('SHOP LTD'), p = paid([]);
  const [a, b, c] = K.payChecks(o([['2026-12-24', 281344], ['2026-11-24', 209364], ['2026-03-24', 200000]]), key, p); assert.deepEqual([a.close, a.fits], [false, 350000]); assert.equal(b.close, true); assert.equal(c.net, null);
  const [told] = K.payChecks(o([['2026-12-24', 281344]]), key, paid([['2026-12-20', 350000]])); assert.deepEqual([told.close, told.told], [true, true]);
  const two = K.payChecks(o([['2026-12-24', 71980], ['2026-12-20', 209364]]), key, paid([['2026-12-20', 350000]])); assert.ok(two.every((x) => x.close && x.both));
  // Wages that match, then a bonus on its own nobody has explained: together they fit 3,500.
  const [bonus, wages] = K.payChecks(o([['2026-12-24', 71980], ['2026-12-20', 209364]]), key, p); assert.deepEqual([wages.close, wages.both, bonus.close, bonus.count, bonus.fits], [true, false, false, 2, 350000]);
  for (const gross of [100000, 262500, 480000, 1200000]) { const net = K.payday(paid([['2026-12-24', gross]]), '2026-12-24').net; assert.ok(Math.abs(K.payFor(p, '2026-12-24', net) - gross) <= 200, String(gross)); }
});
test('saving paydays that differ', () => {
  const s = empty(); assert.throws(() => ops.setPayday(s, { on: '2026-12-24', gross: 1 }), /usual pay first/); const usual = { salary: 3000000, code: '1257L', freq: 'month' }; ops.setPayslip(s, usual); assert.deepEqual(s.payslip.paid, []);
  ops.setPayday(s, { on: '2026-12-24', gross: 350000 }); ops.setPayday(s, { on: '2026-12-28', gross: 360000, basic: true }); ops.setPayday(s, { on: '2026-11-28', gross: 0 }); assert.deepEqual(s.payslip.paid.map((x) => [x.on, x.gross]), [['2026-12-28', 360000], ['2026-11-28', 0]], 'one for each pay period');
  assert.throws(() => ops.setPayday(s, { on: '2024-12-28', gross: 1 }), /no tax figures/); assert.throws(() => ops.setPayday(s, { on: 'x', gross: 1 }), /day/); ops.setPayslip(s, { ...usual, salary: 3100000 }); assert.equal(s.payslip.paid.length, 2, 'kept when your usual pay changes');
  const back = empty(); ops.restore(back, { data: JSON.parse(JSON.stringify(s)) }); assert.deepEqual(back.payslip, s.payslip); const bad = empty(); ops.restore(bad, { data: { ...s, payslip: { ...usual, paid: [{ on: 'x' }, 3] } } }); assert.deepEqual(bad.payslip.paid, []); ops.removePayday(s, { on: '2026-12-28' }); assert.equal(s.payslip.paid.length, 1);
});
test('a job started partway through the year', () => {
  // First payday in month 7 with nothing earned before: 2,500 is well under seven months of tax-free pay, so there's no tax until it's used up.
  const y = K.payYear(paid([], { start: { on: '2026-10-28', pay: 0, tax: 0 } }), 2026); assert.deepEqual([y.length, y[0].n, y[0].tax, y[0].ni], [6, 7, 0, 11616]);
  // 6 months at 2,500 with 1,742.20 of tax already paid carries on as if nothing changed: 2,032.40 to month 7, less 1,742.20.
  assert.equal(K.payYear(paid([], { start: { on: '2026-10-28', pay: 1500000, tax: 174220 } }), 2026)[0].tax, 29020);
  assert.equal(K.payday(paid([], { start: { on: '2026-10-28', pay: 0, tax: 0 } }), '2026-08-28'), null, 'before you started');
  const s = empty(), usual = { salary: 3000000, code: '1257L', freq: 'month' }; assert.throws(() => ops.setPayslip(s, { ...usual, start: { on: '2026-10-28', pay: 1, tax: 5 } }), /first payday/); ops.setPayslip(s, { ...usual, start: { on: '2026-10-28', pay: 5, tax: 1 } }); assert.deepEqual(s.payslip.start, { on: '2026-10-28', pay: 5, tax: 1 });
});
