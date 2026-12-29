<script>
  // Adds something somebody owes: their share of a payment you made, or anything your bank didn't see, such as cash.
  import { BGFun } from './bg.js';
  import { data, go, say, called } from './store.svelte.js';
  import { fmt, today, niceDate, pence, pounds, values } from './format.js';
  // `who` is the person's name as their bank payments have it. Without one, it asks.
  let { who = null, name = null, done = () => {} } = $props();
  let kind = $state('share'), pick = $state(''), share = $state('');
  // The last 80 things you paid for, leaving out this person's own payments.
  const mine = $derived(who && BGFun.personKey(data.input, who));
  const paid = $derived(data.S.tx.filter((t) => t.amount < 0 && !data.transfers.has(t.id) && data.S.accounts[t.acc]?.kind === 'everyday' && BGFun.personKey(data.input, t.desc) !== mine).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 80));
  async function add(e) {
    e.preventDefault();
    const el = e.target, f = values(el), amount = pence(f.amount || ''), them = who || f.who?.trim();
    if (!them) return say('Add their name.');
    if (kind === 'share' && !pick) return say('Pick the payment to split.');
    if (!(amount > 0)) return say('Add an amount.');
    if (await go('addDebt', { who: them, amount, ...(kind === 'share' ? { type: 'share', tx: pick } : { type: 'hand', dir: kind === 'owe' ? -1 : 1, date: f.date, note: f.note }) }, 'Added')) { pick = ''; share = ''; el.reset(); done(them); }
  }
</script>

<form class="owe" onsubmit={add} novalidate>
  {#if !who}<label>Who<input name="who" maxlength="60" placeholder="Sam Lee" /></label>{/if}
  <label>What happened<select bind:value={kind}><option value="share">I paid for something we split</option><option value="lent">They owe me for something else</option><option value="owe">I owe {name || 'them'}</option></select></label>
  {#if kind === 'share'}<label class="wide">Payment<select bind:value={pick} onchange={() => { const t = paid.find((x) => x.id === pick); share = t ? pounds(Math.floor(-t.amount / 2)) : ''; }}><option value="">Choose one</option>{#each paid as t (t.id)}<option value={t.id}>{called(t.desc)}, {fmt(-t.amount)}, {niceDate(t.date)}</option>{/each}</select></label>
    <label>Their share<input name="amount" inputmode="decimal" bind:value={share} /></label>
  {:else}<label>Amount<input name="amount" inputmode="decimal" bind:value={share} /></label><label>What for<input name="note" maxlength="60" placeholder="Cash for the bus" /></label><label>When<input name="date" type="date" max={today()} value={today()} /></label>{/if}
  <button class="primary">Add</button>
</form>

<style>
  .owe label { flex: 1 1 140px; } .owe .wide { flex-basis: 240px; } .owe input, .owe select { width: 100%; }
</style>
