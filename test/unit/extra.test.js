const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['text', 'core', 'plans', 'fun', 'watch', 'more', 'extra', 'play', 'days', 'earn', 'keep']) require(`../../shared/${f}.js`);
const B = require('../../shared/core.js'), { ops, empty, canUndo } = require('../../shared/ops.js'), P = require('../../shared/plans.js'), F = require('../../shared/fun.js'); require('../../shared/watch.js'); require('../../shared/more.js');
const E = require('../../shared/extra.js'), U = require('../../shared/undo.js');
const now = '2026-12-28', clone = (x) => JSON.parse(JSON.stringify(x));
const acc = (id, kind, more = {}) => ({ id, name: id, bank: 'Bank ' + id, kind, balance: 100000, balanceAt: now, ...more });
const make = (rows, accounts = [acc('c', 'everyday')]) => { const s = empty(); for (const a of accounts) s.accounts[a.id] = a; s.tx = rows.map(([date, amount, desc, a = 'c'], i) => ({ id: 't' + i, acc: a, date, amount, desc })); return s; };
const I = (s) => { const accounts = Object.values(s.accounts), tx = B.settle(s); return { ...s, accounts, tx, transfers: B.markTransfers(tx, accounts), bills: P.billsOf(s, now), now }; };

test('undo: every kind of change goes back exactly, and forward again', () => {
  const s = make([['2026-12-01', -500, 'GREGGS'], ['2026-12-02', -900, 'TESCO'], ['2026-12-03', -700, 'BOOTS']]);
  ops.addBill(s, { name: 'Phone', amount: 1000, day: 3 }); for (const n of ['A', 'B', 'C']) ops.saveWish(s, { name: n, price: 100 }, now);
  const tries = { setCategory: { id: 't0', cat: 'Fun' }, deleteTx: { id: 't1' }, removeBill: { id: s.bills[0].id }, setBudget: { cat: 'Fun', amount: 5 }, moveWish: { id: s.wishes[0].id, by: 1 }, removeWish: { id: s.wishes[1].id }, removeAccount: { id: 'c' }, setNote: { id: 't0', text: 'hi' }, editAccount: { id: 'c', name: 'New', balance: 5 }, setLook: { mode: 'dark' }, saveInvoice: { who: 'Bright', amount: 5, sent: now, due: now }, resetHome: {} };
  for (const [name, args] of Object.entries(tries)) {
    const a = clone(s), b = clone(s); ops[name](b, args); const after = clone(b), d = U.diff(a, after);
    if (name === 'resetHome') { assert.equal(d, null); continue; }
    const was = U.back(d, after); assert.deepEqual(was, a, name); assert.deepEqual(U.back(U.diff(after, was), was), after, name + ' again');
  }
});
test('undo: a reading in between is kept', () => {
  const s = make([['2026-12-01', -500, 'GREGGS'], ['2026-12-02', -900, 'TESCO']]), a = clone(s); ops.deleteTx(s, { id: 't0' }); ops.editAccount(s, { id: 'c', balance: 1 }, now); const d = U.diff(a, clone(s));
  s.tx.push({ id: 'new', acc: 'c', date: now, amount: -100, desc: 'NEW' }); s.accounts.c.balance = 77777;
  const r = U.back(d, s); assert.deepEqual(r.tx.map((t) => t.id), ['t0', 't1', 'new']); assert.equal(r.accounts.c.balance, 77777, 'the newer balance stays');
  for (const k of ['capture', 'told', 'saveGuess', 'wipe', 'restore', 'nope']) assert.equal(canUndo(k), false, k); assert.equal(canUndo('deleteTx'), true);
});
test('invoices: paid, several at once, late, and the wrong name asks first', () => {
  const s = make([['2026-12-10', 36000, 'BRIGHT STUDIO INV 004'], ['2026-12-20', 50000, 'BRIGHT STUDIO'], ['2026-12-22', 7000, 'MR SOMEONE ELSE'], ['2026-11-01', 9900, 'BRIGHT STUDIO']]);
  const add = (number, amount, sent, due, who = 'Bright Studio') => ops.saveInvoice(s, { who, number, amount, sent, due }), get = (n) => P.invoiceList(s.invoices, P.realTx(s.tx, new Map(), Object.values(s.accounts)), {}, now).find((i) => i.number === n);
  add('1', 36000, '2026-12-01', '2026-12-15'); add('2', 20000, '2026-12-11', '2026-12-25'); add('3', 30000, '2026-12-12', '2026-12-26'); add('4', 7000, '2026-12-13', '2026-12-27'); add('5', 9900, '2026-12-14', '2026-12-20'); add('6', 100, '2026-12-14', '2027-01-04');
  assert.deepEqual(['1', '2', '3', '4', '5', '6'].map((n) => get(n).state), ['paid', 'paid', 'paid', 'maybe', 'late', 'waiting']); assert.equal(get('1').took, 9); assert.equal(get('2').t.id, get('3').t.id);
  ops.answerInvoice(s, { id: get('4').id, no: 't2' }); assert.equal(get('4').state, 'late'); ops.answerInvoice(s, { id: get('4').id, got: 't2' }); assert.equal(get('4').state, 'paid');
  ops.answerInvoice(s, { id: get('1').id, no: 't0' }); assert.equal(get('1').state, 'late', 'you said that was not it'); ops.answerInvoice(s, { id: get('5').id, on: '2026-12-21' }); assert.equal(get('5').on, '2026-12-21');
  assert.throws(() => add('1', 5, now, now), /already have/); assert.throws(() => add('9', 5, now, '2026-12-01'), /later day/);
  s.alerts = { invoice: true, amounts: true }; assert.deepEqual(F.alerts(s, now).map((x) => x.id), [`invoice|${get('1').id}|2026-12-15`]);
  const t = empty(); ops.restore(t, { data: clone({ ...s, low: { under: -1, days: 3 }, invoices: [...s.invoices, { id: 'x' }] }) }); assert.equal(t.invoices.length, 6); assert.equal(t.low, undefined);
});
test('invoices in the forecast take the place of the guess for the same person, once', () => {
  const rows = [['2026-10-05', 30000, 'BRIGHT STUDIO'], ['2026-10-19', 30000, 'BRIGHT STUDIO'], ['2026-11-02', 30000, 'BRIGHT STUDIO'], ['2026-11-16', 30000, 'BRIGHT STUDIO'], ['2026-11-30', 30000, 'BRIGHT STUDIO'], ['2026-12-14', 30000, 'BRIGHT STUDIO'], ['2026-12-27', -100, 'GREGGS']], s = make(rows);
  ops.acceptIncome(s, { key: P.payer('BRIGHT STUDIO'), name: 'BRIGHT STUDIO', acc: 'c' }); const ins = () => P.moneyMoves(I(s), '2027-01-24').events.filter((e) => e.amount > 0);
  const before = ins(); assert.deepEqual(before.map((e) => e.amount), [30000, 30000]);
  ops.saveInvoice(s, { who: 'Bright Studio', amount: 41000, sent: '2026-12-20', due: '2026-12-30' }); assert.deepEqual(ins().map((e) => e.amount).sort(), [30000, 41000]);
  ops.saveInvoice(s, { who: 'Someone New', amount: 5000, sent: '2026-12-20', due: '2027-01-10' }); assert.equal(ins().length, 3); ops.saveInvoice(s, { who: 'Slow Payer', amount: 5000, sent: '2026-11-20', due: '2026-12-10' }); assert.equal(ins().length, 3, 'late ones are left out');
});
test('low balance: only accounts in use, with the day it happens', () => {
  const s = make([['2026-11-29', -9000, 'RENT PAYMENT'], ['2026-12-15', 100, 'X']], [acc('c', 'everyday', { balance: 10000 }), acc('idle', 'everyday', { balance: 5 })]); s.settings.payday = 15; ops.addBill(s, { name: 'RENT PAYMENT', amount: 9000, day: 30 });
  let l = E.lowSoon(I(s), { under: 2000, days: 3 }, now); assert.equal(l.length, 1); assert.deepEqual([l[0].a.id, l[0].on, l[0].total, l[0].already, l[0].names], ['c', '2026-12-30', 1000, false, ['RENT PAYMENT']]);
  assert.equal(E.lowSoon(I(s), { under: 1000, days: 3 }, now).length, 0); assert.equal(E.lowSoon(I(s), { under: 2000, days: 1 }, now).length, 0); assert.equal(E.lowSoon(I(s), { under: 20000, days: 3 }, now)[0].already, true);
  ops.setLow(s, { under: 2000, days: 3 }); s.alerts = { low: true }; const a = F.alerts(s, now); assert.equal(a.length, 1); assert.equal(a[0].id, 'low|c|2026-12-28'); assert.doesNotMatch(a[0].text, /£/);
  assert.throws(() => ops.setLow(s, { under: 1, days: 40 }));
});
test('money owed: what is left, when it is clear, and two with one company', () => {
  const s = make([['2026-12-10', -2500, 'KLARNA LONDON'], ['2026-12-12', -4000, 'KLARNA LONDON'], ['2026-11-01', -2500, 'KLARNA']]);
  ops.saveLoan(s, { name: 'Shoes', who: 'Klarna', left: 7500, pay: 2500, every: 'month', next: '2026-12-10' }, '2026-12-01'); ops.saveLoan(s, { name: 'Coat', who: 'Klarna', left: 10000, pay: 4000, every: '2weeks', next: '2026-12-12' }, '2026-12-01');
  let [a, b] = P.loanList(s.loans, s.tx, {}, now); assert.deepEqual([a.now, a.next.on, a.clear, a.late], [5000, '2027-01-11', '2027-02-10', false]); assert.deepEqual([b.now, b.coming.map((c) => c.amount), b.late], [6000, [4000, 2000], true]);
  ops.payLoan(s, { id: b.id, amount: 4000, on: '2026-12-26' }, now); b = P.loanList(s.loans, s.tx, {}, now)[1]; assert.deepEqual([b.now, b.next, b.clear], [2000, { on: '2027-01-09', amount: 2000 }, '2027-01-09']);
  ops.notLoan(s, { id: a.id, tx: 't0' }); assert.equal(P.loanList(s.loans, s.tx, {}, now)[0].now, 7500); assert.throws(() => ops.payLoan(s, { id: a.id, amount: 1, on: '2027-01-01' }, now));
  // They come off what's safe to spend, the last one at its real size, and only once if it's saved as a bill too.
  const lines = () => P.upcoming(Object.values(s.accounts), s.tx, new Map(), P.billsOf(s, now), now, { until: '2027-03-01' }).list.map((x) => [x.on, x.amount]); assert.ok(lines().some(([d, n]) => d === '2027-01-09' && n === 2000)); const n = lines().length;
  ops.addBill(s, { name: 'Klarna', amount: 2500, day: 10 }); assert.equal(lines().filter(([, x]) => x === 2500).length, 2); assert.ok(lines().length <= n);
  // Interest: £1,000 at 12% with £100 a month takes 11 payments, and one that never covers its interest never clears.
  const t = make([]); ops.saveLoan(t, { name: 'Loan', left: 100000, pay: 10000, every: 'month', next: '2027-01-28', rate: 12 }, now); const l = P.loanList(t.loans, [], {}, now)[0]; assert.equal(l.coming.length, 11); assert.ok(l.interest > 5000 && l.interest < 6500, String(l.interest));
  ops.saveLoan(t, { id: l.id, name: 'Loan', left: 100000, pay: 500, every: 'month', next: '2027-01-28', rate: 12 }, now); assert.equal(P.loanList(t.loans, [], {}, now)[0].never, true);
});
test('payday checklist: bills, savers and your own lines tick themselves off', () => {
  const s = make([['2026-11-27', 200000, 'ACME WAGES'], ['2026-12-28', 200000, 'ACME WAGES'], ['2026-11-28', -5000, 'PHONE CO'], ['2026-12-28', -5000, 'PHONE CO'], ['2026-12-28', -30000, 'Transfer to pot'], ['2026-12-28', 30000, 'Transfer from me', 'pot'], ['2026-10-02', 10000, 'IN', 'reg'], ['2026-11-02', 10000, 'IN', 'reg'], ['2026-12-02', 10000, 'IN', 'reg']], [acc('c', 'everyday'), acc('pot', 'savings'), acc('reg', 'regular', { balance: 30000 })]);
  s.settings = { payday: 28, weekendsEarly: true, buffer: 0 }; ops.addBill(s, { name: 'PHONE CO', amount: 5000, day: 28 }); ops.addBill(s, { name: 'GYM', amount: 2000, day: 5 }); ops.saveShare(s, { name: 'Holiday', amount: 30000, to: 'pot' }); ops.saveShare(s, { name: 'Give Mum', amount: 5000 });
  let r = E.payShare(I(s), s.share, s.ticks, now); assert.equal(r.pay.amount, 200000); assert.equal(r.until, '2027-01-28'); const get = (id) => r.lines.find((l) => l.id === id || l.name === id);
  assert.deepEqual([get('bills').moved, get('bills').done], [5000, false]); assert.equal(get('Holiday').done, true); assert.equal(get('Give Mum').done, false); assert.deepEqual([get('reg').amount, get('reg').done], [10000, false]);
  assert.equal(r.rest, 200000 - r.lines.reduce((n, l) => n + l.amount, 0)); ops.tick(s, { key: get('Give Mum').key, on: true }, now); r = E.payShare(I(s), s.share, s.ticks, now); assert.equal(get('Give Mum').done, true);
  assert.equal(E.payShare(I(make([])), [], {}, now).pay, null);
});
test('pots: never more than the account when adding, and short if the balance drops', () => {
  const s = make([], [acc('v', 'savings', { balance: 50000 })]); ops.savePot(s, { acc: 'v', name: 'Holiday', amount: 30000, target: 60000 }); assert.throws(() => ops.savePot(s, { acc: 'v', name: 'Laptop', amount: 30000 }), /that much/); ops.savePot(s, { acc: 'v', name: 'Laptop', amount: 15000 });
  assert.equal(E.potList(s.pots, Object.values(s.accounts))[0].free, 5000); s.accounts.v.balance = 40000; assert.equal(E.potList(s.pots, Object.values(s.accounts))[0].short, 5000); ops.savePot(s, { id: s.pots[0].id, name: 'Holiday', amount: 25000 });
  ops.setCostsFrom(s, { from: `pot:${s.pots[1].id}` }); assert.equal(E.costsAhead(s, Object.values(s.accounts), now).have, 15000); ops.removeAccount(s, { id: 'v' }); assert.deepEqual(s.pots, []); assert.equal(s.costsFrom, undefined);
});
test('big costs: the monthly amount covers every one in time', () => {
  const s = make([], [acc('v', 'savings', { balance: 10000 })]); ops.saveCost(s, { name: 'Mum', amount: 6000, date: '2020-02-10', yearly: true }); ops.saveCost(s, { name: 'Trip', amount: 60000, date: '2027-06-20' }); ops.saveCost(s, { name: 'Old', amount: 100, date: '2026-01-01' }); ops.saveCost(s, { name: 'Leap', amount: 700, date: '2024-02-29', yearly: true });
  let r = E.costsAhead(s, Object.values(s.accounts), now); assert.deepEqual(r.list.map((c) => [c.name, c.on]), [['Mum', '2027-02-10'], ['Leap', '2027-02-28'], ['Trip', '2027-06-20']]); assert.equal(r.past.length, 1); assert.equal(r.perMonth, Math.ceil(66700 / 7)); assert.equal(r.months.reduce((n, m) => n + m.amount, 0), 66700);
  for (const c of r.list) { const months = r.months.findIndex((m) => m.month === c.on.slice(0, 7)) + 1; assert.ok(r.perMonth * months >= r.list.filter((x) => x.on <= c.on).reduce((n, x) => n + x.amount, 0)); }
  ops.setCostsFrom(s, { from: 'acc:v' }); r = E.costsAhead(s, Object.values(s.accounts), now); assert.equal(r.list[1].covered, true); assert.equal(r.perMonth, Math.ceil(56700 / 7));
  const t = empty(); ops.restore(t, { data: clone({ ...s, loans: [{ id: 'x' }], share: 'no', pots: [{ id: 'p', acc: 'gone', name: 'x', amount: 1 }] }) }); assert.equal(t.costs.length, 4); assert.deepEqual([t.loans, t.share, t.pots], [[], [], []]); assert.equal(t.costsFrom, 'acc:v');
});
test('payday checklist: every income counts, not only the biggest', () => {
  const rows = [['2026-12-24', 75000, 'BIG STUDIO'], ['2026-11-26', 75000, 'BIG STUDIO'], ['2026-10-28', 75000, 'BIG STUDIO'], ['2026-12-03', 3000, 'ACORN COUNCIL'], ['2026-12-10', 3000, 'ACORN COUNCIL'], ['2026-12-17', 3000, 'ACORN COUNCIL'], ['2026-12-24', 3000, 'ACORN COUNCIL'], ['2026-12-25', 4000, 'JO BLOGGS LUNCH']];
  const s = make(rows); s.settings.payday = 28; const only = E.payShare(I(s), [], {}, now); assert.deepEqual([only.pay.amount, only.others.length, only.money], [75000, 0, 75000]);
  s.incomes = ['BIG STUDIO', 'ACORN COUNCIL'].map((name, i) => ({ id: 'i' + i, key: P.payer(name), name }));
  const r = E.payShare(I(s), [{ id: 'x', name: 'Rent', amount: 80000, to: null }], {}, now), weeks = r.others[0];
  assert.deepEqual([r.pay.desc, r.others.length, weeks.name, weeks.got], ['BIG STUDIO', 1, 'ACORN COUNCIL', 3000]);
  // Weekly until the next payday, and the studio's own next pay isn't counted early.
  assert.ok(weeks.due >= 9000 && weeks.due <= 15000 && weeks.due % 3000 === 0, String(weeks.due)); assert.equal(r.money, 78000 + weeks.due); assert.equal(r.rest, r.money - 80000); assert.ok(r.rest > 0);
});
test('a saver pay-in the bank has a date for counts on every page, and none are made up after the last', () => {
  const months = Array.from({ length: 11 }, (_, i) => `2026-${String(i + 2).padStart(2, '0')}`), accounts = [acc('c', 'everyday', { last4: '1111' }), acc('r', 'regular', { balance: 240000, rate: 6, last4: '2222' })];
  const pays = [['2026-01-05', 20000, 'IN', 'r'], ...months.map((m) => [`${m}-02`, 20000, 'IN', 'r'])], row = { id: 'o', source: 'bank', bank: 'Bank c', name: 'Me', amount: 20000, every: 'month', next: '2027-01-01', day: 1, from: '1111', toLast4: '2222' };
  const look = (orders) => { const s = make(pays, accounts); s.orders = orders; s.settings.payday = 28; const o = I(s), a = o.accounts[1], p = P.saverOf(o, a), end = P.endings(o, now)[0]; return { p, end, due: P.upcoming(o.accounts, o.tx, o.transfers, [], now, { orders, until: '2027-06-01' }).list.map((x) => x.on), plan: P.moneyMoves(o, '2027-06-01').events.map((e) => e.date), ahead: root(o) }; };
  const root = (o) => { require('../../shared/plus.js'); return globalThis.BGPlus.saversAhead(o, {}, now).list?.[0]?.dates.map((d) => d.on); };
  const none = look([]), bank = look([row]), yours = look([{ ...row, source: 'you', next: null, acc: 'c', to: 'r' }]), after = look([{ ...row, next: '2027-01-06' }]);
  assert.equal(none.p.ends, '2027-01-05'); assert.deepEqual([none.p.coming, none.due, none.plan], [[], [], []]);
  assert.deepEqual([bank.p.coming, bank.due, bank.plan], [['2027-01-01'], ['2027-01-01'], ['2027-01-01']]); if (bank.ahead) assert.deepEqual(bank.ahead, ['2027-01-01']);
  assert.ok(bank.end.back - none.end.back >= 20000 && bank.end.back - none.end.back < 20100, 'what comes back includes it');
  for (const x of [yours, after]) assert.deepEqual([x.p.coming, x.due, x.plan], [[], [], []]);
});
test('colleges are not people, and paying back a loan is not a present', () => {
  const s = make([['2026-12-01', 5000, 'NORTH COLLEGE'], ['2026-12-02', -450, 'NORTH COLLEGE'], ['2026-12-03', -2000, 'LOAN REPAYMENT BIRTHDAY'], ['2026-12-04', -2000, 'BIRTHDAY JO BLOGGS'], ['2026-12-05', 3000, 'JO BLOGGS']]);
  const names = F.people(I(s)).filter((p) => p.maybe).map((p) => p.name.toLowerCase()); assert.ok(!names.some((x) => /college|loan/.test(x)), String(names)); assert.ok(names.includes('jo bloggs'));
  assert.deepEqual(s.tx.map((t) => B.categorise(t)), ['Income', 'Other', 'Bills', 'Gifts', 'Income']); assert.equal(B.categorise(s.tx[2], { [B.merchant(s.tx[2].desc)]: 'Gifts' }), 'Gifts', 'your own pick still wins');
});
