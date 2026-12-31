const test = require('node:test'), assert = require('node:assert/strict');
const B = require('../../shared/core.js'), { ops, empty } = require('../../shared/ops.js');
const now = '2026-12-27';
test('dates', () => {
  for (const [t, d] of [['12 Dec 2026', '2026-12-12'], ['Mon 4 January', '2026-01-04'], ['28 Dec', '2026-12-28'], ['30 Dec', '2025-12-30'], ['05/11/2026', '2026-11-05'], ['05/11/26', '2026-11-05'], ['2026-02-03 10:11:12', '2026-02-03'], ['Yesterday', '2026-12-26'], ['Dec 3, 2026', '2026-12-03'], ['Tuesday 1st September 2026', '2026-09-01'], ['12 Dec 14:30', '2026-12-12'], ['Wednesday, December 23available balance', '2026-12-23'], ['Yesterdayavailable balance', '2026-12-26']]) assert.equal(B.findDate(t, now)?.date, d, t);
  for (const t of ['31/02/2026', '12-34-56', 'Maybe 5', 'Market 24']) assert.equal(B.findDate(t, now), null, t);
});
test('money', () => {
  for (const [t, p, s] of [['£1,234.56', 123456, 0], ['-£4.20', 420, -1], ['£-4.20', 420, -1], ['+ £10', 1000, 1], ['−£0.05', 5, -1], ['£12.00 DR', 1200, -1], ['£1000.10', 100010, 0], ['£1,312 .09', 131209, 0]]) { const m = B.parseMoney(t); assert.deepEqual([m.pence, m.sign], [p, s], t); }
  assert.equal(B.parseMoney('12.50'), null); assert.equal(B.parseMoney('12.50', true).pence, 1250);
});
const row = (date, amount, desc) => ({ date, amount, desc });
test('re-reading adds nothing, identical payments both stay, CSV wording matches', () => {
  const page = [row('2026-12-01', -300, 'COSTA'), row('2026-12-01', -300, 'COSTA'), row('2026-12-02', -900, 'Tesco Stores 1234')];
  let r = B.mergeTx([], page, 'a'); assert.equal(r.added.length, 3);
  r = B.mergeTx(r.tx, page, 'a'); assert.equal(r.added.length, 0);
  r = B.mergeTx(r.tx, [row('2026-12-02', -900, 'CARD PAYMENT TO TESCO STORES')], 'a'); assert.equal(r.added.length, 0);
  assert.equal(B.mergeTx(r.tx, page, 'b').added.length, 3);
});
test('transfers between own accounts', () => {
  const tx = [{ id: 1, acc: 'a', ...row('2026-12-01', -5000, 'J SMITH') }, { id: 2, acc: 'b', ...row('2026-12-02', 5000, 'FROM J') }, { id: 3, acc: 'a', ...row('2026-12-02', -5000, 'ARGOS') }];
  assert.deepEqual([...B.markTransfers(tx).keys()], [1, 2]);
});
test('payday and safe to spend', () => {
  assert.equal(B.nextPayday(28, true, now), '2026-12-28');
  assert.equal(B.nextPayday(31, true, '2027-01-02'), '2027-01-29');
  assert.equal(B.nextPayday(27, true, now), '2027-01-27');
  const r = B.safeToSpend({ accounts: [{ kind: 'everyday', balance: 100000 }, { kind: 'savings', balance: 999999 }], bills: [{ name: 'Rent', amount: 39500, day: 1 }, { name: 'Later', amount: 100, day: 20 }], payday: 15, weekendsEarly: true, now });
  assert.deepEqual([r.left, r.days, r.perDay, r.until], [60500, 19, 3184, '2027-01-15']);
});
test('recurring', () => assert.deepEqual(B.findRecurring([row('2026-10-20', -1199, 'SPOTIFY P1'), row('2026-11-20', -1199, 'SPOTIFY P2'), row('2026-12-20', -1199, 'SPOTIFY P3'), row('2026-12-20', -500, 'CHIPPY')].map((t, id) => ({ id, ...t })), new Set(), now).map((x) => [x.day, x.times]), [[20, 3]]));
test('an account seen by name, then by number, stays one account', () => {
  const s = empty(); const tile = (last4) => ({ tiles: [{ name: 'FlexOne', last4, balance: 5 }], txPage: null });
  ops.capture(s, { bank: 'Nationwide', page: tile(null) }, now); ops.accept(s, { key: 'Nationwide|flexone', name: 'My spending' }, now);
  ops.capture(s, { bank: 'Nationwide', page: tile('2222') }, now);
  assert.equal(Object.keys(s.pending).length, 0); assert.equal(Object.values(s.accounts)[0].last4, '2222');
  ops.capture(s, { bank: 'Nationwide', page: tile('9999') }, now); assert.equal(Object.keys(s.pending).length, 1);
});
test('bad rows from the old reader are cleared, waiting or saved', () => {
  const bad = { tiles: [], txPage: { name: 'FlexOne', last4: '2222', balance: 5, rows: [row('2026-12-26', -123456, 'Wednesday, December 23available balance'), row('2026-12-26', -1230, 'Contactless payment TESCO'), row('2026-11-02', -700, 'OLD CSV ROW')] } };
  const good = { exact: true, tiles: [], txPage: { name: 'FlexOne', last4: '2222', balance: 5, rows: [row('2026-12-23', -1230, 'TESCO'), row('2026-12-01', -500, 'GREGGS')] } };
  const want = ['2026-12-01 GREGGS', '2026-12-23 TESCO'], list = (rows) => rows.map((r) => r.date + ' ' + r.desc).sort();
  const old = () => ({ key: 'Nationwide|2222', bank: 'Nationwide', name: 'FlexOne', last4: '2222', balance: 5, rows: bad.txPage.rows, kind: 'everyday' });
  let s = empty(); s.pending['Nationwide|2222'] = old();
  ops.capture(s, { bank: 'Nationwide', page: good }, now); assert.deepEqual(list(s.pending['Nationwide|2222'].rows), want);
  s = empty(); s.pending['Nationwide|2222'] = old(); ops.accept(s, { key: 'Nationwide|2222' }, now); assert.equal(s.tx.length, 3);
  ops.capture(s, { bank: 'Nationwide', page: good }, now); assert.deepEqual(list(s.tx), ['2026-11-02 OLD CSV ROW', ...want]);
  ops.capture(s, { bank: 'Nationwide', page: good }, now); assert.equal(s.tx.length, 3);
});
test('an accounts list keeps payments already waiting', () => {
  const s = empty();
  ops.capture(s, { bank: 'Santander', page: { tiles: [], txPage: { name: 'Lite', last4: '5678', balance: 5, rows: [row(now, -100, 'GREGGS')] } } }, now);
  ops.capture(s, { bank: 'Santander', page: { exact: true, txPage: null, tiles: [{ name: '123 LITE CURRENT ACCOUNT', last4: '5678', balance: 9 }] } }, now);
  const p = s.pending['Santander|5678']; assert.deepEqual([p.name, p.balance, p.rows.length, p.exact], ['123 LITE CURRENT ACCOUNT', 9, 1, false]);
});
test('pages without an account number join the right account by name, in any order', () => {
  const list = { exact: true, txPage: null, tiles: [{ name: 'REGULAR SAVER', last4: '3040', balance: 600 }, { name: '123 LITE CURRENT ACCOUNT', last4: '7080', balance: 9 }] };
  const tx = (name, amount) => ({ exact: true, roughRows: true, tiles: [], txPage: { name, last4: null, balance: 9, rows: [row(now, amount, 'THING')] } });
  const cur = tx('123 Lite Current Account', -100), sav = tx('REGULAR SAVER', 200);
  for (const order of [[list, cur, sav], [cur, sav, list], [cur, list, sav, list]]) {
    const s = empty();
    s.pending['Santander|summary of your account'] = { key: 'Santander|summary of your account', bank: 'Santander', name: 'Summary of your account:', last4: null, balance: 1, rows: [row(now, -1, 'MIXED')] };
    for (const page of order) ops.capture(s, { bank: 'Santander', page }, now);
    assert.deepEqual(Object.keys(s.pending).sort(), ['Santander|3040', 'Santander|7080']);
    assert.deepEqual([s.pending['Santander|3040'].rows.map((r) => r.amount), s.pending['Santander|7080'].rows.map((r) => r.amount)], [[200], [-100]]);
    for (const key of Object.keys(s.pending)) ops.accept(s, { key }, now);
    for (const page of order) ops.capture(s, { bank: 'Santander', page }, now);
    assert.deepEqual([s.tx.length, Object.keys(s.pending).length, Object.keys(s.accounts).length], [2, 0, 2]);
  }
});
test('a transfer to your own saver by number is a transfer', () => {
  const t = [{ id: 'a', acc: '1', date: now, amount: -100, desc: 'REGULAR PAYMENT TO ACCOUNT SAVING X10203040, MANDATE NO 1' }];
  const own = (last4) => [{ id: '1', name: 'Lite', last4: '7080' }, { id: '2', name: 'Pot', last4 }];
  assert.equal(B.markTransfers(t, own('3040')).get('a').other, '2'); assert.equal(B.markTransfers(t, own('9999')).size, 0);
});
test('spots transfers from your own accounts, and leaves the rest alone', () => {
  const acc = [{ id: 'nw', bank: 'Nationwide', name: 'FlexOne' }, { id: 'fr', bank: 'Nationwide', name: 'Flex Regular Saver 7' }, { id: 'rs', bank: 'Santander', name: 'REGULAR SAVER' }, { id: 'bos', bank: 'Bank of Scotland', name: "Under 19's Bank Account" }, { id: 't2', bank: 'Trading 212', name: 'My shares' }, { id: 'co', bank: 'The Co-operative Bank', name: 'Current Account' }];
  let n = 0; const t = (acc, date, amount, desc, transfer) => ({ id: ++n, acc, date: '2026-12-' + date, amount, desc, ...(transfer != null && { transfer }) });
  const run = (...tx) => { const m = B.markTransfers(tx, acc); return tx.map((x) => { const r = m.get(x.id); return r ? r.other || r.why : '-'; }); };
  assert.deepEqual(run(t('nw', '10', -33500, 'J SMITH'), t('bos', '11', 33500, 'JOHN SMITH')), ['bos', 'nw'], 'same amount, two accounts');
  assert.deepEqual(run(t('nw', '10', -1000, 'TESCO'), t('bos', '10', 1000, 'MRS A SMITHERS')), ['-', '-'], 'a shop is not a transfer');
  assert.deepEqual(run(t('nw', '10', -5000, 'A JONES'), t('bos', '10', 5000, 'ACME WAGES')), ['-', '-'], 'wages are not a transfer');
  assert.deepEqual(run(t('nw', '10', -5000, 'TRANSFER TO A JONES')), ['-'], 'someone else');
  assert.deepEqual(run(t('nw', '01', -5000, 'J SMITH'), t('bos', '09', 5000, 'J SMITH')), ['-', '-'], 'too far apart');
  assert.deepEqual(run(t('nw', '10', -20000, 'FLEX REGULAR SAVER'), t('nw', '10', -2500, 'TRADING 212'), t('nw', '10', -2500, 'PAYMENT CURRENT ACCOUNT')), ['fr', 't2', '-'], 'names an account');
  assert.deepEqual(run(t('bos', '11', 100, 'PREMIUM BOND PRIZE'), t('rs', '11', 100, 'INTEREST SAVINGS')), ['-', '-'], 'prizes and interest are income');
  // Best evidence wins when two amounts match.
  assert.deepEqual(run(t('nw', '10', -20000, 'FLEX REGULAR SAVER'), t('bos', '10', 20000, 'A JONES'), t('fr', '12', 20000, 'FLEXONE')), ['fr', '-', 'nw']);
  // Your own name, learned from pairs, then used when the other side hasn't been read.
  const pair = [t('nw', '01', -100, 'X1'), t('bos', '01', 100, 'J SMITH'), t('nw', '05', -200, 'X2'), t('bos', '05', 200, 'J SMITH')];
  assert.equal(run(...pair, t('bos', '20', 777, 'J SMITH')).at(-1), 'usual');
  assert.equal(run(...pair.slice(0, 2), t('bos', '20', 777, 'J SMITH')).at(-1), '-', 'once is not enough');
  // What you say always wins.
  assert.deepEqual(run(t('bos', '02', 10, 'J SMITH', true), t('bos', '20', 777, 'J SMITH')), ['you', 'usual']);
  assert.deepEqual(run(...pair, t('bos', '18', 5, 'J SMITH', false), t('bos', '20', 777, 'J SMITH')).slice(-2), ['-', '-']);
  assert.deepEqual(run(t('nw', '10', -33500, 'J SMITH', false), t('bos', '11', 33500, 'JOHN SMITH')), ['-', '-']);
});
test('gifts', () => {
  const cat = (amount, desc, learned) => B.categorise({ amount, desc }, learned);
  assert.ok(B.CATEGORIES.includes('Gifts'));
  assert.deepEqual([cat(2000, 'MRS A SMITHERS XMAS GIFT MONEY'), cat(-1500, 'A JONES BIRTHDAY'), cat(2000, 'MRS A SMITHERS'), cat(-1000, 'AMAZON GIFT CARD'), cat(500, 'J SMITH XMAS SAVINGS')], ['Gifts', 'Gifts', 'Income', 'Shopping', 'Income']);
  const s = empty(); s.tx = [{ id: 'a', acc: '1', date: now, amount: 2000, desc: 'MRS A SMITHERS' }];
  ops.setCategory(s, { id: 'a', cat: 'Gifts' }); assert.equal(cat(500, 'MRS A SMITHERS', s.learned), 'Gifts');
});
test('interest rates in page text', () => {
  for (const [t, r] of [['Interest rate: 1.00 %', 1], ['Interest rate 6.50% AER/gross', 6.5], ['Balance £5.00 5.5% AER', 5.5], ['Interest rate 0.00%', null], ['Overdraft interest rate 39.9% EAR', null], ['Interest rate 4% Interest rate 5%', null], ['Save 10% today', null], ['6.5% AER or 7% AER', null]]) assert.equal(B.findRate(t), r, t);
  assert.equal(B.findRate('New saver 6.5% AER', true), null);
  const s = empty(); const page = (rate) => ({ exact: true, txPage: null, tiles: [{ name: 'ISA', last4: '1111', balance: 5, rate }] });
  ops.capture(s, { bank: 'NS&I', page: page(3.5) }, now); ops.capture(s, { bank: 'NS&I', page: page(null) }, now); const { id } = ops.accept(s, { key: 'NS&I|1111' }, now); assert.equal(s.accounts[id].seenRate, 3.5);
  ops.capture(s, { bank: 'NS&I', page: page(null) }, now); assert.equal(s.accounts[id].seenRate, 3.5); ops.capture(s, { bank: 'NS&I', page: page(3.25) }, now); assert.equal(s.accounts[id].seenRate, 3.25);
});
test('direct debits and standing orders are told apart', () => {
  const P = 'Direct Debit / Standing order ', t = (id, acc, date, amount, desc) => ({ id, acc, date, amount, desc }), day = '2026-12-27';
  assert.deepEqual([P + 'H3G', 'DIRECT DEBIT H3G REF 9876543210', P + 'O2', P + 'JAY SMITH', 'Card payment SPOTIFY P1234'].map(B.merchant), ['h3g', 'h3g', 'o2', 'jay smith', 'spotify']);
  assert.deepEqual([P + 'H3G', 'Standing order', 'TESCO'].map(B.label), ['H3G', 'Standing order', 'TESCO']);
  assert.equal(B.categorise({ desc: P + 'H3G', amount: -1 }), 'Bills'); assert.equal(B.categorise({ desc: 'TESCO MOBILE', amount: -1 }), 'Bills'); assert.equal(B.categorise({ desc: 'TESCO STORES', amount: -1 }), 'Groceries');
  // Savers paid by standing order from the same account used to drag the phone bill in with them.
  const accs = [{ id: 'm', name: 'FlexOne' }, { id: 's', name: 'Monthly Saver' }], tx = [];
  for (const m of ['10', '11', '12']) tx.push(t('h' + m, 'm', `2026-${m}-15`, -1000, P + 'H3G'), t('o' + m, 'm', `2026-${m}-03`, -20000, P + 'JAY SMITH'), t('i' + m, 's', `2026-${m}-03`, 20000, 'JAY SMITH'), t('g' + m, 'm', `2026-${m}-20`, -2500, P + 'PUREGYM'));
  const moves = B.markTransfers(tx, accs); assert.ok(moves.has('o12') && !moves.has('h12'));
  assert.deepEqual(B.findRecurring(tx, moves, day).map((x) => [x.name, x.amount, x.day, x.times]), [['PUREGYM', 2500, 20, 3], ['H3G', 1000, 15, 3]]);
  // A category picked before this still counts, but not one that covered every standing order at once.
  assert.equal(B.categorise({ desc: P + 'JAY SMITH', amount: -1 }, { 'standing order jay': 'Gifts' }), 'Gifts'); assert.equal(B.categorise({ desc: P + 'H3G', amount: -1 }, { 'standing order': 'Fun' }), 'Bills');
});
test('a direct debit is regular whatever it costs', () => {
  const d = (date, amount, desc = 'Direct Debit / Standing order H3G') => ({ id: date + desc, acc: 'm', date, amount: -amount, desc }), day = '2026-12-27';
  const six = [d('2026-06-01', 1345), d('2026-07-02', 1200), d('2026-08-03', 1200), d('2026-09-01', 1200), d('2026-10-02', 1200), d('2026-11-02', 1200)];
  const find = (tx, on = day) => B.findRecurring(tx, new Map(), on).map((x) => [x.name, x.amount, x.times, x.was, x.jump]);
  // The real case: a phone bill that doubled in December.
  assert.deepEqual(find([...six, d('2026-12-02', 2400)]), [['H3G', 1200, 7, 1345, 2400]]);
  assert.deepEqual(find([...six, d('2026-12-02', 2400), d('2027-01-02', 2400)], '2027-01-10'), [['H3G', 2400, 8, 1200, null]], 'two in a row is the new price');
  assert.deepEqual(find([d('2026-12-02', 2400)]), [['H3G', 2400, 1, null, null]]);
  assert.deepEqual(find([d('2026-10-02', 1200), d('2026-12-02', 1200)]), [['H3G', 1200, 2, null, null]], 'a month missing');
  assert.deepEqual(find(six.slice(0, 5)), [], 'stopped in October'); assert.deepEqual(find([d('2026-12-02', 2400, 'ARGOS')]), [], 'a shop needs more than one');
});
test('csv', () => {
  const r = B.csvToRows('\uFEFF"Account Name:","X"\n\nDate,Transaction type,Description,Paid out,Paid in,Balance\n"01 Dec 2026","Visa","TESCO, LEITH","£5.00","","£95.00"\n"02 Dec 2026","Credit","Pay","","£50.00","£145.00"', now);
  assert.deepEqual(r.map((x) => [x.date, x.amount, x.desc, x.balance]), [['2026-12-01', -500, 'TESCO, LEITH', 9500], ['2026-12-02', 5000, 'Pay', 14500]]);
  const v = B.csvToRows('Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance\nCARD_PAYMENT,Current,2026-12-01 10:00:00,2026-12-02 10:00:00,Greggs,-3.50,0.00,GBP,COMPLETED,20.00', now);
  assert.deepEqual([v[0].amount, v[0].desc], [-350, 'Greggs']);
});
test('accounts with no name or number are never merged silently', () => {
  const s = empty(); const page = { tiles: [], txPage: { name: null, last4: null, balance: 100, rows: [row(now, -1, 'A thing')] } };
  ops.capture(s, { bank: 'NatWest', page }, now); const [key] = Object.keys(s.pending);
  ops.accept(s, { key }, now); ops.capture(s, { bank: 'NatWest', page }, now);
  assert.equal(Object.keys(s.pending).length, 1); assert.equal(s.tx.length, 1);
});
