<script>
  // How much should come back for something you sent back, and by when.
  import { BG } from './bg.js';
  import { go } from './store.svelte.js';
  import { fmt, today, pence, pounds, niceDate, values } from './format.js';
  let { t, refund = null, close } = $props();
  const later = BG.addDays(today(), 14);
  async function save(e) {
    e.preventDefault();
    const f = values(e.target);
    if (await go('addRefund', { tx: t.id, amount: pence(f.back), by: f.by }, `Watching for ${fmt(pence(f.back) || 0)} back by ${f.by ? niceDate(f.by) : ''}`)) close();
  }
</script>

<form class="refund-form" onsubmit={save} novalidate>
  <label>Should come back<input name="back" inputmode="decimal" autocomplete="off" value={pounds(refund?.amount ?? -t.amount)} /></label>
  <label>By<input name="by" type="date" value={refund?.by ?? later} /></label>
  <button class="primary">Save</button>
  {#if refund}<button type="button" onclick={async () => { if (await go('removeRefund', { id: refund.id }, 'Not watching for it any more')) close(); }}>Stop watching</button>{/if}
  <button type="button" class="link small" onclick={close}>Cancel</button>
</form>
