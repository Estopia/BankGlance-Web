<script>
  import { BGPlans } from './bg.js';
  import { data } from './store.svelte.js';
  import { fmt, today, monthName, plural, ticksFor } from './format.js';
  import Axis from './Axis.svelte';
  const W = 900, H = 220, T = 12, B = 4;
  const now = today().slice(0, 7), before = BGPlans.shiftMonth(now, -1), day = +today().slice(8);
  const days = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
  const last = Math.max(days(now), days(before));
  const real = $derived(BGPlans.realTx(data.S.tx, data.transfers, data.accounts));
  // Spent by the end of each day.
  const run = (m, n) => Array.from({ length: n }, (_, i) => BGPlans.monthTotals(real, data.S.learned, m, i + 1).out);
  const mine = $derived(run(now, day)), old = $derived(run(before, days(before)));
  const top = $derived(Math.max(1000, ...mine, ...old) * 1.05), hasOld = $derived(old.at(-1) > 0);
  const x = (d) => ((d - 1) / (last - 1)) * W, y = (v) => T + (1 - v / top) * (H - T - B);
  const line = (list) => list.map((v, i) => `${i ? 'L' : 'M'}${x(i + 1).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const ticks = $derived(ticksFor(0, top));
  const gap = $derived(mine.at(-1) - (old[day - 1] ?? old.at(-1)));
  let at = $state(null), width = $state(0), tipWidth = $state(0);
  function move(e) { const r = e.currentTarget.getBoundingClientRect(); at = Math.max(1, Math.min(last, Math.round(((e.clientX - r.left) / r.width) * (last - 1)) + 1)); }
</script>

<section class="card tall">
  <h2>Spending so far</h2>
  <p>{fmt(mine.at(-1))} in {plural(day, 'day')}{hasOld ? `, ${gap === 0 ? 'the same as' : `${fmt(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than`} by this point last month.` : '.'}</p>
  <p class="key"><span><i></i>{monthName(now)}</span>{#if hasOld}<span><i class="old"></i>{monthName(before)}</span>{/if}</p>
  <div class="plot"><Axis {ticks} y={(v) => (y(v) / H) * 100} /><div class="chart" bind:clientWidth={width} onpointermove={move} onpointerleave={() => (at = null)} role="presentation">
    <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" role="img" aria-label="Spent {fmt(mine.at(-1))} so far in {monthName(now)}{hasOld ? `, and ${fmt(old.at(-1))} in all of ${monthName(before)}` : ''}">
      {#each ticks as v (v)}<line class="grid" x1="0" x2={W} y1={y(v)} y2={y(v)} />{/each}
      {#if hasOld}<path class="old" d={line(old)} />{/if}
      <path d={line(mine)} />
      {#if at}<line class="cross" x1={x(at)} x2={x(at)} y1="0" y2={H} />{/if}
    </svg>
    {#if at}<p class="tip" bind:clientWidth={tipWidth} style:left="{Math.max(0, Math.min(width - tipWidth, (x(at) / W) * width - tipWidth / 2))}px">Day {at}: {#if mine[at - 1] != null}<strong>{fmt(mine[at - 1])}</strong> this month{/if}{#if hasOld && old[at - 1] != null}{mine[at - 1] != null ? ', ' : ''}{fmt(old[at - 1])} last month{/if}</p>{/if}
    {#if !at}<i class="dot" style:left="{(x(day) / W) * 100}%" style:top="{(y(mine.at(-1)) / H) * 100}%"></i>{/if}
  </div></div>
  <p class="ends"><span>Day 1</span><span>Day {last}</span></p>
</section>

<style>
  .key { display: flex; gap: calc(var(--space) * 18px); font-size: 13px; } .key i { display: inline-block; width: 16px; height: 3px; border-radius: 2px; background: var(--series); margin: 0 7px 4px 0; } .key .old { background: var(--soft); }
  path { fill: none; stroke: var(--series); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; } path.old { stroke: var(--soft); stroke-width: 1.5; }
  .dot { position: absolute; width: 11px; height: 11px; border-radius: 50%; background: var(--series); border: 2px solid var(--card); translate: -50% -50%; }
</style>
