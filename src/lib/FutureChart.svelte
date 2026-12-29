<script>
  // What you put in, with the interest on top of it.
  import { fmt, ticksFor } from './format.js';
  import Axis from './Axis.svelte';
  let { points, label } = $props();
  const W = 900, H = 300, T = 12, B = 8;
  let at = $state(null), width = $state(0), tipWidth = $state(0);
  const top = $derived(Math.max(1000, ...points.map((p) => Math.max(p.total, p.put))) * 1.06), ticks = $derived(ticksFor(0, top)), last = $derived(points.length - 1);
  const x = (i) => (i / last) * W, y = (v) => T + (1 - v / top) * (H - T - B);
  const line = (f, l = points) => l.map((p, i) => `${i ? 'L' : 'M'}${x(p.month).toFixed(1)},${y(f(p)).toFixed(1)}`).join('');
  const put = $derived(line((p) => p.put)), total = $derived(line((p) => p.total)), back = $derived(line((p) => p.put, [...points].reverse()).replace('M', 'L'));
  const when = (m) => (m % 12 ? `${(m / 12) | 0 ? `${(m / 12) | 0} yr ` : ''}${m % 12} mo` : m ? `${m / 12} yr` : 'Now');
  const move = (e) => { const r = e.currentTarget.getBoundingClientRect(); at = points[Math.max(0, Math.min(last, Math.round(((e.clientX - r.left) / r.width) * last)))]; };
</script>

<div class="plot"><Axis {ticks} y={(v) => (y(v) / H) * 100} />
  <div class="chart" bind:clientWidth={width} onpointermove={move} onpointerleave={() => (at = null)} role="presentation">
    <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" role="img" aria-label={label}>
      {#each ticks as v (v)}<line class="grid" x1="0" x2={W} y1={y(v)} y2={y(v)} />{/each}
      <path class="put" d="{put}L{W},{y(0)}L0,{y(0)}Z" /><path class="grown" d="{total}{back}Z" /><path class="line two" d={total} /><path class="line" d={put} />
      {#if at}<line class="cross" x1={x(at.month)} x2={x(at.month)} y1="0" y2={H} />{/if}
    </svg>
    {#if at}<p class="tip" bind:clientWidth={tipWidth} style:left="{Math.max(0, Math.min(width - tipWidth, (x(at.month) / W) * width - tipWidth / 2))}px"><strong>{fmt(at.total, { dp: 0 })}</strong> {when(at.month)}<br />{fmt(at.put, { dp: 0 })} put in, {fmt(at.total - at.put, { dp: 0 })} interest</p>{/if}
  </div></div>
<p class="when" aria-hidden="true">{#each points.filter((p) => p.month % 24 === 0) as p (p.month)}<span style:left="{(p.month / last) * 100}%">{p.month ? `${p.month / 12} years` : 'Now'}</span>{/each}</p>
<p class="key"><span><i class="k-in"></i>What you put in</span><span><i class="k-up"></i>Interest</span></p>

<style>
  .plot { min-height: 340px; } .put { fill: var(--series); opacity: 0.18; } .grown { fill: var(--second); opacity: 0.3; } .line { fill: none; stroke: var(--series); stroke-width: 2.5; vector-effect: non-scaling-stroke; stroke-linejoin: round; } .two { stroke: var(--second); }
  .when { position: relative; height: 20px; margin: 6px 0 0 58px; font-size: 13px; color: var(--soft); } .when span { position: absolute; translate: -50%; white-space: nowrap; } .when span:first-child { translate: 0; } .when span:last-child { translate: -100%; }
  .key { display: flex; gap: 20px; margin: 12px 0 0; font-size: 13px; color: var(--soft); } .key span { display: flex; align-items: center; gap: 7px; } .key i { width: 12px; height: 12px; border-radius: 3px; background: var(--series); } .key .k-up { background: var(--second); }
</style>
