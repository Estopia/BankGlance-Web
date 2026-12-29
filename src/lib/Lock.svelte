<script>
  // Shown instead of everything else until the PIN is right. The extension sends no data before then.
  import { op, link, say } from './store.svelte.js';
  let typed = $state(''), said = $state(''), busy = $state(false);
  const when = $derived(link.resetAt ? new Date(link.resetAt).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) : '');
  async function open(e) {
    e.preventDefault(); if (busy) return; busy = true; said = '';
    const pin = typed; typed = '';
    try { const r = await op('unlock', { pin }); if (r?.stopped) say('Unlocked. The PIN is staying on.'); } catch (x) { said = x.message; } finally { busy = false; }
  }
</script>

<section class="card lock"><h1 class="title">Locked</h1>
  <form onsubmit={open}>
    <!-- svelte-ignore a11y_autofocus -->
    <label>Your PIN<input name="pin" type="password" inputmode="numeric" maxlength="8" autocomplete="off" autofocus bind:value={typed} /></label><button class="primary" disabled={busy}>Unlock</button>
  </form>
  <p class="bad" role="alert">{said}</p>
  <p class="muted small">{#if when}The PIN comes off on {when}, and your data stays. Typing the right one stops that.{:else}<button class="link small" onclick={() => op('resetPin', {}).catch((x) => (said = x.message))}>Forgot it? Take it off in 24 hours</button>{/if}</p>
</section>

<style> .lock { width: min(100%, 420px); margin: 12vh auto 0; } form { margin: 18px 0 10px; } input { width: 150px; letter-spacing: 0.2em; } .link { padding-left: 0; } </style>
