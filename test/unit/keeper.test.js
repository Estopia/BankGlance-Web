// The part that makes changes, against a pretend extension that only keeps what it's given.
const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['text', 'core', 'ops', 'plans', 'fun', 'watch', 'more', 'extra', 'play', 'days', 'earn', 'keep', 'work', 'why', 'shifts', 'ahead', 'past', 'tidy', 'story', 'plus', 'album', 'undo', 'keeper']) require(`../../shared/${f}.js`);
const { BG, BGOps, BGKeeper } = globalThis, T = BG.today(), copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

function extension() {
  const x = { rev: 0, boxes: {}, inbox: [], tabs: [], saves: 0, slow: null };
  x.tell = () => { for (const k of x.tabs) k.arrive(copy({ rev: x.rev, state: x.boxes.state || null, inbox: x.inbox, shown: x.boxes.shown || [] })); };
  x.read = (bank, page, on = T) => { x.inbox.push({ id: `in${x.inbox.length}${Math.random()}`, bank, page, on }); x.tell(); };
  x.call = async (op, a) => {
    await null; if (x.slow) await x.slow(op);
    if (op === 'load') return copy({ rev: x.rev, state: x.boxes.state || null, inbox: x.inbox, shown: x.boxes.shown || [] });
    if (op === 'get') return copy(Object.fromEntries(a.names.map((n) => [n, x.boxes[n] ?? null])));
    if (op === 'names') return Object.keys(x.boxes);
    if (op === 'wipe') { x.boxes = {}; x.inbox = []; x.rev++; return; }
    assert.equal(op, 'save'); x.saves++;
    if (a.rev !== undefined && a.rev !== x.rev) return { conflict: true };
    Object.assign(x.boxes, copy(a.put || {})); for (const n of a.drop || []) delete x.boxes[n]; x.inbox = x.inbox.filter((i) => !a.clear?.includes(i.id));
    if (a.rev !== undefined) { x.rev++; x.tell(); } return { rev: x.rev };
  };
  x.tab = () => { const k = BGKeeper.keeper({ call: x.call }); x.tabs.push(k); k.arrive(copy({ rev: x.rev, state: x.boxes.state || null, inbox: x.inbox, shown: x.boxes.shown || [] })); return k; };
  return x;
}
const start = () => { const s = BGOps.empty(), { id } = BGOps.ops.addAccount(s, { name: 'FlexOne', bank: 'Nationwide', kind: 'everyday', balance: 5000 }); delete s.accounts[id].manual; s.accounts[id].last4 = '2222'; s.keys['Nationwide|2222'] = id; return { s, id }; };
const row = (n, amount, desc) => ({ date: BG.addDays(T, -n), amount, desc }), page = (balance, rows, more) => ({ exact: true, roughRows: true, tiles: [], txPage: { name: 'FlexOne', last4: '2222', balance, rows }, ...more });
const strip = (s) => { const { snapshots, ...x } = copy(s), names = new Map(); return JSON.stringify(x, (k, v) => (['id', 'acc'].includes(k) && typeof v === 'string' ? (names.has(v) || names.set(v, names.size), names.get(v)) : v)).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'ID'); };

test('pages waiting are added once, in order, on the day each was read, and give what adding them straight away would', async () => {
  const x = extension(), { s } = start(); x.boxes.state = copy(s);
  const reads = [[page(4000, [row(3, -300, 'COSTA'), row(3, -300, 'COSTA')]), BG.addDays(T, -2)], [page(3900, [row(3, -300, 'COSTA'), row(3, -300, 'COSTA'), row(1, -100, 'GREGGS')]), BG.addDays(T, -1)], [page(3900, [row(1, -100, 'GREGGS')]), T], [{ tiles: [{ name: 'New Pot', last4: '9999', balance: 7 }], txPage: null }, T]];
  const want = copy(s); for (const [p, on] of reads) BGOps.ops.capture(want, { bank: 'Nationwide', page: copy(p) }, on);
  x.inbox = reads.map(([p, on], i) => ({ id: 'p' + i, bank: 'Nationwide', page: p, on }));
  const a = x.tab(), b = x.tab(); await a.idle(); await b.idle(); await a.idle();
  const got = x.boxes.state; assert.equal(strip(got), strip(want)); assert.equal(got.tx.length, 3, 'both coffees, once'); assert.deepEqual(x.inbox, []);
  assert.deepEqual(Object.keys(got.snapshots).sort(), Object.keys(want.snapshots).sort()); assert.equal(Object.keys(got.pending).length, 1); assert.equal(x.boxes.days.length, 1, 'a copy from before they were added');
  assert.deepEqual(x.boxes.guide.waiting, ['Nationwide|9999']); assert.equal(x.boxes.guide.accounts[0].at, T);
});
test('two tabs changing things at once both count', async () => {
  const x = extension(), { s } = start(); x.boxes.state = copy(s); const a = x.tab(), b = x.tab();
  await Promise.all([...Array(6)].map((_, i) => (i % 2 ? a : b).run('setBudget', { cat: ['Fun', 'Groceries', 'Gifts', 'Health', 'Shopping', 'Transport'][i], amount: 100 + i })));
  assert.equal(Object.keys(x.boxes.state.budgets).length, 6); assert.equal(x.boxes.log.length, 6); assert.deepEqual(a.held.state, x.boxes.state); assert.deepEqual(b.held.state, x.boxes.state);
});
test('a page read while a change is being saved is kept', async () => {
  const x = extension(), { s } = start(); x.boxes.state = copy(s); const a = x.tab(); let once = true;
  x.slow = async (op) => { if (op === 'save' && once) { once = false; x.read('Nationwide', page(1, [row(0, -5, 'LATE')])); } };
  await a.run('setBudget', { cat: 'Fun', amount: 9 }); await a.idle(); assert.equal(x.boxes.state.budgets.Fun, 9); assert.equal(x.boxes.state.tx.length, 1); assert.deepEqual(x.inbox, []);
});
test('a page that can\'t be added doesn\'t hold up the next, or leave half behind', async () => {
  const x = extension(), { s } = start(); x.boxes.state = copy(s); x.inbox = [{ id: 'a', bank: 'Nationwide', on: T, page: { tiles: [{ name: 'Half', last4: '1', balance: 1 }], txPage: { rows: null } } }, { id: 'b', bank: 'Nationwide', on: T, page: page(77, []) }];
  const a = x.tab(); await a.idle(); assert.equal(Object.values(x.boxes.state.accounts)[0].balance, 77); assert.deepEqual(x.boxes.state.pending, {}); assert.deepEqual(x.inbox, []);
});
test('undo, redo, putting back, going back a day and starting again', async () => {
  const x = extension(), { s } = start(); x.boxes.state = copy(s); const a = x.tab(), r = await a.run('setBudget', { cat: 'Fun', amount: 100 }); assert.ok(r.undo);
  assert.equal((await a.run('setBudget', { cat: 'Fun', amount: 100 })).undo, undefined, 'nothing changed'); await a.run('setBudget', { cat: 'Gifts', amount: 5 });
  await assert.rejects(a.run('undo', { id: r.undo }), /something else since/); assert.equal((await a.run('undo')).result.what, 'the budget change'); assert.deepEqual(x.boxes.state.budgets, { Fun: 100 });
  await a.run('undo', { redo: true }); assert.equal(x.boxes.state.budgets.Gifts, 5); await assert.rejects(a.run('undo', { redo: true }), /Nothing to put back/);
  const list = (await a.run('history')).result, fun = list.find((e) => e.id === r.undo); assert.equal(fun.can, true); assert.equal(fun.d, undefined);
  assert.equal((await a.run('putBack', { id: fun.id })).result.all, true); assert.deepEqual(x.boxes.state.budgets, { Gifts: 5 }); await assert.rejects(a.run('putBack', { id: fun.id }), /can't be put back/);
  await a.run('undo'); assert.deepEqual(x.boxes.state.budgets, { Fun: 100, Gifts: 5 }); assert.equal((await a.run('history')).result.find((e) => e.id === r.undo).back, undefined);
  const day = (await a.run('days')).result[0]; assert.equal((await a.run('goBack', { id: day.id })).result.on, T); assert.deepEqual(x.boxes.state.budgets, {}); assert.match((await a.run('days')).result[0].why, /went back/); await assert.rejects(a.run('undo'), /Nothing to undo/);
  await assert.rejects(a.run('goBack', { id: 'nope' }), /gone/); await a.run('wipe'); assert.deepEqual(a.held.state.accounts, {}); await assert.rejects(a.run('capture', {}), /doesn't know/); await assert.rejects(a.run('constructor'), /doesn't know/);
});
test('photos go with their receipt, but not while something could bring it back', async () => {
  const x = extension(), { s } = start(); x.boxes.state = copy(s); const a = x.tab(), PNG = 'data:image/png;base64,iVBORw0KGgo=';
  const { result: { id } } = await a.run('saveReceipt', { name: 'Kettle', on: '2026-01-01', photo: true }); await a.run('photo', { id, data: PNG }); assert.equal((await a.run('photo', { id })).result, PNG);
  await assert.rejects(a.run('photo', { id: 'nope', data: PNG }), /gone/); await assert.rejects(a.run('photo', { id, data: 'data:text/html,x' }), /can't be used/);
  await a.run('removeReceipt', { id }); await a.sweep(); assert.equal((await x.call('names')).filter((n) => n.startsWith('photo:')).length, 1); x.boxes['temp:steps'] = null; x.boxes.days = []; a.forget(); x.tell(); await a.idle(); assert.equal((await x.call('names')).filter((n) => n.startsWith('photo:')).length, 0);
});
test('reminders for two weeks: dates ahead are there, figures for later aren\'t, and ones shown aren\'t repeated', async () => {
  const x = extension(), { s, id } = start(); s.docs = [{ id: 'd', name: 'Passport', kind: 'passport', ends: BG.addDays(T, 40), remind: 35, cost: null }]; s.trials = [{ id: 'f', name: 'Newsly', ends: BG.addDays(T, 6), amount: 399 }]; s.alerts = { trial: true, week: true, amounts: true, stale: true }; s.accounts[id].balanceAt = BG.addDays(T, -20);
  s.tx.push({ id: 'z', acc: id, date: BG.addDays(T, -1), amount: -1234, desc: 'CORNER CAFE' });
  const list = BGKeeper.remindersOf(s), trial = list.find((r) => r.id.startsWith('trial|')); assert.deepEqual([trial.from, trial.to, trial.page, trial.wait], [BG.addDays(T, 4), BG.addDays(T, 6), 'checks', false]); assert.ok(!list.some((r) => r.id.startsWith('stale')), 'the extension works those out itself');
  for (const w of list.filter((r) => r.id.startsWith('week|') && r.from > T)) assert.doesNotMatch(w.text, /£/);
  x.boxes.state = copy(s); x.boxes.shown = [trial.id]; const a = x.tab(); await a.idle(); assert.equal(x.boxes.state.told[trial.id], T); await a.saveReminders(); assert.ok(!x.boxes.remind.some((r) => r.id === trial.id));
  assert.deepEqual(BGKeeper.remindersOf({ ...s, alerts: { stale: true } }), []);
});
test('working out reminders never touches the data, and pays attention only to the days it should', () => {
  const freeze = (v) => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; }, { s, id } = start();
  for (let i = 0; i < 80; i++) s.tx.push({ id: 'f' + i, acc: id, date: BG.addDays(T, -i), amount: i % 9 ? -300 - i : 90000, desc: i % 9 ? 'CAFE' : 'ACME WAGES' }); s.tx.push({ id: 'big', acc: id, date: BG.addDays(T, -1), amount: -9000, desc: 'CAFE' });
  s.alerts = Object.fromEntries(BG.ALERTS.map((k) => [k, true])); const before = JSON.stringify(s), list = BGKeeper.remindersOf(freeze(s)); assert.equal(JSON.stringify(s), before);
  const odd = list.find((r) => r.id === 'odd|big|big'); assert.deepEqual([odd.from, odd.to], [T, BG.addDays(T, 3)]);
});
