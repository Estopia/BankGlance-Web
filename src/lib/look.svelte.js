// How the site looks, and whether amounts are hidden. The theme is saved with your data, with a copy here so the page starts in the right colours.
// Hiding amounts belongs to this browser only.
const box = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* Private windows may refuse. */ } } };
export const MODES = { auto: 'Match this computer', light: 'Light', dark: 'Dark', black: 'Extra black' };
// The colours themselves are in app.css.
export const ACCENTS = ['yellow', 'orange', 'red', 'pink', 'purple', 'blue', 'teal', 'green'];
// A theme tints every background, and picks the colour that goes with it. You can still change that after.
export const THEMES = { none: { name: 'Plain', accent: 'yellow' }, ocean: { name: 'Ocean', accent: 'teal' }, forest: { name: 'Forest', accent: 'green' }, sunset: { name: 'Sunset', accent: 'orange' }, berry: { name: 'Berry', accent: 'pink' }, paper: { name: 'Paper', accent: 'orange' }, mono: { name: 'Grey', accent: 'yellow' } };
export const SPACES = { compact: 'Compact', normal: 'Normal', roomy: 'Roomy' }, SIZES = { small: 'Small', normal: 'Normal', large: 'Large', huge: 'Extra large' }, CORNERS = { square: 'Square', normal: 'Normal', round: 'Round' };

export const view = $state({ hidden: box.get('hidden') === 'yes' });
const mark = () => { document.documentElement.toggleAttribute('data-hidden', view.hidden); };
// Your own words can have amounts in them too.
export const veil = (s) => (view.hidden ? String(s).replace(/£\s?[\d,.]*\d/g, '£•••') : s);
// The extension's popup follows along, and can change it too.
let pressed = 0;
const pass = () => window.parent.postMessage({ from: 'bankglance-site', type: 'hide', on: view.hidden }, location.origin);
export function hide(on = !view.hidden, tell = true) { view.hidden = on; box.set('hidden', on ? 'yes' : 'no'); mark(); if (tell) { pressed = Date.now(); pass(); for (const f of document.querySelectorAll('iframe.pane')) f.contentWindow.postMessage({ from: 'bankglance-extension', type: 'hidden', on }, location.origin); } }
// What the extension says. Its answer to an earlier press must not undo a newer one.
export function follow(on) { if (on === undefined) { if (view.hidden) pass(); } else if (on !== view.hidden && Date.now() - pressed > 600) hide(on, false); }

// ---- a colour of your own ----
const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (hex) => { const [r, g, b] = parts(hex).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// Moves a colour towards white or black, a little at a time, until words can be read on it.
function until(hex, to, against, least) { const from = parts(hex); for (let k = 0; k <= 50; k++) { const c = `#${from.map((v) => Math.round(v + (to - v) * (k / 50)).toString(16).padStart(2, '0')).join('')}`; if (contrast(c, against) >= least) return c; } return to ? '#ffffff' : '#000000'; }
export function shades(hex) { return { mark: until(hex, 255, '#14171f', 6), deep: until(hex, 0, '#ffffff', 4.6), edge: until(hex, 0, '#ffffff', 3) }; }

const HEX = /^#[0-9a-f]{6}$/, one = (set, v) => (Object.hasOwn(set, v || '') ? v : 'normal');
export function paint(look = {}) {
  const l = { mode: MODES[look?.mode] ? look.mode : 'auto', accent: ACCENTS.includes(look?.accent) || (look?.accent === 'own' && HEX.test(look.own || '')) ? look.accent : 'yellow', theme: Object.hasOwn(THEMES, look?.theme || '') ? look.theme : 'none', space: one(SPACES, look?.space), size: one(SIZES, look?.size), round: one(CORNERS, look?.round) };
  const root = document.documentElement; Object.assign(root.dataset, l);
  const own = l.accent === 'own' ? shades(look.own) : {};
  for (const k of ['mark', 'deep', 'edge']) if (own[k]) root.style.setProperty(`--${k}`, own[k]); else root.style.removeProperty(`--${k}`);
  box.set('look', JSON.stringify({ ...l, own: look?.own }));
}
paint((() => { const v = box.get('look') || ''; try { return JSON.parse(v); } catch { const [mode, accent] = v.split(' '); return { mode, accent }; } })()); mark();
