const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['text', 'core', 'plans', 'fun', 'watch', 'more', 'extra', 'play', 'days', 'earn', 'keep']) require(`../../shared/${f}.js`);
const { ops, empty } = require('../../shared/ops.js'), K = require('../../shared/keep.js'), now = '2026-12-29';
const acc = (id, more = {}) => ({ id, name: id, bank: 'Santander', kind: 'everyday', balance: 10000, balanceAt: now, ...more });
const state = (more = {}) => ({ ...empty(), accounts: { a: acc('a'), b: acc('b', { kind: 'savings' }) }, ...more });
const tx = (id, date, amount, desc, more = {}) => ({ id, acc: 'a', date, amount, desc, ...more });
const o = (s, transfers = new Map()) => ({ ...s, accounts: Object.values(s.accounts), transfers });

test('which banks are due, oldest first, leaving out the ones you never want', () => {
  const s = state({ stale: { NatWest: 0 } }); s.accounts = { a: acc('a'), b: acc('b', { balanceAt: '2026-12-01' }), c: acc('c', { bank: 'Revolut', balanceAt: '2026-11-01' }), d: acc('d', { bank: 'NatWest', balanceAt: '2026-01-01' }), e: acc('e', { bank: 'NS&I', kind: 'bonds', balanceAt: '2026-01-01' }), f: acc('f', { bank: 'Nationwide' }), g: acc('g', { bank: 'Trading 212', manual: true, balanceAt: '2026-01-01' }) };
  assert.deepEqual(K.dueBanks(s, now).map((b) => b.bank), ['Revolut', 'Santander']); assert.deepEqual(K.needs(s, 'Santander'), ['a', 'b']); assert.deepEqual(K.dueBanks(null, now), []);
});
test('dates that move with time', () => {
  const r = (range, d = now) => K.rangeOf({ range }, d);
  assert.deepEqual(r('month'), ['2026-12-01', now]); assert.deepEqual(r('last'), ['2026-11-01', '2026-11-30']); assert.deepEqual(r('last', '2027-01-05'), ['2026-12-01', '2026-12-31']); assert.deepEqual(r('d30'), ['2026-11-30', now]); assert.deepEqual(r('week'), ['2026-12-28', now]);
  assert.deepEqual(r('tax', '2027-04-05')[0], '2026-04-06'); assert.deepEqual(r('tax', '2027-04-06')[0], '2027-04-06'); assert.deepEqual(r('all'), ['', '']); assert.deepEqual(K.rangeOf({ range: 'own', from: '2026-01-01', to: '' }), ['2026-01-01', '']);
});
test('a kept search adds up what fits, without moves between accounts', () => {
  const s = state({ tx: [tx('1', '2026-12-20', -500, 'GREGGS'), tx('2', '2026-12-10', -700, 'GREGGS'), tx('3', '2025-12-10', -900, 'GREGGS'), tx('4', '2026-12-11', 200, 'GREGGS REFUND'), tx('5', '2026-12-12', -9000, 'GREGGS POT'), tx('6', '2026-12-13', -1000, 'TESCO', { parts: [{ cat: 'Fun', amount: 400 }] })], names: {} });
  const r = K.searchTotal(o(s, new Map([['5', {}]])), { words: 'greggs', range: 'year' }, s, now); assert.deepEqual([r.count, r.out, r.in, r.left], [3, 1200, 200, 1]);
  // Only the part of a split payment that's in the category.
  assert.deepEqual((({ count, out }) => [count, out])(K.searchTotal(o(s), { cat: 'Fun', range: 'all' }, s, now)), [1, 400]);
  assert.deepEqual(K.findTx(o(s), { words: 'lunch' }, { notes: { 1: 'Team lunch' } }, now).map((t) => t.id), ['1']); assert.deepEqual(K.findTx(o(s), { tag: 'x' }, { tagged: { 2: ['x'] } }, now).map((t) => t.id), ['2']);
});
test('keeping searches and charts, and what a chart draws', () => {
  const s = state({ tx: [tx('0', '2026-10-15', -100, 'BUS'), tx('1', '2026-12-20', -500, 'GREGGS'), tx('2', '2026-11-10', -700, 'GREGGS'), tx('3', '2026-11-12', 200, 'REFUND GREGGS')] });
  const { id } = ops.saveSearch(s, { name: 'Lunch', words: 'greggs', range: 'year', from: '2020-01-01', cards: [{ id: 'safe' }] }); assert.deepEqual(s.home.map((c) => c.id), ['safe', `search:${id}`]); assert.equal(s.searches[0].from, '', 'old dates are dropped');
  ops.saveSearch(s, { id, name: 'Lunches', words: 'greggs', range: 'month' }); assert.equal(s.searches.length, 1); ops.removeSearch(s, { id }); assert.deepEqual([s.searches.length, s.home.length], [0, 1]);
  assert.throws(() => ops.saveSearch(s, { name: ' ', range: 'all' }), /name/); assert.throws(() => ops.saveSearch(s, { name: 'x', range: 'own', from: '2026-02-02', to: '2026-01-01' }), /dates/);
  assert.throws(() => ops.saveChart(s, { name: 'Mix', of: [{ type: 'acc', key: 'a' }, { type: 'cat', key: 'Fun' }], span: 3, by: 'month', draw: 'bars' })); assert.throws(() => ops.saveChart(s, { name: 'None', of: [], span: 3, by: 'month', draw: 'bars' }), /at least one/);
  const c = { name: 'Food', of: [{ type: 'cat', key: 'Eating out' }, { type: 'shop', key: globalThis.BGFun.shops(o(s), null, now).find((x) => /GREGGS/.test(x.desc)).key }], span: 6, by: 'month', draw: 'bars' }; ops.saveChart(s, c);
  const r = K.chartOf(o(s), c, s, now); assert.deepEqual(r.slots.map((x) => x.from), ['2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01']); assert.deepEqual(r.series[0].values, [null, null, null, 0, 700, 500]); assert.deepEqual(r.series[1].values, [null, null, null, 0, 500, 500], 'a refund comes off the shop'); assert.equal(r.slots.at(-1).going, true);
  const w = K.chartOf(o(s), { ...c, by: 'week', span: 3 }, s, now); assert.equal(w.slots[0].from, '2026-09-28'); assert.equal(w.series[0].values.reduce((a, b) => a + (b || 0), 0), 1200);
  // A balance worked back from today's, through the payments since.
  s.snapshots = { [now]: { a: 10000 } }; const b = K.chartOf(o(s), { ...c, of: [{ type: 'acc', key: 'a' }] }, s, now); assert.deepEqual(b.series[0].values.slice(3), [11000, 10500, 10000]);
});
test('icons, the setup guide and tab switches', () => {
  const s = state(); ops.setIcon(s, { cat: 'Fun', icon: '🎮' }); ops.setIcon(s, { shop: 'greggs', icon: '👨‍👩‍👧' }); assert.deepEqual(s.icons, { cats: { Fun: '🎮' }, shops: { greggs: '👨‍👩‍👧' } });
  for (const bad of ['ab', '🎮🎮', '<b>', '1']) assert.throws(() => ops.setIcon(s, { cat: 'Fun', icon: bad }), /one emoji/, bad);
  ops.setLook(s, { icons: 'tiles' }); ops.setLook(s, { mode: 'dark' }); assert.deepEqual(s.look, { mode: 'dark', accent: 'yellow', icons: 'tiles' }); ops.setLook(s, { icons: 'nope' }); assert.equal(s.look.icons, 'tiles');
  ops.setModule(s, { id: 'plan/calendar', on: false }); ops.setModule(s, { id: '../x', on: false }); assert.deepEqual(s.off, { 'plan/calendar': true });
  ops.setUp(s, { off: { fun: true, 'months/charts': true, 'a b': true, week: false }, look: { mode: 'black', accent: 'teal', icons: 'off' }, pay: { payday: 15, buffer: 5000, weekendsEarly: false }, home: [{ id: 'safe' }] });
  assert.deepEqual([s.off, s.look.icons, s.settings.payday, s.settings.buffer, s.home.length, s.started], [{ fun: true, 'months/charts': true }, 'off', 15, 5000, 1, true]); assert.throws(() => ops.setUp(s, { pay: { payday: 40, buffer: 0 } }), /payday/);
  ops.saveSearch(s, { name: 'A', words: 'x' }); const back = empty(); ops.restore(back, { data: JSON.parse(JSON.stringify({ ...s, icons: { cats: { Fun: '<b>', Bills: '💡' } }, searches: [...s.searches, { id: 'z', name: 'bad', range: 'nope' }], charts: [{ id: 'q', name: 'bad', of: 'x' }] })) });
  assert.deepEqual([back.icons.cats, back.searches.length, back.charts.length, back.off, back.look.icons], [{ Bills: '💡' }, 1, 0, s.off, 'off']);
  const old = empty(); ops.restore(old, { data: { v: 1, accounts: {}, tx: [], look: { mode: 'dark', accent: 'blue' } } }); assert.deepEqual([old.look.icons, old.started, old.searches], ['emoji', true, []]);
});
test('savings challenges: the totals, both ways round, and what is behind', () => {
  const s = state(), add = (v) => ops.saveSaveUp(s, { start: '2026-12-20', ...v }, now).id, of = (id, d = now) => K.saveUp(s.saveUps.find((c) => c.id === id), Object.values(s.accounts), d);
  const p = add({ kind: 'penny' }), b = add({ kind: 'penny', back: true }), w = add({ kind: 'weeks' }), c = add({ kind: 'chart', name: 'Trip', target: 10000, squares: 7 });
  assert.deepEqual([p, b, w, c].map((id) => of(id).total), [66795, 66795, 137800, 10000]); assert.equal(of(b).squares[0].amount, 365); assert.equal(of(p).ends, '2027-12-19'); assert.equal(of(w).squares[1].on, '2026-12-27'); assert.equal(of(c).ends, null);
  assert.deepEqual([of(p).late.length, of(p).behind], [10, 55]); ops.tickSquares(s, { id: p, list: [0, 1, 2, 999, -1, 1.5], on: true }, now); assert.deepEqual([of(p).saved, of(p).count, of(p).behind, of(p).next.i], [6, 3, 49, 3]);
  ops.tickSquares(s, { id: p, list: [1], on: false }, now); assert.equal(of(p).saved, 4); ops.tickSquares(s, { id: c, list: [0, 1, 2, 3, 4, 5, 6], on: true }, now); assert.equal(of(c).finished, true);
  assert.throws(() => ops.saveSaveUp(s, { kind: 'chart', target: 100, squares: 200, start: now }), /at least 1p/); assert.throws(() => ops.saveSaveUp(s, { kind: 'nope', start: now }), /Pick a challenge/);
});
test('a linked account is only asked about squares ticked since, and before it was last read', () => {
  const s = state(), { id } = ops.saveSaveUp(s, { kind: 'weeks', start: '2026-12-01' }, '2026-12-01'), at = () => K.saveUp(s.saveUps[0], Object.values(s.accounts), now).check;
  ops.tickSquares(s, { id, list: [0], on: true }, '2026-12-01'); s.accounts.b.balance = 5000; s.accounts.b.balanceAt = '2026-12-10'; ops.saveSaveUp(s, { id, acc: 'b' }, '2026-12-10'); assert.deepEqual([at().asked, at().short], [0, 0]);
  ops.tickSquares(s, { id, list: [1, 2], on: true }, '2026-12-15'); assert.equal(at().short, 0, 'not read since'); s.accounts.b.balanceAt = '2026-12-16'; assert.deepEqual([at().asked, at().short], [500, 500]); s.accounts.b.balance = 5300; assert.equal(at().short, 200);
  ops.saveSaveUp(s, { id, name: 'New name', acc: 'b' }, now); assert.equal(s.saveUps[0].from.on, '2026-12-10', 'a new name keeps the start'); ops.removeAccount(s, { id: 'b' }); assert.equal(at(), null);
});
test('gifts fill in big costs and are never counted twice', () => {
  const s = state({ tx: [tx('t', '2026-12-27', -2500, 'BOOKSHOP')] }), E = globalThis.BGExtra, costs = () => E.costsAhead(s, Object.values(s.accounts), now); ops.saveCost(s, { name: 'Birthday party', amount: 10000, date: '2027-02-01' });
  const { id } = ops.saveEvent(s, { name: 'Birthdays', date: '2027-02-03' }), person = (name, budget) => { ops.savePerson(s, { event: id, name, budget }); return s.gifts[0].people.at(-1).id; }, mum = person('Mum', 3000), sam = person('Sam', 2000);
  assert.equal(costs().total, 15000, 'on its own, it is added'); ops.saveEvent(s, { id, name: 'Birthdays', date: '2027-02-03', cost: s.costs[0].id }); assert.equal(costs().total, 10000, 'part of a cost, it is not');
  ops.saveGift(s, { event: id, person: mum, what: 'Book', bought: true, tx: 't' }); assert.deepEqual([s.gifts[0].people[0].items[0].amount, costs().total, costs().list[0].planned], [2500, 7500, 10000]);
  ops.saveGift(s, { event: id, person: sam, what: 'Bike', amount: 9000, bought: true }); const g = K.gifts(s.gifts, now)[0]; assert.deepEqual([g.spent, g.left, g.over, g.ready], [11500, 500, 7000, 2]); assert.equal(costs().total, 500, 'still at least what the gifts need');
  assert.throws(() => ops.saveGift(s, { event: id, person: sam, what: 'Hat', bought: true }), /what it cost/); ops.saveGift(s, { event: id, person: sam, what: 'Hat' }); ops.deleteTx(s, { id: 't' }); assert.deepEqual([s.gifts[0].people[0].items[0].tx, s.gifts[0].people[0].items[0].amount], [null, 2500]);
  const next = ops.againEvent(s, { id }, now).id, n = s.gifts.find((e) => e.id === next); assert.deepEqual([n.date, n.people.map((p) => p.items.length)], ['2028-02-03', [0, 0]]); ops.removeCost(s, { id: s.costs[0].id }); assert.equal(s.gifts[0].cost, null);
});
test('the check-in is due once a month, and its pick becomes real', () => {
  const s = state({ tx: [tx('1', '2026-09-01', -100, 'BUS'), ...['09', '10', '11'].map((m, i) => tx(`g${m}`, `2026-${m}-10`, -(4000 + i * 3000), 'GREGGS')), tx('9', '2026-12-28', -100, 'BUS')] }); s.accounts.a.balanceAt = '2026-12-20';
  assert.equal(K.checkDue(s, now), true); const c = K.checkIn(o(s), s, now); assert.deepEqual([c.month, c.report.out, c.banks.map((b) => b.bank)], ['2026-11', 10000, ['Santander']]); const eat = c.picks[0]; assert.deepEqual([eat.type, eat.cat, eat.usual], ['budget', 'Eating out', 7000]);
  assert.throws(() => ops.finishCheck(s, { month: '2026-10' }, now), /new month/); assert.throws(() => ops.finishCheck(s, { month: '2026-11', pick: { type: 'budget', cat: 'Fun', amount: 0 } }, now), /amount/); assert.equal(s.checkins, undefined);
  ops.finishCheck(s, { month: '2026-11', pick: { type: 'budget', cat: eat.cat, amount: eat.amount } }, now); assert.equal(s.budgets['Eating out'], eat.amount); assert.equal(K.checkDue(s, now), false); assert.equal(K.checkDue(s, '2027-01-01'), true);
  ops.finishCheck(s, { month: '2026-12', pick: { type: 'quiet', amount: 10 } }, '2027-01-02'); assert.deepEqual([s.challenges[0].from, s.challenges[0].to], ['2027-01-02', '2027-01-31']);
  const tell = (d) => globalThis.BGFun.alerts({ ...s, alerts: { checkin: true } }, d).map((a) => a.id); assert.deepEqual(tell('2027-01-03'), []); s.tx.push(tx('j', '2027-01-05', -100, 'BUS')); assert.deepEqual(tell('2027-02-01'), ['checkin|2027-01']);
});
test('pet outfits are earned, kept and worn one to a place', () => {
  const s = state({ tx: [tx('1', now, -100, 'BUS')] }); assert.equal(K.outfits(o(s), s, now).fresh.length, 0); s.town = [1, 2, 3].map((n) => ({ kind: 'goal', id: `goal|${n}`, on: now, about: 'x' }));
  const f = K.outfits(o(s), s, now); assert.deepEqual(f.fresh, ['party', 'shades', 'scarf']); ops.ownOutfits(s, { list: [...f.fresh, 'made-up'] }); s.town = []; assert.equal(K.outfits(o(s), s, now).list.filter((x) => x.got).length, 3, 'never taken back');
  ops.dressPet(s, { spot: 'hat', id: 'party' }); ops.dressPet(s, { spot: 'hat', id: 'crown' }); ops.dressPet(s, { spot: 'neck', id: 'party' }); assert.deepEqual(s.pet.wear, { hat: 'party' }); ops.setPet(s, { name: 'Bean', kind: 'dog' }); assert.equal(s.pet.wear.hat, 'party');
});
test('old and broken backups', () => {
  const s = state(); ops.saveSaveUp(s, { kind: 'penny', start: now, acc: 'b' }, now); const { id } = ops.saveEvent(s, { name: 'Xmas', date: '2027-12-25' }); ops.savePerson(s, { event: id, name: 'Mum', budget: 100 }); s.tx = [tx('1', '2026-11-01', -100, 'BUS')]; ops.finishCheck(s, { month: '2026-11' }, now); ops.ownOutfits(s, { list: ['bow'] }); ops.dressPet(s, { spot: 'neck', id: 'bow' });
  const copy = JSON.parse(JSON.stringify(s)), back = empty(); ops.restore(back, { data: copy }); for (const k of ['saveUps', 'gifts', 'checkins', 'pet']) assert.deepEqual(back[k], copy[k], k);
  const bad = empty(); ops.restore(bad, { data: { ...copy, saveUps: [{ id: 'x', kind: 'penny' }, 4], gifts: [{ id: 'g', name: 'x', date: now, people: [{ id: 1 }] }], checkins: { x: 1, '2026-11': { on: now, pick: { type: 'hack' } } }, pet: { name: 'a', owned: ['nope'], wear: { hat: 'nope' } } } });
  assert.deepEqual([bad.saveUps, bad.gifts[0].people, bad.checkins, bad.pet.owned], [[], [], { '2026-11': { on: now, pick: null } }, []]); const old = empty(); ops.restore(old, { data: empty() }); assert.deepEqual([old.saveUps, old.gifts, old.checkins], [[], [], {}]);
});
