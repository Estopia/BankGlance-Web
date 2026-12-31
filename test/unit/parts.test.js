const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../../shared/core.js'), { ops, empty } = require('../../shared/ops.js'), P = require('../../shared/plans.js'), F = require('../../shared/fun.js'), W = require('../../shared/watch.js');
const now = '2026-12-27';
const make = (rows) => { const s = empty(); s.accounts.c = { id: 'c', name: 'FlexOne', bank: 'Nationwide', kind: 'everyday', balance: 100000, balanceAt: now }; s.tx = rows.map(([date, amount, desc], i) => ({ id: 't' + i, acc: 'c', date, amount, desc })); return s; };
const I = (s) => { const accounts = Object.values(s.accounts), tx = B.settle(s); return { ...s, accounts, tx, transfers: B.markTransfers(tx, accounts) }; };
const cats = (s, m) => { const o = I(s); return P.monthTotals(P.realTx(o.tx, o.transfers, o.accounts), s.learned, m); };
const adds = (s) => { for (const t of B.settle(s)) assert.equal(B.partsOf(t, s.learned).reduce((n, p) => n + p.amount, 0), Math.abs(t.amount), 'parts add up to the payment'); };

test('split: each part counts in its own category and the total stays the same', () => {
  const s = make([['2026-12-05', -6000, 'TESCO STORES'], ['2026-12-06', 5000, 'ACME WAGES']]), before = cats(s, '2026-12');
  ops.splitTx(s, { id: 't0', parts: [{ cat: 'Gifts', amount: 1500 }] }); adds(s);
  const after = cats(s, '2026-12');
  assert.deepEqual(after.cats, { Gifts: 1500, Groceries: 4500 }); assert.equal(after.out, before.out); assert.equal(s.tx[0].parts, undefined, 'the saved payment is untouched');
  const o = I(s);
  assert.equal(F.spentOn(o, 'Gifts', '2026-12-01', now), 1500);
  assert.equal(F.challenge(o, { type: 'less', cat: 'Groceries', target: 5000, from: '2026-12-01', to: now }, F.allDays(o, now), now).have, 4500);
  assert.deepEqual(W.tagTotals(o, { id: 'x' }, { t0: ['x'] }).cats, [{ cat: 'Groceries', spent: 4500 }, { cat: 'Gifts', spent: 1500 }]);
  ops.splitTx(s, { id: 't0', parts: [] }); assert.deepEqual(cats(s, '2026-12').cats, { Groceries: 6000 });
});
test('split: all of it, the same category twice, and what is refused', () => {
  const s = make([['2026-12-05', -6000, 'TESCO STORES'], ['2026-12-06', 5000, 'ACME WAGES']]);
  ops.splitTx(s, { id: 't0', parts: [{ cat: 'Gifts', amount: 2000 }, { cat: 'Gifts', amount: 4000 }] }); assert.deepEqual(cats(s, '2026-12').cats, { Gifts: 6000 }); adds(s);
  for (const [id, parts] of [['t0', [{ cat: 'Gifts', amount: 6001 }]], ['t0', [{ cat: 'Gifts', amount: 0 }]], ['t0', [{ cat: 'Nope', amount: 5 }]], ['t0', [{ cat: 'Income', amount: 5 }]], ['t1', [{ cat: 'Gifts', amount: 5 }]]]) assert.throws(() => ops.splitTx(s, { id, parts }));
  const { id } = ops.addCat(s, { name: 'Pets' }); ops.splitTx(s, { id: 't0', parts: [{ cat: id, amount: 100 }] }); ops.removeCat(s, { id }); assert.deepEqual(s.split, {});
});
test('split: works with a rule for the rest', () => {
  const s = make([['2026-12-05', -6000, 'TESCO STORES']]); ops.addRule(s, { text: 'tesco', cat: 'Shopping' }); ops.splitTx(s, { id: 't0', parts: [{ cat: 'Gifts', amount: 1000 }] });
  assert.deepEqual(cats(s, '2026-12').cats, { Gifts: 1000, Shopping: 5000 });
  ops.addRule(s, { text: 'tesco', skip: true }); assert.deepEqual(cats(s, '2026-12').cats, {}, 'never counts still wins');
});

test('cash: spending moves part of the withdrawal, and the total never changes', () => {
  const s = make([['2026-12-02', -2000, 'NOTEMACHINE ATM'], ['2026-12-10', -3000, 'CASHPOINT']]), out = cats(s, '2026-12').out;
  assert.equal(B.cashPot(s), null);
  ops.startCash(s, { amount: 500, from: '2026-12-01' }, now); assert.equal(B.cashPot(s).left, 5500);
  ops.spendCash(s, { amount: 800, cat: 'Eating out', what: 'Chips', date: '2026-12-03' }, now); adds(s);
  // £5 was already in your wallet, so only £3 comes off the withdrawal.
  assert.deepEqual(cats(s, '2026-12').cats, { 'Eating out': 300, Cash: 4700 });
  ops.spendCash(s, { amount: 2500, cat: 'Gifts', date: '2026-12-12' }, now); adds(s);
  const p = B.cashPot(s); assert.equal(p.left, 5500 - 3300); assert.equal(p.missing, 0);
  assert.deepEqual(p.into.map((x) => x.left), [0, 0, 2200], 'oldest first');
  assert.deepEqual(cats(s, '2026-12').cats, { 'Eating out': 300, Gifts: 2500, Cash: 2200 }); assert.equal(cats(s, '2026-12').out, out);
  ops.endCash(s); assert.deepEqual(cats(s, '2026-12').cats, { Cash: 5000 });
});
test('cash: a gift of cash, too little cash, and money that came later', () => {
  const s = make([['2026-12-20', -2000, 'CASHPOINT']]); ops.startCash(s, { amount: 0, from: '2026-12-01' }, now);
  ops.getCash(s, { amount: 1000, who: 'Gran', date: '2026-12-05' }, now); ops.spendCash(s, { amount: 1500, cat: 'Fun', date: '2026-12-06' }, now);
  let p = B.cashPot(s); assert.equal(p.left, 2000); assert.equal(p.missing, 500, 'cash taken out later cannot have paid for it'); assert.deepEqual(cats(s, '2026-12').cats, { Cash: 2000 });
  ops.removeCash(s, { id: s.cash.log[0].id }); p = B.cashPot(s); assert.equal(p.left, 3000);
  assert.throws(() => ops.spendCash(s, { amount: 100, cat: 'Fun', date: '2026-11-30' }, now)); assert.throws(() => ops.spendCash(s, { amount: 100, cat: 'Fun', date: '2026-12-28' }, now));
});
test('cash: earlier withdrawals, ones you split and ones that never count stay out', () => {
  const s = make([['2026-11-20', -2000, 'CASHPOINT'], ['2026-12-20', -2000, 'CASHPOINT'], ['2026-12-21', -4000, 'NOTEMACHINE ATM']]);
  ops.startCash(s, { amount: 0, from: '2026-12-01' }, now); ops.splitTx(s, { id: 't1', parts: [{ cat: 'Gifts', amount: 500 }] }); assert.equal(B.cashPot(s).left, 5500);
  ops.spendCash(s, { amount: 1600, cat: 'Fun', date: '2026-12-22' }, now); adds(s); assert.deepEqual(cats(s, '2026-12').cats, { Gifts: 500, Fun: 1600, Cash: 3900 });
  ops.addRule(s, { text: 'notemachine', skip: true }); assert.equal(B.cashPot(s).left, 0); assert.equal(B.cashPot(s).missing, 100);
});

test('notes: kept with a payment, gone with it, and safe in a backup', () => {
  const s = make([['2026-12-05', -6000, 'TESCO STORES'], ['2026-12-06', -500, 'CASHPOINT']]);
  ops.setNote(s, { id: 't0', text: '  Party   food ' }); ops.setNote(s, { id: 'gone', text: 'x' }); assert.deepEqual(s.notes, { t0: 'Party food' });
  ops.setNote(s, { id: 't1', text: 'y'.repeat(300) }); assert.equal(s.notes.t1.length, 200); ops.setNote(s, { id: 't1', text: '' }); assert.deepEqual(Object.keys(s.notes), ['t0']);
  ops.splitTx(s, { id: 't0', parts: [{ cat: 'Gifts', amount: 100 }] }); ops.startCash(s, { amount: 100, from: '2026-12-01' }, now); ops.spendCash(s, { amount: 50, cat: 'Fun', date: '2026-12-06' }, now); ops.setLook(s, { mode: 'black' }); ops.setLook(s, { accent: 'green' });
  const back = empty(); ops.restore(back, { data: JSON.parse(JSON.stringify(s)) });
  for (const k of ['notes', 'split', 'cash', 'look']) assert.deepEqual(back[k], s[k], k); assert.deepEqual(s.look, { mode: 'black', accent: 'green', icons: 'emoji' });
  const bad = empty(); ops.restore(bad, { data: { ...JSON.parse(JSON.stringify(s)), notes: { t0: 5 }, split: { t0: [{ cat: 'Gifts', amount: 9999 }], t1: 'x' }, cash: { from: 'x', start: 1 }, look: { mode: 'pink', accent: '"' } } });
  assert.deepEqual([bad.notes, bad.split, bad.cash, bad.look], [{}, {}, undefined, undefined]);
  const old = empty(); ops.restore(old, { data: { v: 1, accounts: s.accounts, tx: s.tx } }); assert.equal(B.settle(old), old.tx);
  ops.deleteTx(s, { id: 't0' }); assert.deepEqual([s.notes, s.split], [{}, {}]);
});
