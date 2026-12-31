const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['text', 'core', 'plans', 'fun', 'watch', 'more', 'extra', 'play', 'days', 'earn', 'keep', 'work', 'why', 'shifts', 'ahead']) require(`../../shared/${f}.js`);
const B = require('../../shared/core.js'), P = require('../../shared/plans.js'), F = require('../../shared/fun.js'), A = require('../../shared/past.js'), { ops, empty } = require('../../shared/ops.js'), now = '2026-12-20';
const acc = (id, kind = 'everyday', more = {}) => ({ id, name: id, bank: 'Santander', kind, balance: 100000, balanceAt: now, txAt: now, ...more });
const make = (rows = [], ...accs) => { const s = empty(); for (const a of [acc('c'), ...accs]) s.accounts[a.id] = a; s.tx = rows.map(([date, amount, desc, a = 'c'], i) => ({ id: 't' + i, acc: a, date, amount, desc })); return s; };
const I = (s) => { const accounts = Object.values(s.accounts), tx = B.settle(s); return { ...s, accounts, tx, transfers: B.markTransfers(tx, accounts), bills: P.billsOf(s, now) }; };

test('time machine: every day agrees with the chart on Everything', () => {
  const s = make([['2026-09-01', 50000, 'ACORN COUNCIL'], ['2026-10-05', -1200, 'GREGGS'], ['2026-11-10', -3000, 'TESCO STORES'], ['2026-12-12', -700, 'GREGGS']], acc('pot', 'savings', { balance: 20000 }), acc('bonds', 'bonds', { balance: 5000 })); s.tx.push({ id: 'p', acc: 'pot', date: '2026-10-20', amount: 4000, desc: 'PAID IN' });
  s.snapshots = { '2026-11-15': { c: 100900, pot: 20000 }, [now]: { c: 100000, pot: 20000, bonds: 5000 } }; const o = I(s), chart = P.history(o.accounts, o.tx, o.transfers, s.snapshots, now, true).points; assert.ok(chart.length > 100);
  for (const p of chart) { const r = A.asAt(o, p.date, now); assert.equal(r.total, p.total, p.date); assert.equal(r.sure, p.sure, p.date); } assert.equal(A.firstDay(o), chart[0].date);
  const r = A.asAt(o, '2026-11-12', now); assert.deepEqual([r.spent, r.read], [3000, true]); assert.equal(r.list.find((x) => x.a.id === 'bonds').sure, false); assert.equal(A.asAt(o, '2026-09-10', now).read, false, 'the days before were never read');
});
test('time machine: what was due next only shows what was regular by then', () => {
  const s = make([['2026-08-03', -999, 'NETFLIX.COM'], ['2026-09-03', -999, 'NETFLIX.COM'], ['2026-10-03', -999, 'NETFLIX.COM'], ['2026-11-03', -999, 'NETFLIX.COM'], ['2026-11-04', -500, 'NEWFLIX'], ['2026-12-04', -500, 'NEWFLIX'], ['2026-11-06', -450, 'GREGGS']]);
  assert.deepEqual(A.asAt(I(s), '2026-10-20', now).next.map((t) => t.desc), ['NETFLIX.COM']); assert.deepEqual(A.asAt(I(s), now, now).next, []);
  for (let i = 0; i < 40; i++) s.tx.push({ id: 'k' + i, acc: 'c', date: B.addDays('2026-11-20', -i * 3), amount: -(700 + ((i * 37) % 900)), desc: 'CORNER STORE' }); assert.deepEqual(A.asAt(I(s), '2026-10-20', now).next.map((t) => t.desc), ['NETFLIX.COM']);
});
const months = (n) => { const rows = [['2026-05-31', -100, 'GREGGS']]; for (const [m, each] of Object.entries(n)) for (const d of ['02', '10', '25']) if (`${m}-${d}` <= now) rows.push([`${m}-${d}`, -each, 'TESCO STORES']); return rows; };
test('race: day by day, with the short month held and bills left out', () => {
  const s = make([...months({ '2026-09': 1000, '2026-10': 2000, '2026-11': 3000, '2026-12': 2500 }), ['2026-12-05', -50000, 'COUNCIL TAX'], ['2026-11-05', -50000, 'COUNCIL TAX']]); s.learned = { [B.merchant('COUNCIL TAX')]: 'Bills' }; const o = I(s), r = A.race(o, {}, now);
  assert.deepEqual([r.ready, r.days, r.mine.length, r.rival.length], [true, 31, 20, 31]); assert.deepEqual([r.mine.at(-1), r.rival[19], r.rival[29], r.rival[30], r.ahead], [5000, 6000, 9000, 9000, 1000]);
  const av = A.race(o, { against: 'average' }, now); assert.equal(av.rival.at(-1), 6000);
  assert.equal(A.race(o, { bills: true }, now).mine.at(-1), 55000); assert.deepEqual([A.race(o, { against: 'year' }, now).ready, A.race(o, { against: 'year' }, now).why], [false, 'rival']);
  assert.deepEqual(A.races(o, {}, now).slice(0, 2).map((x) => [x.month, x.won, x.by]), [['2026-11', false, -3000], ['2026-10', false, -3000]]); const done = A.race(o, { month: '2026-11' }, now); assert.deepEqual([done.done, done.ahead], [true, -3000]);
});
test('race: it will not start against a month that was not all read, and a win earns the badge', () => {
  const s = make([['2026-11-10', -500, 'GREGGS'], ['2026-12-03', -500, 'GREGGS']]); assert.equal(A.race(I(s), {}, now).why, 'rival'); assert.equal(A.race(I(make()), {}, now).why, 'mine'); assert.equal(A.wins(I(s), now), 0);
  const w = make(months({ '2026-09': 3000, '2026-10': 2000 })); assert.ok(A.wins(I(w), now) >= 1); const got = (races) => F.badges({ best: null, challenges: [], guesses: [], races }).find((b) => b.name === 'Photo finish').got; assert.deepEqual([got(0), got(1)], [false, true]);
});
test('poster: people are left off unless you ask', () => {
  const s = make([['2026-02-01', -500, 'GREGGS'], ['2026-02-03', -500, 'GREGGS'], ['2026-03-01', -2000, 'MR PAUL TESTER'], ['2026-03-02', -2000, 'MR PAUL TESTER'], ['2026-03-03', -2000, 'MR PAUL TESTER'], ['2026-03-04', 100, 'MR PAUL TESTER']]), o = I(s), p = (names) => A.poster(o, s, 2026, { names }, now).places.map((x) => x.desc);
  s.tx.push({ id: 'big', acc: 'c', date: '2026-05-01', amount: -90000, desc: 'LENS WARREN' }, ...[1, 2].map((n) => ({ id: 'few' + n, acc: 'c', date: '2026-05-03', amount: -100, desc: 'GREGGS' }))); assert.deepEqual(A.poster(I(s), s, 2026, {}, now).day, { date: '2026-05-03', bought: 200, times: 2 }, 'most things bought, not most spent'); assert.deepEqual(p(false), ['GREGGS']); assert.deepEqual(p(true), ['GREGGS', 'MR PAUL TESTER', 'LENS WARREN']);
  const left = A.poster(I(s), s, 2026, {}, now).left; assert.deepEqual(left.map((x) => x.desc), ['MR PAUL TESTER', 'LENS WARREN']); assert.deepEqual(A.poster(I(s), s, 2026, { shops: [left[1].key] }, now).places.map((x) => x.desc), ['GREGGS', 'LENS WARREN']); assert.equal(A.poster(o, s, 2020, {}, now), null);
});
test('the menu order survives a backup, and nonsense is refused', () => {
  const s = make(); ops.setMenu(s, { pins: ['week', 'week'], order: ['plan', 'home'] }); assert.deepEqual(s.menu, { pins: ['week'], order: ['plan', 'home'] }); assert.throws(() => ops.setMenu(s, { pins: ['<b>'], order: [] })); assert.throws(() => ops.setMenu(s, {}));
  const data = JSON.parse(JSON.stringify(s)), r = empty(); ops.restore(r, { data }); assert.deepEqual(r.menu, s.menu); data.menu = { pins: [1] }; ops.restore(r, { data }); assert.equal(r.menu, undefined);
});
test('two subscriptions at one place for the same price are told apart', () => {
  const s = make([['2026-10-05', -499, 'TWINFLIX.COM'], ['2026-10-05', -499, 'TWINFLIX.COM'], ['2026-11-05', -499, 'TWINFLIX.COM'], ['2026-11-05', -499, 'TWINFLIX.COM'], ['2026-12-05', -499, 'TWINFLIX.COM'], ['2026-12-05', -499, 'TWINFLIX.COM']]), o = I(s), l = P.regulars(B.findRecurring(o.tx, o.transfers, now, {})).shown;
  assert.equal(l.length, 2); assert.equal(new Set(l.map((x) => x.id)).size, 2); assert.equal(new Set(l.map((x) => x.key)).size, 1);
});
