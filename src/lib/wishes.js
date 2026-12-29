import { BGMore, BGPlans } from './bg.js';
import { data } from './store.svelte.js';
import { niceDate, today } from './format.js';

// Everything still wanted, in order, with when you could buy it. Looks as far ahead as "Can I afford it?" does.
export function wanted() {
  const list = (data.S.wishes || []).filter((w) => !w.bought), everyday = data.accounts.some((a) => a.kind === 'everyday' && a.balance != null);
  if (!list.length) return [];
  return BGMore.wishes(everyday ? BGPlans.forecast(data.input, { days: 119, daily: data.S.daily ?? null }).points : null, list, data.S.settings.buffer);
}
export const when = (x) => (x.answer === 'yes' ? 'Now' : x.answer === 'wait' ? niceDate(x.on, x.on.slice(0, 4) !== today().slice(0, 4)) : x.answer === 'no' ? 'Not in the next 3 months' : 'Not known yet');
