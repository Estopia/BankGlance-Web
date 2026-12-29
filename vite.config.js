import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { existsSync, readdirSync } from 'node:fs';
import { STORE } from './src/lib/links.js';

// The page can't send anything out: no requests, no forms, no outside scripts. Only this site may show it in a frame, for pages side by side. Developing needs one local connection for live updates.
const csp = (connect) => `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src ${connect}; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`;
const headers = (connect) => ({ 'Content-Security-Policy': csp(connect), 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' });

// The banks' logos aren't in the repo. Any on this computer are used, and the rest show as initials.
const banks = new URL('public/banks/', import.meta.url), logos = existsSync(banks) ? readdirSync(banks).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)) : [];

export default defineConfig({
  define: { LOGOS: JSON.stringify(logos) },
  // Swapping in single edited files left parts of the page on different copies of shared state, so buttons stopped working. An edit reloads the page instead.
  plugins: [svelte({ compilerOptions: { hmr: false } }), {
    // Same rules for a hosted copy (Cloudflare reads this file).
    name: 'headers', apply: 'build',
    generateBundle() { this.emitFile({ type: 'asset', fileName: '_headers', source: '/*\n' + Object.entries(headers("'none'")).map(([k, v]) => `  ${k}: ${v}\n`).join('') + '\n/app\n  X-Robots-Tag: noindex\n' }); },
  }, {
    // The landing page's main button: the store once it's there, and says so until then.
    name: 'store-button',
    transformIndexHtml: (html) => html.replaceAll('%GET%', STORE ? `<a class="btn go" href="${STORE}">Add to Chrome</a>` : '<span class="soon">Coming to the Chrome Web Store</span>'),
  }],
  // The extension only talks to this exact address, so don't move to another port if it's taken.
  server: { host: 'localhost', port: 5187, strictPort: true, headers: headers("'self' ws://localhost:5187") },
  // The landing page is /, the app is /app and the privacy policy is /privacy.
  appType: 'mpa',
  build: { rolldownOptions: { input: ['index.html', 'app.html', 'privacy.html'] }, assetsInlineLimit: 0, modulePreload: { polyfill: false } },
});
