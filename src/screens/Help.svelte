<script>
  import { tick } from 'svelte';
  import { GUIDE, BASICS } from '../guide.js';
  import { data, go, say, visit, arrive } from '../lib/store.svelte.js';
  import { show, nameOf, reset, seen } from '../lib/tour.svelte.js';
  let { groups, pagesOf, isOn } = $props();
  const to = arrive('help').topic;
  let words = $state('');
  const q = $derived(words.toLowerCase().split(/\s+/).filter(Boolean)), fits = (...s) => { const t = s.flat(3).join(' ').toLowerCase(); return q.every((w) => t.includes(w)); };
  const basics = $derived(BASICS.filter((b) => fits(b.name, b.steps || b.text || b.keys)));
  const screens = $derived(groups.map((g) => ({ name: g.name || 'Setting up', list: g.modules.flatMap(pagesOf).filter((m) => GUIDE[m.id] && fits(m.name, m.about, GUIDE[m.id].what, GUIDE[m.id].tour.map((s) => [nameOf(s), s.text]))) })).filter((g) => g.list.length));
  const off = (m) => !isOn(m, data.S.off);
  async function start(m) { for (const x of [m.up, m]) if (x && data.S.off?.[x.id] && !x.fixed && !(await go('setModule', { id: x.id, on: true }, `${x.name} is back`))) return; visit(m.id); await tick(); show(m.id); }
  // Search can open one topic.
  const land = (el) => { if (to) el.querySelector(`[id="about-${to}"]`)?.scrollIntoView({ block: 'center' }); };
</script>

<section class="hero top"><div><h1 class="title">Help</h1><p class="muted">What everything does, and a short tour of every screen</p></div><form onsubmit={(e) => e.preventDefault()}><label>Search help<input type="search" bind:value={words} autocomplete="off" placeholder="Refund, payday, backup" style="width:260px" /></label><button type="button" disabled={!seen()} onclick={() => { reset(); say('Seen pages reset. Each one will show you around again.'); }}>Reset seen pages</button></form></section>
<div class="topics" {@attach land}>
  {#if basics.length || screens.length}<div class="flow">{#each basics as b (b.id)}<section class={['card', to === b.id && 'found']} id="about-{b.id}"><h2>{b.name}</h2>
    {#if b.steps}<ol>{#each b.steps as s}<li>{s}</li>{/each}</ol>{:else if b.keys}<dl class="keys">{#each b.keys as [k, does] (k)}<div><dt><kbd>{k}</kbd></dt><dd>{does}</dd></div>{/each}</dl>{:else}{#each b.text as s}<p>{s}</p>{/each}{/if}</section>{/each}
  {#each screens as g (g.name)}{#each g.list as m (m.id)}<section class={["card", to === m.id && "found"]} id="about-{m.id}"><div class="head"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d={m.icon} /></svg><h2>{m.name}<span class="sub">{m.up ? `A tab in ${m.up.name}` : g.name}</span></h2><button aria-label="{off(m) ? 'Switch on and show me' : 'Show me'} {m.name}" onclick={() => start(m)}>{off(m) ? 'Switch on and show me' : 'Show me'}</button></div>
    <p>{GUIDE[m.id].what}</p><dl>{#each GUIDE[m.id].tour as s (nameOf(s))}<div><dt>{nameOf(s)}</dt><dd>{s.text}</dd></div>{/each}</dl></section>{/each}{/each}</div>{/if}
  {#if !basics.length && !screens.length}<section class="card"><p class="muted">No help mentions "{words}". Try one word, like budget or saver.</p></section>{/if}
</div>

<style>
  .flow { columns: 380px; column-gap: 18px; } .card { break-inside: avoid; margin-bottom: 18px; } .found { outline: 2px solid var(--mark); }
  h2 { margin: 0 0 10px; font-size: 17px; } p { margin: 0 0 9px; line-height: 1.5; } p:last-child { margin: 0; } ol { margin: 0; padding-left: 20px; line-height: 1.5; } li + li { margin-top: 7px; } .head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; } .head h2 { margin: 0; flex: 1; } .head svg { fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  dl { margin: 0; } dl div { border-top: 1px solid var(--line); padding: 8px 0; } dl div:last-child { padding-bottom: 0; } dt { font-weight: 600; font-size: 14px; } dd { margin: 2px 0 0; color: var(--soft); font-size: 14px; line-height: 1.45; }
  .keys div { display: flex; justify-content: space-between; gap: 14px; align-items: center; } .keys div:first-child { border: 0; padding-top: 0; } .keys dd { margin: 0; } kbd { font: inherit; font-size: 13px; border: 1px solid var(--line); border-radius: calc(var(--round) * 6px); padding: 2px 8px; }
</style>
