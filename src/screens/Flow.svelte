<script>
  // Where money came from and where it went, in one picture.
  import { BGMore, BGPlans } from '../lib/bg.js';
  import { data, payee, catName } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, monthName, plural } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Facts from '../lib/Facts.svelte';
  import Icon from '../lib/Icon.svelte';
  const real = $derived(BGPlans.realTx(data.S.tx, data.transfers, data.accounts)), now = today().slice(0, 7);
  const months = $derived([...new Set([now, ...real.map((t) => t.date.slice(0, 7))])].sort().reverse()), years = $derived([...new Set(months.map((m) => m.slice(0, 4)))]);
  let picked = $state(now), on = $state(null), width = $state(900), shown = $state(12);
  const f = $derived(BGMore.flows(data.input, picked.length === 4 ? `${picked}-01-01` : `${picked}-01`, picked.length === 4 ? `${picked}-12-31` : `${picked}-31`, payee)), period = $derived(picked.length === 4 ? picked : monthName(picked));
  const FIXED = { saved: ['Into savings', 'save'], unsaved: ['Taken from savings', 'save'], left: ['Left over', 'left'], had: ['From money you had', 'had'] };
  const name = (x) => FIXED[x.id]?.[0] || (x.rest ? `${plural(x.rest, 'smaller one')}` : x.id.startsWith('cat|') ? catName(x.name) : x.name), tone = (x) => FIXED[x.id]?.[1] || (/^cat\|(Bills|Subscriptions)$/.test(x.id) ? 'bill' : 'plain');
  // Every part gets room for its name, however thin its ribbon.
  const ROOM = 40, GAP = 8, TALL = 460;
  const map = $derived.by(() => {
    if (!f.total) return null;
    const k = TALL / f.total, lay = (l) => { let y = 0; const out = l.map((x) => { const h = Math.max(2, x.amount * k), slot = Math.max(ROOM, h), r = { x, h, slot, top: y, y: y + (slot - h) / 2 }; y += slot + GAP; return r; }); return { out, high: y - GAP }; };
    const a = lay(f.left), b = lay(f.right), high = Math.max(a.high, b.high, TALL), mid = (high - TALL) / 2;
    for (const s of [a, b]) { let at = mid; const push = (high - s.high) / 2; for (const r of s.out) { r.top += push; r.y += push; r.at = at; r.thick = r.x.amount * k; at += r.thick; } }
    return { left: a.out, right: b.out, high, mid };
  });
  const ribbon = (r, side) => { const [p, q, c] = side ? [508, 992, 750] : [8, 492, 250], [y, z] = side ? [r.at, r.y] : [r.y, r.at], [h, g] = side ? [r.thick, r.h] : [r.h, r.thick]; return `M${p},${y}C${c},${y} ${c},${z} ${q},${z}L${q},${z + g}C${c},${z + g} ${c},${y + h} ${p},${y + h}Z`; };
  const open = $derived([...f.left, ...f.right].find((x) => x.id === on && x.list.length) || f.right.filter((x) => x.id.startsWith('cat|')).sort((a, b) => b.amount - a.amount)[0] || null), byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a])));
  const press = (x) => { on = on === x.id ? null : x.id; shown = 12; };
</script>

{#snippet side(list, right)}<div class={['side', right && 'right']} style:height="{map.high}px">{#each list as r (r.x.id)}<button class={['part', tone(r.x)]} style:top="{r.top}px" style:height="{r.slot}px" disabled={!r.x.list.length} aria-pressed={on === r.x.id} onclick={() => press(r.x)}><span>{name(r.x)}</span><span class="num">{fmt(r.x.amount)}</span></button>{/each}</div>{/snippet}

<section class="hero top"><div><h1>{f.over < 0 ? 'More went than came in' : 'Left over'} in {period}</h1><p class={['big', f.over < 0 && 'bad']}>{fmt(Math.abs(f.over))}</p></div>
  <Facts items={[{ name: 'Came in', value: fmt(f.came) }, { name: 'Spent', value: fmt(f.spent) }, { name: f.saved < 0 ? 'Taken from savings' : 'Into savings', value: fmt(Math.abs(f.saved)) }]} />
  <label>Show<select name="period" bind:value={() => picked, (v) => { picked = v; on = null; }}><optgroup label="Months">{#each months as m (m)}<option value={m}>{monthName(m)}</option>{/each}</optgroup><optgroup label="Whole years">{#each years as y (y)}<option value={y}>{y}</option>{/each}</optgroup></select></label></section>
{#if !map}<section class="card"><p class="muted">Nothing read for {period} yet.</p></section>{:else}
<div class="cols">
  <section class="card"><div class="heads muted small"><span>Where it came from</span><span>Where it went</span></div>
    <div class="map" bind:clientWidth={width}>{@render side(map.left, false)}
      <svg viewBox="0 0 1000 {map.high}" preserveAspectRatio="none" style:height="{map.high}px" role="img" aria-label="{fmt(f.total)} in {period}, from {plural(map.left.length, 'place')} to {plural(map.right.length, 'place')}">
        {#each map.left as r (r.x.id)}<path class={['flow', tone(r.x) === 'plain' ? 'in' : tone(r.x), on && on !== r.x.id && 'dim']} d={ribbon(r, 0)} />{/each}{#each map.right as r (r.x.id)}<path class={['flow', tone(r.x), on && on !== r.x.id && 'dim']} d={ribbon(r, 1)} />{/each}
        {#each map.left as r (r.x.id)}<rect class={['bar', tone(r.x) === 'plain' ? 'in' : tone(r.x)]} x="0" width="8" y={r.y} height={r.h} />{/each}{#each map.right as r (r.x.id)}<rect class={['bar', tone(r.x)]} x="992" width="8" y={r.y} height={r.h} />{/each}<rect class="trunk" x="492" width="16" y={map.mid} height={TALL} />
      </svg>{@render side(map.right, true)}</div></section>
  <section class="card list"><h2>{open ? name(open) : 'Payments'}</h2>
    {#if open}<p class="split"><span class="muted">{plural(open.list.length, 'payment')} in {period}</span><strong class="num">{fmt(open.amount)}</strong></p>
      <ul class="rows">{#each open.list.slice(0, shown) as p, i (p.t.id + i)}<li><Badge bank={byId[p.t.acc]?.bank} small /><Icon t={p.t} /><span class="grow">{payee(p.t)}<span class="sub">{niceDate(p.t.date)}{p.amount !== Math.abs(p.t.amount) ? `, part of ${fmt(Math.abs(p.t.amount))}` : ''}</span></span><span class="num">{fmt(p.back != null && p.back === (open.id === 'saved') ? -p.amount : p.amount)}</span></li>{/each}</ul>
      {#if open.list.length > shown}<button class="gap" onclick={() => (shown += 40)}>Show more ({open.list.length - shown} left)</button>{/if}{/if}
    <p class="small muted end">Press any part of the map to see its payments. Both sides always add up to the same. Money moved between your own everyday accounts is left out.{f.over < 0 ? ' "From money you had" is what you spent beyond what came in.' : ''}</p></section>
</div>{/if}

<style>
  .top label { margin-left: auto; } .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 2.4fr) minmax(300px, 1fr); align-items: start; } .heads { display: flex; justify-content: space-between; margin-bottom: 12px; }
  .map { display: grid; grid-template-columns: minmax(0, 210px) minmax(60px, 1fr) minmax(0, 210px); gap: 10px; } .side { position: relative; } svg { width: 100%; display: block; }
  .part { position: absolute; inset-inline: 0; display: flex; flex-direction: column; justify-content: center; align-items: flex-end; text-align: right; padding: 0 9px; border-color: transparent; background: none; line-height: 1.25; font-weight: 500; font-size: 14px; } .right .part { align-items: flex-start; text-align: left; } .part span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .part .num { color: var(--soft); font-size: 13px; } .part:hover:not(:disabled), .part[aria-pressed='true'] { background: var(--press); } .part:disabled { opacity: 1; cursor: default; }
  .flow { fill: var(--c); opacity: 0.34; } .bar { fill: var(--c); } .dim { opacity: 0.1; } .in, .plain { --c: var(--series); } .bill { --c: var(--second); } .save { --c: var(--regular); } .left { --c: var(--good); } .had { --c: var(--bad); } .trunk { fill: var(--ink); opacity: 0.85; } @media (prefers-reduced-motion: no-preference) { .flow { transition: opacity 0.15s; } }
  .list strong { font-weight: 600; } .gap { margin-top: 14px; } .end { margin: 16px 0 0; } @media (max-width: 1200px) { .cols { grid-template-columns: minmax(0, 1fr); } } @media (max-width: 620px) { .map { grid-template-columns: minmax(0, 108px) minmax(30px, 1fr) minmax(0, 108px); gap: 4px; } .part { padding: 0 3px; font-size: 13px; } }
</style>
