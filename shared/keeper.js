// Makes every change to the saved data, and hands the result to the extension to keep. The extension never looks inside what it's given,
// so anything new only needs this side to change. `call(op, args)` asks the extension for something. No DOM, so it can be tested without a browser.
(function (root) {
  const { BG, BGOps, BGUndo, BGFun } = root, clone = (v) => JSON.parse(JSON.stringify(v));
  // A copy of everything from the start of each day it changes, for two weeks, and the last few from before something big.
  const DAYS = 14, EXTRA = 3, STEPS = 30;
  // Every change you make, newest last. A big one, or an old one when there's a lot, keeps its line but can't be put back.
  const LOG = { most: 200, days: 60, each: 3e5, all: 4e6 };
  // Raise GUIDE when guideOf says something new, so everyone's gets written again.
  const AHEAD = 14, GUIDE = 1;
  // Reminders worked out from what's come in and gone out. Once a bank has been read again they may no longer be true, so they wait.
  const MAY_CHANGE = ['late', 'low', 'limit', 'move', 'gap', 'refund', 'invoice', 'owed', 'shift'];
  // These come with figures for a week that hasn't finished yet, so ahead of time they're only told as ready.
  const NOT_YET = ['week', 'roundup', 'limit', 'record', 'milestone'];
  // These only come from payments already read, so another day brings no new ones. They're news for a few days.
  const NEWS = ['odd', 'price', 'cancelled', 'record', 'milestone', 'rate'], NEWS_DAYS = 3;
  // Where pressing each kind of reminder goes. Anything else opens Spend.
  const PAGE = { shift: 'income/shifts', contract: 'checks/contracts', card: 'cash/cards', note: 'home/notes', own: 'checks/mine', doc: 'checks/dates', vehicle: 'costs/car', capsule: 'fun/capsule', checkin: 'months/checkin', meter: 'plan/meters', gap: 'checks/missing', limit: 'week', offer: 'savings/offers', rate: 'interest/rates', tax: 'invoices/tax', move: 'plan', late: 'income', price: 'months', backup: 'setup', owed: 'people', ends: 'savings', odd: 'checks', refund: 'checks', trial: 'checks', cancelled: 'checks', yearly: 'checks', week: 'week', roundup: 'savings', milestone: 'future', invoice: 'invoices', low: 'forecast', receipt: 'receipts', record: 'fun' };

  // What the extension needs to know to say what's left to read. It's the only part of the data it understands.
  function guideOf(s) {
    const keys = {}; for (const [k, id] of Object.entries(s.keys || {})) (keys[id] ||= []).push(k);
    return {
      v: GUIDE, accounts: Object.values(s.accounts).filter((a) => a.bank && !a.manual).map((a) => ({ id: a.id, bank: a.bank, name: a.name, seenAs: a.seenAs || null, last4: a.last4 || null, keys: keys[a.id] || [], at: a.balanceAt || null, txAt: a.txAt || null, need: !!a.balanceAt && a.kind !== 'bonds' })),
      ignored: keys.ignore || [], waiting: Object.keys(s.pending || {}),
      stale: { on: !!s.alerts?.stale, days: { ...s.stale } }, look: ['light', 'dark', 'black'].includes(s.look?.mode) ? s.look.mode : 'auto',
    };
  }

  // Every reminder due in the next two weeks, with the days it can be shown on. `from` is the first of them.
  // One day at a time, so a page can stay quick while it works them out.
  function* remindersByDay(s, now, days) {
    if (!BG.ALERTS.some((k) => s.alerts?.[k] && k !== 'stale')) return [];
    const by = new Map(), state = { ...s, alerts: { ...s.alerts, stale: false } }, later = { ...state, alerts: { ...state.alerts, ...Object.fromEntries(NEWS.map((k) => [k, false])) } };
    for (let n = 0; n < days; n++) {
      if (n) yield;
      const on = BG.addDays(now, n);
      for (const a of BGFun.alerts(n ? later : state, on)) {
        const had = by.get(a.id), kind = a.id.split('|')[0];
        if (had) { had.to = on; if (n) had.later = { ...had.later, [on]: a.text }; continue; }
        by.set(a.id, { id: a.id, title: a.title, text: n && NOT_YET.includes(kind) ? 'Open BankGlance to see it.' : a.text, from: on, to: NEWS.includes(kind) ? BG.addDays(on, NEWS_DAYS) : on, page: PAGE[kind] || 'spend', wait: MAY_CHANGE.includes(kind) });
      }
    }
    // "In 3 days" has to say something else tomorrow.
    return [...by.values()].map(({ later, ...x }) => (later && Object.values(later).some((t) => t !== x.text) && !(x.from > now && x.text === 'Open BankGlance to see it.') ? { ...x, texts: later } : x));
  }

  function remindersOf(s, now = BG.today(), days = AHEAD) { const work = remindersByDay(s, now, days); for (;;) { const { done, value } = work.next(); if (done) return value; } }

  // `changed` hears about every new state. `remind` is told when it's worth working out the reminders again.
  function keeper({ call, changed = () => {}, remind = () => {} }) {
    // What's saved now, and which version of it: { rev, state, inbox, shown }.
    let held = null, kept = {}, queue = Promise.resolve(), told = false, guided = false;
    const inTurn = (work) => { const job = queue.then(work); queue = job.catch(() => {}); return job; };
    const now = () => { if (!held) throw new Error('BankGlance is locked, or not connected.'); return held; };

    // The latest from the extension. Without `state`, only the pages waiting have changed.
    function arrive(m) {
      if (m.state === undefined) { if (held && m.rev === held.rev) held.inbox = m.inbox || []; }
      else if (!held || m.rev >= held.rev) { if (!held || m.rev !== held.rev) kept = {}; held = { rev: m.rev, state: m.state || BGOps.empty(), inbox: m.inbox || [], shown: m.shown || held?.shown || [] }; changed(held.state); }
      if (held?.inbox.length) inTurn(absorb).catch(() => {});
      if (held && m.guide !== undefined && m.guide !== GUIDE && !guided) { guided = true; inTurn(() => commit(async () => ({}))).catch(() => {}); }
      if (held && !told) { told = true; const news = held.shown.filter((id) => !held.state.told?.[id]); if (news.length) change('told', { ids: news }).catch(() => {}); inTurn(sweep).catch(() => {}); remind(); }
    }
    const reload = async () => arrive(await call('load', {}));
    function forget() { held = null; kept = {}; told = guided = false; }

    // Something else that's saved: the list of changes, a day's copy. It's kept to hand until the data moves on.
    async function box(name, or) { now(); if (!Object.hasOwn(kept, name)) kept[name] = (await call('get', { names: [name] }))[name] ?? null; return clone(kept[name] ?? or); }

    // Does some work on a copy, then saves it all at once. If another tab saved first, it starts again from what that one saved.
    async function commit(work) {
      for (let go = 0; go < 12; go++) {
        const base = now(), state = clone(base.state), out = await work(state);
        if (!out) return {};
        const next = clone(out.state || state), put = { ...out.put, state: next, guide: guideOf(next) };
        const r = await call('save', { rev: base.rev, put, drop: out.drop || [], clear: out.clear || [] });
        if (r.conflict) { await reload(); continue; }
        const inbox = now().inbox.filter((x) => !out.clear?.includes(x.id));
        kept = { ...kept, ...out.put }; for (const k of out.drop || []) delete kept[k];
        held = { ...held, rev: r.rev, state: next, inbox }; changed(next); remind();
        return out.reply || {};
      }
      throw new Error('Another tab keeps changing things. Close it and try again.');
    }

    // ---- what goes with a change ----
    // `why` names a copy made before something big. Nothing to do if today already has one.
    async function daily(state, why = null) {
      const list = await box('days', []), on = BG.today();
      if (!Object.keys(state.accounts).length || (!why && list.some((d) => d.on === on && !d.why))) return { list, put: {}, drop: [] };
      const id = why ? `${on}-${Date.now()}` : on, all = [...list, { id, on, at: Date.now(), why, payments: state.tx.length, accounts: Object.keys(state.accounts).length, photos: (state.receipts || []).map((r) => r.id) }];
      // Going back and forth a lot must not push out the days themselves.
      const gone = new Set([...all.filter((d) => d.why && !d.keep).slice(0, -EXTRA), ...all.filter((d) => !d.why).slice(0, -DAYS)].map((d) => d.id)), days = all.filter((d) => !gone.has(d.id));
      return { list: days, put: { [`day:${id}`]: clone(state), days }, drop: [...gone].map((x) => `day:${x}`) };
    }
    async function noted(x) {
      let list = [...(await box('log', [])), { id: root.crypto.randomUUID(), at: Date.now(), ...x }].slice(-LOG.most).filter((e) => Date.now() - e.at < LOG.days * 864e5), room = LOG.all;
      return list.reverse().map((e) => { if (!e.d) return e; const size = e.size ||= JSON.stringify(e.d).length; if (size <= LOG.each && (room -= size) >= 0) return e; const { d, size: _, twins, ...rest } = e; return rest; }).reverse();
    }
    // `on` is whether it's been put back.
    const marked = (list, id, on) => list.map((e) => { if (e.id !== id) return e; const { back, ...rest } = e; return on ? { ...rest, back: Date.now() } : rest; });
    // What Undo works from, newest last. Kept in memory only, so closing Chrome clears it.
    const steps = async () => ({ undo: [], redo: [], ...(await box('temp:steps', {})) });

    // ---- changes ----
    // Pages read since this was last open, oldest first, each on the day it was read.
    async function absorb() {
      if (!held?.inbox.length) return;
      await commit(async (state) => {
        const pages = now().inbox; if (!pages.length) return null;
        const { put, drop } = await daily(state);
        // One that can't be added mustn't hold up the rest, or leave half of itself behind.
        let next = state; for (const x of pages) { if (!x.page) continue; const was = clone(next); try { BGOps.ops.capture(next, { bank: x.bank, page: x.page }, x.on); } catch { next = was; } }
        return { state: next, put, drop, clear: pages.map((x) => x.id) };
      });
    }
    function change(name, args = {}) {
      return inTurn(() => commit(async (state) => {
        const before = BGOps.canUndo(name) ? clone(state) : null, { put, drop } = await daily(state, name === 'restore' ? 'Before you restored a backup' : null);
        const result = BGOps.ops[name](state, clone(args));
        if (name === 'restore') return { put: { ...put, 'temp:steps': null, log: await noted({ name, what: 'restoring a backup' }) }, drop, reply: { result } };
        const after = clone(state), d = before && BGUndo.diff(before, after);
        if (!d) return { put, drop, reply: { result } };
        const s = await steps(), id = root.crypto.randomUUID();
        return {
          put: { ...put, 'temp:steps': { undo: [...s.undo, { id, name, d }].slice(-STEPS), redo: [] }, log: await noted({ id, name, what: BGOps.whatWas(name), about: BGOps.aboutOf(args, before, after), d, twins: BGUndo.twins(d, after) }) },
          drop, reply: { result, undo: id },
        };
      }));
    }
    // Takes back the last change, or puts it back again. With `id`, only if that's still the last one.
    const undo = ({ redo = false, id = null } = {}) => inTurn(async () => {
      let failed = null;
      const r = await commit(async (state) => {
        const s = await steps(), from = redo ? s.redo : s.undo, to = redo ? s.undo : s.redo, last = from[from.length - 1];
        if (!last || (id && last.id !== id)) throw new Error(id ? "You've changed something else since. Press Undo again from there." : redo ? 'Nothing to put back.' : 'Nothing to undo.');
        const was = BGUndo.back(last.d, state), d = BGUndo.diff(state, was); from.pop();
        if (!d) { failed = "That can't be undone any more, as it has changed since."; return { put: { 'temp:steps': s } }; }
        to.push({ ...last, d });
        return { state: was, put: { 'temp:steps': s, log: marked(await box('log', []), last.of || last.id, last.of ? redo : !redo) }, reply: { result: { what: BGOps.whatWas(last.name) } } };
      });
      if (failed) throw new Error(failed);
      return r;
    });
    const putBack = ({ id }) => inTurn(() => commit(async (cur) => {
      const list = await box('log', []), e = list.find((x) => x.id === id); if (!e?.d || e.back) throw new Error("That one can't be put back.");
      const copy = await daily(cur), { state, all } = BGUndo.putBack(e, cur, BGOps.tidy), d = BGUndo.diff(cur, state), s = await steps(), step = root.crypto.randomUUID();
      return { state, put: { ...copy.put, log: marked(list, id, true), 'temp:steps': { undo: [...s.undo, { id: step, name: e.name, d, of: id }].slice(-STEPS), redo: [] } }, drop: copy.drop, reply: { result: { what: e.what, all }, undo: step } };
    }));
    const goBack = ({ id }) => inTurn(() => commit(async (state) => {
      const list = await box('days', []), copy = list.some((d) => d.id === id) && (await call('get', { names: [`day:${id}`] }))[`day:${id}`];
      if (!copy) throw new Error('That copy is gone.');
      const { put, drop } = await daily(state, 'Before you went back'), { told: had, backupAt } = state;
      BGOps.ops.restore(state, { data: copy });
      // What you've been told since, and your last backup, still happened.
      state.told = { ...state.told, ...had }; if (backupAt) state.backupAt = backupAt;
      return { put: { ...put, 'temp:steps': null, log: await noted({ name: 'goBack', what: 'going back to an earlier day' }) }, drop, reply: { result: { on: list.find((d) => d.id === id).on } } };
    }));
    const wipe = () => inTurn(async () => { await call('wipe', {}); kept = {}; held = { ...held, rev: -1, state: BGOps.empty(), inbox: [], shown: [] }; await reload(); return {}; });

    // Receipt photos, each saved on its own. With `data` it saves one, without it gives one back.
    const okPhoto = (d) => typeof d === 'string' && d.length < 4e6 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(d);
    const photo = ({ id, data }) => inTurn(async () => {
      if (!now().state.receipts?.some((r) => r.id === id)) throw new Error('That receipt is gone.');
      const name = `photo:${id}`; if (data === undefined) return { result: (await call('get', { names: [name] }))[name] ?? null };
      if (!okPhoto(data)) throw new Error("That photo can't be used. Try a JPEG or PNG.");
      await call('save', { put: { [name]: data } }); return { result: true };
    });
    // Clears photos whose receipt is gone, but not while Undo or an earlier day could still bring one back.
    async function sweep() {
      const s = await steps(); if ([...s.undo, ...s.redo].some((x) => /Receipt$/.test(x.name))) return;
      const need = new Set([...(now().state.receipts || []).map((r) => r.id), ...(await box('days', [])).flatMap((d) => d.photos || [])].map((id) => `photo:${id}`)), old = (await call('names', {})).filter((n) => n.startsWith('photo:') && !need.has(n));
      if (old.length) await call('save', { drop: old });
    }
    // Works out the reminders and leaves them with the extension.
    // Nothing waits for it, and it stops if something changes meanwhile, as that starts it again.
    async function saveReminders() {
      const at = held; if (!at || at.inbox.length) return;
      const work = remindersByDay(at.state, BG.today(), AHEAD);
      for (;;) { const { done, value } = work.next(); if (held?.rev !== at.rev) return; if (done) return inTurn(async () => { if (held?.rev === at.rev) await call('save', { put: { remind: value } }); }); await new Promise((r) => setTimeout(r)); }
    }

    const ALSO = {
      undo, putBack, goBack, photo, wipe,
      history: () => inTurn(async () => ({ result: (await box('log', [])).map(({ d, twins, size, ...e }) => ({ ...e, can: !!d && !e.back })).reverse() })),
      days: () => inTurn(async () => ({ result: (await box('days', [])).map(({ photos, ...d }) => d).reverse() })),
    };
    // Things only the extension can do: its lock, and going round the banks.
    const THEIRS = ['round', 'refresh', 'unlock', 'lock', 'setPin', 'resetPin', 'setPassword', 'active'];
    // Answers { result, undo }, the same as an older extension does.
    async function run(name, args = {}) {
      if (THEIRS.includes(name)) return { result: await call(name, args) };
      if (Object.hasOwn(ALSO, name)) return ALSO[name](args);
      if (name === 'capture' || !Object.hasOwn(BGOps.ops, name)) throw new Error("BankGlance doesn't know how to do that.");
      return change(name, args);
    }
    return { arrive, run, forget, reload, sweep: () => inTurn(sweep), saveReminders, idle: () => queue, get held() { return held; } };
  }

  root.BGKeeper = { keeper, guideOf, remindersOf };
  if (typeof module !== 'undefined') module.exports = root.BGKeeper;
})(globalThis);
