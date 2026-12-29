<script>
  // Keeps the search on Transactions, and lists the ones kept before.
  import { data, go } from './store.svelte.js';
  import { START } from '../cards.js';
  import { searchWords } from './pieces.js';
  let { q, narrowed, use, close } = $props();
  const kept = $derived(data.S.searches || []), home = $derived(data.S.home || START);
  async function save(e) { e.preventDefault(); const f = e.target.elements; if (await go('saveSearch', { ...q, name: f.title.value, ...(f.home.checked && { cards: home }) }, f.home.checked ? 'Kept, and on Home' : 'Kept')) close(); }
  const flip = (x, on) => go('setHome', { cards: on ? [...home, { id: `search:${x.id}` }] : home.filter((c) => c.id !== `search:${x.id}`) }, on ? 'On Home' : 'Off Home');
</script>

<section class="card" id="kept"><div class="two"><div><h2>Keep this search</h2>
  {#if narrowed}<p class="muted">{searchWords(q)}</p><form onsubmit={save} novalidate><label class="wide">Call it<input name="title" maxlength="60" autocomplete="off" placeholder="Greggs this year" value={q.words} /></label><label class="check"><input type="checkbox" name="home" checked />Put it on Home</label><button class="primary">Keep it</button></form><p class="muted small gap">The total stays up to date. Pick This month or This year instead of dates and it moves along with time.</p>
  {:else}<p class="muted">Search for something or pick a filter first.</p>{/if}</div>
  <div><h2>Kept searches</h2>{#if kept.length}<ul class="rows">{#each kept as x (x.id)}<li><button class="link name" onclick={() => use(x)}>{x.name}</button><span class="grow sub">{searchWords(x)}</span><label class="check"><input type="checkbox" aria-label="{x.name} on Home" checked={home.some((c) => c.id === `search:${x.id}`)} onchange={(e) => flip(x, e.target.checked)} />On Home</label><button class="link small" aria-label="Remove {x.name}" onclick={() => go('removeSearch', { id: x.id }, 'Removed')}>Remove</button></li>{/each}</ul>{:else}<p class="muted">None yet.</p>{/if}</div></div></section>

<style> .wide { flex: 1 1 200px; } .wide input { width: 100%; } .gap { margin-top: 12px; } button.name { color: var(--ink); font-weight: 600; } </style>
