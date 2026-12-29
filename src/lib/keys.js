import { MODULES, isOn } from '../modules.js';
// G, then one of these. Yours are saved over the top, and a key only ever opens one page.
const START = { home: 'h', spend: 's', plan: 'p', income: 'i', invoices: 'v', forecast: 'f', transactions: 't', cash: 'c', everything: 'e', savings: 'a', interest: 'r', future: 'u', debts: 'o', costs: 'b', wishes: 'w', week: 'k', months: 'm', flow: 'j', year: 'y', shops: 'q', checks: 'x', receipts: 'd', tags: 'g', people: 'l', fun: 'z', categories: 'n', setup: '1', help: '0' };
// Each page's key, by its id. An empty one has none.
export function keysOf(S) {
  const own = S.shortcuts || {}, taken = new Set(Object.values(own).filter(Boolean));
  return Object.fromEntries(Object.keys(MODULES).map((id) => [id, own[id] ?? (START[id] && !taken.has(START[id]) ? START[id] : '')]));
}
// The page a key opens, leaving out any that are switched off.
export const pageFor = (S, key) => Object.entries(keysOf(S)).find(([id, k]) => k === key && isOn(MODULES[id], S.off || {}))?.[0];
