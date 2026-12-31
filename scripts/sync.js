// Copies text.js, which reads dates and money, from the BankGlance extension into shared/. The extension's repo is where it's edited, as reading is its job.
// Every other file in shared/ belongs here. Without that repo beside this one (as on Cloudflare), the committed copy is used. `--check` only compares.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = process.env.BANKGLANCE_EXTENSION || path.join(root, '../../Apps/BankGlance/extension'), to = path.join(root, 'shared');
const check = process.argv.includes('--check');

if (!existsSync(path.join(from, 'manifest.json'))) {
  if (check || process.env.BANKGLANCE_EXTENSION) { console.error(`No extension found at ${from}`); process.exit(1); }
  console.log('Extension not found, so using the copy in shared/.');
} else {
  const files = existsSync(path.join(from, 'text.js')) ? { 'text.js': readFileSync(path.join(from, 'text.js'), 'utf8') } : {};
  const old = Object.keys(files).filter((f) => !existsSync(path.join(to, f)) || readFileSync(path.join(to, f), 'utf8') !== files[f]);
  if (check && old.length) { console.error(`Out of date in shared/: ${old.join(', ')}. Run npm run sync.`); process.exit(1); }
  mkdirSync(to, { recursive: true });
  for (const f of old) writeFileSync(path.join(to, f), files[f]);
  console.log(old.length ? `Updated shared/: ${old.join(', ')}. Commit it.` : 'shared/ matches the extension.');
}
