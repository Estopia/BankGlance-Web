<script>
  import { called } from './store.svelte.js';
  // Money left at the end of each day. Shaded either side for how much spending usually varies, dashed for how it was before trying something.
  import { fmt, niceDate, longDate, shortMonth, ticksFor } from './format.js';
  import Axis from './Axis.svelte';
  let { points, before = null, lowest } = $props();
  const W = 900, H = 260, T = 14, B = 10;
  let at = $state(null), width = $state(0), tipWidth = $state(0);

  const range = $derived.by(() => {
    const v = [...points.flatMap((p) => [p.low, p.high]), ...(before || []).map((p) => p.total)], lo = Math.min(...v), hi = Math.max(...v), pad = Math.max((hi - lo) * 0.08, 1000);
    return [lo >= 0 && lo < hi * 0.6 ? 0 : lo - pad, hi + pad];
  });
  const ticks = $derived(ticksFor(...range));
  const x = (i) => (i / Math.max(1, points.length - 1)) * W, y = (v) => T + (1 - (v - range[0]) / (range[1] - range[0])) * (H - T - B);
  const line = (list, f) => list.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(f(p)).toFixed(1)}`).join('');
  const band = $derived(points.some((p) => p.high !== p.low) ? `${line(points, (p) => p.high)}${points.map((p, i) => `L${x(i).toFixed(1)},${y(p.low).toFixed(1)}`).reverse().join('')}Z` : '');
  const months = $derived.by(() => { const l = points.map((p, i) => ({ ...p, i })).filter((p) => p.date.endsWith('-01') && x(p.i) < W * 0.96), n = Math.ceil(l.length / 7); return l.filter((_, i) => i % n === 0); });
  const low = $derived(points.findIndex((p) => p.date === lowest.date)), shown = $derived(at === null ? null : points[Math.min(at, points.length - 1)]);
  function move(e) { const r = e.currentTarget.getBoundingClientRect(); at = Math.max(0, Math.min(points.length - 1, Math.round(((e.clientX - r.left) / r.width) * (points.length - 1)))); }
</script>

<div class="plot">
  <Axis {ticks} y={(v) => (y(v) / H) * 100} />
  <div class="chart" bind:clientWidth={width} onpointermove={move} onpointerleave={() => (at = null)} role="presentation">
    <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" role="img" aria-label="Everyday money goes from {fmt(points[0].total)} today to about {fmt(points.at(-1).total)} on {niceDate(points.at(-1).date)}, lowest at about {fmt(lowest.total)} on {niceDate(lowest.date)}">
      {#each ticks as v (v)}<line class={['grid', v === 0 && 'zero']} x1="0" x2={W} y1={y(v)} y2={y(v)} />{/each}
      {#if band}<path class="band" d={band} />{/if}
      {#if before}<path class="before" d={line(before, (p) => p.total)} />{/if}
      <path class="line" d={line(points, (p) => p.total)} />
      {#if shown}<line class="cross" x1={x(at)} x2={x(at)} y1="0" y2={H} />{/if}
    </svg>
    <i class="dot low" style:left="{(x(low) / W) * 100}%" style:top="{(y(lowest.total) / H) * 100}%"></i>
    {#if shown}<i class="dot" style:left="{(x(at) / W) * 100}%" style:top="{(y(shown.total) / H) * 100}%"></i>
      <div class="tip" bind:clientWidth={tipWidth} style:left="{Math.max(0, Math.min(width - tipWidth, (x(at) / W) * width - tipWidth / 2))}px"><strong>{at ? 'About ' : ''}{fmt(shown.total)}</strong> {longDate(shown.date)}{#each shown.on.slice(0, 5) as e (e.id)}<span>{called(e.name)} {fmt(e.amount, { plus: true })}</span>{/each}{#if shown.on.length > 5}<span>and {shown.on.length - 5} more</span>{/if}</div>{/if}
  </div>
</div>
<p class="when" aria-hidden="true">{#each months as p (p.date)}<span style:left="{(x(p.i) / W) * 100}%">{shortMonth(p.date.slice(0, 7))}</span>{/each}</p>
<p class="key small muted"><span><i class="k-low"></i>Lowest point</span>{#if band}<span><i class="k-band"></i>If you spend more or less than usual</span>{/if}{#if before}<span><i class="k-before"></i>Without what you're trying</span>{/if}</p>

<style>
  .band { fill: var(--series); opacity: 0.14; } .line, .before { fill: none; stroke: var(--series); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; } .before { stroke: var(--soft); stroke-width: 2; stroke-dasharray: 5 5; }
  .zero { stroke: var(--soft); }
  .dot { position: absolute; width: 11px; height: 11px; border-radius: 50%; background: var(--series); border: 2px solid var(--card); translate: -50% -50%; pointer-events: none; } .low { width: 15px; height: 15px; background: var(--mark-line); }
  .tip span { display: block; }
  .when { position: relative; height: 20px; margin: 6px 0 0 58px; font-size: 13px; color: var(--soft); } .when span { position: absolute; }
  .key { display: flex; flex-wrap: wrap; gap: 4px 20px; margin: 12px 0 0; } .key span { display: flex; align-items: center; gap: 7px; } .key i { width: 16px; height: 10px; flex: none; } .k-low { width: 11px !important; height: 11px !important; border-radius: 50%; background: var(--mark-line); } .k-band { background: var(--series); opacity: 0.3; border-radius: 3px; } .k-before { height: 0 !important; border-top: 2px dashed var(--soft); }
</style>
