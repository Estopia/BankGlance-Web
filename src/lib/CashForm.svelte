<script>
  // Logs something you paid for in cash.
  import { data, go, say } from './store.svelte.js';
  import { fmt, today, pence, values } from './format.js';
  const cats = $derived(data.cats.filter((c) => !c.hidden && !['Income', 'Interest', 'Cash'].includes(c.id)));
  let cat = $state('Eating out');
  async function add(e) {
    e.preventDefault();
    const el = e.target, f = values(el), amount = pence(f.amount);
    if (!(amount > 0)) return say('Type how much you spent.');
    if (await go('spendCash', { amount, cat, what: f.what, date: f.date }, `${fmt(amount)} of cash logged`)) { el.elements.amount.value = ''; el.elements.what.value = ''; el.elements.amount.focus(); }
  }
</script>

<form class="spend" onsubmit={add} novalidate>
  <label class="money">Amount<input name="amount" inputmode="decimal" autocomplete="off" placeholder="0.00" /></label>
  <label class="grow">What for<input name="what" maxlength="60" autocomplete="off" placeholder="Chips" /></label>
  <label>Category<select name="cat" bind:value={cat}>{#each cats as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select></label>
  <label>Day<input name="date" type="date" value={today()} min={data.S.cash?.from} max={today()} /></label>
  <button class="primary">Add</button>
</form>

<style> .money { width: 100px; } .money input, .grow input { width: 100%; } .grow { flex: 1 1 130px; } </style>
