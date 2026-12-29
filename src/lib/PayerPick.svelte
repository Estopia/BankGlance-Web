<script>
  // Everyone who has paid you in the last year or so, newest first.
  import { BGPlans } from './bg.js';
  import { data, called } from './store.svelte.js';
  import { today } from './format.js';
  let { value = '', none = null, name = 'payer', onpick } = $props();
  const list = $derived([...new Map(BGPlans.realTx(data.S.tx, data.transfers, data.accounts).filter((t) => t.amount > 0 && t.date >= `${today().slice(0, 4) - 1}-01-01`).sort((a, b) => (a.date < b.date ? -1 : 1)).map((t) => [BGPlans.payer(t.desc), t.desc])).entries()].filter(([k]) => k).reverse().slice(0, 80));
  const missing = $derived(value && !list.some(([k]) => k === value));
</script>

<select {name} {value} onchange={(e) => onpick?.(e.target.value, list.find(([k]) => k === e.target.value)?.[1])}>{#if none != null}<option value="">{none}</option>{/if}{#if missing}<option {value}>{called(value)}</option>{/if}{#each list as [k, d] (k)}<option value={k}>{called(d)}</option>{/each}</select>

<style> select { width: 100%; } </style>
