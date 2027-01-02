const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['text', 'core', 'plans', 'fun', 'watch', 'more', 'extra', 'play', 'days', 'earn', 'keep', 'work', 'ahead']) require(`../../shared/${f}.js`);
const B = require('../../shared/core.js'), { ops, empty } = require('../../shared/ops.js'), P = require('../../shared/plans.js'); require('../../shared/fun.js'); require('../../shared/watch.js'); require('../../shared/more.js'); require('../../shared/extra.js');
const D = require('../../shared/days.js'), F = require('../../shared/fun.js');
const now = '2026-12-28', acc = (id, kind = 'everyday', more = {}) => ({ id, name: id, bank: 'Nationwide', kind, balance: 100000, balanceAt: now, txAt: now, ...more });
const tx = (rows, a = 'c') => rows.map(([date, amount, desc = 'SHOP'], i) => ({ id: a + i, acc: a, date, amount, desc }));
const check = (rows, snaps, a = acc('c'), fine) => D.missing({ accounts: [a], tx: tx(rows), snapshots: Object.fromEntries(Object.entries(snaps).map(([d, n]) => [d, { c: n }])) }, fine, now);

test('missing: payments that add up, and one that was never read', () => {
  const rows = [['2026-12-01', -100], ['2026-12-05', -1000], ['2026-12-08', -500], ['2026-12-15', -700]];
  const ok = check(rows, { '2026-12-02': 100000, '2026-12-11': 98500, '2026-12-20': 97800 }); assert.deepEqual([ok.gaps.length, ok.list[0].checks], [0, 2]);
  const bad = check(rows, { '2026-12-02': 100000, '2026-12-11': 96000, '2026-12-20': 95300 }); assert.equal(bad.gaps.length, 1); assert.deepEqual([bad.gaps[0].from, bad.gaps[0].to, bad.gaps[0].amount], ['2026-12-02', '2026-12-11', -2500]);
  assert.equal(check(rows, { '2026-12-02': 100000, '2026-12-11': 96000, '2026-12-20': 95300 }, acc('c'), { [bad.gaps[0].id]: true }).gaps.length, 0, "marked as fine");
});
test('missing: payments near a reading, slow ones, and accounts that cannot be checked', () => {
  // Bought on the day of the reading: before it, after it, or taken off a day before it's dated.
  const near = [['2026-12-01', -1], ['2026-12-10', -900]]; for (const first of [50000, 49100]) assert.equal(check(near, { '2026-12-10': first, '2026-12-20': 49100 }).gaps.length, 0);
  assert.equal(check([['2026-12-01', -1], ['2026-12-12', -900]], { '2026-12-10': 49100, '2026-12-20': 49100 }).gaps.length, 0, 'dated after it was taken off');
  assert.equal(check([['2026-12-01', -1], ['2026-12-06', -900]], { '2026-12-02': 50000, '2026-12-10': 50000, '2026-12-12': 49100 }).gaps.length, 0, 'slow to show');
  assert.equal(check(near, { '2026-12-10': 50000, '2026-12-27': 1 }).list[0].checks, 0, 'too soon to say'); assert.equal(check(near, { '2026-12-10': 50000, '2026-12-20': 1 }, acc('c', 'everyday', { txAt: undefined })).list[0].checks, 0, 'payments never opened');
  for (const k of ['investments', 'bonds']) assert.equal(check(near, { '2026-12-10': 5, '2026-12-20': 1 }, acc('c', k)).list.length, 0); assert.deepEqual(D.missing({ accounts: [], tx: [] }, undefined, now).gaps, []);
  // Hundreds of payments on one day must not take forever.
  const t0 = Date.now(); check([['2026-12-01', -1], ...Array.from({ length: 200 }, (_, i) => ['2026-12-10', -(137 * i + 11)])], { '2026-12-10': 50000, '2026-12-20': 3 }); assert.ok(Date.now() - t0 < 1500);
});
test('missing: the notification is for new gaps only, with no amount', () => {
  const s = empty(); s.accounts.c = acc('c'); s.tx = tx([['2026-12-01', -100], ['2026-12-05', -1000]]); s.snapshots = { '2026-12-02': { c: 100000 }, '2026-12-20': { c: 90000 } };
  assert.ok(!F.alerts(s, now).some((a) => a.id.startsWith('gap'))); s.alerts = { gap: true }; const a = F.alerts(s, now).find((x) => x.id.startsWith('gap|')); assert.ok(a); assert.doesNotMatch(a.text, /£/);
  s.snapshots = { '2026-11-02': { c: 100000 }, '2026-12-02': { c: 90000 } }; s.tx = tx([['2026-11-01', -100]]); assert.ok(!F.alerts(s, now).some((x) => x.id.startsWith('gap|')));
});
test('calendar: every kind of date, in order, and never twice', () => {
  const s = empty(); s.accounts.c = acc('c'); s.accounts.r = acc('r', 'regular', { ends: '2027-02-10' });
  for (let i = 1; i <= 4; i++) { const m = P.shiftMonth('2026-12', -i + 1); s.tx.push({ id: 'n' + i, acc: 'c', date: m + '-15', amount: -999, desc: 'STREAMBOX' }); }
  ops.addBill(s, { name: 'Rent', amount: 50000, day: 5 }); ops.saveYearly?.(s, { name: 'Domain', amount: 1200, date: '2027-01-20', key: null });
  for (const k of [2, 1, 0]) { const m = P.shiftMonth('2026-12', -k); s.tx.push({ id: 'o' + k, acc: 'c', date: m + '-07', amount: -5000, desc: 'TO SAVER' }, { id: 'i' + k, acc: 'r', date: m + '-07', amount: 5000, desc: 'FROM C' }); }
  s.trials = [{ id: 'f', name: 'Newsly', ends: '2027-01-03', amount: 399 }]; s.receipts = [{ id: 'k', name: 'Kettle', on: '2026-12-20', back: '2027-01-10' }];
  const o = { ...s, accounts: Object.values(s.accounts), tx: s.tx, transfers: B.markTransfers(s.tx, Object.values(s.accounts)), bills: P.billsOf(s, now) }, l = D.calendarOf(o, s, '2027-04-01', now), has = (d, n) => l.some((e) => e.date === d && n.test(e.name));
  assert.ok(has('2027-01-20', /Domain/), 'yearly'); assert.ok(has('2027-01-05', /Rent/) && has('2027-02-05', /Rent/), JSON.stringify(l)); assert.ok(has('2027-01-03', /Newsly trial ends/)); assert.ok(has('2027-02-10', /r finishes/)); assert.ok(has('2027-01-10', /return Kettle/));
  assert.ok(l.some((e) => e.kind === 'move' && e.date === '2027-01-07' && e.amount === 5000), 'a saver is moving money, not spending it');
  assert.deepEqual(l.map((e) => e.date), l.map((e) => e.date).sort()); const ids = l.map((e) => `${e.kind}${e.id}${e.date}`); assert.equal(new Set(ids).size, ids.length); assert.ok(l.every((e) => e.date >= now && e.date < '2027-04-01'));
});
test('calendar file: whole days, safe text, no amounts unless asked, and the same ids each time', () => {
  const list = [{ kind: 'out', id: 'b1', date: '2026-12-31', name: 'Rent; flat, 2\\1\nBEGIN:VALARM', amount: 50000, about: '' }, { kind: 'in', id: 'p', date: '2027-01-02', name: 'é'.repeat(80), amount: 100, about: 'Pay' }];
  const f = D.ics(list, {}, new Date('2027-01-01T00:00:00Z')), g = D.ics(list, { amounts: true }, new Date('2027-01-01T00:00:00Z')), ids = (x) => x.match(/UID:.*/g);
  assert.match(f, /^BEGIN:VCALENDAR\r\n[^]*END:VCALENDAR\r\n$/); assert.match(f, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/); assert.doesNotMatch(f, /£|500/); assert.match(g, /£500\.00/); assert.match(f, /Rent\\; flat\\, 2\\\\1\\nBEGIN/); assert.doesNotMatch(f, /^BEGIN:VALARM/m);
  assert.deepEqual(ids(f), ids(g)); for (const line of f.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75); assert.ok(f.replace(/\r\n /g, '').includes('é'.repeat(80)));
});
test('rates are kept from the day they change, bank and typed apart', () => {
  const s = empty(), page = (rate) => ({ bank: 'NatWest', page: { txPage: null, tiles: [{ name: 'Saver', last4: '1234', balance: 100, rate }] } });
  s.accounts.a = acc('a', 'savings'); ops.setDetails(s, { id: 'a', rate: 5 }, now); ops.setDetails(s, { id: 'a', rate: 4 }, '2027-01-05'); ops.setDetails(s, { id: 'a', rate: 4 }, '2027-01-09');
  assert.deepEqual(s.accounts.a.rates, [{ on: now, rate: 5, from: 'typed' }, { on: '2027-01-05', rate: 4, from: 'typed' }]); void page;
  s.accounts.a.rates.push({ on: 'x', rate: 4, from: 'bank' }, { on: now, rate: 400, from: 'bank' }); const t = empty(); ops.restore(t, { data: JSON.parse(JSON.stringify(s)) }); assert.equal(t.accounts.a.rates.length, 2);
});
test('changing lots at once: only the ticked ones get tags and notes, and transfers become spending', () => {
  const s = empty(); s.accounts.c = acc('c'); s.tx = tx([['2026-12-01', -100, 'CAFE'], ['2026-12-02', -200, 'CAFE'], ['2026-12-03', -300, 'J SMITH']]); const tag = ops.saveTag(s, { name: 'Trip' }).id;
  assert.equal(ops.editMany(s, { ids: ['c0', 'c2'], cat: 'Fun', moved: ['c2'], tag, note: 'With Sam' }).count, 2);
  assert.equal(s.learned[B.merchant('CAFE')], 'Fun'); assert.equal(s.tx[2].transfer, false); assert.deepEqual(s.tagged.c0, [tag]); assert.equal(s.tagged.c1, undefined); assert.equal(s.notes.c2, 'With Sam'); assert.equal(s.notes.c1, undefined);
  ops.editMany(s, { ids: ['c1'], cat: 'Transfer' }); assert.equal(s.tx[1].transfer, true); assert.throws(() => ops.editMany(s, { ids: [] }), /Tick/); assert.throws(() => ops.editMany(s, { ids: ['c1'], cat: 'constructor' }), /category/);
});
