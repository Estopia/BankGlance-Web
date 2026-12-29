<script>
  import { BGWatch } from './bg.js';
  import { data } from './store.svelte.js';
  import { fmt } from './format.js';
  import WeekBars from './WeekBars.svelte';
  const w = $derived(BGWatch.week(data.input)), gap = $derived(w.usual == null ? null : w.spent - w.usual);
</script>

<section class="card tall"><h2 class="split">This week <a href="#week">See more</a></h2>
  <p><strong>{fmt(w.spent)}</strong> spent, bills left out{gap == null ? '.' : gap ? `. That's ${fmt(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than usual by now.` : ', the same as usual.'}</p>
  <WeekBars days={w.days} height={120} /></section>

<style> a { font-size: 13px; font-weight: 500; color: var(--soft); text-underline-offset: 3px; } a:hover { color: var(--ink); } </style>
