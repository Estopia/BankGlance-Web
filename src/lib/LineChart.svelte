<script>
  import { fmt, niceDate, shortMonth, daysBetween, ticksFor } from './format.js';
  import Axis from './Axis.svelte';
  let { points } = $props();
  const W = 900, H = 220, T = 12, B = 8;
  let at = $state(null), width = $state(0), tipWidth = $state(0);

  const range = $derived.by(() => {
    const v = points.map((p) => p.total), lo = Math.min(...v), hi = Math.max(...v), pad = Math.max((hi - lo) * 0.1, 1000);
    // Starts at nothing when there's room for it. Shading only means something when it does.
    return lo >= 0 && lo < hi * 0.6 ? [0, hi + pad] : [lo - pad, hi + pad];
  });
  const ticks = $derived(ticksFor(...range));
  const span = $derived(Math.max(1, daysBetween(points[0].date, points.at(-1).date)));
  const x = (p) => (daysBetween(points[0].date, p.date) / span) * W;
  const y = (v) => T + (1 - (v - range[0]) / (range[1] - range[0])) * (H - T - B);
  const line = (part) => part.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)},${y(p.total).toFixed(1)}`).join('');
  // Dashed where part of the total is an estimate, solid from the first day that's fully known.
  const cut = $derived.by(() => { const k = points.findIndex((p) => p.sure); return k < 0 ? points.length - 1 : k; });
  const about = (p) => (p.sure ? '' : 'about ');
  // The start of each month along the bottom, thinned out when there are many.
  // Over more than a year or so, January is written as its year.
  const long = $derived(span > 400), months = $derived.by(() => { const l = points.filter((p) => p.date.endsWith('-01') && x(p) < W * 0.96); if (!long) { const n = Math.ceil(l.length / 7); return l.filter((_, i) => i % n === 0); } const n = [3, 6, 12].find((n) => l.length / n <= 9) || 12 * Math.ceil(l.length / 108); return l.filter((p) => ((+p.date.slice(0, 4) % Math.max(1, n / 12)) * 12 + +p.date.slice(5, 7) - 1) % n === 0); });

  // One point a year: every label is a year.
  const yearly = $derived(long && new Set(months.map((p) => p.date.slice(5, 7))).size === 1);

  function move(e) {
    const r = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W;
    at = points.reduce((a, b) => (Math.abs(x(b) - px) < Math.abs(x(a) - px) ? b : a));
  }
</script>

<div class="plot">
  <Axis {ticks} y={(v) => (y(v) / H) * 100} />
  <div class="chart" bind:clientWidth={width} onpointermove={move} onpointerleave={() => (at = null)} role="presentation">
    <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" role="img" aria-label="Total went from {about(points[0])}{fmt(points[0].total)} on {niceDate(points[0].date, true)} to {fmt(points.at(-1).total)} on {niceDate(points.at(-1).date, true)}">
      {#each ticks as v (v)}<line class="grid" x1="0" x2={W} y1={y(v)} y2={y(v)} />{/each}
      {#if range[0] === 0}<path class="fill" d="{line(points)}L{W},{y(0)}L0,{y(0)}Z" />{/if}
      {#if cut > 0}<path class="line" stroke-dasharray="5 5" d={line(points.slice(0, cut + 1))} />{/if}
      {#if cut < points.length - 1}<path class="line" d={line(points.slice(cut))} />{/if}
      {#if at}<line class="cross" x1={x(at)} x2={x(at)} y1="0" y2={H} />{/if}
    </svg>
    <i class="dot" style:left="{(x(at || points.at(-1)) / W) * 100}%" style:top="{(y((at || points.at(-1)).total) / H) * 100}%"></i>
    {#if at}<p class="tip" bind:clientWidth={tipWidth} style:left="{Math.max(0, Math.min(width - tipWidth, (x(at) / W) * width - tipWidth / 2))}px"><strong>{at.sure ? '' : 'About '}{fmt(at.total)}</strong> {niceDate(at.date, true)}</p>{/if}
  </div>
</div>
{#if months.length > 1}<p class="when" aria-hidden="true">{#each months as p (p.date)}<span style:left="{(x(p) / W) * 100}%">{long && (p.date.slice(5, 7) === '01' || yearly) ? p.date.slice(0, 4) : shortMonth(p.date.slice(0, 7))}</span>{/each}</p>
{:else}<p class="ends"><span>{niceDate(points[0].date, true)}</span><span>{niceDate(points.at(-1).date, true)}</span></p>{/if}

<style>
  .fill { fill: var(--series); opacity: 0.12; }
  .line { fill: none; stroke: var(--series); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; }
  .dot { position: absolute; width: 11px; height: 11px; border-radius: 50%; background: var(--series); border: 2px solid var(--card); translate: -50% -50%; pointer-events: none; }
  .when { position: relative; height: 20px; margin: 6px 0 0 58px; font-size: 13px; color: var(--soft); } .when span { position: absolute; }
</style>
