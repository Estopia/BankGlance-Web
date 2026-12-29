<script>
  // What to move between your accounts before payday.
  import { data, go, called } from './store.svelte.js';
  import { fmt, today, niceDate, longDate } from './format.js';
  const S = $derived(data.S), p = $derived(data.plan);
</script>

<section class="card">
  <h2>Money to move</h2>
  {#if p.steps.length}
    <ul class="rows">{#each p.steps as s (s.key)}{const done = $derived(!!S.ticks?.[s.key])}<li><label class={['check', 'grow', { done }]}><input type="checkbox" checked={done} onchange={(e) => go('tick', { key: s.key, on: e.target.checked })} /><span class="grow"><span class="what">Move {fmt(s.amount)} {s.from ? `from ${s.from.name} ` : ''}to {s.to.name} {s.by === today() ? 'today' : `by ${longDate(s.by)}`}</span><span class="sub">To cover {s.names.map((n) => called(n).replace(/^Into /, 'the payment into ')).join(', ')}</span>{#if !s.from}<span class="small bad">No single account has this much spare.</span>{/if}</span></label></li>{/each}</ul>
    <p class="muted small">Move it in your bank, then log in there again so BankGlance sees it.</p>
  {:else}<p>Nothing. Every account has enough for what's due out of it before {niceDate(p.until)}.</p>{/if}
</section>

<style>
  .check { align-items: start; font-size: 15px; color: var(--ink); cursor: pointer; } .check input { width: 18px; height: 18px; margin: 2px 4px 0 0; accent-color: var(--series); flex: none; } .done .what { color: var(--soft); text-decoration: line-through; }
</style>
