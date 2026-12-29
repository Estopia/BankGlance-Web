<script>
  // What you bought a month and a year ago today, and what you had.
  import { BGDays } from './bg.js';
  import { data, payee } from './store.svelte.js';
  import { fmt, longDate, plural } from './format.js';
  import Icon from './Icon.svelte';
  const list = $derived(BGDays.onThisDay(data.input));
</script>

<section class="card"><h2>On this day</h2>
  {#each list as d (d.when)}<div class="day"><p class="split"><strong>{d.when}</strong><span class="muted small">{longDate(d.date)} {d.date.slice(0, 4)}</span></p>
    {#if d.read}{#if d.list.length}<ul class="rows">{#each d.list.slice(0, 4) as t (t.id)}<li><Icon t={t} /><span class="grow">{payee(t)}</span><span class="num">{fmt(-t.amount)}</span></li>{/each}</ul>{#if d.list.length > 4}<p class="small muted">And {plural(d.list.length - 4, 'other')}, {fmt(d.spent)} in all</p>{/if}{:else}<p>You bought nothing.</p>{/if}{:else}<p class="muted">That day wasn't read, so there's nothing to show.</p>{/if}
    {#if d.total != null}<p class="small muted">You had {fmt(d.total)} altogether.</p>{/if}</div>{/each}
</section>

<style> .day + .day { border-top: 1px solid var(--line); margin-top: 16px; padding-top: 16px; } .day p { margin: 0 0 6px; } strong { font-weight: 600; } .rows > li { padding: 6px 0; } </style>
