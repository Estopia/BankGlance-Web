<script>
  import { data, op, say, called, catName, undo } from '../lib/store.svelte.js';
  import { longDate, today, plural } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  let list = $state.raw(null), search = $state(''), shown = $state(60);
  const load = () => op('history').then((l) => (list = l), (e) => { list ||= []; say(e.message); });
  // Looks again whenever anything is saved, from here or anywhere else.
  $effect(() => { data.raw; load(); });
  const day = (at) => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, time = (at) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const title = (e) => e.what.replace(/^./, (c) => c.toUpperCase()), about = (e) => [e.about?.desc ? called(e.about.desc) : e.about?.text, e.about?.cat && (e.about.cat === 'Transfer' ? 'Transfer' : catName(e.about.cat))].filter(Boolean).join(', ');
  const q = $derived(search.trim().toLowerCase()), found = $derived((list || []).filter((e) => !q || `${title(e)} ${about(e)}`.toLowerCase().includes(q)));
  const days = $derived.by(() => { const by = new Map(); for (const e of found.slice(0, shown)) { const d = day(e.at); if (!by.has(d)) by.set(d, []); by.get(d).push(e); } return [...by]; });
  async function back(e) { try { const r = await op('putBack', { id: e.id }); say(r.all ? `Put back: ${r.what}` : `Put back what was left of it: ${r.what}. The rest has changed since`); } catch (x) { say(x.message); } }
</script>

<section class="hero top"><div><h1 class="title">History</h1><p class="muted">{list?.length ? `${plural(list.length, 'change')} you've made` : 'Changes you make show up here'}</p></div>
  {#if list?.length}<Facts items={[{ name: 'Today', value: String(list.filter((e) => day(e.at) === today()).length) }, { name: 'Put back', value: String(list.filter((e) => e.back).length) }, { name: 'Goes back to', value: longDate(day(list.at(-1).at)) }]} />
    <div class="controls"><label class="search">Search<input type="search" bind:value={search} oninput={() => (shown = 60)} /></label></div>{/if}</section>
<div class="cols">
  <div class="days" id="changes">
    {#each days as [d, rows] (d)}<section class="card"><h2>{d === today() ? 'Today' : longDate(d)}</h2><ul class="rows">{#each rows as e (e.id)}<li><span class="muted small time">{time(e.at)}</span><span class={['grow', { gone: e.back }]}>{title(e)}{#if about(e)}<span class="sub">{about(e)}</span>{/if}</span>{#if e.back}<span class="muted small">Put back</span>{:else if e.can}<button aria-label="Put back {e.what}{about(e) ? `, ${about(e)}` : ''}" onclick={() => back(e)}>Put back</button>{:else}<span class="muted small">Can't be put back</span>{/if}</li>{/each}</ul></section>
    {:else}<section class="card"><p class="muted">{q ? 'No changes match that.' : list ? 'Nothing yet. Change a category, add a bill or merge two names, and it will be listed here.' : 'Looking…'}</p></section>{/each}
    {#if found.length > shown}<button onclick={() => (shown += 100)}>Show more ({found.length - shown} left)</button>{/if}
  </div>
  <section class="card" id="how"><h2>How it works</h2><p>Put back undoes that one change and leaves everything since as it is. If you've changed the same thing again, the newer change stays.</p><p>To take back the last thing you did, <button class="link" onclick={() => undo()}>undo</button> is quicker.</p><p class="muted">It keeps your last 200 changes, for up to 60 days. What's read from your banks isn't listed. It stays on this computer, isn't saved in backups, and goes if you delete everything.</p></section>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 3fr) minmax(0, 1fr); align-items: start; } .days { columns: 3 440px; column-gap: 18px; } .days > * { break-inside: avoid; margin-bottom: 18px; } .time { flex: 0 0 44px; font-variant-numeric: tabular-nums; } .gone { text-decoration: line-through; color: var(--soft); } .rows button { padding: 5px 11px; font-size: 13px; } .hero .controls { flex: 1 1 260px; } .search { flex: 1 1 200px; max-width: 420px; } .card p .link { padding: 0; }
  @media (max-width: 1100px) { .cols { grid-template-columns: minmax(0, 1fr); } }
</style>
