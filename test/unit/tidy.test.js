const test = require('node:test'), assert = require('node:assert/strict'), { execFileSync } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
for (const f of ['text', 'core', 'ops', 'plans', 'fun', 'watch', 'more', 'extra', 'play', 'days', 'earn', 'keep', 'work', 'why', 'shifts', 'ahead', 'past']) require(`../../shared/${f}.js`);
const B = require('../../shared/core.js'), P = require('../../shared/plans.js'), T = require('../../shared/tidy.js'), E = require('../../shared/earn.js'), Days = require('../../shared/days.js'), { ops, empty } = require('../../shared/ops.js'), now = B.today(), D = (n) => B.addDays(now, -n);
const acc = (id, kind = 'everyday', more = {}) => ({ id, name: id, bank: 'Santander', kind, balance: 100000, balanceAt: now, txAt: now, ...more });
const make = (rows = [], ...accs) => { const s = empty(); for (const a of [acc('c'), ...accs]) s.accounts[a.id] = a; s.tx = rows.map(([date, amount, desc, a = 'c'], i) => ({ id: 't' + i, acc: a, date, amount, desc })); return s; };
const I = (s) => { const accounts = Object.values(s.accounts), tx = B.settle(s); return { ...s, accounts, tx, transfers: B.markTransfers(tx, accounts), bills: P.billsOf(s) }; };

test('tidy up: only guesses, places that could not be guessed first, and one answer covers a place', () => {
  const s = make([[D(1), -500, 'ZORBLE 12'], [D(9), -700, 'ZORBLE 14'], [D(2), -9900, 'TESCO STORES'], [D(3), -100, 'QUIBBLY'], [D(4), -400, 'RULED PLACE'], [D(5), 5000, 'ACME WAGES']]);
  ops.addRule(s, { text: 'ruled place', cat: 'Fun' }); const l = () => T.tidyList(I(s), s);
  assert.deepEqual(l().list.map((x) => [x.key, x.times, x.lost]), [[B.merchant('ZORBLE 12'), 2, true], ['quibbly', 1, true], [B.merchant('TESCO STORES'), 1, false]]); assert.equal(l().sure, 1); assert.equal(l().all, 5);
  ops.tidyCat(s, { id: 't0', cat: 'Shopping', one: true }); assert.deepEqual(l().list.find((x) => /zorble/.test(x.key)).list.map((t) => t.id), ['t1'], 'just that one'); assert.equal(B.categorise(s.tx[1], s.learned), 'Other');
  ops.tidyCat(s, { id: 't1', cat: 'Fun' }); assert.ok(!l().list.some((x) => /zorble/.test(x.key))); assert.equal(B.categorise(s.tx[1], s.learned), 'Fun');
  ops.tidyCat(s, { id: 't2', cat: 'Groceries' }); assert.ok(!l().list.some((x) => /tesco/.test(x.key)), 'yes to the guess counts as your answer');
  assert.throws(() => ops.tidyCat(s, { id: 't3', cat: 'nope' }), /category/); assert.throws(() => ops.tidyCat(s, { id: 'x', cat: 'Fun' }), /gone/);
});
test('chasing: only money still owed, once each, oldest first, with the dates you chased', () => {
  const s = make([[D(40), -3000, 'KETTLE SHOP'], [D(20), 1000, 'SAM LEE']]);
  ops.addDebt(s, { who: 'Sam Lee', type: 'hand', amount: 2500, dir: 1, date: D(30) }); ops.addDebt(s, { who: 'Ann Ray', type: 'hand', amount: 900, dir: -1, date: D(30) });
  ops.saveInvoice(s, { who: 'Late Ltd', number: '7', amount: 5000, sent: D(60), due: D(46) }); ops.saveInvoice(s, { who: 'Later Ltd', number: '8', amount: 100, sent: D(1), due: D(-13) }); ops.addRefund(s, { tx: 't0', amount: 3000, by: D(10) });
  const c = T.chase(I(s), s); assert.deepEqual(c.late.map((x) => [x.kind, x.amount]), [['invoice', 5000], ['person', 1500], ['refund', 3000]]); assert.equal(c.total, 9500); assert.deepEqual(c.soon.map((x) => x.kind), ['invoice']);
  const sam = c.late[1]; ops.chased(s, { id: sam.id }); ops.chased(s, { id: sam.id }); ops.chased(s, { id: sam.id, on: D(3) }); assert.deepEqual(T.chase(I(s), s).late[1].chased, [D(3), now]);
  ops.chased(s, { id: sam.id, not: true }); assert.equal(T.chase(I(s), s).late[1].last, D(3));
  s.tx.push({ id: 'p', acc: 'c', date: D(2), amount: 1500, desc: 'SAM LEE' }, { id: 'q', acc: 'c', date: D(2), amount: 5000, desc: 'LATE LTD' }, { id: 'r', acc: 'c', date: D(2), amount: 3000, desc: 'KETTLE SHOP REFUND' });
  // One that looks paid but hasn't been confirmed stays, and says so.
  assert.ok(T.chase(I(s), s).late.every((x) => x.maybe), JSON.stringify(T.chase(I(s), s).late));
});
test('chasing pay: a missed week once, and it says when the bank has not been read since', () => {
  const s = make([5, 4, 3, 2].map((k) => [D(7 * k), 3000, 'ACORN COUNCIL'])); ops.acceptIncome(s, { key: P.payer('ACORN COUNCIL'), name: 'ACORN COUNCIL' }); s.accounts.c.txAt = D(12);
  let l = T.chase(I(s), s).late; assert.equal(l.length, 1); assert.equal(l[0].kind, 'pay'); assert.equal(l[0].read, false);
  s.accounts.c.txAt = now; assert.equal(T.chase(I(s), s).late[0].read, true);
  ops.saveTracker(s, { name: 'Acorn Council', key: P.payer('ACORN COUNCIL'), every: 'week', first: D(35), until: D(-70) });
  l = T.chase(I(s), s).late; assert.equal(l.length, 1, 'the tracker has it, so the income does not list it again'); assert.equal(l[0].since, D(7)); assert.equal(l[0].amount, 3000);
});
test('chasing: messages have the amount and the day, and never bank details', () => {
  for (const kind of ['person', 'group', 'invoice', 'refund', 'pay']) for (const firm of [false, true]) {
    const m = T.chaseText({ kind, name: 'Sam Lee', amount: 1234, since: '2026-12-03', about: '7', bought: '2026-11-01' }, { firm, now: '2027-01-01' });
    assert.match(m, /£12\.34/); assert.match(m, /^Hi Sam/); assert.doesNotMatch(m, /undefined|null|sort code|account number/i); if (firm) assert.match(m, /8 January/);
  }
  assert.match(T.chaseText({ kind: 'person', amount: 1, since: '2026-12-03' }, { name: 'Ann Ray' }), /^Hi Ann,/); assert.match(T.chaseText({ kind: 'invoice', name: 'Late Ltd', amount: 1, since: '2026-12-03' }), /^Hi Late Ltd,/);
});
test('chasing: dates are checked when a backup comes back', () => {
  const s = make(); ops.chased(s, { id: 'person|a|b' }); const t = empty(); ops.restore(t, { data: { ...JSON.parse(JSON.stringify(s)), v: 1, chased: { ...s.chased, bad: ['x'], worse: 'y' } } }); assert.deepEqual(t.chased, { 'person|a|b': [now] });
});

const year = P.taxYear(now), start = `${year}-04-06`, inYear = (n) => (D(n) < start ? start : D(n));
const work = () => {
  const s = make([[inYear(5), 200000, 'CLIENT LTD'], [inYear(4), -5000, 'LENS SHOP'], [inYear(4), -5000, 'LENS SHOP'], [inYear(3), -999, '=EVIL/..:SHOP'], [`${year}-04-05`, -7000, 'LAST YEAR SHOP'], [inYear(2), 321, 'INTEREST PAID']]);
  ops.setMe(s, { name: 'Pat <b>Example</b>', address: '1 Test St\nTestford', sort: '00-00-00', acc: '00000000' });
  ops.saveInvoice(s, { who: 'Client Ltd', number: 'A/1', amount: 200000, sent: inYear(9), due: D(-1), lines: [{ what: '<script>x</script>', qty: 100, price: 200000 }] }); ops.answerInvoice(s, { id: s.invoices[0].id, got: 't0' });
  for (const id of ['t1', 't2', 't3', 't4']) ops.taxCost(s, { id, on: true });
  ops.saveReceipt(s, { name: 'Lens', tx: 't1', on: inYear(4), photo: true }); ops.saveReceipt(s, { name: 'Lens 2', tx: 't2', on: inYear(4), photo: true }); ops.saveReceipt(s, { name: 'No photo', tx: 't3', on: inYear(3), photo: false }); ops.saveReceipt(s, { name: 'Private', on: inYear(3), photo: true });
  return s;
};
test('tax pack: the same totals as the Tax page, and only what belongs to the year', () => {
  const s = work(), p = T.taxPack(I(s), s, year), r = E.taxPot(I(s), s, year), file = (n) => p.files.find((f) => f.name.endsWith(n)).data;
  const total = (t, col) => t.replace(/^\ufeff/, '').trim().split('\r\n').slice(1).reduce((n, l) => n + Math.round(+l.match(/(?:"(?:[^"]|"")*"|[^,]*)(?:,|$)/g)[col].replace(/[",]/g, '') * 100), 0);
  assert.equal(r.gross, 200000); assert.equal(total(file('Income.csv'), 2), r.gross); assert.equal(r.spent, 10999); assert.equal(total(file('Costs.csv'), 2), r.spent - r.travel.worth); assert.equal(total(file('Interest.csv'), 4), 321);
  assert.deepEqual(p.missing.map((c) => c.id), ['t3'], 'a receipt with no photo is still missing'); assert.equal(p.photos.length, 2); assert.equal(new Set(p.photos.map((x) => x.name)).size, 2, 'two the same keep their own names');
  assert.match(file('Summary.txt'), new RegExp(`31 January ${year + 7}`)); assert.match(file('Income.csv'), /A\/1/);
  const page = p.files.find((f) => /Invoices\/A 1 Client Ltd\.html$/.test(f.name)).data; assert.doesNotMatch(page, /<script>|<b>/); assert.match(page, /&lt;script&gt;/);
  assert.match(file('Costs.csv'), /'=EVIL/, 'a spreadsheet never runs it'); assert.ok([...p.files, ...p.photos].every((f) => f.name.split('/').length <= 3 && !/\.\.\//.test(f.name)));
});
test('tax pack: a real zip that other programs open', () => {
  const s = work(), p = T.taxPack(I(s), s, year), photo = new Uint8Array(70000).map((_, i) => (i * 31) & 255), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bgzip-')), at = path.join(dir, 'a.zip');
  try {
    fs.writeFileSync(at, T.zip([...p.files, ...p.photos.map((x) => ({ name: x.name, data: photo })), { name: 'Café £.txt', data: 'é' }, { name: 'empty.txt', data: '' }]));
    assert.match(execFileSync('unzip', ['-t', at]).toString(), /No errors detected/);
    if (process.platform === 'darwin') { execFileSync('ditto', ['-x', '-k', at, path.join(dir, 'out')]); assert.deepEqual(new Uint8Array(fs.readFileSync(path.join(dir, 'out', p.photos[0].name))), photo); assert.equal(fs.readFileSync(path.join(dir, 'out', 'Café £.txt'), 'utf8'), 'é'); }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('calendar: contracts, notice and tax dates are in it too', () => {
  const s = work(); ops.saveContract(s, { name: 'Phone', ends: D(-60), notice: 30, after: 2900 }); const l = Days.calendarOf(I(s), s, D(-800)), has = (d, n, at = l) => at.some((e) => e.date === d && n.test(e.name));
  assert.ok(has(D(-60), /Phone contract ends/)); assert.ok(has(D(-30), /notice on Phone/)); assert.ok(has(`${year + 2}-01-31`, /Tax return/)); assert.ok(has(`${year + 1}-10-05`, /register/));
  ops.setTax(s, { registered: true }); assert.ok(!Days.calendarOf(I(s), s, D(-800)).some((e) => /register/.test(e.name))); assert.ok(!Days.calendarOf(I(make()), make(), D(-800)).some((e) => /Tax/.test(e.name)));
});

// ---- 0.42 ----
const F = require('../../shared/fun.js'), W = require('../../shared/watch.js'), monthDay = (k, d) => `${P.shiftMonth(now.slice(0, 7), -k)}-${String(d).padStart(2, '0')}`;
const steady = (n = 6, amount = -10000) => { const rows = []; for (let k = n; k >= 1; k--) rows.push([monthDay(k, 1), amount, 'CORNER STORE']); return make(rows); };
test('cushion: a worked example, and the same answer as Safety net with no one-off costs', () => {
  const s = steady(); s.accounts.c.balance = 100000; const c = T.cushion(I(s), s), n = W.safetyNet(I(s), s.net); assert.equal(c.net.usual, 10000); assert.equal(n.covers, 10); assert.equal(c.normal.days, 305, '10 months of 30.4375 days, and the first day it is short'); assert.equal(c.normal.points.at(-1).total, 0); assert.equal(c.lean, null);
  ops.saveCost(s, { name: 'Boiler', amount: 50000, date: D(-30) }); const d = T.cushion(I(s), s).normal; assert.equal(d.days, 153); assert.deepEqual(d.hits.map((h) => [h.name, h.on]), [['Boiler', D(-30)]]);
  ops.saveCost(s, { id: s.costs[0].id, name: 'MOT', amount: 1000, date: D(-30), yearly: true }); s.accounts.c.balance = 400000; const y = T.cushion(I(s), s).normal; assert.ok(y.hits.length >= 3); assert.equal(new Set(y.hits.map((h) => h.id)).size, y.hits.length); const day = D(-30).slice(5); assert.ok(y.hits.every((h) => h.on.slice(5) === day || (day === '02-29' && h.on.endsWith('-02-28'))));
});
test('cushion: bills alone last longer, and income you tick is added', () => {
  const s = steady(); ops.addBill(s, { name: 'Rent', amount: 4000, day: 5 }); let c = T.cushion(I(s), s); // The next 365 days hold 11 or 12 of them.
  assert.ok(c.lean.month >= 3600 && c.lean.month <= 4300, String(c.lean.month)); assert.ok(c.lean.days > c.normal.days * 2);
  for (const k of [3, 2, 1]) s.tx.push({ id: 'i' + k, acc: 'c', date: monthDay(k, 20), amount: 5000, desc: 'ACME WAGES' }); ops.acceptIncome(s, { key: P.payer('ACME WAGES'), name: 'ACME WAGES' }); const id = s.incomes[0].id, before = T.cushion(I(s), s); assert.equal(before.income[0].on, false);
  ops.setNet(s, { keep: id, on: true }); const after = T.cushion(I(s), s); assert.ok(after.normal.days > before.normal.days * 1.7, `${after.normal.days} ${before.normal.days}`); assert.equal(after.lean.days, null, 'more in than out never runs out'); ops.setNet(s, { keep: 'nope', on: true }); assert.deepEqual(Object.keys(s.net.keep), [id]);
  assert.equal(T.cushion(I(make([[D(5), -100, 'X']])), make()).normal, null, 'two whole months are needed');
});
test('cut back: month, year and five years agree, bills are left out, and budgets keep the rest', () => {
  const s = steady(5, -6000); for (const k of [5, 4, 3, 2, 1]) s.tx.push({ id: 'g' + k, acc: 'c', date: monthDay(k, 3), amount: -4000, desc: 'GREGGS' }, { id: 'n' + k, acc: 'c', date: D(30 * k - 25), amount: -999, desc: 'NETFLIX.COM' }, { id: 'r' + k, acc: 'c', date: monthDay(k, 5), amount: -50000, desc: 'RENT CO' });
  ops.addBill(s, { name: 'RENT CO', amount: 50000, day: 5 }); const c = T.cutBack(I(s), s), eat = c.cats.find((x) => x.cat === 'Eating out'); assert.equal(eat.usual, 4000); assert.ok(!c.cats.some((x) => x.usual >= 50000)); const sub = c.subs.find((x) => /netflix/i.test(x.name)); assert.ok(sub);
  assert.ok(!c.cats.some((x) => x.cat === 'Subscriptions'), 'a subscription is a switch, not a slider'); const t = T.cutTotals(c, { 'Eating out': 1500 }, { [sub.id]: true }); assert.equal(t.month, 2500 + 999); assert.equal(t.year, t.month * 12); assert.equal(t.five, t.year * 5); assert.deepEqual(t.budgets, [{ cat: 'Eating out', amount: eat.full - 2500 }]);
  // Nothing else is in this one: a shop paid once a month looks like a subscription on some days and not on others.
  const often = make(); for (let i = 0; i < 40; i++) often.tx.push({ id: 'o' + i, acc: 'c', date: D(3 + 4 * i), amount: -300 - (i * 37) % 500, desc: 'ZORBLE' }); for (const k of [0, 1, 2]) often.tx.push({ id: 'os' + k, acc: 'c', date: D(5 + 30 * k), amount: -2000, desc: 'ZORBLE' }); const w = T.cutBack(I(often), often).cats.find((x) => x.cat === 'Other'); assert.ok(w.usual > 2000, 'a place you go often still counts, whatever one payment looks like: ' + w.usual);
  assert.deepEqual(T.cutTotals(c), { month: 0, year: 0, five: 0, budgets: [] }); ops.setBudgets(s, { list: t.budgets }); assert.equal(s.budgets['Eating out'], 1500); assert.throws(() => ops.setBudgets(s, { list: [] }), /slider/); assert.equal(T.cutBack(I(steady(2)), steady(2)).cats.length, 0);
});
test('true cost: part payments, refunds, a contract and a sale, each payment once', () => {
  const s = make([[D(300), -60000, 'PHONE SHOP'], [D(290), 10000, 'PHONE SHOP REFUND'], [D(200), -2000, 'ZIPPY MOBILE'], [D(170), -2000, 'ZIPPY MOBILE'], [D(320), -2000, 'ZIPPY MOBILE'], [D(100), -5000, 'MIXED SHOP'], [D(10), -2000, 'ZIPPY MOBILE']]);
  ops.addRefund(s, { tx: 't0', amount: 10000, by: D(280) }); ops.saveContract(s, { name: 'Phone', ends: D(-60), key: B.merchant('ZIPPY MOBILE') }); const id = ops.saveThing(s, { name: 'Phone', from: D(305), contract: s.contracts[0].id }).id;
  ops.partThing(s, { id, tx: 't0' }); ops.partThing(s, { id, tx: 't5', amount: 1500 }); ops.partThing(s, { id, tx: 't2' }); let x = T.things(I(s), s)[0]; assert.equal(x.total, 60000 - 10000 + 1500 + 2000 * 3); assert.equal(new Set(x.list.map((y) => y.id)).size, x.list.length); assert.equal(x.each, null);
  ops.useThing(s, { id, by: 100 }); assert.equal(T.things(I(s), s)[0].each, Math.round(x.total / 100)); ops.saveThing(s, { id, name: 'Phone', from: D(305), contract: s.contracts[0].id, sold: { on: D(50), amount: 20000 } }); x = T.things(I(s), s)[0]; assert.equal(x.total, 60000 - 10000 + 1500 + 4000 - 20000, 'nothing after it was sold'); assert.equal(x.uses, 100); assert.equal(x.parts.length, 3); assert.equal(x.month, Math.round(x.total / (255 / 30.4375)));
  assert.throws(() => ops.partThing(s, { id, tx: 't5', amount: 5001 }), /more than/); assert.throws(() => ops.saveThing(s, { id, name: 'Phone', from: D(5), sold: { on: D(50), amount: 1 } }), /dates/); ops.deleteTx(s, { id: 't5' }); assert.equal(s.things[0].parts.length, 2);
});
test('gift cards: what is left, no card numbers, and never more than there is', () => {
  const s = make(); const id = ops.saveCard(s, { name: 'Book token', kind: 'gift', amount: 2500, ends: D(-20) }).id; ops.useCard(s, { id, amount: 1000, what: 'Novel' }); let c = T.cards(s.cards)[0]; assert.equal(c.left, 1500); assert.equal(c.state, 'soon'); assert.equal(c.remind, 30);
  assert.throws(() => ops.useCard(s, { id, amount: 1501 }), /more than/); for (const name of ['6338 1234 5678 9012', 'Card 12345678']) assert.throws(() => ops.saveCard(s, { name, kind: 'gift', amount: 1 }), /number out/); assert.throws(() => ops.useCard(s, { id, amount: 1, what: '1234-5678-9012' }), /number out/);
  ops.saveCard(s, { id, name: 'Book token', kind: 'gift', amount: 2500, ends: null }); assert.equal(T.cards(s.cards)[0].left, 1500, 'changing it keeps the log'); const p = ops.saveCard(s, { name: 'Points', kind: 'points', amount: 850 }).id; assert.equal(T.cards(s.cards).find((x) => x.id === p).value, null); ops.saveCard(s, { id: p, name: 'Points', kind: 'points', amount: 850, each: 50 }); assert.equal(T.cards(s.cards).find((x) => x.id === p).value, 425);
  ops.saveCard(s, { id, name: 'Book token', kind: 'gift', amount: 2500, ends: D(-20) }); s.alerts = { card: true }; let a = F.alerts(s, now).filter((x) => /gift card/.test(x.title)); assert.equal(a.length, 1); assert.doesNotMatch(a[0].text, /£|Book/); s.alerts.amounts = true; a = F.alerts(s, now).find((x) => /gift card/.test(x.title)); assert.match(a.text, /Book token.*£15\.00/); assert.ok(Days.calendarOf(I(s), s, D(-60)).some((e) => /Book token runs out/.test(e.name)));
  const t = empty(); ops.restore(t, { data: { ...JSON.parse(JSON.stringify(s)), v: 1, things: [{ id: 'x' }, { id: 'y', name: 'Bike', from: D(9), parts: [{ tx: 5 }, { tx: 'a' }] }], cards: [...s.cards, { id: 'z', name: '1234 5678 9012 3456', kind: 'gift', amount: 5 }] } }); assert.equal(t.cards.length, 2); assert.equal(t.cards.find((x) => x.id === id).log.length, 1); assert.deepEqual(t.things.map((x) => x.name), ['Bike']);
});
