const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../../shared/core.js'), { ops, empty } = require('../../shared/ops.js'), P = require('../../shared/plans.js'), F = require('../../shared/fun.js'); require('../../shared/watch.js');
const M = require('../../shared/more.js');
const now = '2026-12-28'; // a Monday
const acc = (id, kind, balance, more = {}) => ({ id, name: id, bank: 'Bank ' + id, kind, balance, balanceAt: now, ...more });
const make = (accounts, rows) => { const s = empty(); for (const a of accounts) s.accounts[a.id] = a; s.tx = rows.map(([a, date, amount, desc], i) => ({ id: 't' + i, acc: a, date, amount, desc })); return s; };
const I = (s) => { const accounts = Object.values(s.accounts), tx = B.settle(s); return { ...s, accounts, tx, transfers: B.markTransfers(tx, accounts) }; };
const pair = (a, b, date, n) => [[a, date, -n, 'Transfer to savings'], [b, date, n, 'Transfer from me']];

test('isa: only money paid in this tax year counts, and Junior is kept apart', () => {
  const s = make([acc('c', 'everyday', 100000), acc('Cash ISA', 'savings', 351000), acc('Junior ISA', 'savings', 50000), acc('LISA', 'savings', 100000)], [
    ['Cash ISA', '2026-04-05', 100000, 'Deposit'], ['Cash ISA', '2026-04-06', 200000, 'Deposit'], ['Cash ISA', '2026-11-01', 1000, 'Interest paid'], ['Cash ISA', '2026-11-02', 50000, 'Deposit'],
    ['Junior ISA', '2026-05-01', 50000, 'Deposit'], ['LISA', '2026-06-01', 80000, 'Deposit'], ['LISA', '2026-07-01', 20000, 'Government bonus']]);
  const r = M.isaYear(I(s), now);
  assert.equal(r.year, 2026); assert.equal(r.days, 98); assert.deepEqual([r.all.used, r.all.left], [330000, 1670000]); assert.deepEqual([r.lifetime.used, r.lifetime.left], [80000, 320000]); assert.deepEqual([r.junior.used, r.junior.left], [50000, 850000]);
  assert.ok(r.list.every((x) => !x.partial), 'every payment adds up to the balance');
  assert.equal(M.isaYear(I(s), '2027-04-05').year, 2026); const next = M.isaYear(I(s), '2027-04-06'); assert.equal(next.limits, null); assert.equal(next.all.left, null); assert.equal(next.all.used, 0);
});
test('isa: moving between your own ISAs does not count, however little was read', () => {
  const s = make([acc('Old ISA', 'savings', 0), acc('New ISA', 'savings', 500000)], [...pair('Old ISA', 'New ISA', '2026-09-01', 500000)]);
  const o = I(s); assert.equal(o.transfers.size, 2); assert.equal(M.isaYear(o, now).all.used, 0);
});
test('isa: a gap is owned up to, typed amounts fill it for that year only, and flexible ones give room back', () => {
  const s = make([acc('Cash ISA', 'savings', 400000)], [['Cash ISA', '2026-10-01', 100000, 'Deposit'], ['Cash ISA', '2026-10-05', -60000, 'Withdrawal'], ['Cash ISA', '2026-10-09', 60000, 'Deposit']]);
  let x = M.isaYear(I(s), now); assert.equal(x.list[0].partial, true); assert.equal(x.all.used, 160000);
  ops.setIsa(s, { id: 'Cash ISA', flex: true }); assert.equal(M.isaYear(I(s), now).all.used, 100000);
  ops.setIsa(s, { id: 'Cash ISA', extra: 30000, year: 2026 }); x = M.isaYear(I(s), now); assert.equal(x.all.used, 130000); assert.equal(x.list[0].partial, false);
  s.accounts['Cash ISA'].isaExtra.year = 2025; assert.equal(M.isaYear(I(s), now).all.used, 100000);
  ops.setIsa(s, { id: 'Cash ISA', type: 'junior' }); assert.equal(M.isaYear(I(s), now).junior.used, 100000); ops.setIsa(s, { id: 'Cash ISA', type: null }); assert.equal(M.isaYear(I(s), now).list.length, 0);
  assert.throws(() => ops.setIsa(s, { id: 'Cash ISA', extra: -5, year: 2026 }));
});

test('future: interest against sums done by hand', () => {
  const at = (p, y) => p[y * 12];
  const a = M.future({ start: 100000, monthly: 0, rate: 5 }); assert.equal(at(a, 1).total, 105000); assert.equal(at(a, 10).total, 162889); assert.equal(at(a, 10).put, 100000);
  const b = M.future({ start: 50000, monthly: 10000, rate: 0 }); assert.equal(at(b, 5).total, 650000); assert.equal(at(b, 5).put, 650000);
  // £100 a month at 12.682503% a year is 1% a month: 100 x (1.01^12 - 1) / 0.01.
  assert.equal(at(M.future({ start: 0, monthly: 10000, rate: 12.682503013 }), 1).total, 126825);
  const t = at(M.future({ start: 100000, monthly: 0, rate: 0, prices: 2 }), 10); assert.equal(t.total, 82035); assert.equal(t.put, 82035);
});
test('future: starts from your own numbers, without investments or moves between savings', () => {
  const s = make([acc('c', 'everyday', 100000), acc('a', 'savings', 60000, { rate: 5 }), acc('b', 'regular', 40000), acc('i', 'investments', 999900)], [...pair('c', 'a', '2026-10-02', 20000), ...pair('c', 'a', '2026-11-03', 20000), ['a', '2026-11-05', 300, 'Interest paid'], ...pair('a', 'b', '2026-11-10', 15000)]);
  const n = M.savingNow(I(s), now); assert.equal(n.start, 100000); assert.equal(n.monthly, 20000); assert.equal(n.rate, 3); assert.equal(n.unrated, 1);
});
test('milestones: when each was passed, and an honest guess at the next', () => {
  const grow = (n) => { const rows = []; for (let i = 0; i < n; i++) rows.push(['a', B.addDays(now, -10 * i), 10000, 'Deposit']); return make([acc('a', 'savings', n * 10000)], rows); };
  const m = M.milestones(I(grow(11)), now); assert.equal(m.have, 110000); assert.deepEqual(m.passed.map((x) => x.amount), [100000, 50000]); assert.equal(m.passed[0].on, B.addDays(now, -10)); assert.equal(m.next, 250000); assert.equal(m.days, 100); assert.equal(m.on, B.addDays(now, 140));
  const few = M.milestones(I(grow(6)), now); assert.equal(few.on, null); assert.equal(few.perMonth, null);
  const s = make([acc('a', 'savings', 90000)], [['a', '2026-08-01', 100000, 'Deposit'], ['a', '2026-12-01', -10000, 'Withdrawal']]); const down = M.milestones(I(s), '2027-02-20'); assert.equal(down.passed[0].amount, 50000); assert.ok(down.perMonth < 0); assert.equal(down.on, null, 'no date while it is shrinking');
});

const shop = (rows, more = []) => make([acc('c', 'everyday', 100000), acc('a', 'savings', 0), ...more], rows.map(([d, n, w]) => ['c', d, n, w]));
test('round-ups: whole pounds add nothing, bills and cash are left out, and weeks run Monday to Sunday', () => {
  const s = shop([['2026-12-20', -110, 'GREGGS'], ['2026-12-21', -340, 'GREGGS'], ['2026-12-24', -500, 'TESCO STORES'], ['2026-12-27', -1201, 'TESCO STORES'], ['2026-12-23', -1099, 'NETFLIX'], ['2026-12-23', -2050, 'NOTEMACHINE ATM'], ['2026-12-28', -150, 'GREGGS']]);
  ops.setRoundUp(s, { to: 100 }, '2026-12-22');
  let r = M.roundUps(I(s), s.roundup, now); assert.deepEqual(r.weeks.map((w) => [w.start, w.total, w.due]), [['2026-12-28', 50, 0], ['2026-12-21', 159, 159]]); assert.equal(r.due, 159);
  ops.movedRoundUp(s, { weeks: { '2026-12-21': 159 } }); assert.equal(M.roundUps(I(s), s.roundup, now).due, 0);
  s.tx.push({ id: 'late', acc: 'c', date: '2026-12-26', amount: -290, desc: 'GREGGS' }); assert.equal(M.roundUps(I(s), s.roundup, now).due, 10, 'one read later only adds its own');
  ops.setRoundUp(s, { to: 500 }, now); r = M.roundUps(I(s), s.roundup, now); assert.equal(r.week.total, 350); assert.equal(r.due, 10); assert.equal(r.to, 500);
  assert.equal(M.roundUps(I(s), null, now).on, false); assert.throws(() => ops.setRoundUp(s, { to: 7 }));
});

const flat = (n, days = 120, up = {}) => { let t = n; return Array.from({ length: days }, (_, i) => { t += up[i] || 0; return { date: B.addDays(now, i), total: t }; }); };
test('wishes: two that fit alone but not together, and one out of reach', () => {
  const l = [{ id: 'a', price: 6000 }, { id: 'b', price: 6000 }, { id: 'c', price: 900000 }, { id: 'd', price: 1000 }];
  assert.equal(M.wishes(flat(10000), [l[1]])[0].answer, 'yes');
  const r = M.wishes(flat(10000, 120, { 30: 5000 }), l); assert.deepEqual(r.map((x) => x.answer), ['yes', 'wait', 'no', 'yes']); assert.equal(r[1].on, B.addDays(now, 30)); assert.deepEqual(r[3].skipped.map((w) => w.id), ['c']);
  assert.equal(M.wishes(flat(10000), [l[0]], 5000)[0].answer, 'no', 'what you keep back stays back'); assert.equal(M.wishes(null, l)[0].answer, null);
});
test('wishes: saving, ordering, buying and links', () => {
  const s = shop([['2026-12-20', -4899, 'SHOE SHOP'], ['2026-12-21', -9000, 'BIKE WORKS'], ['2026-12-22', -300, 'GREGGS']]);
  for (const link of ['http://x.example', 'javascript:alert(1)', 'data:text/html,x', 'https://me:pw@x.example', 'x.example']) assert.throws(() => ops.saveWish(s, { name: 'Shoes', price: 5000, link }));
  for (const [name, price, link] of [['Shoes', 5000, 'https://x.example/a'], ['Hat', 1000], ['Bag', 2000]]) ops.saveWish(s, { name, price, link }, now);
  const [a, b, c] = s.wishes; assert.equal(M.wishMatches(I(s), a, now)[0].id, 't0');
  ops.boughtWish(s, { id: b.id }, now); ops.moveWish(s, { id: c.id, by: -1 }); assert.deepEqual(s.wishes.map((w) => w.name), ['Bag', 'Hat', 'Shoes']); ops.moveWish(s, { id: c.id, by: -1 }); assert.equal(s.wishes[0].name, 'Bag');
  ops.boughtWish(s, { id: a.id, tx: 't0' }, now); assert.deepEqual(a.bought, { on: '2026-12-20', tx: 't0', paid: 4899 }); ops.deleteTx(s, { id: 't0' }); assert.equal(a.bought.tx, null); assert.equal(a.bought.paid, 4899);
  ops.unbuyWish(s, { id: a.id }); assert.equal(a.bought, undefined); assert.throws(() => ops.boughtWish(s, { id: a.id, tx: 'gone' }));
});
test('backups keep the new parts, drop damaged ones, and old ones still load', () => {
  const s = shop([['2026-12-22', -350, 'GREGGS']]); ops.setRoundUp(s, { to: 500 }, now); ops.movedRoundUp(s, { weeks: { '2026-12-21': 5 } }); ops.saveWish(s, { name: 'Hat', price: 100, link: 'https://x.example/' }, now); ops.setIsa(s, { id: 'a', type: 'cash', extra: 5, year: 2026 });
  const copy = JSON.parse(JSON.stringify(s)), t = empty(); ops.restore(t, { data: copy }); assert.deepEqual([t.roundup, t.wishes, t.accounts.a.isaExtra], [s.roundup, s.wishes, { year: 2026, amount: 5 }]);
  ops.restore(t, { data: { ...copy, roundup: { steps: [{ from: '2026-12-22', to: 100 }] }, wishes: [{ id: 'x', name: 'Bad', price: 5, link: 'javascript:alert(1)' }, { id: 'y' }] } }); assert.equal(t.roundup, undefined); assert.equal(t.wishes.length, 1); assert.equal(t.wishes[0].link, null);
  ops.restore(t, { data: { v: 1, accounts: {}, tx: [] } }); assert.deepEqual(t.wishes, []);
});
test('notifications: round-ups on a Monday and a milestone while it is news', () => {
  const s = shop([['2026-12-22', -350, 'GREGGS']], []); s.accounts.a.balance = 60000; s.tx.push({ id: 'd1', acc: 'a', date: '2026-10-01', amount: 40000, desc: 'Deposit' }, { id: 'd2', acc: 'a', date: '2026-12-20', amount: 20000, desc: 'Deposit' });
  ops.setRoundUp(s, { to: 100 }, '2026-12-22'); s.alerts = { roundup: true, milestone: true, amounts: true };
  assert.deepEqual(F.alerts(s, now).map((a) => a.id), ['roundup|2026-12-21', 'milestone|50000']); assert.match(F.alerts(s, now)[0].text, /£0\.50/);
  assert.deepEqual(F.alerts(s, '2026-12-29').map((a) => a.id), ['milestone|50000']); assert.deepEqual(F.alerts(s, '2027-01-12'), []);
  s.alerts.amounts = false; assert.doesNotMatch(JSON.stringify(F.alerts(s, now)), /£/);
});
