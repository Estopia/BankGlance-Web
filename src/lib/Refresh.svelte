<script>
  // Goes round every bank that hasn't been read today. The extension opens each one's login page, and watches for it to be read.
  import { BGKeep } from './bg.js';
  import { data, op, say } from './store.svelte.js';
  import { plural } from './format.js';
  let r = $state(null);
  const due = $derived(BGKeep.dueBanks(data.raw)), over = $derived(r && r.at >= r.list.length);
  const look = () => op('round').then((x) => (r = x), () => {});
  const act = (a) => op('refresh', { act: a }).then((x) => (r = x), (e) => say(e.message));
  // Every read changes the saved data, so that's the time to look again.
  $effect(() => { data.raw; look(); });
  $effect(() => { if (r && !over) { const t = setInterval(look, 2500); return () => clearInterval(t); } });
</script>

<svelte:window onfocus={look} />
{#if r}<div class="round" aria-live="polite">{#if over}<p>{r.missed.length ? `Finished. Not fully read: ${r.missed.join(', ')}` : 'Every bank is up to date'}</p><button onclick={() => act('stop')}>Done</button>
  {:else}<p>Bank {r.at + 1} of {r.list.length}: {r.list[r.at]}<span>{r.got === r.need ? 'All read. Next one soon' : r.got ? `${r.got} of ${plural(r.need, 'balance')} read` : 'Log in as normal'}</span></p><button onclick={() => act('next')}>{r.at + 1 === r.list.length ? 'Finish' : 'Next'}</button><button onclick={() => act('skip')}>Skip</button><button onclick={() => act('stop')}>Stop</button>{/if}</div>
{:else if due.length}<button class="all" title="Opens each bank's login page in turn. You log in, it reads, then the next one opens." onclick={() => act('start')}>Refresh {due.length === 1 ? '1 bank' : `all ${due.length}`}</button>{/if}

<style>
  button { background: #ffffff12; border-color: #ffffff26; color: #e3e8f4; font-size: 13px; padding: 3px 10px; } button:hover { background: #ffffff20; border-color: #ffffff40; } button:focus-visible { outline-color: #fff; } .all { width: 100%; margin-top: 8px; } .round { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 5px; } p { flex-basis: 100%; margin: 0 0 2px; color: #fff; font-size: 13px; } span { display: block; color: #aeb8d0; }
</style>
