<script>
  import { data } from './store.svelte.js';
  import MyChart from './MyChart.svelte';
  let { id } = $props();
  const c = $derived(data.S.charts?.find((x) => x.id === id));
</script>

{#if c}<section class="card tall"><h2 class="split">{c.name}<a href="#months/charts">Change</a></h2><MyChart {c} /></section>{/if}

<style> a { font-size: 13px; font-weight: 500; color: var(--soft); text-underline-offset: 3px; } </style>
