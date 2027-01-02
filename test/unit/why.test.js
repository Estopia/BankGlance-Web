const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['text', 'core', 'plans', 'fun', 'watch', 'more', 'extra', 'play', 'days', 'earn', 'keep', 'work']) require(`../../shared/${f}.js`);
const B = require('../../shared/core.js'), O = require('../../shared/ops.js'), P = require('../../shared/plans.js'), Y = require('../../shared/why.js'), U = require('../../shared/undo.js'), { ops, empty } = O, now = '2026-12-29';
const acc = (id, kind = 'everyday', more = {}) => ({ id, name: id, bank: 'Santander', kind, balance: 10000, balanceAt: now, ...more });
const make = (rows, accounts = [acc('c'), acc('s', 'savings')]) => { const s = empty(); for (const a of accounts) s.accounts[a.id] = a; s.tx = rows.map(([date, amount, desc, a = 'c'], i) => ({ id: 't' + i, acc: a, date, amount, desc })); return s; };
const I = (s) => { const accounts = Object.values(s.accounts), tx = B.settle(s); return { ...s, accounts, tx, transfers: B.markTransfers(tx, accounts), bills: P.billsOf(s) }; };
const why = (s, id) => Y.why(I(s), s, id, now), said = (s, id, q) => why(s, id).answers.find((a) => a.q === q);
const months = (n, f) => Array.from({ length: n }, (_, i) => f(P.shiftMonth('2026-12', i - n + 1), i));

test('why: pay from a shop says no until you accept it, then yes, the same as Income', () => {
  const s = make([...months(5, (m, i) => [`${m}-1${i}`, 14000 + i * 9000, 'H&M RETAIL LTD']), ['2026-12-20', -2500, 'H&M STIRLING'], ['2026-12-21', 900, 'H&M REFUND']]);
  const no = said(s, 't4', 'income'); assert.equal(no.yes, false); assert.ok(['category', 'asked'].includes(no.why)); assert.equal(no.fix, 'accept');
  ops.acceptIncome(s, no.accept); assert.deepEqual([said(s, 't4', 'income').yes, said(s, 't4', 'income').why], [true, 'income']);
  assert.equal(said(s, 't6', 'income').why, 'refund', 'money back from them is not pay'); assert.equal(said(s, 't5', 'out').yes, true);
});
test('why: every answer agrees with what the pages count', () => {
  const s = make([...months(6, (m) => [`${m}-03`, 90000, 'ACORN COUNCIL']), ...months(6, (m) => [`${m}-05`, -1099, 'NETFLIX']), ['2026-12-06', -20000, 'Transfer to savings'], ['2026-12-06', 20000, 'Transfer from me', 's'], ['2026-12-07', 55, 'Interest', 's'], ['2026-12-08', -700, 'GREGGS']]);
  ops.acceptIncome(s, { key: P.payer('ACORN COUNCIL'), name: 'ACORN COUNCIL', acc: 'c' }); ops.addRule(s, { text: 'greggs', skip: true });
  const o = I(s), real = new Set(P.realTx(o.tx, o.transfers, o.accounts).map((t) => t.id)), paid = new Set(P.readyIncomes(s.incomes, P.realTx(o.tx, o.transfers, o.accounts), o.accounts, s.learned, now, s.names).flatMap((x) => x.paid).map((t) => t.id));
  for (const t of o.tx) { const w = why(s, t.id); assert.equal(w.answers[0].yes, real.has(t.id), t.desc); if (t.amount > 0) assert.equal(w.answers[1].yes, paid.has(t.id), t.desc); }
  assert.deepEqual([said(s, 't12', 'out').why, said(s, 't12', 'out').fix], ['move', 'notMove']); assert.equal(said(s, 't15', 'out').why, 'skip'); assert.equal(why(s, 't15').by, 'rule');
  const sub = said(s, 't11', 'regular'); assert.equal(sub.yes, true); ops.setRegular(s, { key: B.merchant('NETFLIX'), name: 'Netflix', hide: true }); assert.deepEqual([said(s, 't11', 'regular').why, said(s, 't11', 'regular').fix], ['hidden', 'unhide']);
  assert.equal(why(s, 't11').by, 'guess'); ops.setCategory(s, { id: 't11', cat: 'Fun' }); assert.equal(why(s, 't11').by, 'you'); assert.equal(why(s, 'none'), null);
  ops.refuseIncome(s, { key: P.payer('ACORN COUNCIL'), name: 'ACORN COUNCIL' }); s.incomes = []; assert.equal(said(s, 't5', 'income').why, 'refused');
});
test('merge ideas: the same place written differently, and nothing else', () => {
  const s = make([['2026-12-01', -500, 'H & M STORES'], ['2026-12-02', -600, 'H&M RETAIL LTD'], ['2026-12-03', -700, 'SAINSBURYS'], ['2026-12-04', -800, "SAINSBURY'S LOCAL"], ['2026-12-05', -900, 'ROYAL MAIL'], ['2026-12-06', -900, 'ROYAL OAK'], ['2026-12-07', -100, 'EE'], ['2026-12-08', -100, 'EON ENERGY'], ['2026-12-09', -300, 'JOHN BROWN'], ['2026-12-10', 300, 'MR JOHN BROWN'], ['2026-12-11', -300, 'J BROWN']]);
  let ideas = Y.mergeIdeas(I(s)); const names = ideas.map((g) => g.of.map((x) => x.desc).sort().join('+'));
  assert.ok(names.some((n) => /H & M STORES/.test(n) && /H&M RETAIL/.test(n)), names.join(' / ')); assert.ok(!names.some((n) => /ROYAL|EE$|EON/.test(n)), names.join(' / '));
  assert.ok(ideas.every((g) => g.kind !== 'place' || !g.of.some((x) => /BROWN/.test(x.desc)))); const p = ideas.find((g) => g.kind === 'person'); assert.ok(p && p.of.length === 2);
  const g = ideas.find((x) => /H/.test(x.of[0].desc) && x.kind === 'place'); ops.refuseMerge(s, { id: g.id }); assert.ok(!Y.mergeIdeas(I(s), s.mergeNo).some((x) => x.id === g.id));
  ops.merge(s, { keys: g.keys, name: 'H&M' }); assert.ok(!Y.mergeIdeas(I(s)).some((x) => x.keys.join() === g.keys.join()), 'merged ones are not suggested');
  const back = empty(); ops.restore(back, { data: JSON.parse(JSON.stringify(s)) }); assert.deepEqual(back.mergeNo, s.mergeNo);
});
test('how far back: an empty month is only pointed out on a busy account', () => {
  const busy = ['2026-08', '2026-09', '2026-11', '2026-12'].flatMap((m) => [1, 2, 3, 4, 5].map((d) => [`${m}-0${d}`, -100, 'GREGGS']));
  const s = make([...busy, ['2026-09-01', 100, 'Interest', 's'], ['2026-12-01', 100, 'Interest', 's']]); s.accounts.c.txAt = '2026-12-20';
  const v = Y.coverage(I(s), now), [c, sv] = ['c', 's'].map((id) => v.list.find((x) => x.a.id === id));
  assert.deepEqual(v.months, ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12']); assert.deepEqual(c.quiet, [{ from: '2026-10', to: '2026-10' }]); assert.deepEqual([c.first, c.behind, c.months[2].state], ['2026-08-01', 9, 'none']);
  assert.deepEqual(sv.quiet, []); assert.equal(sv.months[0].state, 'before'); assert.equal(Y.coverage(I(make([])), now).start, null);
});
test('how far back: a month that has only just started is not a gap', () => {
  const rows = ['2026-10', '2026-11', '2026-12'].flatMap((m) => [5, 12, 20, 28, 30].map((d) => [`${m}-${String(d).padStart(2, '0')}`, -100, 'GREGGS'])), s = make(rows);
  const quiet = (at) => { s.accounts.c.txAt = at; return Y.coverage(I(s), at).list.find((x) => x.a.id === 'c').quiet; };
  for (const at of ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-13']) assert.deepEqual(quiet(at), [], at);
  assert.deepEqual(quiet('2027-01-14'), [{ from: '2027-01', to: '2027-01' }], 'two weeks of nothing is');
});
// The way the background keeps a change.
const does = (s, f) => { const a = JSON.parse(JSON.stringify(s)); f(s); const b = JSON.parse(JSON.stringify(s)), d = U.diff(a, b); return { d, twins: U.twins(d, b) }; };
test('history: an old change goes back and everything since stays', () => {
  const s = make([['2026-12-01', -500, 'GREGGS'], ['2026-12-02', -600, 'BOOTS']]); let e = does(s, (x) => ops.setCategory(x, { id: 't0', cat: 'Fun' }));
  ops.setCategory(s, { id: 't1', cat: 'Gifts' }); s.tx.push({ id: 'n', acc: 'c', date: now, amount: -1, desc: 'NEW' });
  let r = U.putBack(e, s, O.tidy); assert.equal(r.all, true); assert.equal(r.state.learned[B.merchant('GREGGS')], undefined); assert.equal(r.state.learned[B.merchant('BOOTS')], 'Gifts'); assert.equal(r.state.tx.length, 3);
  ops.setCategory(s, { id: 't0', cat: 'Travel' }); assert.throws(() => U.putBack(e, s, O.tidy), /changed again since/);
});
test('history: nothing is left pointing at something that has gone', () => {
  const s = make([]); let id; const e = does(s, (x) => { id = ops.addAccount(x, { name: 'Tin', bank: '', kind: 'savings', balance: 100 }, now).id; });
  assert.ok(!U.putBack(e, JSON.parse(JSON.stringify(s)), O.tidy).state.accounts[id]);
  s.tx.push({ id: 'x', acc: id, date: now, amount: 5, desc: 'IN' }); assert.throws(() => U.putBack(e, JSON.parse(JSON.stringify(s)), O.tidy), /still uses that/);
});
test('history: a deleted payment read again since is not doubled', () => {
  const rows = [['2026-12-01', -500, 'GREGGS'], ['2026-12-01', -500, 'GREGGS']], s = make(rows), e = does(s, (x) => ops.deleteTx(x, { id: 't0' }));
  assert.equal(U.putBack(e, s, O.tidy).state.tx.length, 2, 'two the same on one day are both kept');
  s.tx.push({ id: 'again', acc: 'c', date: '2026-12-01', amount: -500, desc: 'GREGGS' }); assert.throws(() => U.putBack(e, s, O.tidy), /given that payment back already/);
});
test('history: every change has its own wording, and says what it was about', () => {
  assert.deepEqual(Object.keys(ops).filter((n) => O.canUndo(n) && O.whatWas(n) === 'your last change'), []);
  const s = make([['2026-12-01', -500, 'GREGGS']]); assert.deepEqual(O.aboutOf({ id: 't0', cat: 'Fun' }, s), { desc: 'GREGGS', cat: 'Fun' }); assert.deepEqual(O.aboutOf({ id: 'c' }, s), { text: 'c' }); assert.deepEqual(O.aboutOf({ on: true }, s), {});
});
