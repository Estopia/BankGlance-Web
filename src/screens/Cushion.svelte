<script>
  // How long your money would last with nothing coming in.
  import { BGTidy } from '../lib/bg.js';
  import { data, go, called } from '../lib/store.svelte.js';
  import { fmt, niceDate, plural } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import LineChart from '../lib/LineChart.svelte';
  const c = $derived(BGTidy.cushion(data.input, data.S)), whole = (n) => fmt(n, { dp: 0 });
  let way = $state('normal');
  const r = $derived(way === 'lean' && c.lean ? c.lean : c.normal || c.lean);
  const long = (x) => { if (!x) return ''; if (!x.out) return '10 years or more'; const m = Math.floor(x.days / 30.4375); return m < 1 ? plural(x.days, 'day') : m < 24 ? plural(m, 'month') : `${Math.floor(m / 12)} years${m % 12 ? ` and ${plural(m % 12, 'month')}` : ''}`; };
  const both = $derived([c.normal && { id: 'normal', name: 'Spending as normal', x: c.normal }, c.lean && { id: 'lean', name: 'Just the bills', x: c.lean }].filter(Boolean));
</script>

{#if !r}
  <section class="hero top"><div><h1 class="title">Cushion</h1><p class="muted">How long your money lasts with nothing coming in</p></div></section>
  <section class="card"><h2>Not enough read yet</h2><p>This needs two whole months of payments to know what you usually spend. Add your bills on Plan to see how long those alone could be paid for.</p></section>
{:else}
  <section class="hero top"><div><h1>{way === 'lean' && c.lean ? 'Just the bills, it lasts' : c.normal ? 'Spending as normal, it lasts' : 'Just the bills, it lasts'}</h1><p class="big">{long(r)}</p></div>
    <Facts items={[{ name: 'You have', value: whole(c.net.have), note: 'in the accounts ticked below' }, { name: 'Going out', value: `${whole(r.month)} a month` }, { name: 'Runs out', value: r.out ? niceDate(r.out, true) : 'Not in 10 years' }, c.net.goal && { name: `For ${plural(c.net.target, 'month')}`, value: c.net.short ? `${whole(c.net.short)} to go` : 'Enough', note: `Your target is ${whole(c.net.goal)}` }]} /></section>
  <div class="cols">
    <section class="card graph" id="chart"><h2 class="split">Month by month<span class="tone">{#each both as b (b.id)}<button aria-pressed={r === b.x} onclick={() => (way = b.id)}>{b.name}</button>{/each}</span></h2>
      {#if r.points.length > 1}<LineChart points={r.points} />{/if}
      {#if r.hits.length}<h3>Bigger costs on the way</h3><ul class="rows">{#each r.hits.slice(0, 6) as h (h.id)}<li><span class="grow">{called(h.name)}<span class="sub">{niceDate(h.on, true)}</span></span><span class="num">{fmt(h.amount)}</span></li>{/each}</ul>{#if r.hits.length > 6}<p class="small muted gap">And {r.hits.length - 6} more, all taken off on the day.</p>{/if}{:else}<p class="small muted gap">Yearly bills on Checks and anything on Big costs are taken off on their day. There are none yet.</p>{/if}</section>
    <section class="card" id="carry"><h2>What would still come in</h2>{#if c.income.length}<p class="small muted">Tick anything that wouldn't stop, like a benefit or a second job.</p><ul class="rows">{#each c.income as x (x.id)}<li><label class="check grow"><input type="checkbox" checked={x.on} onchange={(e) => go('setNet', { keep: x.id, on: e.target.checked }, 'Saved')} /><span class="grow">{called(x.name)}{#if x.ends}<span class="sub">Until {niceDate(x.ends, true)}</span>{/if}</span></label><span class="num">{fmt(x.month)}<span class="sub">a month</span></span></li>{/each}</ul>{:else}<p class="muted">Add who pays you on Income, then tick what would carry on.</p>{/if}
      <h3>How it's worked out</h3><p class="small">{#if c.normal}Normal is {whole(c.normal.month)} a month, from the last {plural(c.net.months, 'whole month')} with bills included.{' '}{/if}{#if c.lean}Just the bills is {whole(c.lean.month)}: bills and standing orders on Plan, with no food, travel or anything else.{:else}Add bills on Plan to see how long those alone could be paid for.{/if}</p><p class="small muted">Prices rising, interest and tax are left out. It's a sum, not advice.</p></section>
    <section class="card" id="use"><h2>What it uses</h2><p class="small muted">Shared with Safety net on Savings. Regular savers and investments start unticked, as they can be slow to get out.</p><ul class="rows">{#each c.net.list as { a, on } (a.id)}<li><label class="check grow"><input type="checkbox" checked={on} onchange={(e) => go('setNet', { id: a.id, on: e.target.checked }, 'Saved')} /><span class="grow">{a.name}<span class="sub">{a.bank || 'Added by hand'}</span></span></label><span class="num">{fmt(a.balance)}</span></li>{/each}</ul>
      <label class="gap">Aim for<select value={c.net.target} onchange={(e) => go('setNet', { target: +e.target.value }, 'Saved')}>{#each [...new Set([1, 2, 3, 4, 6, 9, 12, c.net.target])].sort((a, b) => a - b) as m (m)}<option value={m}>{plural(m, 'month')}</option>{/each}</select></label></section>
  </div>
{/if}

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr); align-items: start; } @media (max-width: 1700px) { .cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } .graph { grid-column: 1 / -1; } } @media (max-width: 860px) { .cols { grid-template-columns: minmax(0, 1fr); } }
  .tone { display: flex; flex-wrap: wrap; gap: 6px; } .tone button { padding: 5px 13px; font-size: 14px; } .tone [aria-pressed='true'] { background: var(--button); color: var(--on-button); border-color: transparent; } h3 { margin-top: 22px; } .gap { margin-top: 16px; } label.gap { justify-items: start; } .check .sub { margin: 0; }
</style>
