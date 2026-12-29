<script>
  import { go, say } from './store.svelte.js';
  import { pence, pounds, values } from './format.js';
  let { a } = $props();
  const reg = $derived(a.kind === 'regular');
  let open = $state(false);

  async function save(e) {
    e.preventDefault();
    const f = values(e.target);
    const rate = f.rate.trim() ? +f.rate.replace('%', '') : null, limit = f.limit?.trim() ? pence(f.limit) : null, payDay = f.payDay ? +f.payDay : null;
    if (rate != null && !(rate > 0 && rate < 30)) return say('Type the interest rate as a number, like 6.5');
    if (f.limit?.trim() && !(limit > 0)) return say('Type the monthly limit as an amount, like 200');
    if (payDay != null && !(payDay >= 1 && payDay <= 31)) return say('The pay-in day needs to be from 1 to 31.');
    if (await go('setDetails', { id: a.id, rate, ends: f.ends || null, ...(reg && { limit, payDay }) }, 'Saved')) open = false;
  }
</script>

<details bind:open>
  <summary>{a.rate || a.ends || a.limit ? 'Edit' : 'Add'} {reg ? 'interest, end date and limit' : 'interest and end date'}</summary>
  <form onsubmit={save} novalidate>
    {#if reg}<p class="muted small">Leave a box blank and BankGlance works it out.</p>{/if}
    <label>Interest rate, %<input name="rate" inputmode="decimal" value={a.rate || ''} style="width:110px" /></label>
    <label>End date<input name="ends" type="date" value={a.ends || ''} /></label>
    {#if reg}
      <label>Most you can pay in a month<input name="limit" inputmode="decimal" value={pounds(a.limit)} style="width:180px" /></label>
      <label>Pay-in day<input name="payDay" type="number" min="1" max="31" value={a.payDay || ''} style="width:90px" /></label>
    {/if}
    <button class="primary">Save</button>
  </form>
</details>

<style> details { margin-top: 14px; } form p { flex-basis: 100%; margin: 0; } </style>
