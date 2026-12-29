<script>
  import { op, link, say } from './store.svelte.js';
  import { plural, values } from './format.js';
  let changing = $state(false);
  async function run(el, args, done) { try { await op('setPin', args); el.reset(); changing = false; say(done); } catch (x) { say(x.message); } }
  function save(e) {
    e.preventDefault();
    const el = e.target, f = values(el);
    if (f.pin !== f.again) return say("The two PINs don't match.");
    if (!link.pin && !f.pin) return say('Type a PIN first.');
    run(el, { now: f.now, pin: f.pin, mins: +f.mins }, link.pin ? 'Saved' : 'PIN lock is on');
  }
  function off(e) { const el = e.target.form; run(el, { now: values(el).now, off: true }, 'PIN lock is off'); }
</script>

{#if link.pin && !changing}<p>On. Locks after {plural(link.pin, 'minute')} without you, and when Chrome closes.</p><div class="controls"><button onclick={() => op('lock')}>Lock now</button><button onclick={() => (changing = true)}>Change or switch off</button></div>
{:else}<form onsubmit={save} novalidate>
  {#if link.pin}<label>PIN now<input name="now" type="password" inputmode="numeric" maxlength="8" autocomplete="off" /></label>{/if}
  <label>{link.pin ? 'New PIN, if changing' : 'PIN, 4 to 8 digits'}<input name="pin" type="password" inputmode="numeric" maxlength="8" autocomplete="off" /></label><label>Same again<input name="again" type="password" inputmode="numeric" maxlength="8" autocomplete="off" /></label>
  <label>Lock after<select name="mins">{#each [1, 5, 15, 30] as n (n)}<option value={n} selected={n === (link.pin || 5)}>{plural(n, 'minute')}</option>{/each}</select></label>
  <button class="primary">{link.pin ? 'Save' : 'Turn on'}</button>{#if link.pin}<button type="button" class="bad" onclick={off}>Switch off</button><button type="button" class="link small" onclick={() => (changing = false)}>Cancel</button>{/if}
</form>{/if}
<p class="muted small gap">Covers this website, the popup and the built-in dashboard. It stops people looking, but the data on this computer still isn't encrypted. Notifications still show.</p>

<style> input { width: 140px; } .gap { margin-top: 14px; } </style>
