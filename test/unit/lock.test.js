const test = require('node:test'), assert = require('node:assert/strict');
require('../../shared/core.js'); require('../../shared/plans.js');
const L = require('../../shared/lock.js'), { ops, empty } = require('../../shared/ops.js');
const state = { ...empty(), accounts: { a: { id: 'a', name: 'Café £' } }, tx: [{ id: '1', acc: 'a', date: '2026-02-01', amount: -5, desc: 'X' }, { id: '2', acc: 'a', date: '2026-01-01', amount: -5, desc: 'SECRET SHOP' }] };
test('locks and opens again, and only with the right password', async () => {
  const f = await L.lock(state, 'correct horse'), g = await L.lock(state, 'correct horse');
  assert.deepEqual(await L.unlock(JSON.parse(JSON.stringify(f)), 'correct horse'), JSON.parse(JSON.stringify(state)));
  assert.ok(!/SECRET SHOP|Café/.test(JSON.stringify(f) + Buffer.from(f.data, 'base64').toString('utf8')), 'nothing readable, and long enough words not to turn up by chance'); assert.notEqual(f.data, g.data); assert.notEqual(f.salt, g.salt);
  await assert.rejects(L.unlock(f, 'Correct horse'), /didn't open/);
  await assert.rejects(L.lock(state, 'short'), /at least 8/);
});
test('damaged or strange files are refused', async () => {
  const f = await L.lock(state, 'correct horse');
  await assert.rejects(L.unlock({ ...f, data: (f.data[0] === 'A' ? 'B' : 'A') + f.data.slice(1) }, 'correct horse'), /didn't open/);
  await assert.rejects(L.unlock({ ...f, rounds: 1e12 }, 'correct horse'), /damaged/); await assert.rejects(L.unlock({ ...f, iv: '%%' }, 'correct horse'), /damaged/);
  await assert.rejects(L.unlock({ ...f, locked: 2 }, 'correct horse'), /newer/); await assert.rejects(L.unlock({ v: 1 }, 'correct horse'), /not a locked/);
  assert.equal(L.isLocked(f), true); assert.equal(L.isLocked(state), false);
});
test('big backups work, and a backup says what it holds', async () => {
  const big = { ...state, tx: Array.from({ length: 20000 }, (_, i) => ({ id: String(i), acc: 'a', date: '2026-01-01', amount: -i, desc: 'PAYMENT ' + i })) };
  assert.equal((await L.unlock(await L.lock(big, 'correct horse'), 'correct horse')).tx.length, 20000);
  assert.deepEqual(L.about(state), { accounts: 1, payments: 2, from: '2026-01-01', to: '2026-02-01', saved: null }); assert.throws(() => L.about({ v: 1 }), /not a BankGlance/);
});
test('names save, clear and survive a restore', () => {
  const s = empty(); ops.rename(s, { key: 'acorn pay', name: '  My job ' }); assert.equal(s.names['acorn pay'], 'My job');
  const c = structuredClone(s); c.names.bad = { x: 1 }; ops.restore(s, { data: c }); assert.deepEqual(s.names, { 'acorn pay': 'My job' });
  ops.rename(s, { key: 'acorn pay', name: '' }); assert.deepEqual(s.names, {}); ops.backedUp(s, {}, '2026-12-27'); assert.equal(s.backupAt, '2026-12-27');
});
