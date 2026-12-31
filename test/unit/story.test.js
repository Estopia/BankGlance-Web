// Quick looks, the diary, and what the toolbar button shares with the side panel.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
for (const f of ['text', 'core', 'ops', 'plans', 'fun', 'watch', 'more', 'extra', 'play', 'days', 'earn', 'keep', 'work', 'why', 'shifts', 'ahead', 'past', 'tidy', 'story']) require(path.join(__dirname, `../../shared/${f}.js`));
const { BG, BGOps, BGPlans, BGStory: S } = globalThis, NOW = '2026-06-20';
let n = 0; const t = (date, amount, desc, acc = 'c') => ({ id: 't' + n++, acc, date, amount, desc });
const state = (tx, more = {}) => ({ ...BGOps.empty(), accounts: { c: { id: 'c', name: 'Current', bank: 'Nationwide', kind: 'everyday', balance: 50000, balanceAt: NOW, txAt: '2026-06-18' } }, tx, ...more });
const O = (s) => { const accounts = Object.values(s.accounts), tx = BG.settle(s); return { ...s, accounts, tx, transfers: BG.markTransfers(tx, accounts), bills: BGPlans.billsOf(s) }; };

test('a quick look at a shop, with a refund off the total but not a visit', () => {
  const s = state([t('2026-01-02', -100, 'OLD PLACE'), t('2026-04-03', -1000, 'ZORBLE'), t('2026-06-03', -3000, 'ZORBLE'), t('2026-06-05', -2000, 'ZORBLE'), t('2026-06-09', 500, 'ZORBLE REFUND')]), p = S.peek(O(s), { desc: 'ZORBLE' }, NOW);
  assert.deepEqual([p.kind, p.month, p.total, p.times, p.last, p.usual], ['shop', 4500, 5500, 3, '2026-06-05', 2000]); assert.deepEqual(p.months.map((m) => m.amount), [0, 0, 0, 1000, 0, 4500]);
  assert.equal(S.peek(O(s), { desc: 'NEVER BEEN' }, NOW), null); assert.equal(S.peek(O(s), {}, NOW), null);
});
test('a quick look at a category counts split payments, and only whole months are usual', () => {
  const s = state([t('2026-03-15', -100, 'OLD PLACE'), t('2026-04-03', -1000, 'TESCO STORES'), t('2026-05-03', -3000, 'TESCO STORES'), { ...t('2026-06-03', -5000, 'ZORBLE') }]); s.split = { [s.tx[3].id]: [{ cat: 'Groceries', amount: 2000 }, { cat: 'Fun', amount: 3000 }] };
  const p = S.peek(O(s), { cat: 'Groceries' }, NOW); assert.deepEqual([p.month, p.total, p.times, p.usual], [2000, 6000, 3, 2000]); assert.equal(S.peek(O(s), { cat: 'Holidays' }, NOW), null);
});
test('a quick look at a person shows both ways, and a payer only what they paid', () => {
  const s = state([t('2026-05-01', -2000, 'MR ALF PORTER'), t('2026-05-09', 1500, 'MR ALF PORTER'), t('2026-05-02', 90000, 'WIDGETS LTD'), t('2026-06-02', 91000, 'WIDGETS LTD')]), a = S.peek(O(s), { desc: 'MR ALF PORTER' }, NOW), b = S.peek(O(s), { desc: 'WIDGETS LTD', plus: true }, NOW);
  assert.deepEqual([a.kind, a.given, a.got, a.times], ['person', 2000, 1500, 2]); assert.deepEqual([b.kind, b.total, b.month, b.usual], ['payer', 181000, 91000, 90500]);
});
test('the diary: what you chose, bills and money in, and unread days say so', () => {
  const s = state([t('2026-06-10', -100, 'ZORBLE'), t('2026-06-12', -700, 'ZORBLE'), t('2026-06-12', -300, 'ZORBLE'), t('2026-06-12', -500, 'PLINTH'), t('2026-06-12', -4000, 'OCTOPUS ENERGY'), t('2026-06-12', 9000, 'WIDGETS LTD')], { diary: { '2026-06-11': 'Rained' } }), d = S.diary(O(s), s, NOW), at = (x) => d.find((y) => y.date === x), say = { name: (x) => BG.calm(BGPlans.payerName(x.desc)), money: BG.fmt };
  assert.equal(d[0].date, NOW); assert.equal(d.at(-1).date, '2026-06-10'); assert.equal(at('2026-06-12').bought, 1500);
  assert.equal(S.line(at('2026-06-12'), say), 'Spent £15.00 in 2 places, £10.00 of it at Zorble. £40.00 of bills went out, to Octopus Energy. £90.00 came in from Widgets Ltd.');
  assert.equal(S.line(at('2026-06-12'), { money: () => '£•••' }), 'Spent £••• in 2 places. £••• of bills went out. £••• came in.');
  assert.equal(S.line(at('2026-06-11'), say), 'Bought nothing.'); assert.equal(at('2026-06-11').note, 'Rained'); assert.equal(S.line(at('2026-06-19'), say), 'Not read yet.');
  assert.deepEqual(S.diary(O(state([])), state([]), NOW), []);
});
test('diary notes, sets of pages and the quick look switch are checked and come back from a backup', () => {
  const s = state([]), o = BGOps.ops, T = BG.today(); o.setDiary(s, { on: T, text: ' hi ' }); assert.equal(s.diary[T], 'hi'); assert.throws(() => o.setDiary(s, { on: BG.addDays(T, 1), text: 'x' })); o.setDiary(s, { on: T, text: '' }); assert.deepEqual(s.diary, {});
  assert.throws(() => o.saveSet(s, { name: 'x', pages: ['spend'] })); assert.throws(() => o.saveSet(s, { name: 'x', pages: ['spend', 'javascript:1'] })); assert.throws(() => o.saveSet(s, { name: ' ', pages: ['spend', 'plan'] }));
  const { id } = o.saveSet(s, { name: 'Monday', pages: ['spend', 'costs/things'] }); o.setPeek(s, { on: false }); o.setDiary(s, { on: T, text: 'kept' });
  const b = JSON.parse(JSON.stringify(s)); b.sets.push({ id: 'z', name: 'Bad', pages: ['../x', 'y'] }); b.diary.nope = 'x'; const r = BGOps.empty(); o.restore(r, { data: b }); assert.deepEqual([r.sets, r.diary, r.peekOff], [[{ id, name: 'Monday', pages: ['spend', 'costs/things'] }], { [T]: 'kept' }, true]);
  o.removeSet(s, { id }); assert.deepEqual(s.sets, []); o.setPeek(s, { on: true }); assert.equal('peekOff' in s, false);
});

// Three months of made-up treats, with a bill, a person, a chemist and a present that must never be used.
const life = () => { const tx = [t('2026-02-27', -100, 'OLD PLACE')]; for (const m of ['03', '04', '05', '06']) { for (let d = 1; d <= (m === '06' ? 18 : 28); d += 3) tx.push(t(`2026-${m}-${String(d).padStart(2, '0')}`, -450 - d * 10, 'GREGGS')); tx.push(t(`2026-${m}-02`, -3199, 'TESCO STORES'), t(`2026-${m}-04`, -2599, 'CINEWORLD'), t(`2026-${m}-04`, -899, 'CINEWORLD'), t(`2026-${m}-06`, -1500, 'BOOTS PHARMACY'), t(`2026-${m}-07`, -2500, 'MR ALF PORTER'), t(`2026-${m}-08`, -4000, 'OCTOPUS ENERGY'), t(`2026-${m}-09`, -3000, 'MOONPIG GIFTS'), t(`2026-${m}-10`, -2000, 'BET365'), t(`2026-${m}-11`, -5000, 'AMAZON')); } return tx; };
test('roasts: every number is in the payments shown, and nothing is about health, people, gifts, betting or bills', () => {
  const s = state(life()), o = O(s), list = S.roasts(o, NOW), all = S.fair(o); assert.ok(list.length >= 6, `${list.length} lines`); assert.equal(new Set(list.map((r) => r.id)).size, list.length);
  assert.ok(all.every((x) => /GREGGS|TESCO|CINEWORLD|AMAZON/.test(x.desc)), [...new Set(all.map((x) => x.desc))].join());
  for (const r of list) for (const parts of [r.gentle, r.brutal]) {
    assert.ok(r.list.length); assert.doesNotMatch(JSON.stringify(parts), /undefined|NaN|BOOTS|PORTER|MOONPIG|BET365|OCTOPUS|debt|broke|afford|overdrawn/i);
    const cat = (x) => BG.categorise(x, o.learned), sums = new Set([r.list, ...['Eating out', 'Groceries', 'Fun', 'Shopping'].map((c) => r.list.filter((x) => cat(x) === c)), ...['2026-04', '2026-05'].map((m) => r.list.filter((x) => x.date.startsWith(m)))].map((l) => l.reduce((k, x) => k - x.amount, 0)));
    for (const p of parts) { if (p.money != null) assert.ok(sums.has(p.money), `${r.id}: ${p.money}`); if (p.who) assert.ok(r.list.some((x) => x.desc === p.who)); if (p.date) assert.ok(r.list.some((x) => x.date === p.date)); const k = typeof p === 'string' && /(\d+) (visits|trips|payments|separate|times|prices)/.exec(p); if (k && !/90 days/.test(k[0])) assert.equal(+k[1], r.list.length, `${r.id}: ${p}`); }
  }
  assert.deepEqual(S.roasts(O(state([])), NOW), []);
});
test('a name you sorted yourself is only used when it says it is a shop', () => {
  const s = state([1, 4, 8, 12, 15].flatMap((d) => [t(`2026-06-${String(d).padStart(2, '0')}`, -500, 'PASTRY SHOP'), t(`2026-06-${String(d).padStart(2, '0')}`, -700, 'ALF PORTER')])); s.learned = { [BG.merchant('PASTRY SHOP')]: 'Eating out', [BG.merchant('ALF PORTER')]: 'Eating out' };
  assert.deepEqual([...new Set(S.fair(O(s)).map((x) => x.desc))], ['PASTRY SHOP']); assert.ok(S.roasts(O(s), NOW).length > 1);
});
test('higher or lower: the right answer is always bigger, and it gets closer as you go', () => {
  const o = O(state(life())); const gap = (streak) => { let n = 0; for (let i = 0; i < 60; i++) { const q = S.higher(o, i * 97 + 5, streak), a = q.options[q.right].value, b = q.options[1 - q.right].value; assert.ok(a > b); assert.notEqual(q.options[0].key, q.options[1].key); n += a / b; } return n / 60; };
  assert.ok(gap(0) > gap(12)); assert.deepEqual(S.higher(o, 5), S.higher(o, 5)); assert.equal(S.higher(O(state([])), 1), null);
});
test('seasons, and nothing you picked is ever replaced', () => {
  const at = (d, b) => { const x = S.season(d, b); return [x.id, x.day]; };
  assert.deepEqual(at('2026-10-31'), ['autumn', 'halloween']); assert.deepEqual(at('2026-12-25'), ['winter', 'christmas']); assert.deepEqual(at('2026-12-27'), ['winter', null]); assert.deepEqual(at('2027-01-01'), ['winter', 'hogmanay']); assert.deepEqual(at('2026-07-04', '07-04'), ['summer', 'birthday']); assert.deepEqual(at('2027-02-28', '02-29'), ['winter', 'birthday']); assert.deepEqual(at('2028-02-28', '02-29'), ['winter', null]); assert.deepEqual(at('2026-04-02'), ['spring', null]);
  assert.deepEqual(S.dress({ hat: 'crown', neck: null }, S.season('2026-12-25')), { hat: 'crown' }); assert.deepEqual(S.dress({}, S.season('2026-12-25')), { hat: 'santa' });
  const s = state([]), o = BGOps.ops; o.setBirthday(s, { day: 29, month: 2 }); assert.equal(s.birthday, '02-29'); assert.throws(() => o.setBirthday(s, { day: 31, month: 4 })); assert.throws(() => o.setBirthday(s, { day: 4 })); o.setBirthday(s, {}); assert.equal('birthday' in s, false);
});
test('quests: three from your habits, fixed once picked, and only won when the month has been read to its end', () => {
  const s = state(life()), o = O(s), ops = BGOps.ops, q = S.quests(o, s, NOW); assert.equal(q.list.length, 3); assert.equal(new Set(q.list.map((x) => x.cat || x.kind)).size, 3); assert.ok(S.questIdeas(o, '2026-06').every((x) => !x.cat || ['Eating out', 'Shopping', 'Fun'].includes(x.cat)));
  ops.startQuests(s, { month: '2026-06', list: q.fresh }, NOW); const first = JSON.stringify(s.quests); ops.startQuests(s, { month: '2026-06', list: [...q.fresh].reverse() }, NOW); assert.equal(JSON.stringify(s.quests), first, 'never picked twice');
  s.tx.push(t('2026-05-30', -9999, 'CINEWORLD')); assert.deepEqual(S.quests(O(s), s, NOW).list.map((x) => [x.id, x.target]), q.fresh.map((x) => [x.id, x.target]), 'later payments change nothing');
  const n = S.quests(O(s), s, NOW).swap[0], out = q.fresh[0].id; ops.swapQuest(s, { id: out, to: n }, NOW); assert.ok(!s.quests['2026-06'].list.some((x) => x.id === out)); assert.throws(() => ops.swapQuest(s, { id: n.id, to: q.fresh[0] }, NOW), /already/);
  // A goal to stay under is lost at once, but can't be won early. One to reach says so, and still waits for the end.
  s.quests['2026-06'].list = [{ id: 'visits|Eating out', kind: 'visits', cat: 'Eating out', usual: 9, target: 7 }, { id: 'quiet|', kind: 'quiet', cat: null, usual: 3, target: 2 }, { id: 'less|Shopping', kind: 'less', cat: 'Shopping', usual: 6000, target: 4000 }];
  const now = (d, more = {}) => { Object.assign(s.accounts.c, more); const r = S.quests(O(s), s, d); return r; }; assert.deepEqual(now(NOW).list.map((x) => x.state), ['going', 'reached', 'lost']);
  assert.deepEqual(now('2026-07-02').settle, [], 'not read to the end'); assert.deepEqual(now('2026-07-02').waiting, ['2026-06']);
  const done = now('2026-07-02', { txAt: '2026-07-01' }).settle; assert.deepEqual(done, [{ month: '2026-06', won: ['visits|Eating out', 'quiet|'] }]); ops.endQuests(s, done[0], '2026-07-02'); assert.equal(S.points(s), 2); assert.deepEqual(S.quests(O(s), s, '2026-07-02').settle, []);
  assert.ok(globalThis.BGKeep.outfits(O(s), s, '2026-07-02').fresh.includes('bandana')); const fountain = () => globalThis.BGDays.town(O(s), s, '2026-07-02').fresh.filter((b) => b.kind === 'fountain').length; assert.equal(fountain(), 0); s.quests['2026-06'].won = s.quests['2026-06'].list.map((x) => x.id); assert.equal(fountain(), 1);
  const b = JSON.parse(JSON.stringify(s)); b.quests['2026-13'] = b.quests['2026-06']; b.quests['2026-01'] = { list: [] }; b.birthday = '13-45'; b.higher = 'x'; const r = BGOps.empty(); ops.restore(r, { data: b }); assert.deepEqual([r.quests, 'birthday' in r, 'higher' in r], [s.quests, false, false]);
  assert.deepEqual(S.quests(O(state([])), state([]), NOW).list, []);
});
