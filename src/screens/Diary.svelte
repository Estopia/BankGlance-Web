<script>
  // A line for each day, written from what you spent, with room for your own.
  import { tick } from 'svelte';
  import { BGStory, BGPlans } from '../lib/bg.js';
  import { data, go, payee } from '../lib/store.svelte.js';
  import { fmt, longDate, niceDate, monthName, plural } from '../lib/format.js';
  import { view } from '../lib/look.svelte.js';
  import Facts from '../lib/Facts.svelte';
  const all = $derived(BGStory.diary(data.input, data.S)), months = $derived([...new Set(all.map((d) => BGPlans.monthOf(d.date)))]);
  let picked = $state(''), search = $state(''), editing = $state(null), box = $state(), shown = $state(60);
  const month = $derived(months.includes(picked) ? picked : months[0]), at = $derived(months.indexOf(month)), q = $derived(search.trim().toLowerCase());
  const write = (d) => BGStory.line(d, { name: view.hidden ? null : payee, money: (n) => fmt(n) });
  // Searches the names, the amounts and your notes, unless they're hidden.
  const found = $derived(q ? all.filter((d) => `${longDate(d.date)} ${monthName(BGPlans.monthOf(d.date))} ${write(d)} ${view.hidden ? '' : `${d.note} ${[...d.buys.map((b) => b.t), ...d.bills, ...d.ins].map((t) => `${payee(t)} ${t.desc}`).join(' ')}`}`.toLowerCase().includes(q)) : all.filter((d) => BGPlans.monthOf(d.date) === month));
  const past = $derived(found.filter((d) => d.read && !d.now)), quiet = $derived(past.filter((d) => !d.buys.length).length), top = $derived([...past].sort((a, b) => b.bought - a.bought)[0]);
  async function edit(d) { editing = d.date; await tick(); box?.focus(); }
  async function save(e, d) { e.preventDefault(); if (await go('setDiary', { on: d.date, text: box.value }, box.value.trim() ? 'Note saved' : 'Note removed')) editing = null; }
</script>

{#if !all.length}<section class="card"><h2>No days yet</h2><p>Open an account in your bank so its transactions get read, and each day gets a line here.</p></section>{:else}
<section class="hero top"><div><h1 class="title">{q ? 'Money diary' : monthName(month)}</h1><p class="muted">{q ? `${plural(found.length, 'day')} found` : 'Your money diary'}</p></div>
  <Facts items={[{ name: 'Days with nothing bought', value: quiet, note: `Of ${plural(past.length, 'day')} read` }, top?.bought && { name: 'Dearest day', value: fmt(top.bought), note: niceDate(top.date) }, { name: 'Your notes', value: found.filter((d) => d.note).length }]} />
  <div class="controls turn"><label>Search<input type="search" bind:value={search} oninput={() => (shown = 60)} placeholder="Shop, amount or note" /></label><button aria-label="Earlier month" disabled={!!q || at >= months.length - 1} onclick={() => (picked = months[at + 1])}>‹</button><label>Month<select value={month} disabled={!!q} onchange={(e) => (picked = e.target.value)}>{#each months as m (m)}<option value={m}>{monthName(m)}</option>{/each}</select></label><button aria-label="Later month" disabled={!!q || at <= 0} onclick={() => (picked = months[at - 1])}>›</button><button onclick={() => print()}>Print</button></div></section>
<section class="card" id="days">{#if found.length}<ol>{#each found.slice(0, q ? shown : 40) as d (d.date)}<li class={{ off: !d.read }}><h2>{longDate(d.date)}{#if d.now}<span>Today</span>{/if}</h2><p>{write(d)}</p>
  {#if editing === d.date}<form onsubmit={(e) => save(e, d)} onkeydown={(e) => { if (e.key === 'Escape') editing = null; }}><textarea bind:this={box} rows="3" maxlength="500" aria-label="Your note for {longDate(d.date)}" value={d.note}></textarea><button class="primary">Save</button><button type="button" class="link small" onclick={() => (editing = null)}>Cancel</button></form>
  {:else}{#if d.note}<p class="mine">{view.hidden ? 'Your note is hidden.' : d.note}</p>{/if}{#if !view.hidden}<button class="link small" aria-label="{d.note ? 'Change your note' : 'Add a note'} for {longDate(d.date)}" onclick={() => edit(d)}>{d.note ? 'Change' : 'Add a note'}</button>{/if}{/if}</li>{/each}</ol>{#if q && found.length > shown}<button class="more" onclick={() => (shown += 60)}>Show more ({found.length - shown} left)</button>{/if}{:else}<p class="muted">No day matches that.</p>{/if}</section>{/if}

<style>
  .turn { margin-left: auto; align-items: end; } ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 0 40px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr)); } li { padding: 14px 0; border-top: 1px solid var(--line); break-inside: avoid; } h2 { margin: 0 0 3px; font-size: 15px; } h2 span { margin-left: 8px; font-size: 13px; font-weight: 500; color: var(--soft); } p { margin: 0 0 4px; } .off p { color: var(--soft); } .mine { padding-left: 11px; border-left: 3px solid var(--mark-line); white-space: pre-wrap; overflow-wrap: anywhere; margin: 6px 0; } li .link { padding: 0; min-height: 24px; } li form { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-top: 8px; } textarea { width: 100%; font: inherit; color: inherit; background: var(--page); border: 1px solid var(--line); border-radius: calc(var(--round) * 9px); padding: 9px 11px; resize: vertical; } button:disabled { opacity: 0.4; cursor: default; } .more { margin-top: 16px; }
  @media print { .turn, li button, li form { display: none; } ol { display: block; columns: 2; } }
</style>
