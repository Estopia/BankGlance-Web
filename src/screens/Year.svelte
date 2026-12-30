<script>
  import { BG, BGPlans, BGFun } from '../lib/bg.js';
  import { data, go, payee, catName } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, monthName, plural } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Facts from '../lib/Facts.svelte';
  import Bar from '../lib/Bar.svelte';
  import InOut from '../lib/InOut.svelte';
  import Calendar from '../lib/Calendar.svelte';
  import Habits from '../lib/Habits.svelte';
  import Poster from '../lib/Poster.svelte';
  import Wrapped from './Wrapped.svelte';
  import Icon from '../lib/Icon.svelte';
  let playing = $state(false);
  const S = $derived(data.S), nowYear = +today().slice(0, 4), nowTax = BGPlans.taxYear(today());
  const real = $derived(BGPlans.realTx(S.tx, data.transfers, data.accounts));
  const byId = $derived(Object.fromEntries(data.accounts.map((x) => [x.id, x])));
  const years = $derived([...new Set([nowYear, ...real.map((t) => +t.date.slice(0, 4))])].sort((a, b) => b - a));
  // Early in January, last year is the one to look back on.
  let picked = $state(+today().slice(5, 7) === 1 ? nowYear - 1 : nowYear), taxPicked = $state(nowTax);
  const year = $derived(years.includes(picked) ? picked : nowYear);
  const y = $derived(BGPlans.yearReview(year, real, S.learned));
  const graph = $derived(year === nowYear ? y.months.slice(0, +today().slice(5, 7)) : y.months), catMax = $derived(y.cats[0]?.[1] || 1);
  const days = $derived(BGFun.calendar(data.input, year)), w = $derived(BGFun.wrapped(data.input, year));
  const month = (m) => monthName(m.month).split(' ')[0];

  const taxYears = $derived([...new Set([nowTax, ...S.tx.filter((t) => BG.isInterest(t)).map((t) => BGPlans.taxYear(t.date))])].sort((a, b) => b - a));
  const i = $derived(BGPlans.interestIn(taxYears.includes(taxPicked) ? taxPicked : nowTax, data.accounts, S.tx, data.transfers, undefined, S.orders));
  const allowance = $derived(S.allowance ?? 100000), over = $derived(i.taxed - allowance);
  const label = (t) => `${t} to ${t + 1}`;
</script>

{#if !data.accounts.length}
  <section class="card"><h2>Nothing to look back on yet</h2><p>Log in to a bank and open an account so its payments get read.</p></section>
{:else}
  <section class="hero top">
    <div><h1>{y.kept < 0 ? 'Spent more than came in' : 'Kept'} in {year}{year === nowYear ? ' so far' : ''}</h1><p class={['big', y.kept < 0 && 'bad']}>{fmt(Math.abs(y.kept))}</p></div>
    <Facts items={[{ name: 'Came in', value: fmt(y.in) }, { name: 'Went out', value: fmt(y.out), note: y.read > 1 && `About ${fmt(Math.round(y.out / y.read))} a month` }, y.in > 0 && { name: 'Share kept', value: `${Math.max(0, Math.round((y.kept / y.in) * 100))}%` }]} />
    {#if w}<button class="primary play" onclick={() => (playing = true)}>Play your {year}, wrapped</button>{/if}
    <label class="pick">Year<select bind:value={() => year, (v) => (picked = v)}>{#each years as x}<option value={x}>{x}</option>{/each}</select></label>
  </section>
  <p class="muted small under">{#if y.from}{y.from > `${year}-01-07` ? `Payments have only been read from ${niceDate(y.from)}, so this isn't the whole year. Scroll back further in your bank, or import a statement in Settings, to fill in the rest.` : 'Money moved between your own accounts is left out.'}{:else}No payments read for {year}.{/if}</p>
  {#if playing && w}<Wrapped {w} onclose={() => (playing = false)} />{/if}
  <section class="card"><h2>Day by day</h2>{#key year}<Calendar {days} />{/key}</section>
  <Habits />
  <div class="cols fill">
    <div class="stack">
      <section class="card"><h2>Where it went</h2>
        {#each y.cats as [c, v] (c)}<div class="cat"><p class="split"><span><Icon cat={c} small />{catName(c)}</span><span class="num"><span class="muted small">{Math.round((v / y.out) * 100)}%</span> {fmt(v)}</span></p><Bar part={v / catMax} /></div>{:else}<p class="muted">No spending read.</p>{/each}
      </section>
      {#if y.places.length}<section class="card spread"><h2>Where you spent most</h2><ul class="rows">{#each y.places.slice(0, 5) as x (x.key)}<li><Icon t={{ ...x, amount: -1 }} /><span class="grow">{payee({ ...x, amount: -1 })}<span class="sub">{plural(x.times, 'payment')}</span></span><span class="num">{fmt(x.spent)}</span></li>{/each}</ul></section>{/if}
    </div>
    <div class="stack">
      <section class="card tall"><h2>Month by month</h2>{#if y.read}<InOut list={graph} />{:else}<p class="muted">Nothing read yet.</p>{/if}
        {#if y.whole > 1}<dl><div><dt>Kept most</dt><dd>{month(y.best)}</dd><dd class="note">{fmt(y.best.kept)}</dd></div><div><dt>Spent most</dt><dd>{month(y.dearest)}</dd><dd class="note">{fmt(y.dearest.out)}</dd></div><div><dt>Spent least</dt><dd>{month(y.cheapest)}</dd><dd class="note">{fmt(y.cheapest.out)}</dd></div></dl>{/if}
      </section>
      {#if y.biggest.length}<section class="card"><h2>Biggest payments</h2><ul class="rows">{#each y.biggest as t (t.id)}<li><Badge bank={byId[t.acc]?.bank} /><Icon t={t} /><span class="grow">{payee(t)}<span class="sub">{niceDate(t.date)}, {catName(BG.categorise(t, S.learned))}</span></span><span class="num">{fmt(-t.amount)}</span></li>{/each}</ul></section>{/if}
    </div>
    <section class="card spread interest">
      <div class="split head"><h2>{i.current ? 'Interest this tax year' : 'Interest in the tax year'}</h2><select aria-label="Tax year" bind:value={() => i.from && +i.from.slice(0, 4), (v) => (taxPicked = v)}>{#each taxYears as t}<option value={t}>{label(t)}</option>{/each}</select></div>
      <p class="sum">{fmt(i.taxed)} <span class="muted">of your {fmt(allowance, { dp: 0 })} tax-free allowance</span></p>
      <Bar part={allowance ? i.taxed / allowance : i.taxed ? 1 : 0} over={over > 0} label="{fmt(i.taxed)} of {fmt(allowance)} used" />
      <p class={['small', 'after', over > 0 && 'bad']}>{over > 0 ? `${fmt(over)} over, so some tax may be due.` : `${fmt(-over)} left.`}{#if i.soon}{' '}About {fmt(i.soon)} more expected by 5 April{over <= 0 && i.taxed + i.soon > allowance ? ', which would take you over' : ''}.{/if}{#if i.free}{' '}{fmt(i.free)} from ISAs doesn't count.{/if}</p>
      <label class="band">Your allowance<select value={allowance} onchange={(e) => go('setAllowance', { amount: +e.target.value }, 'Saved')}><option value={100000}>{fmt(100000, { dp: 0 })}, basic rate taxpayer</option><option value={50000}>{fmt(50000, { dp: 0 })}, higher rate taxpayer</option><option value={0}>{fmt(0, { dp: 0 })}, additional rate taxpayer</option></select></label>
      <ul class="rows list">{#each i.list as x (x.a.id)}<li><Badge bank={x.a.bank} /><span class="grow">{x.a.name}<span class="sub">{[x.times ? plural(x.times, 'payment') : 'None read yet', x.soon && `about ${fmt(x.soon)} more by 5 April`, x.partial && (x.from ? `payments read from ${niceDate(x.from, true)}` : 'no payments read')].filter(Boolean).join(', ')}</span><button class="link small" onclick={() => go('setDetails', { id: x.a.id, isa: !x.isa }, x.isa ? 'Now counts towards your allowance' : 'Marked as an ISA')}>{x.isa ? "ISA, so tax-free. Not an ISA?" : 'Is this an ISA?'}</button></span><span class="num">{fmt(x.total)}</span></li>{:else}<li class="muted">No interest read for this tax year.</li>{/each}</ul>
      <p class="muted small">A guide only. It adds up the interest payments that have been read, and most regular savers pay theirs in one go at the end. Use your banks' own yearly figures for tax. In Scotland the allowance still goes by the rest of the UK's tax bands.</p>
    </section>
  </div>
  {#key year}<Poster {year} />{/key}
{/if}

<style>
  .pick { margin-left: auto; } .under { margin: -10px 4px 0; } .cat + .cat { margin-top: 16px; } .cat p { margin: 0 0 6px; } .cat .small { margin-right: 8px; }
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(3, minmax(0, 1fr)); }
  dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin: 20px 0 0; } dt, .note { font-size: 13px; color: var(--soft); } dd { margin: 0; font-weight: 600; } .note { font-weight: 400; }
  .head { align-items: center; margin-bottom: 14px; } .head h2 { margin: 0; } .sum { font-size: 26px; font-weight: 600; letter-spacing: -0.015em; } .sum span { font-size: 15px; font-weight: 400; letter-spacing: 0; } .after { margin: 8px 0 14px; }
  .list { margin: 18px 0; } .list button { padding-left: 0; } .interest > .band { justify-items: start; } .spread > .rows > li { max-height: 100px; }
  @media (max-width: 1520px) { .cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } .interest { grid-column: 1 / -1; } }
  @media (max-width: 980px) { .cols { grid-template-columns: minmax(0, 1fr); } }
</style>
