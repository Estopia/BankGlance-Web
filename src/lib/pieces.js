import { BGFun, BGKeep } from './bg.js';
import { data, called, catName } from './store.svelte.js';
import { niceDate } from './format.js';

// What a chart or a search is about, in words.
let shops = [], from = null;
const shopList = () => { if (from !== data.input) { from = data.input; shops = BGFun.shops(data.input); } return shops; };
export function pieceName({ type, key }) {
  if (type === 'cat') return catName(key);
  if (type === 'tag') return data.S.tags?.find((t) => t.id === key)?.name || 'A tag you removed';
  if (type === 'acc') return data.accounts.find((a) => a.id === key)?.name || 'An account you removed';
  const s = shopList().find((x) => x.key === key); return s ? called(s.desc) : 'A shop with no payments now';
}
export const PIECES = { cat: 'Category', shop: 'Shop', tag: 'Tag', acc: 'Account balance' };
export const choices = (type) => (type === 'cat' ? data.cats.filter((c) => !c.hidden && !['Income', 'Interest'].includes(c.id)).map((c) => [c.id, c.name]) : type === 'tag' ? (data.S.tags || []).map((t) => [t.id, t.name]) : type === 'acc' ? data.accounts.filter((a) => a.balance != null).map((a) => [a.id, a.name + (a.bank ? ` (${a.bank})` : '')]) : shopList().slice(0, 150).map((s) => [s.key, called(s.desc)]));
export function searchWords(q) {
  const when = q.range === 'own' ? [q.from && `from ${niceDate(q.from, true)}`, q.to && `to ${niceDate(q.to, true)}`].filter(Boolean).join(' ') || 'any time' : BGKeep.RANGES[q.range].toLowerCase();
  return [q.words && `"${q.words}"`, q.cat && (q.cat === 'skip' ? 'Not counted' : catName(q.cat)), q.acc && pieceName({ type: 'acc', key: q.acc }), q.tag && pieceName({ type: 'tag', key: q.tag }), when].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase());
}
