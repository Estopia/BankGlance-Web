<script>
  // Names that look like the same place or person. Nothing is merged until you say so.
  import { BGWhy } from './bg.js';
  import { data, go, called } from './store.svelte.js';
  import { fmt, plural, proper } from './format.js';
  // `only` is 'place', 'person' or 'pays', for the screen it's on.
  let { only, done } = $props();
  let all = $state(false);
  const list = $derived(BGWhy.mergeIdeas(data.input, data.S.mergeNo).filter((g) => (only === 'pays' ? g.pays && g.kind === 'place' : g.kind === only))), shown = $derived(all ? list : list.slice(0, 3));
  const nameOf = (g) => (g.own ? g.own : g.kind === 'person' ? proper(g.of.find((x) => x.desc === g.best)?.name || g.best) : called(g.best));
  // As the bank writes them, since your shorter names can look identical.
  const each = (x) => `${x.desc}, ${plural(x.times, 'payment')}${x.out > 0 ? `, ${fmt(x.out)} out` : ''}${x.in > 0 ? `, ${fmt(x.in)} in` : ''}`;
  async function join(g) { const to = nameOf(g); if (await go('merge', { keys: g.keys, was: g.was, name: to }, `${plural(g.of.length, 'name')} now count as ${to}`)) done?.(to, g); }
</script>

{#if list.length}<section class="card" id="same"><h2>Are these the same?</h2>
  <ul class="ideas">{#each shown as g (g.id)}<li><div class="grow"><strong>{nameOf(g)}</strong>{#each g.of as x (x.id)}<span class="sub">{each(x)}</span>{/each}</div><span class="pick"><button aria-label="Yes, merge them into {nameOf(g)}" onclick={() => join(g)}>Yes, merge</button><button class="link small" aria-label="No, {nameOf(g)} is not the same" onclick={() => go('refuseMerge', { id: g.id }, "Won't suggest it again")}>No</button></span></li>{/each}</ul>
  {#if list.length > 3}<button class="link small" onclick={() => (all = !all)}>{all ? 'Show fewer' : `Show ${list.length - 3} more`}</button>{/if}
</section>{/if}

<style>
  .ideas { list-style: none; margin: 0; padding: 0; display: grid; gap: calc(var(--space) * 18px) 34px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr)); } li { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: start; } .grow { flex: 1 1 220px; } strong { font-weight: 550; } .pick { display: flex; gap: 10px; align-items: center; } .ideas + button { margin-top: 12px; }
</style>
