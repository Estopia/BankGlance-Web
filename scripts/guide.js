// Writes docs/GUIDE.md from src/guide.js, so the written guide always says the same as Help. `--check` only compares.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { GUIDE, BASICS } from '../src/guide.js';

const at = (f) => new URL('../' + f, import.meta.url), menu = readFileSync(at('src/modules.js'), 'utf8'), out = at('docs/GUIDE.md');
const lines = ['# Using BankGlance', '', '<!-- Made from src/guide.js by `npm run guide`. Edit that file, not this one. -->', '', 'The same guide is on the website: press **?** beside the name for a tour of the screen you\'re on, or **All help** for everything.', ''];
for (const b of BASICS) lines.push(`## ${b.name}`, '', ...(b.steps ? b.steps.map((s, i) => `${i + 1}. ${s}`) : b.keys ? ['| Key | What it does |', '|---|---|', ...b.keys.map(([k, d]) => `| ${k} | ${d} |`)] : b.text.map((s) => `- ${s}`)), '');
for (const m of menu.matchAll(/\{ name: '([^']*)', modules: \[|\{ id: '([\w/]+)', name: '([^']+)'/g)) {
  if (m[2] === undefined) { lines.push(`## ${m[1] || 'Setting up'}`, ''); continue; }
  const g = GUIDE[m[2]]; if (!g) continue;
  lines.push(`### ${m[2].includes('/') ? `${menu.match(new RegExp(`id: '${m[2].split('/')[0]}', name: '([^']+)'`))[1]}: ` : ''}${m[3]}`, '', g.what, '', ...g.tour.map((s) => `- **${s.name || [s.at].flat()[0]}:** ${s.text}`), '');
}
const text = lines.join('\n').trimEnd() + '\n'; let old = ''; try { old = readFileSync(out, 'utf8'); } catch { /* Not written yet. */ }
if (process.argv.includes('--check')) { if (text !== old) { console.error('docs/GUIDE.md is out of date. Run npm run guide.'); process.exit(1); } } else { mkdirSync(at('docs/'), { recursive: true }); writeFileSync(out, text); console.log('Wrote docs/GUIDE.md'); }
