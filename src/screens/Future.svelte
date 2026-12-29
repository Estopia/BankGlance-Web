<script>
  import { BGMore } from '../lib/bg.js';
  import { data } from '../lib/store.svelte.js';
  import { fmt, plural } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import FutureChart from '../lib/FutureChart.svelte';
  import Milestones from '../lib/Milestones.svelte';
  const own = $derived(BGMore.savingNow(data.input)), round = (n) => Math.round(n / 500) * 500;
  // Untouched sliders follow your own numbers.
  let monthly = $state(null), rate = $state(null), real = $state(false);
  const m = $derived(monthly ?? round(own.monthly || 0)), r = $derived(rate ?? own.rate), most = $derived(Math.max(100000, round((own.monthly || 0) * 2.5)));
  const points = $derived(BGMore.future({ start: own.start, monthly: m, rate: r, prices: real ? 2 : 0 })), at = (y) => points[y * 12], whole = (n) => fmt(n, { dp: 0 });
</script>

{#if !own.list.length}
  <h1 class="title">Future</h1><section class="card"><h2>No savings yet</h2><p>Log in to a bank with a savings account, then this shows what it could grow to.</p></section>
{:else}
  <section class="hero top"><div><h1>In 10 years, about</h1><p class="big">{whole(at(10).total)}</p></div>
    <Facts items={[{ name: 'Now', value: fmt(own.start), note: 'Savings and Premium Bonds' }, ...[1, 5, 10].map((y) => ({ name: `In ${plural(y, 'year')}, about`, value: whole(at(y).total), note: `${whole(at(y).put)} put in, ${whole(at(y).total - at(y).put)} interest` }))]} /></section>
  <div class="cols fill">
    <section class="card graph"><h2>If you keep going</h2><FutureChart {points} label="From {fmt(own.start)} now to about {whole(at(10).total)} in 10 years. {whole(at(10).put)} of that is what you put in." /></section>
    <section class="card"><h2>Try it out</h2>
      <label class="slide"><span class="split">Saved each month <strong class="num">{whole(m)}</strong></span><input type="range" name="monthly" min="0" max={most} step="500" value={m} aria-valuetext={whole(m)} oninput={(e) => (monthly = +e.target.value)} /></label>
      <label class="slide"><span class="split">Interest rate <strong class="num">{r.toFixed(1)}%</strong></span><input type="range" name="rate" min="0" max="10" step="0.1" value={r} aria-valuetext="{r.toFixed(1)}%" oninput={(e) => (rate = +e.target.value)} /></label>
      <label class="check"><input type="checkbox" bind:checked={real} /><span>Show it in today's money<span class="sub">Takes off 2% a year for rising prices</span></span></label>
      {#if monthly != null || rate != null}<p class="gap"><button onclick={() => { monthly = null; rate = null; }}>Back to my numbers</button></p>{/if}
      <h3>Where your numbers come from</h3>
      <p class="small">{own.monthly == null ? "There isn't a full month of payments into your savings yet, so it starts at nothing a month." : own.monthly ? `You usually put away about ${fmt(own.monthly)} a month, going by the last ${plural(own.months, 'full month')}.` : `Going by the last ${plural(own.months, 'full month')}, you usually take out as much as you put in.`} Your savings earn about {own.rate.toFixed(1)}% altogether.{own.unrated ? ` ${plural(own.unrated, 'account')} with no known rate, Premium Bonds included, count${own.unrated === 1 ? 's' : ''} as earning nothing.` : ''}</p>
      <p class="small muted">Regular saver rates only last until each one ends, so try a lower rate too. Investments are left out, as nobody can know how they'll grow. This is a sum, not advice.</p>
    </section>
    <Milestones all />
  </div>
{/if}

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: 2fr 1fr 1fr; } .slide { display: grid; gap: 8px; margin-bottom: 20px; } .slide input { width: 100%; padding: 0; accent-color: var(--series); min-height: 24px; } .slide strong { font-size: 18px; font-weight: 600; color: var(--ink); } h3 { font-size: 14px; font-weight: 600; margin: 24px 0 8px; } .gap { margin: 16px 0 0; }
  .graph { display: flex; flex-direction: column; } .cols :global(.card) { min-width: 0; }
  @media (max-width: 1700px) { .cols { grid-template-columns: 1fr 1fr; } .graph { grid-column: 1 / -1; } } @media (max-width: 860px) { .cols { grid-template-columns: minmax(0, 1fr); } }
</style>
