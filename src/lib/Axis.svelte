<script>
  // Round amounts up the side of a graph, each level with its line.
  import { fmt } from './format.js';
  let { ticks, y } = $props();
</script>

<div class="axis" aria-hidden="true">{#each ticks as v (v)}<span style:top="{y(v)}%">{fmt(v, { dp: v % 100 ? 2 : 0 })}</span>{/each}</div>

<style>
  .axis { position: relative; width: 58px; flex: none; font-size: 12px; color: var(--soft); font-variant-numeric: tabular-nums; } span { position: absolute; right: 10px; translate: 0 -50%; }
</style>
