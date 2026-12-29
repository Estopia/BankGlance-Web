<script>
  import { BG } from './bg.js';
  import { data, called } from './store.svelte.js';
  import { fmt, today, longDate } from './format.js';
  import Icon from './Icon.svelte';
  // Each bill and saver payment, on the next day it's due. Yearly ones wait until they're a month away.
  const soon = BG.addDays(today(), 31);
  const list = $derived(data.due.list.filter((b) => !b.yearly || b.on <= soon).map((b) => ({ ...b, due: b.on || BG.nextDue(b.day, today()) })).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0)));
</script>

<section class="card spread">
  <h2 class="split">Coming up {#if list.length}<span class="num">{fmt(list.reduce((s, b) => s + b.amount, 0))}</span>{/if}</h2>
  {#if list.length}<ul class="rows">{#each list as b (b.id)}<li><span class="small when">{longDate(b.due)}</span><Icon desc={b.name} /><span class="grow">{called(b.name)}{#if b.bank}<span class="sub">{b.bank}</span>{/if}</span><span class="num">{fmt(b.amount)}</span></li>{/each}</ul>
  {:else}<p class="muted">Bills, standing orders and pay-ins to your regular savers will show up here.</p>{/if}
</section>

<style> .when { min-width: 80px; color: var(--soft); } </style>
