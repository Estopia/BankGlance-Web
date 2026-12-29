import { called, catName } from './store.svelte.js';
import { fmt, niceDate, monthName, today } from './format.js';

// Answers come as words with amounts, dates, places and categories left as they are, so names and hidden amounts work the same as everywhere else.
const word = (x) => (typeof x === 'string' ? x : x.money != null ? fmt(x.money) : x.date ? niceDate(x.date, x.date.slice(0, 4) !== today().slice(0, 4)) : x.who ? called(x.who) : x.cat ? catName(x.cat) : x.month ? monthName(x.month) : '');
export const tell = (parts) => (parts || []).map(word).join('');
