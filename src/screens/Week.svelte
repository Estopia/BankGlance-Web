<script>
  import { BG, BGPlans, BGWatch } from '../lib/bg.js';
  import { data, called, payee, catName } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, longDate, plural } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Facts from '../lib/Facts.svelte';
  import WeekBars from '../lib/WeekBars.svelte';
  import Limit from '../lib/Limit.svelte';
  import Waiting from '../lib/Waiting.svelte';
  import Icon from '../lib/Icon.svelte';
  const now = BGWatch.monday(today());
  let start = $state(now);
  const S = $derived(data.S), w = $derived(BGWatch.week(data.input, start)), byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a])));
  const gap = $derived(w.usual == null ? null : w.spent - w.usual), latest = $derived(start === now), last = $derived(start === BG.addDays(now, -7));
  // Going back stops at the first week that has any payments.
  const more = $derived(!!w.first && start > w.first);
  const next = $derived(latest && data.accounts.some((a) => a.kind === 'everyday' && a.balance != null) ? BGPlans.forecast(data.input, { days: 7 }).list : []);
  const real = $derived(BGPlans.realTx(S.tx, data.transfers, data.accounts)), within = (d) => d >= w.start && d <= w.end;
  const prices = $derived(BGPlans.regulars(BG.findRecurring(real, data.transfers, today(), S.learned), S.regular, S.cancelled).shown.map((x) => (x.jump && within(x.jumpOn) ? { x, from: x.amount, to: x.jump, on: x.jumpOn } : x.was && x.since && within(x.since) ? { x, from: x.was, to: x.amount, on: x.since } : null)).filter(Boolean));
</script>

<section class="hero top">
  <div><h1>{latest ? 'Spent this week so far' : last ? 'Spent last week' : `Spent in the week of ${niceDate(w.start, true)}`}</h1><p class="big">{fmt(w.spent)}</p><p class="small muted">{longDate(w.start)} to {longDate(w.end)}, bills left out</p></div>
  <Facts items={[w.usual != null && { name: w.going ? 'Usual by this point' : 'Usual week', value: fmt(w.usual), note: `From the ${plural(w.weeks, 'week')} before` }, gap != null && { name: gap > 0 ? 'More than usual' : gap < 0 ? 'Less than usual' : 'Same as usual', value: fmt(Math.abs(gap)) }, { name: 'All money out', value: fmt(-w.out), note: 'With bills' }, { name: 'Money in', value: fmt(w.in, { plus: w.in > 0 }) }]} />
  <div class="controls turn"><button disabled={!more} onclick={() => (start = BG.addDays(start, -7))}>Week before</button><button disabled={latest} onclick={() => (start = BG.addDays(start, 7))}>Week after</button></div>
</section>
{#if !w.whole}<p class="small bad under">{w.read ? "Not every day of this week has been read, so it may be missing payments. Log in to your banks to fill it in." : 'No payments have been read for this week.'}</p>{/if}
<div class="cols">
  <section class="card tall"><h2>Day by day</h2><WeekBars days={w.days} height={220} /></section>
  <section class="card spread"><h2>Biggest payments</h2>{#if w.big.length}<ul class="rows">{#each w.big as t (t.id)}<li><Badge bank={byId[t.acc]?.bank} /><Icon t={t} /><span class="grow">{payee(t)}<span class="sub">{longDate(t.date)}, {catName(BG.categorise(t, S.learned))}</span></span><span class="num">{fmt(-t.amount)}</span></li>{/each}</ul>{:else}<p>Nothing bought.</p>{/if}</section>
  <div class="stack">
    {#if latest}<Limit />{/if}
    {#if latest}<section class="card spread"><h2>In the next 7 days</h2>{#if next.length}<ul class="rows">{#each next as e (e.id)}<li><span class="small when">{longDate(e.date)}</span><Icon desc={e.name} /><span class="grow">{called(e.name)}</span><span class={['num', e.amount > 0 && 'good']}>{fmt(e.amount, { plus: true })}</span></li>{/each}</ul>{:else}<p>Nothing known to be coming in or going out.</p>{/if}</section>{/if}
    <section class="card"><h2>Price changes</h2>{#if prices.length}<ul class="rows">{#each prices as p (p.x.id)}<li><Icon desc={p.x.name} /><span class="grow">{called(p.x.name)}<span class={['small', p.to > p.from ? 'bad' : 'good']}>{p.to > p.from ? 'Up' : 'Down'} from {fmt(p.from)} on {niceDate(p.on)}</span></span><span class="num">{fmt(p.to)}</span></li>{/each}</ul>{:else}<p>None {latest ? 'this week' : 'that week'}.</p>{/if}</section>
  </div>
  {#if latest}<Waiting />{/if}
</div>

<style>
  .turn { margin-left: auto; } .under { margin: -10px 4px 0; } .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); } .when { min-width: 80px; color: var(--soft); } .grow > .small { display: block; } .turn button:disabled { opacity: 0.45; cursor: default; }
</style>
