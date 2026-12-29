import { BGFun } from './bg.js';
import { data, called, visit } from './store.svelte.js';
import { MODULES } from '../modules.js';
import { proper } from './format.js';
// A shop or a person is remembered by the bank's own words, so renaming or merging them keeps the note.
const same = (n, on, at) => n.on === on && (n.key === at || (on === 'shop' && BGFun.shopKey(data.input, n.key) === BGFun.shopKey(data.input, at)) || (on === 'person' && BGFun.personKey(data.input, n.key) === BGFun.personKey(data.input, at)));
export const notesOn = (on, at) => (at ? (data.S.stickies || []).filter((n) => same(n, on, at)) : []);
export const whereIs = (n) => (n.on === 'page' ? (MODULES[n.key]?.up ? `${MODULES[n.key].up.name}: ${MODULES[n.key].name}` : MODULES[n.key]?.name) : n.on === 'acc' ? data.S.accounts[n.key]?.name : n.on === 'person' ? proper(called(n.key)) : called(n.key)) || n.name || 'Somewhere that has gone';
export function openNote(n) {
  if (n.on === 'page') location.hash = MODULES[n.key] ? n.key : 'home';
  else if (n.on === 'acc') visit('transactions', { acc: n.key });
  else if (n.on === 'shop') visit('shops', { key: BGFun.shopKey(data.input, n.key) });
  else visit('people', { key: BGFun.personKey(data.input, n.key) });
}
