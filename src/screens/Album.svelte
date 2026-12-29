<script>
  // Every place you've bought from, as a trading card. Never a person, a gift or anything to do with health.
  import { BGAlbum } from '../lib/bg.js';
  import { data, go, called, catName, visit } from '../lib/store.svelte.js';
  import { fmt, niceDate, plural } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Icon from '../lib/Icon.svelte';
  const S = $derived(data.S), a = $derived(BGAlbum.album(data.input, S)), NAMES = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' }, HUE = { Groceries: 'var(--regular)', 'Eating out': 'var(--bonds)', Transport: 'var(--everyday)', Shopping: 'var(--investments)', Fun: 'var(--savings)' };
  let show = $state('all'), all = $state({});
  const fits = (c) => show === 'all' || (show === 'shiny' ? c.shiny : c.rarity === show), full = $derived(a.sets.filter((x) => x.have === 4).length);
</script>

{#if !a.cards.length}<section class="card"><h2>No cards yet</h2><p>Each place you buy from becomes a card once your everyday account has been read.</p></section>
{:else}
<section class="hero top" id="album"><div><h1>Your album</h1><p class="big">{plural(a.cards.length, 'card')}</p></div>
  <Facts items={[{ name: 'Shiny', value: a.shiny, note: `${BGAlbum.SHINE} visits makes one shiny` }, { name: 'Full sets', value: `${full} of ${a.sets.length}`, note: 'One card of each kind' }, { name: 'Shine to give', value: a.left, note: a.left ? 'Pick a card below' : 'One for each quest you finish' }]} />
  <div class="controls"><label>Show<select bind:value={show}><option value="all">Every card</option><option value="shiny">Shiny ones</option>{#each [...BGAlbum.RARITY].reverse() as r (r)}<option value={r}>{NAMES[r]}</option>{/each}</select></label></div></section>
<div class="sets">{#each a.sets as s, i (s.cat)}{@const list = s.list.filter(fits)}{#if list.length}<section class="card" id={i ? null : 'set'}><h2 class="split"><span>{catName(s.cat)}</span><span class="small muted">{s.have} of 4 kinds{s.shiny ? `, ${s.shiny} shiny` : ''}</span></h2>
  <ul class="cards">{#each all[s.cat] ? list : list.slice(0, 16) as c (c.key)}<li class={['tc', c.rarity, c.shiny && 'shiny']} style:--set={HUE[s.cat]}><div class="top"><span class="kind">{NAMES[c.rarity]}</span>{#if c.shiny}<span class="kind">Shiny</span>{/if}</div><div class="art"><b aria-hidden="true">{called(c.desc).trim()[0]?.toUpperCase() || '?'}</b><Icon desc={c.desc} /></div>
    <h3>{#if S.off?.shops}{called(c.desc)}{:else}<button class="link" onclick={() => visit('shops', { key: c.key })}>{called(c.desc)}</button>{/if}</h3>
    <dl><div><dt>Visits</dt><dd>{c.times}</dd></div><div><dt>Total</dt><dd>{fmt(c.total)}</dd></div><div><dt>Dearest</dt><dd>{fmt(c.dearest.amount)}</dd></div><div><dt>First</dt><dd>{niceDate(c.first, true)}</dd></div></dl>
    {#if !c.earned && (c.shiny || a.left)}<button class="small give" onclick={() => go('shine', { key: c.key, on: !c.shiny }, c.shiny ? 'Shine taken back' : 'Shiny')}>{c.shiny ? 'Take the shine back' : 'Make it shiny'}</button>{/if}</li>{/each}</ul>
  {#if list.length > 16}<button onclick={() => (all[s.cat] = !all[s.cat])}>{all[s.cat] ? 'Show fewer' : `Show all ${list.length}`}</button>{/if}</section>{/if}{/each}</div>
<p class="small muted">One visit makes a rare card, two to four uncommon, and five or more common. The place you go most in a set is legendary, once you've been ten times. People, health, gifts, betting and anything it can't tell are left out.</p>{/if}

<style>
  .sets { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 620px), 1fr)); align-items: start; }
  .cards { list-style: none; margin: 0 0 14px; padding: 0; display: grid; gap: calc(var(--space) * 16px); grid-template-columns: repeat(auto-fill, minmax(178px, 1fr)); } .tc { position: relative; overflow: hidden; display: flex; flex-direction: column; padding: 12px; border-radius: calc(var(--round) * 14px); background: var(--ground); border: 2px solid var(--set); } .top { display: flex; justify-content: space-between; min-height: 18px; } .kind { font-size: 12px; font-weight: 600; color: var(--soft); } .legendary { border-width: 4px; padding: 10px; } .legendary .kind { color: var(--ink); }
  .art { display: flex; align-items: center; justify-content: space-between; height: 84px; padding: 0 12px; margin: 8px 0 10px; border-radius: calc(var(--round) * 9px); background: color-mix(in srgb, var(--set) 24%, var(--card)); } .art b { font-size: 50px; line-height: 1; font-weight: 700; letter-spacing: -0.04em; } h3 { font-size: 16px; font-weight: 600; margin: 0 0 8px; overflow-wrap: anywhere; } h3 .link { text-align: left; font-weight: 600; color: var(--ink); }
  dl { margin: auto 0 0; } dl div { display: flex; justify-content: space-between; gap: 10px; font-size: 13px; padding: 2px 0; } dt { color: var(--soft); } dd { margin: 0; font-variant-numeric: tabular-nums; } .give { margin-top: 10px; } .shiny .art { background: linear-gradient(115deg, color-mix(in srgb, var(--set) 30%, var(--card)) 20%, #f7d774 42%, #bfe3ff 55%, #f5b8d8 68%, color-mix(in srgb, var(--set) 30%, var(--card)) 88%); background-size: 260% 100%; background-position: 50% 0; } .shiny .art b { color: #1b2031; }
  @media (prefers-reduced-motion: no-preference) { .shiny .art { transition: background-position 0.9s ease; } .shiny:hover .art { background-position: 0 0; } }
</style>
