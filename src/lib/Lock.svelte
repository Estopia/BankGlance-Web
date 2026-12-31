<script>
  // Shown instead of everything else until the PIN or password is right. The extension sends no data before then.
  import { op, link, say } from './store.svelte.js';
  let typed = $state(''), said = $state(''), busy = $state(false);
  const secret = $derived(link.lock === 'password'), when = $derived(link.resetAt ? new Date(link.resetAt).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) : '');
  async function open(e) {
    e.preventDefault(); if (busy) return; busy = true; said = '';
    const word = typed; typed = '';
    try { const r = await op('unlock', secret ? { password: word } : { pin: word }); if (r?.stopped) say('Unlocked. The PIN is staying on.'); } catch (x) { said = x.message; } finally { busy = false; }
  }
</script>

<section class="card lock"><h1 class="title">Locked</h1>
  <form onsubmit={open}>
    <!-- svelte-ignore a11y_autofocus -->
    <label class:secret>{secret ? 'Your password' : 'Your PIN'}<input name={secret ? 'password' : 'pin'} type="password" inputmode={secret ? null : 'numeric'} maxlength={secret ? 200 : 8} autocomplete="off" autofocus bind:value={typed} /></label><button class="primary" disabled={busy}>{busy ? 'Unlocking…' : 'Unlock'}</button>
  </form>
  <p class="bad" role="alert">{said}</p>
  <p class="muted small">{#if secret}Banks you open are still read, and added when you unlock. A forgotten password can't be recovered: remove BankGlance from Chrome, add it again and restore a backup.{:else if when}The PIN comes off on {when}, and your data stays. Typing the right one stops that.{:else}<button class="link small" onclick={() => op('resetPin', {}).catch((x) => (said = x.message))}>Forgot it? Take it off in 24 hours</button>{/if}</p>
</section>

<style> .lock { width: min(100%, 420px); margin: 12vh auto 0; } form { margin: 18px 0 10px; } input { width: 150px; letter-spacing: 0.2em; } .secret { flex: 1 1 200px; } .secret input { width: 100%; letter-spacing: normal; } .link { padding-left: 0; } </style>
