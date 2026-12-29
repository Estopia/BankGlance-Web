<script>
  import { BGPlay } from './bg.js';
  import { data } from './store.svelte.js';
  import { fmt, niceDate, monthName, plural, today } from './format.js';
  let { days } = $props();
  const list = $derived(BGPlay.records(data.input, days)), amount = (r, n) => (r.days ? plural(n, 'day') : fmt(n));
  const when = (r) => (['month', 'saved', 'kept', 'quiet'].includes(r.key) ? monthName(r.from.slice(0, 7)) : r.from === r.to ? niceDate(r.from, true) : `${niceDate(r.from)} to ${niceDate(r.to, r.to.slice(0, 4) !== today().slice(0, 4))}`);
</script>

<section class="card spread"><h2>Personal records</h2>
  {#if list.length}<ul class="rows">{#each list as r (r.key)}<li><span class="grow">{r.name}{#if r.fresh}<span class="new">New</span>{/if}<span class="sub">{when(r)}{r.fresh ? `. It was ${amount(r, r.was)} before` : ''}</span></span><span class="num">{amount(r, r.value)}</span></li>{/each}</ul>{:else}<p class="muted">Records start once a few whole weeks have been read.</p>{/if}
</section>

<style> .new { margin-left: 8px; padding: 1px 8px; border-radius: calc(var(--round) * 7px); background: var(--mark); color: #14171f; font-size: 12.5px; font-weight: 600; } .num { font-weight: 600; } </style>
