import { BG } from './bg.js';
import { view } from './look.svelte.js';

export const { today, daysBetween } = BG;
// Every amount on every screen goes through here, so hiding them hides them all.
export const fmt = (p, o) => { const s = BG.fmt(p, o); return view.hidden ? s.replace(/£.*/, '£•••') : s; };
export const KINDS = { everyday: 'Everyday', savings: 'Savings', regular: 'Regular savers', investments: 'Investments', bonds: 'Premium Bonds' };
const date = (d, o) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
export const niceDate = (d, y) => date(d, { day: 'numeric', month: 'short', ...(y && { year: 'numeric' }) });
export const longDate = (d) => date(d, { weekday: 'short', day: 'numeric', month: 'short' });
export const monthName = (m) => date(m + '-01', { month: 'long', year: 'numeric' });
export const shortMonth = (m) => date(m + '-01', { month: 'short' });
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const age = (d) => { const n = daysBetween(d, today()); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };
export const total = (list) => list.reduce((s, a) => s + (a.balance || 0), 0);
// Typed amounts, with or without the pound sign or pence.
export const pence = (v) => { const m = BG.parseMoney(String(v).trim().replace(/^([-−]?)£?(\d[\d,]*)$/, '$1$2.00').replace(/(\.\d)$/, '$10'), true); return m ? (m.sign || 1) * m.pence : null; };
export const pounds = (p) => (p ? (p / 100).toFixed(2) : '');
export const values = (form) => Object.fromEntries(new FormData(form));

export const RATE_FROM = { bank: 'Rate read from your bank.', worked: 'Rate worked out from interest already paid.' };
export const rateText = (rate, from) => `${from === 'worked' ? 'About ' : ''}${rate}%`;

export const { calm } = BG;
// Every word of a person's name gets a capital, even short ones like ROY.
export const proper = (s = '') => s.replace(/\p{L}[\p{L}'’]*/gu, (w) => (w.length > 1 && w === w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : w));
// Three to six round amounts between two values.
export function ticksFor(lo, hi) {
  const rough = (hi - lo) / 4, ten = 10 ** Math.floor(Math.log10(rough)), step = [1, 2, 2.5, 5, 10].map((n) => n * ten).find((n) => n >= rough * 0.75);
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(Math.round(v));
  return out;
}

// Where you log in, taken from each bank's own website (27 Dec 2026).
export const { LOGIN } = BG;

// The last day of your school or college term, if you've typed one and it hasn't passed.
export const termEnd = (S) => (S.term >= today() ? S.term : null);
