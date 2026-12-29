<script>
  // Move a slider to see what spending less would leave you with.
  import { BGTidy } from '../lib/bg.js';
  import { data, go, called, catName } from '../lib/store.svelte.js';
  import { fmt, plural } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Icon from '../lib/Icon.svelte';
  const c = $derived(BGTidy.cutBack(data.input, data.S)), whole = (n) => fmt(n, { dp: 0 });
  let to = $state({}), off = $state({});
  const t = $derived(BGTidy.cutTotals(c, to, off)), step = (n) => (n < 5000 ? 100 : 500), at = (x) => to[x.cat] ?? x.usual, top = (x) => Math.ceil(x.usual / step(x.usual)) * step(x.usual);
  function move(x, e) { const v = +e.target.value; if (v >= x.usual) delete to[x.cat]; else to[x.cat] = v; }
  const clear = () => { to = {}; off = {}; };
  const save = () => go('setBudgets', { list: $state.snapshot(t.budgets) }, `${plural(t.budgets.length, 'budget')} saved`);
</script>

<section class="hero top"><div><h1>You'd keep</h1><p class="big">{whole(t.month)}<span class="per">a month</span></p></div>
  <Facts items={[{ name: 'In a year', value: whole(t.year) }, { name: 'In five years', value: whole(t.five) }, { name: 'Changed', value: Object.keys(to).length + Object.values(off).filter(Boolean).length, note: 'sliders and switches' }]} />
  <div class="controls turn"><button class="primary" disabled={!t.budgets.length} onclick={save}>Make these my budgets</button><button disabled={!t.month} onclick={clear}>Start again</button></div></section>
<div class="cols">
  <section class="card" id="cats"><h2>Each category</h2>
    {#if c.cats.length}<div class="slides">{#each c.cats as x (x.cat)}<label class="slide"><span class="split"><span><Icon cat={x.cat} small />{catName(x.cat)}</span><strong class="num">{whole(at(x))}</strong></span><input type="range" name={x.cat} min="0" max={top(x)} step={step(x.usual)} value={x.cat in to ? to[x.cat] : top(x)} aria-valuetext="{whole(at(x))} a month" oninput={(e) => move(x, e)} /><span class="small muted">{at(x) < x.usual ? `${whole(x.usual - at(x))} less than usual` : `Usually ${whole(x.usual)}`}</span></label>{/each}</div>
      <p class="small muted gap">Your usual month from the last {plural(c.months, 'whole month')}. Bills, standing orders and subscriptions are left out of these.</p>
    {:else}<p>{c.months < 3 ? `This needs three whole months of payments. ${c.months ? `There ${c.months === 1 ? 'is' : 'are'} ${c.months} so far.` : "There aren't any yet."}` : 'Nothing regular enough to cut back on.'}</p>{/if}</section>
  <div class="stack">
    <section class="card" id="subs"><h2>Subscriptions</h2>{#if c.subs.length}<ul class="rows">{#each c.subs as x (x.id)}<li><label class="check grow"><input type="checkbox" checked={!off[x.id]} onchange={(e) => (off[x.id] = !e.target.checked)} /><Icon desc={x.name} /><span class={['grow', off[x.id] && 'gone']}>{called(x.name)}</span></label><span class={['num', off[x.id] && 'gone']}>{fmt(x.amount)}</span></li>{/each}</ul><p class="small muted gap">Unticking one here doesn't cancel it. Do that with the company, then mark it as cancelled on Months to be told if it charges you again.</p>{:else}<p class="muted">None found that aren't already on your bills.</p>{/if}</section>
    <section class="card" id="how"><h2>Making them budgets</h2><p>Only the categories you changed get a budget. Each covers everything in that category, so any bill or subscription in it is added on top of the slider.</p><p class="small muted">It replaces a budget you already have there. Undo puts them all back.</p></section>
  </div>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); align-items: start; } @media (max-width: 1100px) { .cols { grid-template-columns: minmax(0, 1fr); } } .turn { margin-left: auto; align-items: center; } .per { margin-left: 0.4em; font-size: 0.42em; font-weight: 500; letter-spacing: 0; }
  .slides { display: grid; gap: 22px 36px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); } .slide { display: grid; gap: 6px; } .slide input { width: 100%; padding: 0; accent-color: var(--series); min-height: 24px; } .slide strong { font-size: 18px; font-weight: 600; color: var(--ink); } .slide .split { color: var(--ink); } .gone { text-decoration: line-through; color: var(--soft); } .gap { margin-top: 18px; } button:disabled { opacity: 0.45; cursor: default; }
</style>
