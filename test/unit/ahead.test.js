const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['text', 'core', 'plans', 'fun', 'watch', 'more', 'extra', 'play', 'days', 'earn', 'keep', 'work', 'why', 'shifts']) require(`../../shared/${f}.js`);
const B = require('../../shared/core.js'), P = require('../../shared/plans.js'), F = require('../../shared/fun.js'), A = require('../../shared/ahead.js'), { ops, empty } = require('../../shared/ops.js'), now = B.today(), D = (n) => B.addDays(now, -n);
const acc = (id, kind = 'everyday', more = {}) => ({ id, name: id, bank: 'Santander', kind, balance: 100000, balanceAt: now, txAt: now, ...more });
const make = (rows = [], ...accs) => { const s = empty(); for (const a of [acc('c'), ...accs]) s.accounts[a.id] = a; s.tx = rows.map(([date, amount, desc, a = 'c'], i) => ({ id: 't' + i, acc: a, date, amount, desc })); return s; };
const I = (s) => { const accounts = Object.values(s.accounts), tx = B.settle(s); return { ...s, accounts, tx, transfers: B.markTransfers(tx, accounts), bills: P.billsOf(s) }; };
const item = (name, amount, every, date, more = {}) => ({ name, amount, way: 'out', every, date, until: null, ...more });

test('what-ifs: every item lands on its days, and the forecast itself never moves', () => {
  const s = make(), base = P.forecast(I(s), { days: 365, daily: 0 }), plan = { name: 'Move', items: [item('Deposit', 50000, 'once', D(-10)), item('Rent', 1000, 'month', D(400)), item('Food', 700, 'week', D(-7), { until: D(-20) }), item('Internet', null, 'month', now)], stops: [] };
  const r = A.whatIf(I(s), plan, { daily: 0 }), on = (n) => r.f.list.filter((x) => x.name === n); assert.equal(on('Deposit').length, 1); assert.ok([12, 13].includes(on('Rent').length), 'one started long ago still runs all year'); assert.equal(on('Food').length, 2); assert.equal(r.blank, 1); assert.equal(on('Internet').length, 0);
  assert.equal(base.end.total, 100000); assert.equal(r.f.end.total, 100000 - 50000 - on('Rent').length * 1000 - 1400); assert.equal(r.once, -50000); assert.equal(r.monthly, -1000 - Math.round(700 * 52 / 12)); assert.equal(P.forecast(I(s), { days: 365, daily: 0 }).end.total, 100000);
});
test('what-ifs: pay stops from the day you pick and not before', () => {
  const s = make([1, 2, 3, 4, 5, 6].map((k) => [D(k * 7), 20000, 'ACORN COUNCIL'])); ops.acceptIncome(s, { key: P.payer('ACORN COUNCIL'), name: 'ACORN COUNCIL' }); const id = P.forecast(I(s), { days: 90, daily: 0 }).income[0].id;
  const full = A.whatIf(I(s), { name: 'x', items: [], stops: [] }, { days: 90, daily: 0 }), cut = A.whatIf(I(s), { name: 'x', items: [], stops: [{ id, from: D(-30) }] }, { days: 90, daily: 0 }), pay = (r) => r.f.list.filter((x) => x.pay); assert.ok(pay(full).length > pay(cut).length && pay(cut).length > 1); assert.ok(pay(cut).every((x) => x.date < D(-30)));
  for (const k of Object.keys(A.STARTERS)) { const p = A.starter(k, now); assert.ok(p.items.every((x) => x.amount === null), 'no made-up prices'); ops.saveWhatIf(s, p); } assert.equal(s.whatifs.length, 4);
});
test('first home: gov.uk’s own withdrawal examples', () => {
  assert.deepEqual(A.takeOut(100000), { charge: 25000, left: 75000 }); assert.deepEqual(A.takeOut(16000), { charge: 4000, left: 12000 }); assert.equal(A.toGet(12000), 16000);
});
test('first home: what to put in each month gets there, and a penny less does not', () => {
  const s = make([], acc('Lifetime ISA', 'savings', { balance: 0 }), acc('pot', 'savings', { balance: 200000 })), by = B.addDays(P.shiftMonth(P.monthOf(now), 24) + '-15', 0), base = { price: 20000000, deposit: 1500000, by, costs: [{ name: 'Solicitor', amount: 100000 }, { name: 'Survey', amount: null }] };
  let r = A.home(I(s), { ...base, accs: ['pot'] }, now); assert.deepEqual([r.need, r.have, r.left, r.months], [1600000, 200000, 1400000, 24]); assert.equal(r.each, Math.ceil(1400000 / 24)); assert.equal(r.bonus, 0); assert.equal(r.percent, 7.5);
  const l = A.home(I(s), { ...base, accs: ['pot', 'Lifetime ISA'] }, now); assert.ok(l.each < r.each); assert.ok(l.bonus > 0 && l.bonus <= 300000, 'no more than £1,000 for each tax year'); const at = (m) => A.home(I(s), { ...base, accs: ['pot', 'Lifetime ISA'], monthly: m }, now).at.total; assert.ok(at(l.each) >= 1600000 && at(l.each - 1) < 1600000);
  const w = A.home(I(s), { ...base, accs: ['pot'], monthly: 100000 }, now); assert.equal(w.when, P.shiftMonth(P.monthOf(now), 14)); assert.equal(A.home(I(s), { ...base, by: D(5), accs: ['pot'] }, now).each, null);
});
test('first home: the Lifetime ISA rules', () => {
  const s = make(), ok = (h) => Object.fromEntries(A.home(I(s), { deposit: 100, accs: [], ...h }, now).checks.map((c) => [c.id, c.ok])); assert.equal(ok({ price: 45000000 }).price, true); assert.equal(ok({ price: 45000001 }).price, false); assert.equal(ok({}).price, null);
  const born = (n, d = 0) => B.addDays(`${+now.slice(0, 4) - n}${now.slice(4) === '-02-29' ? '-02-28' : now.slice(4)}`, d); assert.equal(ok({ born: born(18) }).age, true); assert.equal(ok({ born: born(18, 1) }).age, false); assert.equal(ok({ born: born(40, 1) }).age, true); assert.equal(ok({ born: born(40) }).age, false);
  assert.equal(ok({ opened: '2026-03-10', by: '2027-03-10' }).wait, true); assert.equal(ok({ opened: '2026-03-10', by: '2027-03-09' }).wait, false);
});
test('contracts: reminders, notice, and still paying after the end', () => {
  const key = B.merchant('ZIPPY PHONES'), s = make([[D(5), -3100, 'ZIPPY PHONES'], [D(36), -2500, 'ZIPPY PHONES']]); ops.saveContract(s, { name: 'Phone', kind: 'phone', ends: D(10), key }); ops.saveContract(s, { name: 'Gym', kind: 'gym', ends: D(-40), notice: 30 }); ops.saveContract(s, { name: 'Internet', ends: D(-41) }); ops.saveContract(s, { name: 'Flat', ends: D(-100), notice: 90 });
  const l = Object.fromEntries(A.contractList(I(s), s.contracts, now).map((c) => [c.name, c])); assert.deepEqual(l.Phone.still, { times: 1, amount: 3100, more: 600, total: 3100 }); assert.equal(l.Gym.state, 'soon'); assert.equal(l.Gym.by, D(-10)); assert.equal(l.Internet.state, 'on'); assert.equal(l.Flat.state, 'soon', 'its notice comes first');
  s.alerts = { contract: true, amounts: true }; const a = F.alerts(s).filter((x) => x.id.startsWith('contract')); assert.equal(a.length, 2); s.told = Object.fromEntries(a.map((x) => [x.id, now])); assert.equal(F.alerts(s).length, 0); assert.throws(() => ops.saveContract(s, { name: 'x' }), /day it ends/);
  ops.saveYearly(s, { name: 'Car insurance', amount: 40000, date: D(-50) }); const y = s.yearly[0].id, bills = P.billsOf(s).length; ops.saveContract(s, { name: 'Car insurance', ends: D(-50), yearly: y }); assert.equal(P.billsOf(s).length, bills, 'the bill is still counted once'); ops.saveContract(s, { name: 'Other', ends: D(-50), yearly: 'gone' }); assert.equal(s.contracts.at(-1).yearly, null);
});
test('price changes: the two parts always add up, and only fair comparisons are made', () => {
  const rows = [], add = (n, from, step, amount, desc) => { for (let i = 0; i < n; i++) rows.push([D(from + i * step), -amount - i, desc]); };
  add(6, 3, 12, 520, 'GREGGS'); add(4, 95, 20, 400, 'GREGGS'); add(9, 0, 9, 3000, 'TESCO STORES'); add(12, 93, 7, 3100, 'TESCO STORES'); add(3, 3, 9, 900, 'BOOTS'); add(8, 95, 9, 900, 'BOOTS'); add(4, 180, 10, 100, 'OLD CAFE');
  const s = make(rows), r = A.priceChange(I(s), 91, now); assert.deepEqual(r.list.map((x) => x.key).sort(), [B.merchant('GREGGS'), B.merchant('TESCO STORES')].sort(), 'three visits is too few'); for (const x of [...r.list, r]) assert.equal(x.often + x.dearer, x.change); const g = r.list.find((x) => x.key === B.merchant('GREGGS')); assert.deepEqual(g.visits, [4, 6]); assert.ok(g.dearer > 0 && g.often > 0);
  s.accounts.c.txAt = null; const short = make(rows.filter((x) => x[0] > D(120))); assert.equal(A.priceChange(I(short), 91, now).list.length, 0, 'the time before was never read'); assert.equal(A.priceChange(I(short), 91, now).out.length, 1);
});
test('what-ifs, contracts and a first home survive a backup, and broken ones are dropped', () => {
  const s = make(); ops.saveWhatIf(s, { name: 'A', items: [item('Rent', 100, 'month', now)], stops: [{ id: 'x', from: now }] }); ops.saveContract(s, { name: 'Phone', ends: now, now: 2000, after: 3000, notice: 30 }); ops.setFirstHome(s, { price: 1, deposit: 5, by: now, accs: ['c'], costs: [{ name: 'Fees', amount: null }] });
  const data = JSON.parse(JSON.stringify(s)), r = empty(); ops.restore(r, { data }); for (const k of ['whatifs', 'contracts', 'firstHome']) assert.deepEqual(r[k], s[k], k);
  data.whatifs.push({ id: 'z', name: 'bad', items: [{ name: 'x' }] }); data.contracts.push({ id: 'z' }); data.firstHome = { deposit: 'lots' }; ops.restore(r, { data }); assert.deepEqual([r.whatifs.length, r.contracts.length, r.firstHome], [1, 1, undefined]);
});
test('price changes: still there on the first days of a month, before anything is paid', () => {
  const day = (from, n) => new Date(Date.parse(from) + n * 864e5).toISOString().slice(0, 10), rows = Array.from({ length: 30 }, (_, i) => [day('2026-12-30', -7 * i), i < 13 ? -600 : -500, 'GREGGS']), s = make(rows);
  for (const at of ['2026-12-31', '2027-01-01', '2027-01-04']) { for (const a of Object.values(s.accounts)) a.txAt = at; const r = A.priceChange(I(s), 91, at); assert.equal(r.out.length, 0, at); assert.equal(r.list.length, 1, at); }
});
