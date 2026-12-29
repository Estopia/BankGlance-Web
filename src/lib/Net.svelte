<script>
  // How long your savings would last if no money came in.
  import { BGWatch } from './bg.js';
  import { data, go } from './store.svelte.js';
  import { fmt } from './format.js';
  import Bar from './Bar.svelte';
  const n = $derived(BGWatch.safetyNet(data.input, data.S.net)), months = $derived(n.covers == null ? null : Math.floor(n.covers * 10) / 10);
</script>

<section class="card"><h2>Safety net</h2>
  {#if n.usual == null}<p>This needs two whole months of payments to know what you usually spend.</p>
  {:else}
    <p class="months">{months} {months === 1 ? 'month' : 'months'}</p>
    <p>That's how long {fmt(n.have, { dp: 0 })} would last at {fmt(n.usual, { dp: 0 })} a month, your usual from the last {n.months} whole months, bills included.</p>
    <Bar part={n.goal ? n.have / n.goal : 1} label="{fmt(n.have)} of {fmt(n.goal)}" />
    <p class="small say">{n.short ? `${fmt(n.short, { dp: 0 })} to go for ${n.target} months.` : `You have enough for ${n.target} months.`}</p>
  {/if}
  <label class="target">Aim for<select value={n.target} onchange={(e) => go('setNet', { target: +e.target.value }, 'Saved')}>{#each [...new Set([1, 2, 3, 4, 6, 9, 12, n.target])].sort((a, b) => a - b) as m (m)}<option value={m}>{m} {m === 1 ? 'month' : 'months'}</option>{/each}</select></label>
  {#if !data.S.off?.['savings/cushion']}<p class="more"><a href="#savings/cushion">See when it would run out</a></p>{/if}
  <details><summary>What counts</summary><p class="small muted">Regular savers and investments start unticked, as they can be slow to get out or worth less on the day.</p><ul class="rows">{#each n.list as { a, on } (a.id)}<li><label class="check grow"><input type="checkbox" checked={on} onchange={(e) => go('setNet', { id: a.id, on: e.target.checked }, 'Saved')} /><span class="grow">{a.name}<span class="sub">{a.bank || 'Added by hand'}</span></span></label><span class="num">{fmt(a.balance)}</span></li>{/each}</ul></details>
</section>

<style> .more { margin: 14px 0 0; } .more a { color: inherit; } .months { font-size: 34px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.1; margin-bottom: 8px; } .say { margin: 8px 0 14px; } .target { justify-items: start; } details { margin-top: 14px; } .check .sub { margin: 0; } </style>
