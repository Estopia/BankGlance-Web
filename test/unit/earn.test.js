const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../../shared/core.js'), { ops, empty } = require('../../shared/ops.js'), P = require('../../shared/plans.js'), F = require('../../shared/fun.js'); require('../../shared/watch.js'); require('../../shared/more.js'); require('../../shared/work.js'); require('../../shared/extra.js'); const Y = require('../../shared/play.js'); require('../../shared/days.js');
const E = require('../../shared/earn.js'), X = globalThis.BGExtra;
const now = '2026-12-29', acc = (id, kind, more = {}) => ({ id, name: id, bank: 'Bank ' + id, kind, balance: 100000, balanceAt: now, txAt: now, ...more }), copy = (x) => JSON.parse(JSON.stringify(x));
const make = (rows, accounts = [acc('c', 'everyday')]) => { const s = empty(); for (const a of accounts) s.accounts[a.id] = a; s.tx = rows.map(([date, amount, desc, a = 'c'], i) => ({ id: 't' + i, acc: a, date, amount, desc })); return s; };
const I = (s) => { const accounts = Object.values(s.accounts), tx = B.settle(s); return { ...s, accounts, tx, transfers: B.markTransfers(tx, accounts), bills: P.billsOf(s, now) }; };
const pot = (s, y = 2026) => E.taxPot(I(s), s, y, now), T = E.TAX[2026];

test('tax: both sides of every band, by hand', () => {
  const t = (profit, place, pay = 0) => { const r = E.taxOn(profit * 100, { place, pay: pay * 100 }, T); return r && [r.income / 100, r.ni / 100]; };
  assert.deepEqual(t(12570, 'scotland'), [0, 0]); assert.deepEqual(t(12670, 'scotland'), [19, 6]); assert.deepEqual(t(12670, 'uk'), [20, 6]);
  assert.deepEqual(t(30000, 'scotland'), [3451.07, 1045.8]); assert.deepEqual(t(60000, 'uk'), [11432, 2456.6]); assert.deepEqual(t(50270, 'uk'), [7540, 2262]);
  // £16,537 is the last pound at 19%, and so on up.
  for (const [at, below, above] of [[16537, 19, 20], [29526, 20, 21], [43662, 21, 42], [75000, 42, 45]]) { assert.equal(+(t(at, 'scotland')[0] - t(at - 100, 'scotland')[0]).toFixed(2), below); assert.equal(+(t(at + 100, 'scotland')[0] - t(at, 'scotland')[0]).toFixed(2), above); }
  assert.deepEqual(t(5000, 'scotland', 20000), [1000, 0], 'a job uses up the tax-free part'); assert.deepEqual(t(5000, 'uk', 10000), [486, 0]);
  assert.notEqual(t(100000, 'uk'), null); assert.equal(t(100001, 'uk'), null, 'over £100,000 is not worked out');
});
test('tax pot: exactly £1,000 is tax-free, then the better of costs and the allowance', () => {
  const s = make([['2026-05-01', 100000, 'BRIGHT STUDIO'], ['2026-04-05', 900000, 'BRIGHT STUDIO'], ['2026-06-01', 200000, 'ACME WAGES'], ['2026-06-02', -30000, 'LENS SHOP'], ['2026-06-03', -20000, 'LENS SHOP'], ['2026-06-04', -5000, 'CAFE']]); ops.setTax(s, { pay: 2000000 });
  assert.equal(pot(s).gross, 0); ops.taxPayer(s, { key: P.payer('BRIGHT STUDIO'), on: true }); let r = pot(s); assert.deepEqual([r.gross, r.over, r.bill.total, r.way], [100000, false, 0, 'under']); assert.ok(r.payers.some((x) => x.on) && r.payers.some((x) => !x.on));
  s.tx.push({ id: 'n', acc: 'c', date: '2026-07-01', amount: 100, desc: 'BRIGHT STUDIO' }); r = pot(s); assert.deepEqual([r.over, r.taxable, r.way], [true, 100, 'allowance']); assert.equal(r.register, '2027-10-05'); assert.equal(r.due, '2028-01-31');
  s.tx.push({ id: 'm', acc: 'c', date: '2026-07-02', amount: 299900, desc: 'BRIGHT STUDIO' }); ops.taxCost(s, { id: 't3', on: true, always: true }); r = pot(s); assert.deepEqual([r.costs.length, r.spent, r.way, r.taxable, r.bill.income, r.next], [2, 50000, 'allowance', 300000, 60000, 20]);
  ops.taxCost(s, { id: 't4', on: false }); assert.equal(pot(s).costs.length, 1); s.tx.push({ id: 'big', acc: 'c', date: '2026-07-05', amount: -150000, desc: 'LAPTOP' }); ops.taxCost(s, { id: 'big', on: true }); r = pot(s); assert.deepEqual([r.way, r.taxable], ['costs', 400000 - 180000]);
  assert.equal(pot(s, 2025).figures, null); assert.equal(pot(s, 2025).gross, 900000); assert.equal(pot(s, 2025).bill, undefined); assert.equal(E.taxRows(r, (x) => x.name).length, 3 + 2);
  ops.deleteTx(s, { id: 'big' }); assert.equal(s.tax.costs.big, undefined); const b = copy(s), z = empty(); b.tax.costs.t3 = 'yes'; b.tax.from = 'acc:none'; ops.restore(z, { data: b }); assert.equal(z.tax.costs.t3, undefined); assert.equal(z.tax.from, undefined); assert.equal(z.tax.pay, 2000000); assert.deepEqual(z.tax.payers, s.tax.payers);
});
test('tax pot: a paid invoice counts by itself, once', () => {
  const s = make([['2026-05-10', 150000, 'BRIGHT STUDIO']]); ops.saveInvoice(s, { who: 'Bright Studio', number: '1', amount: 150000, sent: '2026-05-01', due: '2026-05-20' }); ops.saveInvoice(s, { who: 'Cash Client', number: '2', amount: 5000, sent: '2026-05-01', due: '2026-05-20' }); ops.answerInvoice(s, { id: s.invoices[1].id, on: '2026-05-21' });
  assert.equal(pot(s).gross, 155000); ops.taxPayer(s, { key: P.payer('BRIGHT STUDIO'), on: true }); assert.equal(pot(s).gross, 155000); s.alerts = { tax: true }; const a = F.alerts(s, now); assert.equal(a.filter((x) => x.id === 'tax|2026').length, 1); ops.setTax(s, { registered: true }); assert.ok(!F.alerts(s, now).some((x) => x.id === 'tax|2026'));
});
test('spare cash: best rate first, up to each limit, and dearer debts said first', () => {
  const s = make([], [acc('c', 'everyday'), acc('r', 'regular', { rate: 7, limit: 20000, ends: '2027-08-01' }), acc('v', 'savings', { rate: 4 }), acc('w', 'savings', { rate: 4.5, isaType: 'cash', isa: true, isaExtra: { year: 2026, amount: 1995000 } }), acc('u', 'savings'), acc('i', 'investments'), acc('b', 'bonds'), acc('old', 'savings', { rate: 9, ends: '2026-01-01' })]);
  s.loans = [{ id: 'l', name: 'Card', who: 'CARD CO', left: 50000, pay: 5000, every: 'month', next: '2027-01-05', from: '2026-12-01', rate: 29.9, paid: [] }];
  const r = E.spare(I(s), 100000, s.loans, now), by = Object.fromEntries(r.list.map((x) => [x.a.id, x.put])); assert.equal(by.r, 20000); assert.equal(by.w, Math.min(80000, 5000)); assert.equal(by.v, 100000 - 20000 - 5000); assert.equal(r.left, 0); assert.ok(!('old' in by)); assert.deepEqual(r.unknown.map((a) => a.id), ['u']); assert.equal(r.bonds.length, 1); assert.equal(r.owe.length, 1); assert.equal(r.list.reduce((n, x) => n + x.put, 0) + r.left, 100000);
  assert.equal(E.spare(I(make([], [acc('r', 'regular', { rate: 7, limit: 20000 })])), 50000, [], now).left, 30000);
});
test('rates: a drop is only against the same source, and what it costs', () => {
  const rates = [{ on: '2026-10-01', rate: 5, from: 'bank' }, { on: '2026-12-20', rate: 4, from: 'bank' }, { on: '2026-12-25', rate: 6, from: 'typed' }], s = make([], [acc('v', 'savings', { seenRate: 4, balance: 1000000, rates })]); let r = E.rateList(I(s), now)[0]; assert.deepEqual([r.was, r.rate, r.change, r.year, r.days], [5, 4, -1, -10000, 9]);
  s.alerts = { rate: true }; const a = F.alerts(s, now).find((x) => x.id.startsWith('rate|')); assert.ok(a); assert.doesNotMatch(a.text, /%|£/); s.accounts.v.rate = 6; r = E.rateList(I(s), now)[0]; assert.equal(r.change, null);
});
test('switch offers: ticks itself off from payments, then waits for the bonus', () => {
  const s = make([['2026-12-02', 150000, 'FROM ME'], ['2026-12-03', -1000, 'DIRECT DEBIT PHONE'], ['2026-12-03', -1000, 'DIRECT DEBIT PHONE'], ['2026-12-04', -1000, 'Direct Debit / Standing order GYM'], ['2026-11-02', 90000, 'TOO EARLY']]);
  ops.saveOffer(s, { bank: 'Some Bank', bonus: 17500, by: '2027-01-04', from: '2026-12-01', payIn: 150000, debits: 2, acc: 'c' }); const get = () => E.offerList(I(s), s.offers, now)[0]; let f = get(); assert.deepEqual(f.steps.map((x) => [x.have, x.done]), [[150000, true], [1, false]]); assert.equal(f.state, 'open');
  s.alerts = { offer: true }; assert.equal(F.alerts(s, now).filter((x) => x.id.startsWith('offer|')).length, 1); ops.tickOffer(s, { id: f.id, step: 'debits', on: true }); assert.equal(get().state, 'waiting'); assert.ok(!F.alerts(s, now).some((x) => x.id.startsWith('offer|')));
  s.tx.push({ id: 'b', acc: 'c', date: '2026-12-20', amount: 17500, desc: 'SWITCH REWARD' }); assert.equal(get().state, 'paid'); s.tx = []; ops.tickOffer(s, { id: f.id, step: 'debits', on: false }); assert.equal(E.offerList(I(s), s.offers, '2027-01-05')[0].state, 'missed'); assert.throws(() => ops.saveOffer(s, { bank: 'X', bonus: 1, by: '2026-01-01', from: '2026-12-01' }), /before/);
});
test('budgets that roll over: what is carried, a change later on, and starting again', () => {
  const s = make([['2026-10-01', -100, 'OPEN'], ['2026-10-05', -8000, 'TESCO STORES'], ['2026-11-05', -13000, 'TESCO STORES'], ['2026-12-05', -1000, 'TESCO STORES']]); ops.setBudget(s, { cat: 'Groceries', amount: 10000 }, '2026-10-02'); assert.throws(() => ops.rollBudget(s, { cat: 'Fun', on: true }), /budget first/);
  ops.rollBudget(s, { cat: 'Groceries', on: true }, '2026-10-02'); const r = (m) => E.rolled(I(s), s, m).Groceries; assert.deepEqual([r('2026-10').amount, r('2026-11').amount, r('2026-12').amount], [10000, 12000, 9000]); ops.setBudget(s, { cat: 'Groceries', amount: 20000 }, '2026-12-02'); assert.deepEqual([r('2026-11').amount, r('2026-12').amount, r('2026-12').carry], [12000, 19000, -1000], 'months gone by are not rewritten'); assert.equal(r('2026-09').amount, 20000);
  const z = empty(); ops.restore(z, { data: copy(s) }); assert.deepEqual(z.rolls, s.rolls); ops.rollBudget(s, { cat: 'Groceries', again: true }, now); assert.equal(r('2026-12').amount, 20000); s.tx.push({ id: 'x', acc: 'c', date: '2026-12-06', amount: -60000, desc: 'TESCO STORES' });
  const n = E.budgetsFor(I(s), s, '2027-01'); assert.equal(n.Groceries, 0, 'never below nothing'); assert.ok(Y.pet(I(s), { budgets: { Groceries: 0 } }, now).why.some((w) => /Over budget/.test(w.text[0]))); assert.equal(X.report(I(s), '2026-12', { budgets: { Groceries: 0 } }, now).cats[0].budget, 0); assert.equal(r('2027-01').sure, false); ops.setBudget(s, { cat: 'Groceries', amount: 0 }); assert.equal(s.rolls.Groceries, undefined);
});
test('weekly limit: Monday to Sunday, only the categories picked', () => {
  const s = make([['2026-12-27', -5000, 'GREGGS'], ['2026-12-28', -1000, 'GREGGS'], ['2026-12-29', -3000, 'TESCO STORES']]); ops.setLimit(s, { amount: 5000, cats: ['Eating out', 'constructor'] }); assert.deepEqual(s.limit.cats, ['Eating out']); let w = E.weekLimit(I(s), s.limit, now); assert.deepEqual([w.spent, w.left, w.days, w.perDay], [1000, 4000, 6, 666]);
  ops.setLimit(s, { amount: 4000 }); w = E.weekLimit(I(s), s.limit, now); assert.deepEqual([w.spent, w.left, w.perDay], [4000, 0, 0]); s.alerts = { limit: true }; assert.equal(F.alerts(s, now).filter((a) => a.id === 'limit|2026-12-28').length, 1); ops.setLimit(s, { amount: 0 }); assert.equal(E.weekLimit(I(s), s.limit, now), null);
});
