<script>
  // Spending on each day, Monday to Sunday.
  import { fmt, today, longDate } from './format.js';
  let { days, height = 150 } = $props();
  const top = $derived(Math.max(1, ...days.map((d) => d.spent)));
</script>

<ol style:--h="{height}px">{#each days as d, i (i)}<li title="{d.date ? longDate(d.date) : d.name}: {d.date > today() ? 'still to come' : fmt(d.spent)}" class={{ ahead: d.date > today() }}><span class="n">{d.spent ? fmt(d.spent, { dp: d.spent < 1000 ? 2 : 0 }) : ''}</span><span class="room"><i class={{ top: d.top }} style:height="{(d.spent / top) * 100}%"></i></span><span>{d.name || 'MTWTFSS'[i]}</span></li>{/each}</ol>

<style>
  ol { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; margin: 14px 0 0; padding: 0; list-style: none; flex: 1 1 auto; min-height: var(--h); } li { display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 5px; height: 100%; min-height: var(--h); font-size: 13px; color: var(--soft); }
  /* The bar's own space, so a full one can't be squeezed level with a shorter one by the words around it. */
  .room { flex: 1; min-height: 0; width: 100%; display: flex; align-items: flex-end; justify-content: center; order: 1; } .room + span { order: 2; } i { width: 100%; max-width: 80px; min-height: 2px; background: var(--series); border-radius: 4px 4px 0 0; } .n { font-variant-numeric: tabular-nums; color: var(--ink); } .ahead { opacity: 0.5; } .top { background: var(--second); }
</style>
