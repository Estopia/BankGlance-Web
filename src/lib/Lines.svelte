<script>
  // Up to four lines over the same days, each with its own colour and dashes, and the figures on hover. `points` are { date, total }.
  import { fmt, longDate, niceDate, shortMonth, ticksFor } from './format.js';
  import Axis from './Axis.svelte';
  let { series, label, days = null, zero = false, day = null } = $props();
  const COLOURS = ['--soft', '--everyday', '--savings', '--regular'], DASH = ['5 5', '', '10 5', '3 4'], W = 900, H = 260, T = 14, B = 10;
  let at = $state(null), width = $state(0), tip = $state(0);
  const n = $derived(days || Math.max(...series.map((s) => s.points.length))), all = $derived(series.flatMap((s) => s.points.map((p) => p.total)));
  const range = $derived.by(() => { const lo = Math.min(...all), hi = Math.max(...all), pad = Math.max((hi - lo) * 0.08, 1000); return [zero || (lo >= 0 && lo < hi * 0.6) ? Math.min(0, lo) : lo - pad, hi + pad]; });
  const ticks = $derived(ticksFor(...range)), x = (i) => (i / Math.max(1, n - 1)) * W, y = (v) => T + (1 - (v - range[0]) / (range[1] - range[0])) * (H - T - B);
  const line = (l) => l.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join('');
  const long = $derived(series.reduce((a, s) => (s.points.length > a.length ? s.points : a), [])), months = $derived.by(() => { if (day) return []; const l = long.map((p, i) => ({ ...p, i })).filter((p) => p.date.endsWith('-01') && x(p.i) < W * 0.96), k = Math.ceil(l.length / 7); return l.filter((_, i) => i % k === 0); });
  function move(e) { const r = e.currentTarget.getBoundingClientRect(); at = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))); }
</script>

<ul class="keys">{#each series as s, i (i)}<li><svg width="26" height="10" aria-hidden="true"><line x1="0" x2="26" y1="5" y2="5" stroke="var({COLOURS[i]})" stroke-width="2.5" stroke-dasharray={DASH[i]} /></svg>{s.name}</li>{/each}</ul>
<div class="plot"><Axis {ticks} y={(v) => (y(v) / H) * 100} />
  <div class="chart" bind:clientWidth={width} onpointermove={move} onpointerleave={() => (at = null)} role="presentation">
    <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" role="img" aria-label={label}>{#each ticks as v (v)}<line class={['grid', v === 0 && 'zero']} x1="0" x2={W} y1={y(v)} y2={y(v)} />{/each}{#each series as s, i (i)}<path class="line" d={line(s.points)} stroke="var({COLOURS[i]})" stroke-dasharray={DASH[i]} />{/each}{#if at != null}<line class="cross" x1={x(at)} x2={x(at)} y1="0" y2={H} />{/if}</svg>
    {#each series as s, i (i)}{@const k = at ?? s.points.length - 1}{#if s.points[k]}<i class="dot" style:left="{(x(k) / W) * 100}%" style:top="{(y(s.points[k].total) / H) * 100}%" style:background="var({COLOURS[i]})"></i>{/if}{/each}
    {#if at != null}<p class="tip" bind:clientWidth={tip} style:left="{Math.max(0, Math.min(width - tip, (x(at) / W) * width - tip / 2))}px"><strong>{day ? day(at) : longDate(long[at]?.date)}</strong>{#each series as s, i (i)}{#if s.points[at]}<span><i style:background="var({COLOURS[i]})"></i>{s.name} {fmt(s.points[at].total)}</span>{/if}{/each}</p>{/if}
  </div></div>
{#if months.length > 1}<p class="when" aria-hidden="true">{#each months as p (p.date)}<span style:left="{(x(p.i) / W) * 100}%">{shortMonth(p.date.slice(0, 7))}</span>{/each}</p>{:else}<p class="ends"><span>{day ? day(0) : niceDate(long[0]?.date, true)}</span><span>{day ? day(n - 1) : niceDate(long.at(-1)?.date, true)}</span></p>{/if}

<style>
  .keys { list-style: none; margin: 0 0 14px; padding: 0; display: flex; flex-wrap: wrap; gap: 6px 22px; font-size: 14px; } .keys li { display: flex; align-items: center; gap: 8px; } .plot { min-height: 230px; }
  .line { fill: none; stroke-width: 2.5; stroke-linejoin: round; vector-effect: non-scaling-stroke; } .zero { stroke: var(--soft); } .dot { position: absolute; width: 11px; height: 11px; border-radius: 50%; border: 2px solid var(--card); translate: -50% -50%; pointer-events: none; }
  .tip { z-index: 2; } .tip span, .tip strong { display: block; } .tip i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 7px; } .when { position: relative; height: 20px; margin: 6px 0 0 58px; font-size: 13px; color: var(--soft); } .when span { position: absolute; }
</style>
