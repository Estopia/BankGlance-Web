<script>
  // Make your own chart, see it as you go, and keep it.
  import { data, go, make, say } from '../lib/store.svelte.js';
  import { START } from '../cards.js';
  import { PIECES, pieceName, choices } from '../lib/pieces.js';
  import MyChart from '../lib/MyChart.svelte';
  const S = $derived(data.S), kept = $derived(S.charts || []), home = $derived(S.home || START);
  const fresh = () => ({ name: '', of: ['Groceries', 'Eating out'].map((key) => ({ type: 'cat', key })), span: 6, by: 'month', draw: 'bars' });
  let c = $state(fresh()), editing = $state(null), type = $state('cat');
  const list = $derived(choices(type)), mixed = $derived(c.of.length > 0 && (c.of[0].type === 'acc') !== (type === 'acc'));
  function add(key) {
    if (!key) return;
    if (mixed) return say(type === 'acc' ? "Balances can't share a chart with spending. Clear it first." : "Spending can't share a chart with balances. Clear it first.");
    if (c.of.length >= 6) return say('Six is the most a chart can show clearly.');
    if (!c.of.some((p) => p.type === type && p.key === key)) c.of = [...c.of, { type, key }];
  }
  async function save(e) {
    e.preventDefault(); const f = e.target.elements;
    const r = await make('saveChart', { id: editing, ...$state.snapshot(c), name: f.title.value, ...(f.home.checked && { cards: home }) });
    if (r) { say(editing ? 'Saved' : 'Chart kept'); editing = null; c = fresh(); }
  }
  function edit(x) { editing = x.id; c = { name: x.name, of: x.of.map((p) => ({ ...p })), span: x.span, by: x.by, draw: x.draw }; type = x.of[0].type; scrollTo(0, 0); }
  const flip = (x, on) => go('setHome', { cards: on ? [...home, { id: `chart:${x.id}`, wide: true }] : home.filter((h) => h.id !== `chart:${x.id}`) }, on ? 'On Home' : 'Off Home');
</script>

<section class="hero top"><div><h1 class="title">Your charts</h1><p class="muted">Pick what to draw, and keep the ones you like</p></div></section>
<div class="make">
  <section class="card" id="build"><h2>{editing ? 'Change this chart' : 'Make a chart'}</h2>
    <form onsubmit={(e) => e.preventDefault()}><label>Show<select bind:value={type}>{#each Object.entries(PIECES) as [id, name] (id)}<option value={id}>{name}</option>{/each}</select></label><label class="wide">Which one<select value="" onchange={(e) => { add(e.target.value); e.target.value = ''; }}><option value="">{list.length ? 'Pick one to add' : 'None yet'}</option>{#each list as [id, name] (id)}<option value={id}>{name}</option>{/each}</select></label></form>
    <ul class="chips">{#each c.of as p (p.type + p.key)}<li>{pieceName(p)}<button class="link" aria-label="Take out {pieceName(p)}" onclick={() => (c.of = c.of.filter((x) => x !== p))}>×</button></li>{:else}<li class="muted">Nothing picked yet</li>{/each}{#if c.of.length > 1}<button class="link small" onclick={() => (c.of = [])}>Clear</button>{/if}</ul>
    <div class="controls"><label>How far back<select bind:value={c.span}><option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option></select></label><label>For each<select bind:value={c.by}><option value="month">Month</option><option value="week">Week</option></select></label><label>Drawn as<select bind:value={c.draw}><option value="bars">Bars</option><option value="line">Lines</option></select></label></div>
    {#key editing}<form class="keep" onsubmit={save} novalidate><label class="wide">Call it<input name="title" maxlength="60" autocomplete="off" placeholder="Food" value={c.name} /></label><label class="check"><input type="checkbox" name="home" checked={!editing || home.some((h) => h.id === `chart:${editing}`)} />Put it on Home</label><button class="primary">{editing ? 'Save' : 'Keep it'}</button>{#if editing}<button type="button" class="link small" onclick={() => { editing = null; c = fresh(); }}>Cancel</button>{/if}</form>{/key}
    <p class="muted small gap">Balances show what was in the account at the end of each {c.by}. Everything else is what you spent, with moves between your own accounts left out. Gaps are times that weren't read.</p>
  </section>
  <section class="card tall" id="preview"><h2>How it looks</h2>{#if c.of.length}<MyChart {c} />{:else}<p class="muted">Pick something to draw.</p>{/if}</section>
</div>
{#if kept.length}<div class="kept fill">{#each kept as x (x.id)}<section class="card tall"><h2 class="split">{x.name}<span class="do"><label class="check small"><input type="checkbox" aria-label="{x.name} on Home" checked={home.some((h) => h.id === `chart:${x.id}`)} onchange={(e) => flip(x, e.target.checked)} />On Home</label><button class="link small" aria-label="Change {x.name}" onclick={() => edit(x)}>Change</button><button class="link small" aria-label="Remove {x.name}" onclick={() => go('removeChart', { id: x.id }, 'Removed')}>Remove</button></span></h2><MyChart c={x} /></section>{/each}</div>{/if}

<style>
  .make { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 1fr); } @media (min-width: 1100px) { .make { grid-template-columns: minmax(380px, 1fr) minmax(0, 2fr); } } #preview { min-height: 440px; } .make:last-child { flex: 1 0 auto; }
  .kept { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 560px), 1fr)); } .kept > .card { min-height: 380px; } .wide { flex: 1 1 180px; } .wide > * { width: 100%; } .keep { margin-top: 20px; } .gap { margin-top: 14px; } .do { display: flex; gap: 10px; align-items: center; font-weight: 400; }
  .chips { list-style: none; margin: 16px 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; } .chips li:not(.muted) { display: flex; align-items: center; gap: 4px; background: var(--press); border: 1px solid var(--line); border-radius: calc(var(--round) * 8px); padding: 2px 4px 2px 11px; font-size: 14px; } .chips li button { text-decoration: none; font-size: 17px; line-height: 1; padding: 3px 6px; }
</style>
