<script>
  // What this month has gone on, against any budgets.
  import { BGPlans, BGFun, BGEarn } from './bg.js';
  import { data, catName } from './store.svelte.js';
  import { fmt, today, plural } from './format.js';
  import Bar from './Bar.svelte';
  import Icon from './Icon.svelte';
  const S = $derived(data.S);
  const spent = $derived(BGPlans.monthTotals(BGPlans.realTx(S.tx, data.transfers, data.accounts), S.learned, BGPlans.monthOf(today())).cats);
  const roll = $derived(BGEarn.rolled(data.input, S));
  const cats = $derived([...new Set([...Object.keys(spent), ...Object.keys(S.budgets)])].sort((a, b) => (spent[b] || 0) - (spent[a] || 0)));
  const ideas = $derived(Object.keys(S.budgets).length ? [] : BGFun.suggestBudgets(data.input, {}, S.budgetNo));
  const max = $derived(Math.max(1, ...cats.map((c) => S.budgets[c] || spent[c] || 0)));
</script>

<section class="card spread">
  <h2>Spent this month</h2><div class="cats">
  {#each cats as c (c)}
    {const v = $derived(spent[c] || 0)}{const r = $derived(roll[c])}{const b = $derived(r ? Math.max(0, r.amount) : null)}
    <div class="cat">
      <p class="split"><span><Icon cat={c} small />{catName(c)}</span><span class="num">{r ? `${fmt(v)} of ${fmt(b, { dp: b % 100 ? 2 : 0 })}` : fmt(v)}</span></p>
      <Bar part={r ? (b ? v / b : v ? 1 : 0) : v / max} over={r && v > b} />
      {#if r && v > r.amount}<p class="small bad">{fmt(v - r.amount)} over budget</p>{/if}
      {#if r?.carry}<p class="small muted">{fmt(r.base, { dp: 0 })} this month, {r.carry > 0 ? `plus ${fmt(r.carry)} left over` : `less ${fmt(-r.carry)} overspent`}{r.sure ? '' : '. Some earlier days were never read'}</p>{/if}
    </div>
  {:else}<p class="muted">No spending read yet this month.</p>{/each}</div>
  {#if ideas.length}<p class="small hint">Budgets are ready for {plural(ideas.length, 'category').replace('categorys', 'categories')}, worked out from what you normally spend. <a href="#categories">See them in Categories</a></p>{/if}
</section>

<style> a { color: inherit; } .hint { margin-top: 16px; } .cat + .cat { margin-top: 16px; } .cat p { margin: 0 0 6px; } .cat p.small { margin: 5px 0 0; } </style>
