<script>
  import { data } from './store.svelte.js';
  import Goal from './Goal.svelte';
  const goals = $derived(data.S.goals || []);
</script>

<section class="card"><h2>Goals</h2>{#each goals as g (g.id)}<Goal {g} />{:else}<p>None yet. <a href="#savings">Add one in Savings</a>.</p>{/each}</section>

<style> a { color: inherit; } </style>
