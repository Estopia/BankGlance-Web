<script>
  import { fmt, monthName, shortMonth } from './format.js';
  // Money in and out for each month, oldest first. `only` leaves out the money going out.
  let { list, only = false, dp = 0, words = ['In', 'Out'] } = $props();
  const top = $derived(Math.max(1, ...list.flatMap((t) => [t.in, t.out])));
</script>

{#if !only}<p class="key"><span><i class="in"></i>{words[0]}</span><span><i class="out"></i>{words[1]}</span></p>{/if}
<div class="graph" aria-hidden="true">{#each list as t (t.month)}<div title="{monthName(t.month)}: {t.in || t.out ? only ? fmt(t.in) : `${fmt(t.in)} in, ${fmt(t.out)} out` : 'nothing read'}"><span><i class="in" style:height="{(t.in / top) * 100}%"></i>{#if !only}<i class="out" style:height="{(t.out / top) * 100}%"></i>{/if}</span>{#if only}<b class={{ long: dp }}>{fmt(t.in, { dp })}</b>{/if}{shortMonth(t.month)}</div>{/each}</div>

<style>
  .key { display: flex; gap: calc(var(--space) * 18px); font-size: 13px; } .key i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 7px; } .in { background: var(--series); } .out { background: var(--second); }
  .graph { display: flex; gap: 10px; flex: 1 1 auto; min-height: 260px; } .graph div { flex: 1; min-width: 0; display: flex; flex-direction: column; text-align: center; font-size: 13px; color: var(--soft); } .graph span { display: flex; gap: 2px; align-items: end; justify-content: center; height: 100%; border-bottom: 1px solid var(--line); margin-bottom: 5px; } .graph i { flex: 0 1 34px; border-radius: 4px 4px 0 0; }
  b { font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
  @media (max-width: 560px) { .graph { gap: 4px; font-size: 11px; } .graph div { font-size: 11px; } .long { display: none; } }
</style>
