<script>
  // What something has really cost you, once everything that goes with it is added up.
  import { BG, BGPlans, BGTidy } from '../lib/bg.js';
  import { data, go, make, say, called, payee } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, pence, pounds, plural, values } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Icon from '../lib/Icon.svelte';
  const S = $derived(data.S), list = $derived(BGTidy.things(data.input, S));
  let picked = $state(null), editing = $state(false), find = $state(''), part = $state(null);
  const x = $derived(list.find((y) => y.id === picked) || list[0] || null), has = $derived(new Set(x?.list.map((y) => y.id)));
  const shops = $derived([...new Map(BGPlans.realTx(S.tx, data.transfers, data.accounts).filter((t) => t.amount < 0).map((t) => [BG.merchant(t.desc), t.desc])).entries()].filter(([k]) => k).sort((a, b) => called(a[1]).localeCompare(called(b[1]))));
  const near = $derived.by(() => { const q = find.trim().toLowerCase(); return q.length < 2 ? [] : [...S.tx].filter((t) => !has.has(t.id) && !data.transfers.has(t.id) && `${payee(t)} ${t.desc} ${BG.fmt(Math.abs(t.amount))} ${niceDate(t.date)}`.toLowerCase().includes(q)).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 6); });
  async function save(e, old) {
    e.preventDefault(); const f = values(e.target), sold = f.on || f.sold.trim() ? { on: f.on, amount: f.sold.trim() ? pence(f.sold) : 0 } : null;
    const r = await make('saveThing', { id: old?.id, name: f.name, from: f.from, key: f.key || null, contract: f.contract || null, sold }); if (!r) return;
    picked = r.id; editing = false; if (!old) e.target.reset(); say(old ? 'Saved' : `${f.name.trim()} added. Now find its payments`);
  }
  async function add(t, e) { e?.preventDefault(); const v = e ? pence(values(e.target).amount) : null; if (e && !(v > 0)) return say('Type how much of it was for this.'); if (await go('partThing', { id: x.id, tx: t.id, amount: v }, 'Added')) { part = null; find = ''; } }
</script>

{#snippet form(t)}<form class="grid" onsubmit={(e) => save(e, t)} novalidate><label>What it is<input name="name" maxlength="60" autocomplete="off" placeholder="Phone" value={t?.name || ''} /></label><label>Yours since<input name="from" type="date" max={today()} value={t?.from || today()} /></label>
  <label>Something it needs, like insurance<select name="key" value={t?.key || ''}><option value="">Nothing</option>{#if t?.key && !shops.some(([k]) => k === t.key)}<option value={t.key}>{t.key}</option>{/if}{#each shops as [k, d] (k)}<option value={k}>{called(d)}</option>{/each}</select></label><label>Its contract<select name="contract" value={t?.contract?.id || ''}><option value="">None</option>{#each S.contracts || [] as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select></label>
  <label>Sold on<input name="on" type="date" max={today()} value={t?.sold?.on || ''} /></label><label>Sold for<input name="sold" inputmode="decimal" autocomplete="off" placeholder="0.00" value={pounds(t?.sold?.amount)} /></label>
  <div class="all"><button class="primary">{t ? 'Save' : 'Add it'}</button>{#if t}<button type="button" class="link small" onclick={() => (editing = false)}>Cancel</button><button type="button" class="link small" onclick={async () => { if (await go('removeThing', { id: t.id }, `${t.name} removed`)) { editing = false; picked = null; } }}>Remove</button>{/if}</div></form>{/snippet}

<section class="hero top">{#if x}<div><h1>{x.name}, all in</h1><p class="big">{fmt(x.total)}</p></div>
  <Facts items={[{ name: x.sold ? 'Each month you had it' : 'Each month so far', value: fmt(x.month), note: `Since ${niceDate(x.from, true)}` }, { name: 'Each use', value: x.each == null ? 'Not counted' : fmt(x.each), note: x.uses ? plural(x.uses, 'use') : 'Press Used it' }, x.sold && { name: 'Sold for', value: fmt(x.sold.amount), note: niceDate(x.sold.on, true) }]} />{:else}<div><h1 class="title">True cost</h1><p class="muted">What something costs you once everything is added up</p></div>{/if}</section>
<div class="cols">
  {#if x}<section class="card" id="adds"><h2 class="split">What it adds up from<button class="link small" onclick={() => (editing = !editing)}>Change {x.name}</button></h2>
    {#if editing}{@render form(x)}{/if}
    {#if x.list.length}<ul class="rows">{#each x.list as y (y.id)}<li><Icon t={y.t} /><span class="grow">{payee(y.t)}<span class="sub">{niceDate(y.t.date, true)}{y.part ? ', part of it' : ''}{y.back ? ', a refund' : ''}{y.regular ? ', added by itself' : ''}</span></span><span class={['num', y.amount < 0 && 'good']}>{fmt(y.amount)}</span>{#if y.hand}<button class="link small" aria-label="Take off {payee(y.t)} on {niceDate(y.t.date)}" onclick={() => go('partThing', { id: x.id, tx: y.id, off: true }, 'Taken off')}>Take off</button>{/if}</li>{/each}</ul>{:else}<p class="muted">Nothing yet. Find the payment you bought it with.</p>{/if}
    {#if x.sold}<p class="split gap"><span>Sold for</span><span class="num good">{fmt(-x.sold.amount)}</span></p>{/if}
    {#if x.contract && !x.contract.key}<p class="small muted gap">{x.contract.name} isn't linked to a payment yet. Pick one on <a href="#checks/contracts">Contracts</a> and it's added by itself.</p>{/if}</section>{/if}
  <div class="stack">
    {#if x}<section class="card" id="find"><h2>Add a payment</h2><label>Search your payments<input type="search" bind:value={find} placeholder="Shop, amount or date" /></label>
      {#if near.length}<ul class="rows">{#each near as t (t.id)}<li><Icon {t} /><span class="grow">{payee(t)}<span class="sub">{niceDate(t.date, true)}</span></span><span class="num">{fmt(Math.abs(t.amount))}</span>{#if part === t.id}<form class="part" onsubmit={(e) => add(t, e)}><label>How much of it<input name="amount" inputmode="decimal" autocomplete="off" /></label><button>Add</button></form>{:else}<button aria-label="Add {payee(t)} on {niceDate(t.date)}" onclick={() => add(t)}>Add</button><button class="link small" onclick={() => (part = t.id)}>Part of it</button>{/if}</li>{/each}</ul>{:else if find.trim().length > 1}<p class="muted gap">Nothing found.</p>{/if}
      <p class="small muted gap">Money back takes off the total. A refund you're tracking on Checks comes off by itself.</p>
      <div class="uses"><button onclick={() => go('useThing', { id: x.id }, `Used ${x.uses + 1} ${x.uses ? 'times' : 'time'}`)}>Used it</button><span>{plural(x.uses, 'use')}</span>{#if x.uses}<button class="link small" onclick={() => go('useThing', { id: x.id, by: -1 }, 'One taken off')}>One less</button>{/if}</div></section>{/if}
    <section class="card" id="add"><h2>Add something you own</h2>{@render form(null)}</section>
  </div>
  <section class="card" id="mine"><h2>Your things</h2>{#if list.length}<ul class="rows">{#each list as y (y.id)}<li class={{ on: y === x }}><button class="link grow" aria-pressed={y === x} onclick={() => { picked = y.id; editing = false; }}>{y.name}<span class="sub">{fmt(y.month)} a month{y.sold ? ', sold' : ''}{y.each != null ? `, ${fmt(y.each)} a use` : ''}</span></button><span class="num">{fmt(y.total)}</span></li>{/each}</ul>{:else}<p class="muted">A phone, a car, a games console or an instrument all work well.</p>{/if}<p class="small muted gap">This only adds things up. Your spending and budgets don't change.</p></section>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 440px), 1fr)); align-items: start; } .grid { display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr)); align-items: end; } .grid input, .grid select { width: 100%; } .all { grid-column: 1 / -1; display: flex; gap: 12px; align-items: center; } #adds form { margin-bottom: 18px; } #find > label input { width: 100%; } .rows { margin-top: 12px; } #find li, #adds li { flex-wrap: wrap; } #find .grow { flex: 1 1 130px; } .part { display: flex; gap: 8px; align-items: end; } .part input { width: 100px; }
  .uses { display: flex; gap: 12px; align-items: center; margin-top: 18px; } .gap { margin-top: 14px; } a { color: inherit; } button.link.grow { text-align: left; text-decoration: none; color: inherit; } button.link.grow:hover { text-decoration: underline; } .on button.link.grow { font-weight: 650; } .on .sub { font-weight: 400; }
</style>
