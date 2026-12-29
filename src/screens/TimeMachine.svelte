<script>
  // Your money as it was on any day that's been read.
  import { BG, BGPast, BGPlans } from '../lib/bg.js';
  import { data, called, payee, catName } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, longDate, plural, KINDS } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Badge from '../lib/Badge.svelte';
  import Icon from '../lib/Icon.svelte';
  import Bar from '../lib/Bar.svelte';
  import Lines from '../lib/Lines.svelte';
  const now = today(), S = $derived(data.S), back = (n) => BGPlans.dayIn(BGPlans.shiftMonth(now.slice(0, 7), -n), +now.slice(8));
  let day = $state(back(1));
  const first = $derived(BGPast.firstDay(data.input)), at = $derived(first && day < first ? first : day > now ? now : day), r = $derived(first ? BGPast.asAt(data.input, at) : null), nowTotal = $derived(data.accounts.reduce((n, a) => n + (a.balance || 0), 0)), gap = $derived(r ? nowTotal - r.total : 0);
  const groups = $derived(r ? Object.entries(KINDS).map(([kind, name]) => ({ kind, name, list: r.list.filter((x) => x.a.kind === kind).sort((a, b) => b.balance - a.balance) })).filter((g) => g.list.length) : []), guessed = $derived(r?.list.some((x) => !x.sure));
  // Three months either side, as far as there's anything to show.
  const ever = $derived(BGPlans.history(data.accounts, S.tx, data.transfers, S.snapshots, now, true).points), around = $derived(ever.filter((p) => p.date >= BG.addDays(at, -91) && p.date <= BG.addDays(at, 91))), before = $derived(around.filter((p) => p.date <= at));
  const JUMPS = [[1, 'A month ago'], [3, '3 months'], [6, '6 months'], [12, 'A year']];
</script>

{#if !r}<section class="card"><h2>Nothing to go back to yet</h2><p>Log in to a bank and open an account so its payments get read.</p></section>
{:else}
<section class="hero top"><div><h1>{r.sure ? 'You had' : 'You had about'} on {niceDate(at, true)}</h1><p class="big">{fmt(r.total)}</p></div>
  <Facts items={[{ name: 'Since then', value: fmt(gap, { plus: true }), note: `${fmt(nowTotal)} now` }, r.read ? { name: 'Spent in the 30 days before', value: fmt(r.spent) } : { name: 'The 30 days before', value: 'Not all read' }, r.read && { name: 'Came in', value: fmt(r.came) }]} />
  <div class="controls" id="when"><label>Go to<input type="date" min={first} max={now} value={at} onchange={(e) => { if (e.target.value) day = e.target.value; }} /></label>{#each JUMPS as [n, name] (n)}{#if back(n) >= first}<button aria-pressed={at === back(n)} onclick={() => (day = back(n))}>{name}</button>{/if}{/each}<button aria-pressed={at === first} onclick={() => (day = first)}>The start</button></div></section>
<div class="cols fill">
  <section class="card" id="held"><h2>What was in each account</h2>{#each groups as g (g.kind)}<h3 class="split"><span>{g.name}</span><span class="num">{fmt(g.list.reduce((n, x) => n + x.balance, 0))}</span></h3><ul class="rows">{#each g.list as x (x.a.id)}<li><Badge bank={x.a.bank} /><span class="grow">{x.a.name}{#if !x.sure}<span class="sub">A guess: read from {niceDate(x.from, true)}</span>{/if}</span><span class="num">{x.sure ? '' : 'about '}{fmt(x.balance)}</span></li>{/each}</ul>{/each}
    <p class="small muted gap">Worked back from your balances and payments.{#if guessed}{' '}Where an account wasn't read that far back, its earliest known balance is used.{/if} Accounts you've closed or removed aren't in it.</p></section>
  <section class="card" id="spent"><h2>What you spent in the 30 days before</h2>{#if r.cats.length}{#each r.cats as [c, n] (c)}<div class="cat"><p class="split"><span><Icon cat={c} small />{catName(c)}</span><span class="num">{fmt(n)}</span></p><Bar part={n / r.cats[0][1]} /></div>{/each}{#if r.big}<p class="small muted gap">The biggest was {fmt(-r.big.amount)} to {payee(r.big)} on {niceDate(r.big.date)}.</p>{/if}{:else}<p class="muted">Nothing read for those days.</p>{/if}
    {#if !r.read && r.cats.length}<p class="small muted gap">Not every one of those days was read, so there may have been more.</p>{/if}</section>
  <section class="card" id="next"><h2>What was due next</h2>{#if r.next.length}<ul class="rows">{#each r.next as t (t.id)}<li><Icon {t} /><span class="grow">{payee(t)}<span class="sub">{longDate(t.date)}, {plural(BG.daysBetween(at, t.date), 'day')} later</span></span><span class="num">{fmt(-t.amount)}</span></li>{/each}</ul>{:else}<p class="muted">{at === now ? "That's today. See Plan for what's coming." : 'No regular payments read in the 30 days after.'}</p>{/if}
    <p class="small muted gap">Regular payments that really went out in the 30 days after. Bills and settings you had back then weren't kept, so nothing is shown that a payment doesn't prove.</p></section>
  {#if around.length > 7}<section class="card" id="around"><h2>The months around it</h2><Lines series={[{ name: 'Since', points: around }, { name: `Up to ${niceDate(at)}`, points: before }]} label="Your total from {niceDate(around[0].date, true)} to {niceDate(around.at(-1).date, true)}. It was {fmt(r.total)} on {niceDate(at, true)}." /></section>{/if}
</div>{/if}

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: auto 1fr; } #held { grid-row: span 2; } #around { grid-column: span 2; display: flex; flex-direction: column; min-height: 380px; } #around :global(.plot) { flex: 1; } h3 { margin: 18px 0 4px; font-size: 14px; color: var(--soft); font-weight: 500; } h2 + h3 { margin-top: 0; } .cat + .cat { margin-top: 14px; } .cat p { margin: 0 0 6px; } .gap { margin-top: 14px; } #when { flex-wrap: wrap; } #when [aria-pressed='true'] { background: var(--button); color: var(--on-button); border-color: transparent; }
  @media (max-width: 1400px) { .cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } #around { grid-column: 1 / -1; } } @media (max-width: 860px) { .cols { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; } #held { grid-row: auto; } }
</style>
