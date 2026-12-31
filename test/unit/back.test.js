const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../../shared/core.js'), { ops, empty } = require('../../shared/ops.js'), P = require('../../shared/plans.js'), F = require('../../shared/fun.js'); require('../../shared/watch.js');
const M = require('../../shared/more.js');
const now = '2026-12-28';
const acc = (id, kind, more = {}) => ({ id, name: id, bank: 'Bank ' + id, kind, balance: 100000, balanceAt: now, ...more });
const make = (rows, accounts = [acc('c', 'everyday')]) => { const s = empty(); for (const a of accounts) s.accounts[a.id] = a; s.tx = rows.map(([date, amount, desc, a = 'c'], i) => ({ id: 't' + i, acc: a, date, amount, desc })); return s; };
const I = (s) => { const accounts = Object.values(s.accounts), tx = B.settle(s); return { ...s, accounts, tx, transfers: B.markTransfers(tx, accounts) }; };
const monthly = (desc, amounts, day = '05') => amounts.map((n, i) => [`${P.shiftMonth('2026-12', i - amounts.length + 1)}-${day}`, -n, desc]);

test('compare: an unfinished month is only held against the same days', () => {
  const s = make([['2026-11-05', -3000, 'TESCO STORES'], ['2026-11-29', -9900, 'TESCO STORES'], ['2026-11-06', -1000, 'GREGGS'], ['2026-12-05', -5000, 'TESCO STORES'], ['2026-12-07', -700, 'BOOTS']]), c = M.compare(I(s), '2026-11', '2026-12', now);
  assert.equal(c.toDay, 28); assert.deepEqual([c.a.out, c.b.out], [4000, 5700]); assert.equal(c.cats.reduce((n, x) => n + x.diff, 0), 1700, 'the categories explain all of it');
  assert.deepEqual(c.shops.map((x) => [x.desc, x.diff, x.state]), [['TESCO STORES', 2000, null], ['GREGGS', -1000, 'gone'], ['BOOTS', 700, 'new']]);
  assert.equal(M.compare(I(s), '2026-10', '2026-11', now).toDay, null); assert.equal(M.compare(I(s), '2026-10', '2026-11', now).b.out, 13900);
  ops.splitTx(s, { id: 't3', parts: [{ cat: 'Gifts', amount: 2000 }] }); assert.equal(M.compare(I(s), '2026-11', '2026-12', now).cats.find((x) => x.id === 'Gifts').diff, 2000);
});
test('prices: a rise counts from its second charge or your word, and bills that vary are left out', () => {
  const s = make([...monthly('NETFLIX', [1099, 1099, 1099, 1299, 1299]), ...monthly('SPOTIFY', [999, 999, 999, 1199], '03'), ...monthly('OCTOPUS ENERGY DIRECT DEBIT', [8100, 8650, 7900, 8800, 8300], '10')]);
  let p = M.prices(I(s), s.regular, {}, now); const get = (k) => p.list.find((x) => new RegExp(k, 'i').test(x.name));
  assert.deepEqual(get('netflix').steps.map((x) => [x.amount, x.times]), [[1099, 3], [1299, 2]]); assert.equal(get('netflix').cost, 400); assert.equal(get('spotify').cost, 0); assert.equal(p.cost, 400); assert.equal(p.yearly, 2400);
  assert.equal(get('octopus'), undefined); assert.ok(p.varies.some((x) => /octopus/i.test(x.name)));
  ops.setRegular(s, { key: get('spotify').key, price: 1199, was: 999 }); p = M.prices(I(s), s.regular, {}, now); assert.equal(get('spotify').cost, 200);
  ops.setRegular(s, { key: get('spotify').key, name: 'Spotify', hide: true }); p = M.prices(I(s), s.regular, {}, now); assert.equal(get('spotify'), undefined);
});
test('flows: both sides are always equal', () => {
  const two = [acc('c', 'everyday'), acc('s', 'savings')], sides = (s) => { const f = M.flows(I(s), '2026-12-01', '2026-12-31'), add = (l) => l.reduce((n, x) => n + x.amount, 0); assert.equal(add(f.left), add(f.right)); assert.equal(add(f.left), f.total); for (const x of [...f.left, ...f.right]) { assert.ok(x.amount > 0); if (x.list.length && !['saved', 'unsaved'].includes(x.id)) assert.equal(add(x.list), x.amount); } return f; };
  const base = [['2026-12-01', 100000, 'ACME WAGES'], ['2026-12-02', -30000, 'TESCO STORES'], ['2026-12-03', -20000, 'Transfer to savings'], ['2026-12-03', 20000, 'Transfer from me', 's'], ['2026-11-01', -500, 'GREGGS']];
  let f = sides(make(base, two)); assert.deepEqual(f.right.map((x) => [x.id, x.amount]), [['saved', 20000], ['cat|Groceries', 30000], ['left', 50000]]); assert.deepEqual([f.came, f.spent, f.saved, f.over], [100000, 30000, 20000, 50000]);
  const s = make(base, two); ops.splitTx(s, { id: 't1', parts: [{ cat: 'Gifts', amount: 5000 }] }); assert.equal(sides(s).right.find((x) => x.id === 'cat|Gifts').amount, 5000);
  f = sides(make([['2026-12-02', -30000, 'TESCO STORES'], ['2026-12-03', 20000, 'Transfer from savings'], ['2026-12-03', -20000, 'Transfer to me', 's']], two)); assert.deepEqual(f.left.map((x) => [x.id, x.amount]), [['unsaved', 20000], ['had', 10000]]);
  f = sides(make(Array.from({ length: 12 }, (_, i) => ['2026-12-05', 1000 + i, `PAYER ${'ABCDEFGHIJKL'[i]}`]))); assert.equal(f.left.length, 8); assert.equal(f.left[7].rest, 5);
  f = sides(make([])); assert.equal(f.total, 0);
});
test('streak: a day no bank was read for never counts', () => {
  const both = (txAt) => [acc('c', 'everyday', { txAt: now }), acc('d', 'everyday', { txAt })], rows = [['2026-12-01', -500, 'GREGGS'], ['2026-12-20', -500, 'GREGGS'], ['2026-12-10', -900, 'TESCO STORES', 'd'], ['2026-12-15', -900, 'TESCO STORES', 'd'], ['2026-12-23', -1099, 'NETFLIX']];
  let r = M.streak(I(make(rows, both(now))), now); assert.equal(r.now.days, 7, 'the 21st to the 27th, bills aside'); assert.equal(r.best.days, 8); assert.deepEqual(r.behind, []); assert.equal(r.recent.length, 28);
  r = M.streak(I(make(rows, both('2026-12-23'))), now); assert.equal(r.now, null); assert.deepEqual(r.behind.map((a) => a.id), ['d']);
  assert.equal(M.streak(I(make([])), now).now, null);
});
test('reading only a balance does not say what was bought', () => {
  const s = make([['2026-12-20', -500, 'GREGGS']]); s.keys['Bank c|c'] = 'c'; s.accounts.c.txAt = '2026-12-20'; assert.equal(F.readDays(I(s).accounts, I(s).tx).to, '2026-12-20'); delete s.accounts.c.txAt; assert.equal(F.readDays(I(s).accounts, I(s).tx).to, now);
});
test('reminders: one for each bank, on its own number of days', () => {
  const s = make([], [acc('a', 'everyday', { balanceAt: B.addDays(now, -8) }), acc('b', 'savings', { balanceAt: B.addDays(now, -8), bank: 'Santander' }), acc('e', 'everyday', { balanceAt: B.addDays(now, -4), bank: 'NatWest' }), acc('p', 'bonds', { balanceAt: '2026-01-01', bank: 'NS&I' })]); s.alerts = { stale: true };
  const ids = () => F.alerts(s, now).map((x) => x.id.split('|')[1]).sort(); assert.deepEqual(ids(), ['Bank a', 'Santander']);
  ops.setStale(s, { bank: 'NatWest', days: 3 }); ops.setStale(s, { bank: 'Santander', days: 0 }); assert.deepEqual(ids(), ['Bank a', 'NatWest']); assert.match(F.alerts(s, now).find((x) => /NatWest/.test(x.id)).text, /4 days ago.*login page/);
});
test('settings: hourly pay, goal and reminders are checked, in backups too', () => {
  const s = make([]); ops.setHourly(s, { amount: 1150 }); ops.setStreak(s, { goal: 10 }); ops.setStale(s, { bank: 'NatWest', days: 14 }); const copy = JSON.parse(JSON.stringify(s)), t = empty();
  ops.restore(t, { data: copy }); assert.deepEqual([t.hourly, t.streakGoal, t.stale], [1150, 10, { NatWest: 14 }]);
  ops.restore(t, { data: { ...copy, hourly: 'x', streakGoal: -1, stale: { a: 'b' } } }); assert.deepEqual([t.hourly, t.streakGoal, t.stale], [undefined, undefined, {}]);
  ops.setHourly(s, { amount: null }); ops.setStreak(s, { goal: 0 }); assert.equal(s.hourly, undefined); assert.equal(s.streakGoal, undefined);
});

test('the end of term is a date you type', () => {
  const s = make([]); ops.setTerm(s, { date: '2027-06-11' }); assert.equal(s.term, '2027-06-11'); assert.throws(() => ops.setTerm(s, { date: 'June' }));
  const copy = JSON.parse(JSON.stringify(s)), t = empty(); ops.restore(t, { data: copy }); assert.equal(t.term, '2027-06-11');
  ops.restore(t, { data: { ...copy, term: 'soon' } }); assert.equal(t.term, undefined); ops.setTerm(s, { date: '' }); assert.equal(s.term, undefined);
});
