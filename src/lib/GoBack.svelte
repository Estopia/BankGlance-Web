<script>
  // A copy from the start of each day, kept by the extension.
  import { op, data, say } from './store.svelte.js';
  import { longDate, plural, today } from './format.js';
  let list = $state.raw([]), pick = $state('');
  const load = () => op('days').then((l) => { list = l || []; if (!list.some((d) => d.id === pick)) pick = list[0]?.id || ''; }, () => {});
  load();
  const name = (d) => `${d.why ? `${d.why}, ${longDate(d.on)}` : d.on === today() ? 'Start of today' : `Start of ${longDate(d.on)}`} (${plural(d.payments, 'payment')})`;
  async function back() {
    const d = list.find((x) => x.id === pick);
    if (!d || !confirm(`Go back to: ${name(d)}?\n\nEverything since then is replaced. A copy of how it is now is saved first.`)) return;
    try { await op('goBack', { id: pick }); say(`Gone back. You have ${plural(data.S.tx.length, 'payment')} now.`); } catch (x) { say(x.message); }
    load();
  }
</script>

{#if list.length}<div class="controls"><label>Go back to<select bind:value={pick}>{#each list as d (d.id)}<option value={d.id}>{name(d)}</option>{/each}</select></label><button onclick={back}>Go back</button></div>
{:else}<p>The first copy is made the next time something changes.</p>{/if}
<p class="muted small gap">A copy is kept from the start of each day you use it, for two weeks. They're deleted if you remove the extension, so keep saving locked backups too.</p>

<style> .gap { margin-top: 14px; } label { flex: 0 1 auto; min-width: 0; } select { max-width: min(100%, 420px); } </style>
