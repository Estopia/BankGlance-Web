import { BG, BGOps, BGPlans, BGKeeper } from './bg.js';
import { calm } from './format.js';
import { paint, view, follow, hide } from './look.svelte.js';
import { iconOf } from './icons.js';

// waiting, missing (no extension), off (not connected), stale (extension reloaded), locked (needs the PIN) or on. `pin` is the lock's minutes, when there is one, and `lock` says if it's a PIN or a password.
// `keeps` is an extension that only reads and keeps, so changes are made here. Before 0.50 the extension made them itself.
export const link = $state({ status: 'waiting', version: '', pin: null, lock: null, keeps: false, resetAt: null });
// Opens the setup guide again.
export const start = $state({ open: false });
export const toast = $state({ text: '', undo: null });

// `saved` has your rules applied to its payments, for showing. `raw` is exactly what's stored, for backups.
let saved = $state.raw(BGOps.empty()), raw = $state.raw(BGOps.empty());
// What category a name on its own would be, worked out once.
const sorted = new Map();
function take(state) { raw = state; saved = { ...state, tx: BG.settle(state) }; sorted.clear(); }
const accounts = $derived(Object.values(saved.accounts).map((a) => ({ ...a, name: calm(a.name) })));
const transfers = $derived(BG.markTransfers(saved.tx, accounts));
// Monthly bills, and each yearly one on the day it's next due.
const bills = $derived(BGPlans.billsOf(saved));
const due = $derived(BGPlans.upcoming(accounts, saved.tx, transfers, bills, BG.today(), { orders: saved.orders }));
const input = $derived({ accounts, tx: saved.tx, transfers, bills, orders: saved.orders, settings: saved.settings, learned: saved.learned, incomes: saved.incomes, incomeNo: saved.incomeNo, names: saved.names, cats: saved.cats, snapshots: saved.snapshots, invoices: saved.invoices });
const plan = $derived(BGPlans.paydayPlan({ accounts, tx: saved.tx, transfers, bills, orders: saved.orders, settings: saved.settings, learned: saved.learned, incomes: saved.incomes, incomeNo: saved.incomeNo, invoices: saved.invoices, names: saved.names }));
const cats = $derived(BG.categories(saved.cats)), catNames = $derived(Object.fromEntries(cats.map((c) => [c.id, c.name])));
const safe = $derived(BG.safeToSpend({ accounts, bills: due.list, payday: saved.settings.payday, weekendsEarly: saved.settings.weekendsEarly, buffer: saved.settings.buffer }));
export const data = {
  // The daily amount and everything it's made of.
  get safe() { return safe; },
  get S() { return saved; },
  get raw() { return raw; },
  // Every category, with your names for them. Hidden ones are marked.
  get cats() { return cats; },
  get accounts() { return accounts; },
  get transfers() { return transfers; },
  // Bills, savers and standing orders still to go out, and the plan up to payday.
  get due() { return due; },
  get plan() { return plan; },
  // What the forecast and the look back work from.
  get input() { return input; },
};
// A payment's name: yours if you've given it one, or the bank's without the reference numbers.
export const called = (s = '') => saved.names?.[BGPlans.nameKey(s)] || calm(BGPlans.payerName(s));
export const catName = (id) => catNames[id] || id;
export const payee = (t) => (BG.isInterest(t) ? 'Interest' : called(t.desc));

export function catOfName(desc, plus = false) {
  const k = `${plus}${desc}`;
  if (!sorted.has(k)) sorted.set(k, /^Into /.test(desc) ? 'Transfer' : BG.categorise(BG.settle({ ...raw, cash: null, split: {}, tx: [{ id: '-', date: BG.today(), amount: plus ? 1 : -1, desc }] })[0], raw.learned));
  return sorted.get(k);
}
// The icon for a payment, a name or a category.
export function iconFor({ t, desc, cat, plus }) {
  if (t) desc = t.desc;
  const c = cat || (t && transfers.has(t.id) ? 'Transfer' : t?.id ? BG.categorise(t, saved.learned) : catOfName(desc || '', plus)), own = desc && saved.icons?.shops?.[BGPlans.nameKey(desc)];
  return iconOf(c, own || saved.icons?.cats?.[c]);
}

// A price as hours of your work, or nothing until you've said what an hour pays. Hidden with the amounts, as it would give them away.
export function work(p) {
  if (!saved.hourly || view.hidden || !(p > 0)) return '';
  let m = Math.max(1, Math.round((p / saved.hourly) * 60));
  if (m >= 600) return `about ${Math.round(m / 60).toLocaleString('en-GB')} h of work`;
  if (m >= 60) m = Math.round(m / 5) * 5;
  return `about ${[m >= 60 && `${Math.floor(m / 60)} h`, m % 60 && `${m % 60} min`].filter(Boolean).join(' ')} of work`;
}

// Beside another page, this one is a frame, and the page around it passes everything on. Only this site can put it in one.
export const framed = window.parent !== window;
const up = framed ? window.parent : window;
const send = (m) => up.postMessage({ from: 'bankglance-site', ...m }, location.origin);
export const tellUp = (m) => { if (framed) send(m); };
// The frames this page has open, and the last thing the extension said, for one that has only just opened.
const frames = () => [...document.querySelectorAll('iframe.pane')].map((f) => f.contentWindow);
let last = null;
const pass = (to, m) => to.postMessage({ from: 'bankglance-extension', ...m }, location.origin);
function relay(from, m) {
  if (m.type === 'hello') { if (last) pass(from, last); }
  else if (m.type === 'hide') { hide(!!m.on); for (const f of frames()) if (f !== from) pass(f, { type: 'hidden', on: view.hidden }); }
  else if (m.type === 'op') ask(m.op, m.args).then((r) => pass(from, { type: 'reply', id: m.id, ok: true, result: r.result, undo: r.undo }), (e) => pass(from, { type: 'reply', id: m.id, ok: false, error: e.message }));
}
const waiting = new Map();
let n = 0;

window.addEventListener('message', (e) => {
  if (e.origin !== location.origin) return;
  if (!framed && e.data?.from === 'bankglance-site' && e.source !== window && frames().includes(e.source)) return relay(e.source, e.data);
  if (e.source !== up || e.data?.from !== 'bankglance-extension') return;
  const m = e.data;
  if (!framed && ['state', 'locked', 'off', 'stale'].includes(m.type)) { const { inbox, shown, ...rest } = m; last = m.type === 'state' && m.state === undefined ? { ...rest, state: raw } : rest; for (const f of frames()) pass(f, last); }
  if (m.type === 'state') {
    link.version = m.version; link.pin = m.pin ?? null; link.lock = m.lock ?? (m.pin ? 'pin' : null); link.keeps = !!m.keeps; follow(m.hidden);
    // A page beside another gets everything from that one, which is the only one to change anything.
    if (m.keeps && !framed) keeper.arrive(m); else show(m.state);
    link.status = 'on';
  }
  else if (m.type === 'locked') { keeper.forget(); link.status = 'locked'; link.version = m.version; link.keeps = !!m.keeps; link.lock = m.lock || 'pin'; link.resetAt = m.resetAt; toast.text = ''; toast.undo = null; take(BGOps.empty()); }
  else if (m.type === 'off' || m.type === 'stale') { keeper.forget(); link.status = m.type; take(BGOps.empty()); }
  else if (m.type === 'hidden') hide(!!m.on, false);
  else if (m.type === 'visit') visit(m.to, m.pick);
  else if (m.type === 'reply') { waiting.get(m.id)?.(m); waiting.delete(m.id); }
});
function show(state) { take(state || BGOps.empty()); paint(saved.look); if (state && !state.regularSet && !framed) op('upgrade').catch(() => {}); }
// ---- making changes here ----
// Everything this page saves goes through one keeper, and pages beside it are shown each new version.
const keeper = BGKeeper.keeper({
  call: (name, args) => wire(name, args).then((m) => m.result),
  changed: (state) => { show(state); if (last?.type === 'state') { last = { ...last, state }; for (const f of frames()) pass(f, last); } },
  // Reminders take a moment to work out, so they wait until you've stopped changing things.
  remind: () => { clearTimeout(later); later = setTimeout(() => (window.requestIdleCallback || setTimeout)(() => keeper.saveReminders().catch(() => {})), 900); },
});
let later;
export function hello() {
  send({ type: 'hello' });
  setTimeout(() => { if (link.status === 'waiting') link.status = 'missing'; }, 1500);
}

export const op = (name, args) => ask(name, args).then((m) => m.result);
const ask = (name, args = {}) => (link.keeps && !framed ? keeper.run(name, $state.snapshot(args)) : wire(name, args));
// Encrypting everything for the first time can take a while.
function wire(name, args = {}) {
  const id = ++n;
  return new Promise((done, fail) => {
    const slow = setTimeout(() => { waiting.delete(id); fail(new Error('BankGlance did not answer. Refresh this page.')); }, { setPassword: 300000, unlock: 60000 }[name] || 10000);
    waiting.set(id, (m) => { clearTimeout(slow); m.ok ? done(m) : fail(new Error(m.error)); });
    send({ type: 'op', id, op: name, args: $state.snapshot(args) });
  });
}

// Opens a screen with something already picked, such as one shop. The screen asks for it with `arrive` as it starts.
export const visits = $state({ n: 0 });
let going = null;
// With pages side by side, the one you're using opens it.
export const beside = { visit: null };
export function visit(to, pick = {}) { if (beside.visit) return beside.visit(to, $state.snapshot(pick)); going = { to, pick }; visits.n++; location.hash = to; }
export function arrive(id) { if (going?.to !== id) return {}; const { pick } = going; going = null; return pick; }

let timer;
// With `undo`, the message has a button that takes that change back.
export function say(text, undo = null) { toast.text = text; toast.undo = undo; clearTimeout(timer); timer = setTimeout(() => { toast.text = ''; toast.undo = null; }, undo ? 7000 : 4000); }
export const undo = ({ redo = false, id = null } = {}) => op('undo', { redo, id }).then((r) => say(`${redo ? 'Put back' : 'Undone'}: ${r.what}`), (e) => say(e.message));
// Makes a change, says how it went, and answers true if it saved.
export const go = (name, args, done) => ask(name, args).then(({ result: r, undo }) => { if (done) say(typeof done === 'function' ? done(r) : done, undo); return true; }, (e) => { say(e.message); return false; });
// The same, but answers with what the change gave back, such as a new id, or null if it didn't save.
export const make = (name, args) => op(name, args).catch((e) => { say(e.message); return null; });
