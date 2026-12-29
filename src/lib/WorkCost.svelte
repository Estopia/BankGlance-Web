<script>
  import { BG } from './bg.js';
  import { data, go, payee } from './store.svelte.js';
  let { t, close } = $props();
  const tax = $derived(data.S.tax || {}), always = $derived(!!tax.shops?.[BG.merchant(t.desc)]), on = $derived(tax.costs?.[t.id] ?? always);
</script>

<div class="row"><label class="check"><input type="checkbox" checked={on} onchange={(e) => go('taxCost', { id: t.id, on: e.target.checked }, e.target.checked ? 'Counted as a work cost' : 'Not a work cost')} />This was bought for my own work</label>
  <label class="check"><input type="checkbox" checked={always} onchange={(e) => go('taxCost', { id: t.id, on: e.target.checked, always: true }, e.target.checked ? 'Always a work cost' : 'No longer always a cost')} />Always, for {payee(t)}</label><a class="small" href="#invoices/tax" onclick={close}>See your tax</a></div>

<style> .row { display: flex; flex-wrap: wrap; gap: 10px 22px; align-items: center; } a { color: inherit; } </style>
