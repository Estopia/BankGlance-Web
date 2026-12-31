const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../../shared/core.js'), { ops, empty } = require('../../shared/ops.js'), P = require('../../shared/plans.js'), F = require('../../shared/fun.js'), W = require('../../shared/watch.js');
const now = '2026-12-27';
const make = (rows) => { const s = empty(); s.accounts.c = { id: 'c', name: 'FlexOne', bank: 'Nationwide', kind: 'everyday', balance: 100000, balanceAt: now }; s.tx = rows.map(([date, amount, desc], i) => ({ id: 't' + i, acc: 'c', date, amount, desc })); return s; };
const I = (s) => { const accounts = Object.values(s.accounts), tx = B.settle(s); return { ...s, accounts, tx, transfers: B.markTransfers(tx, accounts) }; };
const cats = (s) => B.settle(s).map((t) => (t.skip ? 'skip' : B.categorise(t, s.learned)));
const month = (s) => { const o = I(s); return P.monthTotals(P.realTx(o.tx, o.transfers, o.accounts), o.learned, '2026-12'); };

test('a rule sorts old and new payments, from the start of a word', () => {
  const s = make([['2026-12-01', -500, 'BP GARAGE'], ['2026-12-02', -600, 'ABPQ SHOP'], ['2026-12-03', -700, 'Village Stores BP 12']]);
  ops.addRule(s, { text: 'bp', cat: 'Fun' }); assert.deepEqual(cats(s), ['Fun', 'Other', 'Fun']);
  assert.equal(s.tx[0].cat, undefined, 'saved payments are left alone');
  s.tx.push({ id: 'n', acc: 'c', date: now, amount: -1, desc: 'BP NEW' }); assert.equal(cats(s)[3], 'Fun');
  ops.removeRule(s, { id: s.rules[0].id }); assert.deepEqual(cats(s).slice(0, 2), ['Transport', 'Other']);
  assert.throws(() => ops.addRule(s, { text: ' a!', cat: 'Fun' }), /two letters/); assert.throws(() => ops.addRule(s, { text: 'abc', cat: 'Nope' }), /category/);
});
test('your pick for one name beats a rule, a newer rule beats both', () => {
  const s = make([['2026-12-01', -500, 'GREGGS'], ['2026-12-02', -600, 'GREGGS EXPRESS']]);
  ops.addRule(s, { text: 'greggs', cat: 'Fun' }); ops.setCategory(s, { id: 't0', cat: 'Gifts' }); assert.deepEqual(cats(s), ['Gifts', 'Fun']);
  ops.addRule(s, { text: 'greggs ex', cat: 'Health' }); assert.deepEqual(cats(s), ['Gifts', 'Health']);
  ops.addRule(s, { text: 'Greggs', cat: 'Cash' }); assert.deepEqual(cats(s), ['Cash', 'Cash']); assert.equal(s.rules.length, 2, 'the same words replace the old rule');
});
test('never counts leaves totals alone but keeps the payment', () => {
  const s = make([['2026-12-01', -5000, 'WORK TRAVEL'], ['2026-12-02', 5000, 'WORK TRAVEL BACK'], ['2026-12-03', -200, 'GREGGS']]);
  assert.equal(month(s).out, 5200); ops.addRule(s, { text: 'work travel', skip: true });
  const m = month(s); assert.deepEqual([m.in, m.out, s.tx.length], [0, 200, 3]);
  assert.equal(F.shops(I(s), null, now).length, 1);
  ops.markDebt(s, { tx: 't0', type: 'loan' }); assert.equal(F.owed(I(s), s.debts)[0].events.length, 2, 'a loan still counts as one');
  ops.setCategory(s, { id: 't0', cat: 'Transport' }); assert.equal(month(s).cats.Transport, 5000, 'picking a category counts it again');
});
test('a rule can go by the name you gave something', () => {
  const s = make([['2026-12-01', -1200, 'H3G']]); ops.rename(s, { key: P.nameKey('H3G'), name: 'Phone bill' });
  ops.addRule(s, { text: 'phone', cat: 'Fun' }); assert.deepEqual(cats(s), ['Fun']);
});
test('categories keep their key when renamed, hidden or removed', () => {
  const s = make([['2026-12-01', -500, 'STEAM GAMES'], ['2026-12-02', -900, 'ODDBOX']]);
  const { id } = ops.addCat(s, { name: ' Gaming ' }); ops.setCategory(s, { id: 't0', cat: id }); ops.setBudget(s, { cat: id, amount: 2000 }); ops.addRule(s, { text: 'oddbox', cat: id });
  assert.throws(() => ops.addCat(s, { name: 'gaming' }), /already/); assert.throws(() => ops.addCat(s, { name: 'Transfer' }), /already/); assert.throws(() => ops.addCat(s, { name: ' ' }), /name/);
  ops.renameCat(s, { id, name: 'Games' }); ops.renameCat(s, { id: 'Eating out', name: 'Food out' }); ops.hideCat(s, { id: 'Cash', on: true }); ops.hideCat(s, { id: 'Other', on: true });
  const list = B.categories(s.cats), at = (x) => list.find((c) => c.id === x);
  assert.deepEqual([at(id).name, at('Eating out').name, at('Cash').hidden, at('Other').hidden, list.at(-1).id], ['Games', 'Food out', true, false, 'Other']); assert.deepEqual(cats(s), [id, id]);
  ops.renameCat(s, { id: 'Eating out', name: '' }); assert.equal(B.categories(s.cats).find((c) => c.id === 'Eating out').name, 'Eating out');
  const copy = empty(); ops.restore(copy, { data: JSON.parse(JSON.stringify(s)) }); assert.deepEqual(cats(copy), [id, id]);
  ops.removeCat(s, { id }); assert.deepEqual(cats(s), ['Fun', 'Other']); assert.deepEqual([s.budgets, s.rules], [{}, []]);
});
test('tags add up after money back, and suggest what was bought on those days', () => {
  const s = make([['2026-12-01', -5000, 'HOTEL ONE'], ['2026-12-02', -1500, 'GREGGS'], ['2026-12-02', -4000, 'OCTOPUS ENERGY'], ['2026-12-03', 1000, 'J JONES'], ['2026-12-09', -300, 'GREGGS']]);
  const { id } = ops.saveTag(s, { name: 'Trip', from: '2026-12-01', to: '2026-12-05' }), tag = s.tags[0];
  assert.throws(() => ops.saveTag(s, { name: 'trip' }), /already/); assert.throws(() => ops.saveTag(s, { name: 'X', from: '2026-12-05', to: '2026-12-01' }), /dates/); assert.throws(() => ops.saveTag(s, { name: 'X', from: '2026-12-05' }), /both/);
  assert.deepEqual(W.tagIdeas(I(s), tag, s.tagged).map((t) => t.id), ['t1', 't0'], 'no bills, nothing outside the dates');
  ops.tagTx(s, { tag: id, ids: ['t0', 't1', 't3', 'gone'], on: true }); ops.tagTx(s, { tag: id, ids: ['t0'], on: true });
  const r = W.tagTotals(I(s), tag, s.tagged); assert.deepEqual([r.out, r.back, r.total, r.list.length, r.days.length], [6500, 1000, 5500, 3, 3]); assert.deepEqual(r.cats[0], { cat: 'Other', spent: 5000 });
  assert.deepEqual(W.tagIdeas(I(s), tag, s.tagged), []);
  ops.deleteTx(s, { id: 't0' }); assert.equal(s.tagged.t0, undefined); ops.removeTag(s, { id }); assert.deepEqual([s.tags, s.tagged], [[], {}]);
});
test('old and damaged backups still restore', () => {
  const s = make([['2026-12-01', -500, 'GREGGS']]), old = JSON.parse(JSON.stringify(s)), copy = empty(); ops.restore(copy, { data: old }); assert.deepEqual([copy.rules, copy.tags, copy.tagged, cats(copy)], [[], [], {}, ['Eating out']]);
  ops.restore(copy, { data: { ...old, rules: [{ id: 1, text: 'x' }, null, { id: 2, text: 'greggs', skip: true }], cats: { own: [{ id: 'bad', name: 'x' }], hide: { Other: true } }, tags: [{ id: 'a' }], tagged: { t0: ['a'], zz: 3 } } });
  assert.deepEqual([copy.rules.length, copy.cats.own, copy.cats.hide, copy.tags, copy.tagged], [1, [], {}, [], {}]);
});
test('spreadsheets keep numbers as numbers and never run wording', () => {
  assert.equal(W.csv(['Date', 'What', 'Amount'], [['2026-12-01', '=1+1', -12.3], ['2026-12-02', 'A "B", C', 5], ['2026-12-03', '-x', 0], ['2026-12-04', null, 1]]), '\ufeffDate,What,Amount\r\n2026-12-01,\'=1+1,-12.3\r\n2026-12-02,"A ""B"", C",5\r\n2026-12-03,\'-x,0\r\n2026-12-04,,1\r\n');
});
