const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../../shared/core.js'), P = require('../../shared/plans.js'), { ops, empty } = require('../../shared/ops.js');
const now = '2026-12-27';
let n = 0;
const t = (acc, date, amount, desc = 'J SMITH') => ({ id: 't' + ++n, acc, date, amount, desc });
const cur = { id: 'c', bank: 'Nationwide', name: 'FlexOne', last4: '1111', kind: 'everyday', balance: 30000 };
const san = { id: 's', bank: 'Santander', name: 'Everyday Current', last4: '2222', kind: 'everyday', balance: 1000 };
const sav = { id: 'v', bank: 'Bank of Scotland', name: 'Monthly Saver', last4: '3333', kind: 'regular', balance: 60000 };
const accs = [cur, san, sav];
// £200 a month goes FlexOne to Santander on the 20th, then Santander to the saver on the 21st. Rent is by standing order.
const months = ['2026-10', '2026-11', '2026-12'];
const tx = months.flatMap((m) => [t('c', m + '-01', 120000, 'ACME WAGES'), t('c', m + '-20', -20000), t('s', m + '-20', 20000), t('s', m + '-21', -20000), t('v', m + '-21', 20000), t('c', m + '-05', -40000, 'STANDING ORDER A LANDLORD'), t('c', m + '-06', -999, 'SPOTIFY'), t('c', m + '-07', -1200, 'DIRECT DEBIT GYM CO')]);
const tr = B.markTransfers(tx, accs);
const settings = { payday: 1, weekendsEarly: false, buffer: 0 };
const bankRow = (o) => ({ name: 'Me', ref: '', amount: 20000, every: 'month', next: '2027-01-21', day: null, from: '2222', to: null, ...o });
const read = (s, bank, orders, when = now) => ops.capture(s, { bank, page: { txPage: null, tiles: [], orders } }, when);

test('likely standing orders, without card payments or direct debits', () => {
  const g = P.orderGuesses([], accs, tx, tr, {}, now);
  assert.deepEqual(g.map((x) => [x.acc, x.to, x.amount, x.day, x.times]), [['c', null, 40000, 5, 3], ['c', 's', 20000, 20, 3], ['s', 'v', 20000, 21, 3]]);
  assert.equal(P.orderGuesses([], accs, tx, tr, { [g[0].key]: 'x' }, now).length, 2, 'one you refused stays away');
  const s = { ...empty(), accounts: Object.fromEntries(accs.map((a) => [a.id, a])) };
  ops.acceptOrder(s, g[2]); ops.acceptOrder(s, g[2]);
  assert.equal(s.orders.length, 1); assert.equal(P.orderGuesses(s.orders, accs, tx, tr, {}, now).length, 2);
  // The bank's own list then takes over the same entry.
  read(s, 'Santander', [bankRow()]); assert.deepEqual([s.orders.length, s.orders[0].source, s.orders[0].next], [1, 'bank', '2027-01-21']);
  assert.equal(P.orderGuesses(s.orders, accs, tx, tr, {}, now).length, 2);
  // Changed amount, read twice, removed, read again.
  read(s, 'Santander', [bankRow({ amount: 25000 })]); assert.deepEqual([s.orders.length, s.orders[0].amount, s.orders[0].was], [1, 25000, 20000]);
  ops.removeOrder(s, { id: s.orders[0].id }); read(s, 'Santander', [bankRow({ amount: 25000 })]); assert.deepEqual([s.orders.length, s.orders[0].hide], [1, true]);
  assert.equal(P.readyOrders(s.orders, accs, tx, tr, now).length, 0);
  ops.unrefuseOrders(s); assert.equal(P.readyOrders(s.orders, accs, tx, tr, now).length, 1);
});
test('companies and ones already listed are never suggested', () => {
  const names = (desc) => P.orderGuesses([], accs, months.map((m) => t('c', m + '-01', -2500, desc)), new Map(), {}, now).length;
  for (const d of ['Direct Debit / Standing order ACORN SPORTS & LEIS', 'ACORN SPORTS & LEIS', 'STANDING ORDER ACORN SPORTS & LEIS', 'Direct Debit / Standing order THE GYM', 'ACME HOLDINGS', 'STANDING ORDER H3G', 'STANDING ORDER ACORN COUNCIL', 'B LETTINGS LTD']) assert.equal(names(d), 0, d);
  for (const d of ['Direct Debit / Standing order J JONES', 'MRS A SMITH RENT', 'STANDING ORDER JANE SMITH']) assert.equal(names(d), 1, d);
  // Two savers paid the same amount on the same day, both on the bank's list under your own name.
  const two = { ...sav, id: 'w', name: 'Second Saver', last4: '4444' }, all = [cur, san, sav, two], pays = months.flatMap((m) => [t('s', m + '-21', -20000, 'MONTHLY SAVER'), t('s', m + '-21', -20000, 'SECOND SAVER')]);
  const orders = [1, 2].map((i) => ({ id: 'b' + i, source: 'bank', ...bankRow(), bank: 'Santander' }));
  assert.equal(P.orderGuesses([], all, pays, B.markTransfers(pays, all), {}, now).length, 2);
  assert.equal(P.orderGuesses(orders, all, pays, B.markTransfers(pays, all), {}, now).length, 0);
});
test('two the same on one page stay as two', () => {
  const s = empty(); for (let i = 0; i < 2; i++) read(s, 'Santander', [bankRow(), bankRow()]);
  assert.equal(s.orders.length, 2);
  read(s, 'Santander', [{ name: 'x', amount: -5 }, { name: 4, amount: 5 }]); assert.equal(s.orders.length, 2, 'bad rows are left out');
});
test('a standing order into a saver replaces its line, and one between everyday accounts is not a cost', () => {
  const base = P.upcoming(accs, tx, tr, [], now).list; assert.deepEqual(base.map((x) => [x.amount, x.on]), [[20000, '2027-01-21']]);
  const orders = [{ id: 'o1', source: 'bank', ...bankRow(), bank: 'Santander' }, { id: 'o2', source: 'bank', ...bankRow({ from: '1111', next: '2027-01-20' }), bank: 'Nationwide' }, { id: 'o3', source: 'bank', ...bankRow({ name: 'A Landlord', amount: 40000, from: '1111', next: '2027-01-05' }), bank: 'Nationwide' }];
  const r = P.upcoming(accs, tx, tr, [], now, { orders });
  assert.deepEqual(r.list.map((x) => [x.name, x.on]), [['Into Monthly Saver', '2027-01-21'], ['A Landlord', '2027-01-05']]);
  assert.deepEqual(r.between.map((x) => x.id), ['o2']);
  assert.equal(P.upcoming(accs, tx, tr, [{ id: 'b', name: 'Rent', amount: 40000, day: 5 }], now, { orders }).list.filter((x) => x.amount === 40000).length, 1, 'rent counted once');
});
test('dates for each frequency', () => {
  const d = (o, until, after) => P.datesOf(o, now, until, after);
  assert.deepEqual(d({ every: 'week', next: '2026-12-18' }, '2027-01-10'), ['2027-01-01', '2027-01-08']);
  assert.deepEqual(d({ every: '4weeks', next: '2026-12-30' }, '2027-02-01'), ['2026-12-30', '2027-01-27']);
  assert.deepEqual(d({ every: 'month', day: 31 }, '2027-03-05'), ['2026-12-31', '2027-02-01', '2027-03-01'], 'weekends move to Monday');
  assert.deepEqual(d({ every: 'quarter', next: '2026-11-10' }, '2027-06-01'), ['2027-02-10', '2027-05-10']);
  assert.deepEqual(d({ every: 'month', day: 27 }, '2027-02-01', '2026-12-24'), ['2027-01-27'], 'already gone out early');
});
test('payday plan finds the gap and says what to move', () => {
  const plan = (o) => P.paydayPlan({ accounts: accs, tx, transfers: tr, bills: [], orders: [], settings, now, ...o });
  // The payday in five days is close, so it plans to the one after.
  let p = plan(); assert.deepEqual([p.first, p.until, p.pay.acc, p.pay.amount], ['2027-01-01', '2027-02-01', 'c', 120000]);
  // Santander holds £10 and pays £200 on the 21st.
  assert.deepEqual(p.steps.map((s) => [s.to.id, s.from.id, s.amount, s.by, s.names]), [['s', 'c', 19000, '2027-01-20', ['Into Monthly Saver']]]);
  // With the standing order that tops it up, there's nothing to do.
  p = plan({ orders: [{ id: 'o2', source: 'bank', ...bankRow({ from: '1111', next: '2027-01-20' }), bank: 'Nationwide' }] });
  assert.deepEqual([p.steps.length, p.rows.find((r) => r.a.id === 's').end, p.rows.find((r) => r.a.id === 'c').end], [0, 1000, 130000]);
  // Nowhere has enough to cover it.
  p = plan({ accounts: [{ ...cur, balance: 0 }, san, sav], tx: tx.filter((x) => x.amount !== 120000) }); assert.equal(p.steps.find((s) => s.to.id === 's').from, null);
  assert.equal(plan({ accounts: [] }).steps.length, 0);
});
test('interest by tax year', () => {
  const a = { id: 'a', name: 'Saver', kind: 'savings', balance: 100000, rate: 3.65 }, isa = { id: 'i', name: 'Cash ISA', kind: 'savings', balance: 0 };
  const list = [t('a', '2026-04-05', 111, 'INTEREST'), t('a', '2026-04-06', 500, 'INTEREST'), t('a', '2026-12-01', 250, 'INTER'), t('i', '2026-06-01', 900, 'INTEREST PAID')];
  assert.deepEqual([P.taxYear('2026-04-05'), P.taxYear('2026-04-06')], [2025, 2026]);
  const r = P.interestIn(2026, [a, isa], list, new Map(), now);
  assert.deepEqual([r.taxed, r.free, r.soon], [750, 900, 990], '£1,000 at 3.65% for 99 days');
  assert.deepEqual([P.interestIn(2025, [a, isa], list, new Map(), now).taxed, P.interestIn(2025, [a, isa], list, new Map(), now).soon], [111, 0]);
  assert.equal(P.interestIn(2026, [{ ...a, isa: true }], list, new Map(), now).taxed, 0);
});
test('year in review', () => {
  const real = P.realTx(tx, tr, accs), y = P.yearReview(2026, real, {}, now);
  assert.deepEqual([y.in, y.out, y.kept, y.read, y.whole, y.from], [360000, 3 * 42199, 360000 - 3 * 42199, 3, 2, '2026-10-01']);
  assert.equal(y.places[0].spent, 120000); assert.equal(P.yearReview(2020, real, {}, now).in, 0);
});
