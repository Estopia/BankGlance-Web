const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['text', 'core', 'plans', 'fun', 'watch', 'more', 'extra', 'play', 'days', 'earn', 'keep']) require(`../../shared/${f}.js`);
const B = require('../../shared/core.js'), { ops, empty } = require('../../shared/ops.js'), P = require('../../shared/plans.js'), F = require('../../shared/fun.js'), W = require('../../shared/watch.js'), M = require('../../shared/more.js');
const E = require('../../shared/extra.js'), Y = require('../../shared/play.js'), { ask, period } = require('../../shared/ask.js');
const now = '2026-12-28', clone = (x) => JSON.parse(JSON.stringify(x)), acc = (id, kind, more = {}) => ({ id, name: id, bank: 'Bank ' + id, kind, balance: 100000, balanceAt: now, txAt: now, ...more });
const make = (rows, accounts = [acc('c', 'everyday'), acc('v', 'savings')]) => { const s = empty(); for (const a of accounts) s.accounts[a.id] = a; s.tx = rows.map(([date, amount, desc, a = 'c'], i) => ({ id: 't' + i, acc: a, date, amount, desc })); return s; };
const I = (s) => { const accounts = Object.values(s.accounts), tx = B.settle(s); return { ...s, accounts, tx, transfers: B.markTransfers(tx, accounts), bills: P.billsOf(s, now) }; }, days = (o) => M.streak(o, now).days;
// Two and a half months, with something bought most days.
const rows = []; for (let d = '2026-10-01', i = 0; d <= now; d = B.addDays(d, 1), i++) { if (i % 3 < 2) rows.push([d, -(400 + (i % 7) * 100), ['GREGGS', 'TESCO STORES', 'BOOTS'][(i + Math.floor(i / 3)) % 3]]); if (d.endsWith('-25')) rows.push([d, 200000, 'ACME WAGES']); }
rows.push(['2026-10-10', -20000, 'Transfer to savings'], ['2026-10-10', 20000, 'Transfer from current', 'v'], ['2026-11-10', -30000, 'Transfer to savings'], ['2026-11-10', 30000, 'Transfer from current', 'v'], ['2026-12-05', -2099, 'NEW PLACE'], ['2026-12-06', 1500, 'J BLOGGS']);
const S = make(rows), o = I(S), plain = (r) => r.say.map((x) => (typeof x === 'string' ? x : x.money != null ? B.fmt(x.money) : x.date || x.who || x.cat)).join('');
const total = (desc, from, to) => -o.tx.filter((t) => t.desc === desc && t.amount < 0 && t.date >= from && t.date <= to).reduce((n, t) => n + t.amount, 0), Q = (q, more) => ask(q, o, more, now);

test('questions: amounts, dates, counts and who', () => {
  assert.equal(plain(Q('How much at Greggs in October?')), `${B.fmt(total('GREGGS', '2026-10-01', '2026-10-31'))} went out to GREGGS in October 2026, over ${o.tx.filter((t) => t.desc === 'GREGGS' && t.date < '2026-11-01').length} payments.`);
  assert.equal(plain(Q('how much did I spend at boots last month')).startsWith(B.fmt(total('BOOTS', '2026-11-01', '2026-11-30'))), true); assert.match(plain(Q('how much on groceries this month')), new RegExp(`^${B.fmt(total('TESCO STORES', '2026-12-01', now)).replace('.', '\\.')} went out on Groceries this month`));
  assert.match(plain(Q('how many times did i go to Greggs in November')), new RegExp(`^${o.tx.filter((t) => t.desc === 'GREGGS' && t.date.startsWith('2026-11')).length} times in November 2026`)); assert.match(plain(Q('when did I last go to new place')), /^The last time was 2026-12-05, 23 days ago, for £20\.99/); assert.match(plain(Q("what's my biggest payment in december")), /£20\.99 to NEW PLACE/);
  assert.match(plain(Q('how much did j bloggs give me')), /^£15\.00 came in from J BLOGGS/); assert.match(plain(Q('how much did I earn in october')), /^£2,000\.00 came in in October/); assert.match(plain(Q('how much did I save in November')), /put £300\.00 away in November/); assert.match(plain(Q('where did I spend the most last month')), /(GREGGS|TESCO|BOOTS).* got the most last month/);
  assert.match(plain(Q('how much do I have in savings')), /^£1,000\.00 in savings|^£1,000\.00 in v/); assert.match(plain(Q('how much do i have')), /^£2,000\.00 in everything/); assert.match(plain(Q('when is payday')), /^Payday is 20/); assert.match(plain(Q('how much can I spend', { safe: { left: 5000, perDay: 500, until: '2027-01-07' } })), /^£5\.00 a day/);
  assert.match(plain(Q('average spent at greggs per month')), /a month to GREGGS, over 2 whole months/); assert.match(plain(Q('how much at Narnia')), /Nothing has been read for "narnia"/); assert.match(plain(Q('how much at greggs in 2020')), /Nothing has been read from then/);
  for (const q of ['greggs', 'tesco october', '', 'how', 'what is the meaning of life']) { const r = Q(q); assert.ok(r === null || /Nothing/.test(plain(r)), q); }
});
test('questions: working out the dates', () => {
  const t = (q) => { const p = period(q, now); return [p.from, p.to]; };
  assert.deepEqual(t('in october'), ['2026-10-01', '2026-10-31']); assert.deepEqual(t('last october'), ['2026-10-01', '2026-10-31']); assert.deepEqual(period('in march', '2026-02-10').from, '2025-03-01'); assert.deepEqual(t('since march 2025'), ['2025-03-01', now]); assert.deepEqual(t('last week'), ['2026-12-21', '2026-12-27']); assert.deepEqual(t('in the last 7 days'), ['2026-12-22', now]); assert.deepEqual(t('last three months'), ['2026-09-29', now]); assert.deepEqual(t('last year'), ['2025-01-01', '2025-12-31']); assert.deepEqual(t('in 2025'), ['2025-01-01', '2025-12-31']);
  assert.equal(period('how much did may pay me', now).from, null); assert.equal(period('last time at greggs', now).from, null);
});
test('records: only whole periods count, and beating one is news', () => {
  const r = Y.records(o, days(o), now), get = (k) => r.find((x) => x.key === k); assert.equal(get('saved').value, 30000); assert.equal(get('saved').was, 20000); assert.equal(get('saved').fresh, false); assert.ok(get('week').value > 0); assert.equal(get('streak').value, 1);
  const quiet = make(rows.filter(([d]) => d < '2026-12-21' || d > '2026-12-27')), p = I(quiet), x = Y.records(p, days(p), now).find((y) => y.key === 'week'); assert.deepEqual([x.value, x.from, x.fresh], [0, '2026-12-21', true]);
  quiet.alerts = { record: true }; const a = F.alerts(quiet, now); assert.ok(a.some((y) => y.id === 'record|week|2026-12-27')); assert.ok(a.every((y) => !/£/.test(y.text))); assert.deepEqual(Y.records(I(make([])), [], now), []);
});
test('bingo: the same card all month, squares done on the right day', () => {
  const a = Y.bingo(o, days(o), '2026-12', now), b = Y.bingo(o, days(o), '2026-12', '2026-12-10'); assert.equal(a.squares.length, 9); assert.deepEqual(a.squares.map((x) => x.id), b.squares.map((x) => x.id)); assert.notDeepEqual(a.squares.map((x) => x.id), Y.bingo(o, days(o), '2026-11', now).squares.map((x) => x.id));
  const all = {}; for (let m = 1; m <= 12; m++) for (const y of ['2025', '2026']) for (const x of Y.bingo(o, days(o), `${y}-${String(m).padStart(2, '0')}`, now).squares) all[x.id] = 1; assert.ok(Object.keys(all).length >= 14);
  for (const m of ['2026-10', '2026-11', '2026-12']) for (const x of Y.bingo(o, days(o), m, now).squares) if (x.on) assert.ok(x.on.startsWith(m) && x.on <= now, x.id); assert.equal(Y.bingo(I(make([])), [], '2026-12', now).done, 0);
});
test('pet: sulks when over budget, cheers up when saving, sleeps when unread', () => {
  const none = Y.pet(I(make([])), {}, now); assert.ok(['unsure', 'happy'].includes(none.mood)); const bad = Y.pet(o, { budgets: { Groceries: 1, 'Eating out': 1, Health: 1 }, safe: -5 }, now); assert.equal(bad.mood, 'sulking'); assert.ok(bad.why.some((w) => w.text.some((x) => x.cat === 'Groceries')));
  const saved = make([...rows, ['2026-12-20', -1000, 'Transfer to savings'], ['2026-12-20', 1000, 'Transfer from current', 'v']]); assert.ok(['happy', 'delighted'].includes(Y.pet(I(saved), { budgets: { Groceries: 9999999 }, run: { days: 3 } }, now).mood)); assert.equal(Y.pet(o, { last: '2026-12-01' }, now).mood, 'asleep');
});
test('quiz: five fair questions, and none without enough payments', () => {
  for (let i = 0; i < 40; i++) { const q = Y.quiz(o, i, now); assert.equal(q.length, 5); for (const x of q) { assert.ok(x.options.length >= 2 && x.options[x.right]); assert.equal(new Set(x.options.map((y) => JSON.stringify(y))).size, x.options.length, x.kind); if (x.kind === 'times') { const n = +x.options[x.right][0]; assert.equal(n, o.tx.filter((t) => t.desc === x.q[1].who && t.date.startsWith('2026-11')).length); } } }
  assert.deepEqual(Y.quiz(o, 7, now), Y.quiz(o, 7, now)); assert.deepEqual(Y.quiz(I(make([])), 1, now), []);
});
test('receipts, trip budgets and the report', () => {
  const s = make(rows); const { id } = ops.saveReceipt(s, { name: 'Headphones', tx: 't0', on: '2026-12-01', back: '2026-12-30', cover: '2027-12-01', photo: true }); ops.saveReceipt(s, { name: 'Kettle', on: '2025-01-05', cover: '2027-01-05', amount: 2500 });
  let l = E.receiptList(s.receipts, s.tx, now); assert.deepEqual(l.map((r) => [r.name, r.warn, r.next]), [['Headphones', 'back', 2], ['Kettle', 'cover', 8]]); s.alerts = { receipt: true }; assert.deepEqual(F.alerts(s, now).map((a) => a.id), [`receipt|${id}|back|2026-12-30`, `receipt|${l[1].id}|cover|2027-01-05`]);
  ops.deleteTx(s, { id: 't0' }); assert.equal(s.receipts[0].tx, null); assert.throws(() => ops.saveReceipt(s, { name: 'x', on: now, back: '2026-01-01' }));
  const tag = ops.saveTag(s, { name: 'Trip', from: '2026-12-27', to: '2026-12-30', budget: 10000 }).id, r = { total: 4000, days: [{ date: '2026-11-01', spent: 2000 }, { date: '2026-12-27', spent: 1500 }, { date: now, spent: 500 }] }, T = (d) => E.tripBudget(s.tags[0], r, d);
  assert.deepEqual([T(now).left, T(now).togo, T(now).perDay, T(now).leftToday, T(now).before], [6000, 3, 2166, 1666, 2000]); assert.equal(T('2026-12-01').perDay, 1500); assert.equal(T('2027-01-02').state, 'over');
  ops.saveTag(s, { id: tag, name: 'Trip 2', from: '2026-12-27', to: '2026-12-31' }); assert.equal(s.tags[0].budget, 10000); ops.saveTag(s, { id: tag, name: 'Trip 2', from: '2026-12-27', to: '2026-12-31', budget: null }); assert.equal(s.tags[0].budget, undefined);
  const x = E.report(o, '2026-11', { budgets: { Groceries: 5000 } }, now); assert.equal(x.in, 200000); assert.equal(x.kept, x.in - x.out); assert.equal(x.cats.reduce((n, c) => n + c.spent, 0), x.out); assert.equal(x.saved, 30000); assert.equal(x.going, false); assert.equal(E.report(o, '2026-12', {}, now).going, true);
  ops.setPet(s, { name: 'Bob', kind: 'dog' }); ops.setPet(s, { kind: 'dragon' }); assert.deepEqual(s.pet, { name: 'Bob', kind: 'dog' }); ops.saveQuiz(s, { right: 3 }); ops.saveQuiz(s, { right: 9 }); const u = empty(); ops.restore(u, { data: clone({ ...s, photos: { a: 1 } }) }); assert.deepEqual([u.pet, u.quiz, u.receipts.length, u.photos], [s.pet, { played: 1, best: 3, right: 3 }, 2, undefined]);
});
