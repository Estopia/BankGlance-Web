// Copies the sums shared with the BankGlance extension into shared/. The extension's repo is where they're edited.
// Without that repo beside this one (as on Cloudflare), the committed copies are used. `--check` only compares.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = process.env.BANKGLANCE_EXTENSION || path.join(root, '../../Apps/BankGlance/extension'), to = path.join(root, 'shared');
const check = process.argv.includes('--check');

if (!existsSync(path.join(from, 'manifest.json'))) {
  if (check || process.env.BANKGLANCE_EXTENSION) { console.error(`No extension found at ${from}`); process.exit(1); }
  console.log('Extension not found, so using the copies in shared/.');
} else {
  const files = Object.fromEntries(['core.js', 'ops.js', 'plans.js', 'lock.js', 'fun.js', 'watch.js', 'more.js', 'extra.js', 'play.js', 'days.js', 'earn.js', 'keep.js', 'work.js', 'why.js', 'shifts.js', 'ahead.js', 'past.js', 'tidy.js', 'story.js', 'plus.js', 'album.js', 'ask.js'].map((f) => [f, readFileSync(path.join(from, f), 'utf8')]));
  files['version.json'] = JSON.stringify({ version: JSON.parse(readFileSync(path.join(from, 'manifest.json'), 'utf8')).version }) + '\n';
  const old = Object.keys(files).filter((f) => !existsSync(path.join(to, f)) || readFileSync(path.join(to, f), 'utf8') !== files[f]);
  if (check && old.length) { console.error(`Out of date in shared/: ${old.join(', ')}. Run npm run sync.`); process.exit(1); }
  mkdirSync(to, { recursive: true });
  for (const f of old) writeFileSync(path.join(to, f), files[f]);
  console.log(old.length ? `Updated shared/: ${old.join(', ')}. Commit them.` : 'shared/ matches the extension.');
}
