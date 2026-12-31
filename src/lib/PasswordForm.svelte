<script>
  // Setting, changing and switching off the password that encrypts everything. It goes straight to the extension, which does the encrypting, and is never kept here.
  import { op, link, data, say } from './store.svelte.js';
  import { plural, values, today } from './format.js';
  import Backup from './Backup.svelte';
  let open = $state(false), busy = $state('');
  const on = $derived(link.lock === 'password'), saved = $derived(!data.accounts.length || data.S.backupAt === today());
  async function run(el, args, doing, done) {
    if (busy) return; busy = doing;
    try { await op('setPassword', args); el.reset(); open = false; say(done); } catch (x) { say(x.message); } finally { busy = ''; }
  }
  function save(e) {
    e.preventDefault();
    const el = e.target, f = values(el);
    if (!on && !f.next) return say('Type a password first.');
    if (f.next && f.next.length < 8) return say('Use at least 8 characters.');
    if (f.next !== f.again) return say("The two passwords don't match.");
    if (!on && !f.sure) return say("Tick the box to say you understand it can't be recovered.");
    run(el, { now: f.now, next: f.next || null, mins: +f.mins }, on ? 'Saving…' : 'Encrypting…', on ? 'Saved' : 'Everything saved is now encrypted');
  }
  function off(e) { const el = e.target.form; run(el, { now: values(el).now, off: true }, 'Switching off…', 'Password is off, and nothing is encrypted'); }
</script>

{#snippet word(name, label, kind = 'new-password')}<label>{label}<input {name} type="password" maxlength="200" autocomplete={kind} /></label>{/snippet}
{#snippet mins()}<label>Lock after<select name="mins">{#each [1, 5, 15, 30] as n (n)}<option value={n} selected={n === (link.pin || 5)}>{plural(n, 'minute')}</option>{/each}</select></label>{/snippet}

{#if on && !open}
  <p>Encrypted. Locks after {plural(link.pin, 'minute')} without you, and when Chrome closes.</p>
  <div class="controls"><button onclick={() => op('lock')}>Lock now</button><button onclick={() => (open = true)}>Change or switch off</button></div>
  <p class="muted small gap">Banks you open while it's locked are still read, and added when you unlock. Bank names, the days they were read and a few settings stay readable. A forgotten password can't be recovered, so keep a recent backup.</p>
{:else if on}
  <form onsubmit={save} novalidate>
    {@render word('now', 'Password now', 'off')}{@render word('next', 'New password, if changing')}{@render word('again', 'Same again')}{@render mins()}
    <div class="controls"><button class="primary" disabled={!!busy}>{busy || 'Save'}</button><button type="button" class="bad" disabled={!!busy} onclick={off}>Switch off</button><button type="button" class="link small" onclick={() => (open = false)}>Cancel</button></div>
  </form>
{:else if !open}
  <p>Encrypts everything saved on this computer: accounts, payments, history, daily copies and receipt photos.{link.lock === 'pin' ? ' It takes over from your PIN.' : ''}</p>
  <button onclick={() => (open = true)}>Set a password</button>
{:else}
  <ul class="know"><li><strong>A forgotten password can't be recovered.</strong> Only a backup would get your data back.</li><li>Use one you don't use anywhere else. You type it into this page, which passes it to the extension and doesn't keep it.</li><li>It protects what's saved, not what's on screen while it's unlocked.</li><li>Bank names, the days they were read and a few settings stay readable. Chrome may also keep old traces on the disk for a while.</li></ul>
  {#if !saved}<h3>First, save a backup</h3><Backup only /><p class="muted small gap">Any older backup saved without a password isn't protected, so delete those.</p><button class="link small" onclick={() => (open = false)}>Cancel</button>
  {:else}<form onsubmit={save} novalidate>
    {#if link.lock === 'pin'}<label>PIN now<input name="now" type="password" inputmode="numeric" maxlength="8" autocomplete="off" /></label>{/if}
    {@render word('next', 'Password, 8 or more characters')}{@render word('again', 'Same again')}{@render mins()}
    <label class="check"><input type="checkbox" name="sure" />I understand it can't be recovered</label>
    <div class="controls"><button class="primary" disabled={!!busy}>{busy || 'Encrypt everything'}</button><button type="button" class="link small" onclick={() => (open = false)}>Cancel</button></div>
  </form>{/if}
{/if}

<style> form label:not(.check) { flex: 1 1 170px; } input:not([type='checkbox']), select { width: 100%; } form > .controls { flex: 1 1 100%; } .gap { margin-top: 14px; } .know { margin: 0 0 16px; padding-left: 18px; display: grid; gap: 6px; } h3 { font-size: 15px; margin: 0 0 8px; } </style>
