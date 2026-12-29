<script>
  // A chart you made: bars or lines for up to six things, with a key, the figures on hover and a table.
  import { BGKeep } from './bg.js';
  import { data } from './store.svelte.js';
  import { fmt, niceDate, shortMonth, monthName, ticksFor } from './format.js';
  import { pieceName } from './pieces.js';
  import Axis from './Axis.svelte';
  let { c } = $props();
  const COLOURS = ['--everyday', '--savings', '--regular', '--investments', '--bonds', '--sixth'], DASH = ['', '', '', '9 5', '3 5', '12 4 3 4'];
  const r = $derived(BGKeep.chartOf(data.input, c, data.S)), balance = $derived(c.of.some((p) => p.type === 'acc'));
  const names = $derived(r.series.map(pieceName)), all = $derived(r.series.flatMap((s) => s.values).filter((v) => v != null));
  const lo = $derived(Math.min(0, ...all)), hi = $derived(Math.max(100, ...all) * 1.06), ticks = $derived(ticksFor(lo, hi)), y = (v) => (1 - (v - lo) / (hi - lo)) * 100;
  const n = $derived(r.slots.length), x = (i) => ((i + 0.5) / n) * 100, gap = $derived(Math.ceil(n / 13));
  let at = $state(null), width = $state(0), tip = $state(0);
  const label = (s) => (c.by === 'month' ? shortMonth(s.from.slice(0, 7)) : niceDate(s.from)), full = (s) => (c.by === 'month' ? monthName(s.from.slice(0, 7)) : `Week of ${niceDate(s.from)}`) + (s.going ? ', so far' : '');
  // Breaks the line wherever nothing was read.
  const line = (v) => v.map((p, i) => (p == null ? '' : `${i && v[i - 1] != null ? 'L' : 'M'}${x(i)},${y(p)}`)).join('');
  const total = (v) => { const l = v.filter((p) => p != null); return !l.length ? 'not read' : fmt(balance ? l.at(-1) : l.reduce((a, b) => a + b, 0)); };
  function move(e) { const b = e.currentTarget.getBoundingClientRect(); at = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - b.left) / b.width) * n))); }
</script>

<ul class="key">{#each r.series as s, i (s.type + s.key)}<li><i style:background="var({COLOURS[i]})"></i>{names[i]} <span class="num">{total(s.values)}</span></li>{/each}</ul>
{#if r.empty}<p class="muted none">Nothing to draw for these dates yet.</p>
{:else}<div class="plot"><Axis {ticks} {y} />
  <div class="chart" bind:clientWidth={width} onpointermove={move} onpointerleave={() => (at = null)} role="presentation">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="{c.name || 'Your chart'}: {names.join(', ')}. The figures are in the table below.">
      {#each ticks as v (v)}<line class="grid" x1="0" x2="100" y1={y(v)} y2={y(v)} />{/each}
      {#if c.draw === 'line'}{#each r.series as s, i (s.type + s.key)}<path class="line" d={line(s.values)} stroke="var({COLOURS[i]})" stroke-dasharray={DASH[i]} />{/each}{#if at != null}<line class="cross" x1={x(at)} x2={x(at)} y1="0" y2="100" />{/if}{/if}
    </svg>
    {#if c.draw === 'line'}{#each r.series as s, i (s.type + s.key)}{#each s.values as v, k (k)}{#if v != null && (at === k || (at == null && s.values.slice(k + 1).every((z) => z == null)))}<i class="dot" style:left="{x(k)}%" style:top="{y(v)}%" style:background="var({COLOURS[i]})"></i>{/if}{/each}{/each}
    {:else}<div class="bars">{#each r.slots as s, k (s.from)}<span class={{ on: at === k }}>{#each r.series as l, i (l.type + l.key)}{#if l.values[k]}<i style:background="var({COLOURS[i]})" style:top="{Math.min(y(l.values[k]), y(0))}%" style:height="{Math.abs(y(l.values[k]) - y(0))}%" style:left="{(i / r.series.length) * 100}%" style:width="calc({100 / r.series.length}% - 2px)"></i>{/if}{/each}</span>{/each}</div>{/if}
    {#if at != null}<p class="tip" bind:clientWidth={tip} style:left="{Math.max(0, Math.min(width - tip, (x(at) / 100) * width - tip / 2))}px"><strong>{full(r.slots[at])}</strong>{#each r.series as s, i (s.type + s.key)}<span><i style:background="var({COLOURS[i]})"></i>{names[i]} {s.values[at] == null ? 'not read' : fmt(s.values[at])}</span>{/each}</p>{/if}
  </div></div>
  <p class="when" aria-hidden="true">{#each r.slots as s, i (s.from)}{#if i % gap === 0}<span style:left="{x(i)}%">{label(s)}</span>{/if}{/each}</p>
  <details><summary>Show the figures</summary><div class="scroll"><table><tbody><tr><th>{c.by === 'month' ? 'Month' : 'Week'}</th>{#each names as m, i (i)}<th class="num">{m}</th>{/each}</tr>{#each r.slots as s, k (s.from)}<tr><td>{full(s)}</td>{#each r.series as l (l.type + l.key)}<td class="num">{l.values[k] == null ? 'not read' : fmt(l.values[k])}</td>{/each}</tr>{/each}</tbody></table></div></details>{/if}

<style>
  .key { list-style: none; margin: 0 0 14px; padding: 0; display: flex; flex-wrap: wrap; gap: 6px 20px; font-size: 14px; } .key i, .tip i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 7px; } .key .num { font-weight: 600; margin-left: 3px; } .none { flex: 1; min-height: 160px; }
  .plot { min-height: 230px; } .line { fill: none; stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; vector-effect: non-scaling-stroke; } .dot { position: absolute; width: 10px; height: 10px; border-radius: 50%; border: 2px solid var(--card); translate: -50% -50%; pointer-events: none; }
  .bars { position: absolute; inset: 0; display: flex; } .bars span { flex: 1; position: relative; margin: 0 clamp(2px, 0.6%, 12px); } .bars i { position: absolute; border-radius: 4px 4px 0 0; max-width: 60px; } .bars .on::before { content: ''; position: absolute; inset: 0; background: var(--press); }
  .tip { z-index: 2; } .tip span, .tip strong { display: block; } .when { position: relative; height: 20px; margin: 6px 0 0 58px; font-size: 13px; color: var(--soft); } .when span { position: absolute; translate: -50% 0; white-space: nowrap; } details { margin-top: 12px; }
</style>
