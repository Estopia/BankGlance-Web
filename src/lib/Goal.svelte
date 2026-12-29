<script>
  import { BGPlans } from './bg.js';
  import { data, go } from './store.svelte.js';
  import { fmt, niceDate } from './format.js';
  import Bar from './Bar.svelte';
  import GoalForm from './GoalForm.svelte';
  let { g } = $props();
  let open = $state(false);
  const p = $derived(BGPlans.goalPlan(g, data.accounts));
</script>

<div class="goal">
  <p class="split"><strong>{g.name}</strong><span class="num">{fmt(p.have)} <span class="muted">of {fmt(g.target)}</span></span></p>
  <Bar part={p.part} label="{Math.floor(p.part * 100)}% of the way" />
  <p class="small say">{p.done ? 'You have reached this goal.' : p.late ? `${fmt(p.left)} short, and the date has passed.` : p.perMonth ? `${fmt(p.left)} to go. Put away ${fmt(p.perMonth)} a month to get there by ${niceDate(g.by, true)}.` : `${fmt(p.left)} to go.`}</p>
  <details bind:open><summary>Edit {g.name}</summary><GoalForm {g} saved={() => (open = false)} />
    <button class="link" onclick={() => confirm(`Remove the goal "${g.name}"? Your accounts stay as they are.`) && go('removeGoal', { id: g.id }, 'Removed')}>Remove goal</button></details>
</div>

<style> .goal { margin-bottom: 18px; } .say { margin: 8px 0 6px; } </style>
