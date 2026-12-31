const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../../shared/core.js'), P = require('../../shared/plans.js'), F = require('../../shared/fun.js');
const now = '2026-12-27';
let n = 0;
const t = (date, amount, desc, acc = 'c') => ({ id: 'g' + ++n, acc, date, amount, desc });
const cur = { id: 'c', bank: 'Nationwide', name: 'FlexOne', kind: 'everyday', balance: 100000, balanceAt: now };
const O = (tx, more = {}) => ({ accounts: [cur], tx, transfers: B.markTransfers(tx, [cur]), bills: [], orders: [], learned: {}, incomes: [], settings: { payday: 1, weekendsEarly: false, buffer: 0 }, ...more });
test('the calendar knows unread days from quiet ones', () => {
  const d = F.calendar(O([t('2026-12-01', -100, 'GREGGS'), t('2026-12-03', -900, 'TESCO'), t('2026-12-03', -200, 'GREGGS'), t('2026-12-05', 5000, 'REFUND TESCO')]), 2026, now), at = (x) => d.find((y) => y.date === x);
  assert.equal(d.length, 365); assert.equal(F.calendar(O([]), 2028, now).length, 366);
  assert.deepEqual([at('2026-11-30').read, at('2026-12-02').read, at('2026-12-27').read, at('2026-12-28').read], [false, true, true, false]);
  assert.deepEqual([at('2026-12-03').spent, at('2026-12-03').list.length, at('2026-12-05').spent], [1100, 2, 0]); assert.ok(at('2026-12-03').level > at('2026-12-01').level); assert.equal(at('2026-12-02').level, 0);
});
test('bills never break a no-spend run, and unread days never make one', () => {
  const o = O([t('2026-12-01', -100, 'GREGGS'), t('2026-12-04', -5000, 'OCTOPUS ENERGY'), t('2026-12-05', -999, 'NETFLIX'), t('2026-12-06', -700, 'MY LANDLORD'), t('2026-12-08', -100, 'GREGGS')], { bills: [{ id: 'b', name: 'My Landlord', amount: 700, day: 6 }] });
  assert.deepEqual(F.quiet(F.calendar(o, 2026, '2026-12-10'), '2026-12-10'), { best: { from: '2026-12-02', to: '2026-12-07', days: 6 }, now: { from: '2026-12-09', to: '2026-12-09', days: 1 } });
  assert.deepEqual(F.quiet(F.calendar(O([]), 2026, now), now), { best: null, now: null });
});
test('shops add up, with refunds taken off', () => {
  const [a, b] = F.shops(O([t('2026-11-02', -2000, 'TESCO STORES 1'), t('2026-12-02', -1000, 'TESCO STORES 2'), t('2026-12-04', 500, 'REFUND TESCO STORES 9'), t('2026-12-05', -300, 'GREGGS'), t('2026-12-06', 90000, 'TESCO STORES WAGES')]), null, now);
  assert.deepEqual([a.total, a.times, a.average, a.last, a.back, a.months.at(-1).spent, a.months.at(-2).spent, a.months.length], [2500, 2, 1500, '2026-12-02', 500, 500, 2000, 12]); assert.equal(b.total, 300);
  assert.equal(P.nameKey('Direct Debit / Standing order H3G'), P.nameKey('H3G')); assert.equal(P.nameKey('ZZ123456C ACORN PAY 12ZZ123456C00001'), P.nameKey(P.payerName('ZZ123456C ACORN PAY 12ZZ123456C00001')));
  assert.deepEqual(F.shops(O([t('2026-11-02', -200, 'TESCO STORES 1'), t('2026-12-02', -100, 'TESCO EXPRESS')], { names: { 'tesco stores': 'Tesco', 'tesco express': 'tesco' } }), null, now).map((x) => x.total), [300]);
  assert.equal(F.shops(O([t('2025-11-02', -2000, 'TESCO')]), '2026-01-01', now).length, 0);
});
test('wrapped leaves out what it cannot back up', () => {
  assert.equal(F.wrapped(O([]), 2026, now), null);
  const w = F.wrapped(O([t('2026-12-10', -500, 'GREGGS'), t('2026-12-11', -800, 'TESCO')]), 2026, now);
  assert.deepEqual([w.food, w.best, w.earned, w.shop.desc, w.streak.days, w.months], [null, null, null, 'TESCO', 15, ['2026-12']]);
  const x = F.wrapped(O([...['01', '05', '09'].map((d) => t(`2026-10-${d}`, -400, 'GREGGS')), t('2026-10-02', 200000, 'ACME WAGES'), t('2026-11-02', 200000, 'ACME WAGES'), t('2026-11-03', -90000, 'IKEA'), t('2026-11-04', -99000, 'RENT'), t('2026-12-02', 2500, 'PREMIUM BOND PRIZE'), t('2026-12-03', 300, 'INTEREST'), t('2025-01-01', -999999, 'IKEA')]), 2026, now);
  assert.deepEqual([x.food.times, x.shop.desc, x.day.date, x.day.bought, x.best.month, x.earned], [3, 'IKEA', '2026-11-03', 90000, '2026-10', { interest: 300, prizes: 2500, wins: 1 }]);
});
test('can I afford it, checked by hand', () => {
  // £1,000 now, £10 a day, £500 in each month on the 1st.
  const pay = ['10', '11', '12'].map((m) => t(`2026-${m}-01`, 50000, 'BRIGHT STUDIO')), o = O(pay, { incomes: [{ id: 'i', key: P.payer('BRIGHT STUDIO'), name: 'Bright Studio', acc: 'c' }] }), days = P.forecast({ ...o, now }, { days: 119, daily: 1000 }).points, go = (p, buffer) => F.afford(days, p, buffer);
  // Lowest is £960 on 31 Dec, the day before pay.
  assert.deepEqual(go(96000), { answer: 'yes', on: null, lowest: { date: '2026-12-31', total: 0 }, short: 0 });
  assert.deepEqual([go(96001).answer, go(96001).on], ['wait', '2027-01-01']); assert.equal(go(96000, 1).answer, 'wait');
  const no = go(9000000); assert.equal(no.answer, 'no'); assert.ok(no.short > 0);
});
test('challenges are won, lost, or wait for the bank to be read', () => {
  const tx = [t('2026-12-01', -100, 'GREGGS'), t('2026-12-04', -5000, 'OCTOPUS ENERGY'), t('2026-12-08', -300, 'GREGGS'), t('2026-12-09', -20000, 'TRANSFER TO SAVINGS'), t('2026-12-10', 5000, 'TRANSFER FROM SAVINGS')], o = O(tx), run = (c, at = '2026-12-10', oo = o) => F.challenge(oo, { id: 'x', from: '2026-12-01', to: '2026-12-31', ...c }, F.allDays(oo, at), at);
  let c = run({ type: 'quiet', target: 20 }); assert.deepEqual([c.have, c.left, c.state], [7, 22, 'going']); assert.equal(run({ type: 'quiet', target: 7 }).state, 'won'); assert.equal(run({ type: 'quiet', target: 30 }).state, 'lost', '7 so far and 22 left');
  assert.deepEqual([run({ type: 'less', cat: 'Eating out', target: 399 }).state, run({ type: 'less', cat: 'Eating out', target: 400 }).state], ['lost', 'going']);
  c = run({ type: 'save', target: 15000 }); assert.deepEqual([c.have, c.state], [15000, 'won']); assert.equal(run({ type: 'save', target: 15001 }).state, 'going');
  // Over, but the bank was last read before the end.
  const old = { ...o, accounts: [{ ...cur, balanceAt: '2026-12-20' }] };
  assert.equal(run({ type: 'less', cat: 'Eating out', target: 400 }, '2027-01-02', old).state, 'waiting'); assert.equal(run({ type: 'less', cat: 'Eating out', target: 400 }, '2027-01-02', { ...o, accounts: [{ ...cur, balanceAt: '2027-01-01' }] }).state, 'won');
});
test('questions to guess, and a fair score', () => {
  // Every Wednesday back from 23 December 2026, plus one lot of clothes, which isn't often enough to ask about.
  const o = O([...Array.from({ length: 6 }, (_, i) => t(B.addDays('2026-12-23', -7 * i), -1500 - i, 'TESCO')), t('2026-12-10', -4000, 'PRIMARK')]), r = F.guessRounds(o, [], now);
  // 27 December 2026 is a Sunday, so that week isn't over, and the week of 16 November was only read from the Wednesday.
  assert.deepEqual(r.map((x) => x.week), ['2026-12-14', '2026-12-07', '2026-11-30', '2026-11-23']); assert.deepEqual(r[0], { week: '2026-12-14', cat: 'Groceries', to: '2026-12-20' });
  assert.equal(F.guessRounds(o, [], '2026-12-28')[0].week, '2026-12-21', 'over, and read to the end'); assert.equal(F.guessRounds({ ...o, accounts: [{ ...cur, balanceAt: '2026-12-26' }] }, [], '2026-12-28')[0].week, '2026-12-14', 'the Sunday was not read'); assert.deepEqual(F.guessRounds(O([]), [], now), []);
  const mine = [{ week: '2026-12-14', cat: 'Groceries', guess: 1501 }, { week: '2026-11-30', cat: 'Groceries', guess: 0 }];
  assert.deepEqual(F.guessRounds(o, mine, now).map((x) => x.week), ['2026-12-07', '2026-11-23'], 'never the same one twice');
  assert.deepEqual(F.guessResults(o, mine).map((x) => [x.week, x.actual, x.score]), [['2026-11-30', 1503, 0], ['2026-12-14', 1501, 100]]); assert.deepEqual([F.score(3000, 1500), F.score(1200, 1500), F.score(100, 0)], [0, 80, 90]);
});
test('Premium Bonds against the average, by hand', () => {
  const a = [{ id: 'b', kind: 'bonds', balance: 1200000 }], r = F.bondsLuck({ accounts: a, tx: [t('2026-12-03', 2500, 'PREMIUM BOND PRIZE'), t('2026-08-03', 2500, 'PREMIUM BOND PRIZE')] }, { since: '2026-08-10', prizes: [{ id: 'p', date: '2026-11-03', amount: 5000 }], rate: 4 }, now);
  // Bought in August, so in from October: three draws at 4.35% of £12,000.
  assert.deepEqual([r.first, r.draws, r.expected, r.got, r.won.length, r.savings], ['2026-10', 3, 13050, 7500, 2, 12000]); assert.ok(Math.abs(r.none - (1 - 1 / 21000) ** 36000) < 1e-9);
  assert.equal(F.bondsLuck({ accounts: a, tx: [] }, {}, now).draws, 0); assert.equal(F.bondsLuck({ accounts: a, tx: [] }, { since: '2026-12-01' }, now).draws, 0);
});
test('alerts: only what is switched on, once each, and no amounts unless allowed', () => {
  const { ops, empty } = require('../../shared/ops.js'), s = empty();
  s.accounts = { c: { ...cur, balanceAt: '2026-12-10' } }; s.tx = [...['09', '10', '11'].map((m) => t(`2026-${m}-20`, -999, 'SPOTIFY')), t('2026-12-20', -1299, 'SPOTIFY')];
  assert.deepEqual(F.alerts(s, now), []);
  for (const kind of ['price', 'stale', 'backup']) ops.setAlerts(s, { kind, on: true });
  let a = F.alerts(s, now); assert.deepEqual(a.map((x) => x.id.split('|')[0]), ['price', 'stale', 'backup']); assert.doesNotMatch(JSON.stringify(a), /£|SPOTIFY/);
  ops.setAlerts(s, { kind: 'amounts', on: true }); assert.match(F.alerts(s, now)[0].text, /SPOTIFY was £9\.99 and is now £12\.99/);
  ops.told(s, { ids: a.map((x) => x.id) }, now); assert.deepEqual(F.alerts(s, now), []); ops.setAlerts(s, { kind: 'nonsense', on: true }); assert.equal(s.alerts.nonsense, undefined);
  // Pay that's late.
  const p = empty(); p.accounts = { c: cur }; p.tx = ['09', '10', '11'].map((m) => t(`2026-${m}-10`, 50000, 'BRIGHT STUDIO')); ops.acceptIncome(p, { key: P.payer('BRIGHT STUDIO'), name: 'Bright Studio', acc: 'c' }); ops.setAlerts(p, { kind: 'late', on: true }); assert.equal(F.alerts(p, now)[0].title, "Pay hasn't shown up");
});
test('one guess for each question, and bad challenges are refused', () => {
  const { ops, empty } = require('../../shared/ops.js'), s = empty();
  ops.saveGuess(s, { week: '2026-12-14', cat: 'Fun', guess: 100 }); ops.saveGuess(s, { week: '2026-12-14', cat: 'Fun', guess: 200 }); ops.saveGuess(s, { week: '2026-12-14', cat: 'Travel', guess: 300 }); assert.deepEqual(s.guesses.map((g) => g.guess), [100, 300]);
  assert.throws(() => ops.addChallenge(s, { type: 'quiet', target: 0, from: '2026-12-01', to: '2026-12-31' }), /Check/); assert.throws(() => ops.addChallenge(s, { type: 'save', target: 5, from: '2026-12-31', to: '2026-12-01' }), /Check/);
});
test('what you gave someone and what they gave you, however the bank writes it', () => {
  const tx = [t('2026-01-05', -2000, 'PAUL BROWNLEE LUNCH'), t('2026-03-05', -3000, 'BILL PAYMENT VIA FASTER PAYMENT TO MR PAUL BROWNLEE REFERENCE RENT, MANDATE NO 4'), t('2026-04-05', 1250, 'FASTER PAYMENTS RECEIPT REF.PIZZA FROM PAUL BROWNLEE'), t('2026-05-05', -100, 'P BROWNLEE'), t('2026-05-06', -700, 'PAUL SMITHSON'), t('2026-05-07', -900, 'GREGGS'), t('2026-05-08', 90000, 'ACME LTD WAGES'), t('2026-05-09', -500, 'HOME BARGAINS'), t('2026-05-10', 800, 'HARLOW FRASER REFUND'), t('2026-05-11', 800, 'JOHN BRUCE LTD')], o = O(tx), all = F.people(o, null, now), p = all.find((x) => x.key === 'paul brownlee');
  assert.deepEqual([p.given, p.got, p.left, p.list.length, p.sure], [5000, 1250, 3750, 3, true]);
  assert.deepEqual(all.filter((x) => x.sure).map((x) => x.key).sort(), ['p brownlee', 'paul brownlee']); assert.equal(all.find((x) => x.key === 'paul smithson').maybe, true); assert.ok(!all.some((x) => x.maybe && /greggs|acme/.test(x.key)));
  assert.deepEqual(F.sameAs(p, all).map((x) => x.key), ['p brownlee']); assert.deepEqual(F.sameAs(all.find((x) => x.key === 'paul smithson'), all), []);
  const joined = F.people({ ...o, names: { [P.nameKey('P BROWNLEE')]: 'Paul Brownlee' } }, null, now).find((x) => x.key === 'paul brownlee'); assert.deepEqual([joined.given, joined.got, joined.list.length], [5100, 1250, 4]);
  assert.equal(F.people(o, '2026-04-01', now).find((x) => x.key === 'paul brownlee').given, 0);
  // Every payment lands with exactly one person or place, and nothing is lost or counted twice.
  assert.equal(all.reduce((k, x) => k + x.got - x.given, 0), tx.reduce((k, x) => k + x.amount, 0));
});
test('moves between your own accounts are kept apart from a person, never hidden', () => {
  const sav = { ...cur, id: 's', name: 'Saver', kind: 'savings', bank: 'Santander' }, tx = [t('2026-12-01', -5000, 'A SMITHERS'), t('2026-12-01', 5000, 'A SMITHERS', 's')], o = { ...O(tx), accounts: [cur, sav], transfers: B.markTransfers(tx, [cur, sav]) }, x = F.people(o, null, now)[0];
  assert.deepEqual([x.given, x.got, x.aside.length, x.sure], [0, 0, 2, false]);
});
test('restoring keeps good challenges, guesses and prizes and drops damaged ones', () => {
  const { ops, empty } = require('../../shared/ops.js'), s = empty(), good = { id: 'a', type: 'quiet', target: 3, from: '2026-12-01', to: '2026-12-31' };
  ops.restore(s, { data: { ...empty(), challenges: [good, null, { id: 'b', type: 'odd' }], guesses: 'x', prizes: [{ id: 'p', date: '2026-12-03', amount: 2500 }, { id: 'q', date: 'soon', amount: 1 }], bonds: { since: 'x', rate: 4 }, alerts: 7 } });
  assert.deepEqual([s.challenges, s.guesses, s.prizes.length, s.bonds, s.alerts], [[good], [], 1, { since: null, rate: 4 }, undefined]);
});
test('modules switch off and on, and survive a backup', () => {
  const { ops, empty } = require('../../shared/ops.js'), s = empty();
  ops.setModule(s, { id: 'shops', on: false }); ops.setModule(s, { id: '__proto__', on: false }); ops.setModule(s, { id: 'fun', on: true }); assert.deepEqual(s.off, { shops: true });
  ops.restore(s, { data: { ...empty(), off: { fun: true, Bad: true, year: 'x' } } }); assert.deepEqual(s.off, { fun: true });
  ops.setModule(s, { id: 'fun', on: true }); assert.deepEqual(s.off, {});
});
test('anything can be merged with anything, and counts as one everywhere', () => {
  const { ops, empty } = require('../../shared/ops.js'), s = empty(), w = [];
  for (const [i, m] of ['08', '09', '10', '11', '12'].entries()) w.push(t(`2026-${m}-24`, 90000 + i, m === '10' ? 'HEAD OFFICE STORES PAYROLL' : 'H&M RETAIL LTD WAGES'));
  const tx = [...w, t('2026-12-02', -1000, 'H&M 1234 DUNDEE'), t('2026-12-04', -500, 'H & M BARGAINS'), t('2026-12-05', -700, 'MR PAUL SMITH'), t('2026-12-06', 200, 'REFUND H&M 1234 DUNDEE')], o = () => O(tx, { names: s.names });
  const all = F.mergeable(o()), every = new Set(tx.map((x) => P.nameKey(x.desc))); assert.deepEqual(new Set(all.flatMap((x) => x.keys)), every, 'every name can be picked, shops and employers too');
  const list = F.mergeable(o(), true), keys = list.flatMap((x) => x.keys); assert.equal(new Set(keys).size, keys.length, 'nothing is listed twice'); assert.ok(list.some((x) => /PAUL SMITH/.test(x.desc)));
  s.charts = [{ of: list.filter((x) => x.out && !x.in).map((x) => ({ type: 'shop', key: x.id })) }]; const before = JSON.stringify(s.charts);
  ops.merge(s, { keys: all.filter((x) => !/SMITH/.test(x.desc)).flatMap((x) => x.keys), was: list.filter((x) => !/SMITH/.test(x.desc)).map((x) => x.id), name: 'H&M' });
  assert.deepEqual(F.shops(o(), null, now).map((x) => [x.key, x.total]), [['yours: h&m', 1300], ['mr paul smith', 700]]); assert.equal(s.charts[0].of.filter((x) => x.key === 'yours: h&m').length, 1); assert.notEqual(JSON.stringify(s.charts), before);
  assert.equal(F.people(o(), null, now).filter((x) => x.key === 'h m').length, 1); assert.equal(F.people(o(), null, now).find((x) => x.key === 'h m').list.length, 8);
  // Wages under two names are one income, whichever was saved first, and one again if both were.
  const g = P.incomeGuesses([], tx, [cur], {}, {}, now, s.names); assert.deepEqual(g.map((x) => x.times), [5]);
  const both = [...new Set(w.map((x) => P.payer(x.desc)))].map((key, i) => ({ id: 'n' + i, key, name: w.find((x) => P.payer(x.desc) === key).desc })); assert.equal(both.length, 2);
  assert.deepEqual(P.readyIncomes(both, tx, [cur], {}, now, s.names).map((x) => x.paid.length), [5]); assert.deepEqual(P.readyIncomes(both, tx, [cur], {}, now).map((x) => x.paid.length), [4, 1]); assert.equal(P.incomeGuesses(both.slice(0, 1), tx, [cur], {}, {}, now, s.names).length, 0);
  ops.merge(s, { keys: Object.keys(s.names), name: '' }); assert.deepEqual(s.names, {}); assert.throws(() => ops.merge(s, { keys: [], name: 'x' }), /Pick something/);
});
test('who has paid you, and how much', () => {
  const o = O([t('2026-04-01', 7000, 'ACORN COUNCIL-PAYAB'), t('2026-12-01', 7500, 'ACORN COUNCIL-PAYAB'), t('2026-12-08', 7500, 'ACORN COUNCIL-PAYAB'), t('2026-12-09', -900, 'TESCO STORES'), t('2026-12-10', 900, 'REFUND TESCO STORES'), t('2026-12-11', 1500, 'MR PAUL SMITH')]);
  assert.deepEqual(F.payers(o).map((p) => [p.key, p.total, p.paid.length, p.paid[0].date]), [['acorn council', 22000, 3, '2026-12-08'], ['paul smith', 1500, 1, '2026-12-11']], 'refunds are not pay');
});
