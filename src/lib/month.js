import { BG, BGDays } from './bg.js';
import { data, called, payee } from './store.svelte.js';
// What's known to be coming, with your names for things.
export const coming = (until) => BGDays.calendarOf(data.input, data.S, until).map((e) => ({ ...e, name: e.desc ? `Refund from ${payee({ desc: e.desc, amount: 1 })}` : e.kind === 'in' || (e.kind === 'out' && !e.about) ? called(e.name) : e.name }));
export const dayAfter = (d, n = 1) => BG.addDays(d, n);
