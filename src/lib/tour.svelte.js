import { GUIDE } from '../guide.js';

// Which tour is showing, and which screens have had theirs opened. That belongs to this browser only.
const get = () => { try { return JSON.parse(localStorage.getItem('toured')) || []; } catch { return []; } };
export const tour = $state({ id: '', seen: get() });
export function show(id) {
  tour.id = id;
  if (tour.seen.includes(id)) return;
  mark([...tour.seen, id]);
}
function mark(ids) { tour.seen = ids; try { localStorage.setItem('toured', JSON.stringify(ids)); } catch { /* Private windows may refuse. */ } }
// Each screen shows its tour the first time it's opened. These stop that, or start it again.
export const skipAll = () => { tour.id = ''; mark(Object.keys(GUIDE)); };
export const reset = () => mark([]);
export const seen = () => Object.keys(GUIDE).filter((id) => tour.seen.includes(id)).length;
const titled = (main, text) => { const h = [...main.querySelectorAll('h1, h2')].find((x) => x.textContent.trim().startsWith(text)); return h && (h.closest('.card, .hero') || h); };
// The part of the page a step is about, or nothing if it isn't there.
export function spot(step) {
  const main = document.querySelector('main');
  for (const at of [step.at].flat()) {
    const el = at && (/^[.#]|^td /.test(at) ? main.querySelector(at) : titled(main, at));
    if (el?.getClientRects().length) return el;
  }
  return null;
}
export const nameOf = (step) => step.name || [step.at].flat()[0];
