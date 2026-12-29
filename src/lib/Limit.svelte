<script>
  // One amount for the week, Monday to Sunday.
  import { BGEarn } from './bg.js';
  import { data, go, say, catName, payee } from './store.svelte.js';
  import { fmt, pence, pounds, plural } from './format.js';
  import Bar from './Bar.svelte';
  let open = $state(false);
  const S = $derived(data.S), w = $derived(BGEarn.weekLimit(data.input, S.limit)), cats = $derived(data.cats.filter((c) => !c.hidden && !['Income', 'Interest', 'Transfer'].includes(c.id)));
  async function save(e) {
    e.preventDefault(); const f = new FormData(e.target), amount = pence(f.get('amount'));
    if (!(amount > 0)) return say('Type an amount like 60.');
    if (await go('setLimit', { amount, cats: f.getAll('cat') }, 'Weekly limit saved')) open = false;
  }
</script>

<section class="card spread" id="limit"><h2>Weekly limit</h2>
  {#if w && !open}<p class="left"><strong class={{ bad: w.left < 0 }}>{fmt(Math.abs(w.left))}</strong> {w.left < 0 ? 'over' : 'left'}</p>
    <Bar part={w.part} over={w.left < 0} label="{fmt(w.spent)} of {fmt(w.amount)} spent" />
    <p class="small muted">{fmt(w.spent)} of {fmt(w.amount)} spent on {w.cats.length ? w.cats.map(catName).join(', ') : 'everything but bills'}. {w.left > 0 ? `About ${fmt(w.perDay)} a day for ${w.days === 1 ? 'today' : `${plural(w.days, 'day')}, to Sunday`}.` : 'It starts again on Monday.'}</p>
    {#if !w.whole}<p class="small bad">Not every day this week has been read, so you may have spent more.</p>{/if}
    <p><button class="link small" onclick={() => (open = true)}>Change</button></p>
  {:else if open || !S.limit}{#if !open}<p class="muted">Pick an amount for the week, and see what's left as you go.</p><p><button onclick={() => (open = true)}>Set a limit</button></p>{:else}
    <form onsubmit={save} novalidate><label>For the week<input name="amount" inputmode="decimal" autocomplete="off" placeholder="60" value={pounds(S.limit?.amount)} style="width:120px" /></label>
      <fieldset><legend class="small muted">Only count these, or leave them all for everything but bills</legend><div class="cats">{#each cats as c (c.id)}<label class="check"><input type="checkbox" name="cat" value={c.id} checked={S.limit?.cats?.includes(c.id)} />{c.name}</label>{/each}</div></fieldset>
      <button class="primary">Save</button><button type="button" class="link small" onclick={() => (open = false)}>Cancel</button>{#if S.limit}<button type="button" class="link small" onclick={async () => { if (await go('setLimit', {}, 'Weekly limit removed')) open = false; }}>Remove</button>{/if}</form>{/if}{/if}
</section>

<style> .left { font-size: 17px; margin-bottom: 10px; } .left strong { font-size: 32px; font-weight: 600; letter-spacing: -0.02em; } p.small { margin: 10px 0 0; } fieldset { border: 0; padding: 0; margin: 4px 0; flex-basis: 100%; } .cats { display: grid; gap: 6px 16px; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); margin-top: 8px; } </style>
