<script>
  // Finds a payment you think should be income, and says why it is or isn't.
  import { data, called } from './store.svelte.js';
  import { fmt, niceDate, pence } from './format.js';
  import Why from './Why.svelte';
  let search = $state(''), id = $state(null);
  const q = $derived(search.trim().toLowerCase()), plain = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''), amount = $derived(/^£?[\d,.]+$/.test(q) ? pence(q) : null);
  const list = $derived(q.length < 2 ? [] : data.S.tx.filter((t) => t.amount > 0 && (t.amount === amount || `${called(t.desc)} ${t.desc}`.toLowerCase().includes(q) || (plain(q).length > 1 && plain(t.desc).includes(plain(q))))).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8));
</script>

<section class="card" id="lost"><h2>Something missing?</h2>
  <label>Find the payment<input type="search" name="lost" placeholder="A name or an amount" bind:value={search} oninput={() => (id = null)} autocomplete="off" /></label>
  {#if list.length}<ul class="rows">{#each list as t (t.id)}<li><span class="grow">{called(t.desc)}<span class="sub">{niceDate(t.date, true)}</span></span><span class="num good">{fmt(t.amount, { plus: true })}</span><button aria-expanded={id === t.id} aria-label="Why, {called(t.desc)} on {niceDate(t.date)}" onclick={() => (id = id === t.id ? null : t.id)}>Why?</button>{#if id === t.id}<div class="open"><Why {t} /></div>{/if}</li>{/each}</ul>
  {:else if q.length > 1}<p class="muted small">No money in with that name or amount has been read. <a href="#checks/missing">See how far back each account goes</a>.</p>{:else}<p class="muted small">It says whether that payment counts as income, and why.</p>{/if}
</section>

<style> input { width: 100%; } label { margin-bottom: 14px; } li { flex-wrap: wrap; } .open { flex: 1 0 100%; padding: 6px 0 8px; } li button { padding: 5px 11px; font-size: 13px; } a { color: inherit; } </style>
