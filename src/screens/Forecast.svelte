<script>
  import { BG, BGPlans, BGPlus } from '../lib/bg.js';
  import { data, go, say, called } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, longDate, monthName, plural, pence, pounds, values, termEnd } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Facts from '../lib/Facts.svelte';
  import ForecastChart from '../lib/ForecastChart.svelte';
  import Icon from '../lib/Icon.svelte';

  // What you're trying is only for this visit. Nothing here changes your plan, apart from the two amounts that say they're saved.
  let span = $state(91), tries = $state.raw([]), use = $state.raw({}), savers = $state(true);
  const S = $derived(data.S), byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a])));
  const has = $derived(data.accounts.some((a) => a.kind === 'everyday' && a.balance != null));
  const input = $derived(data.input);
  const trips = $derived(BGPlus.tripsDue(input, S)), opts = $derived({ days: span, daily: S.daily ?? null, extra: trips });
  const base = $derived(BGPlans.forecast(input, opts)), trying = $derived(tries.length > 0 || Object.keys(use).length > 0 || !savers);
  const f = $derived(trying ? BGPlans.forecast(input, { ...opts, use, extra: [...tries, ...trips], savers }) : base);
  const gap = $derived(f.end.total - base.end.total);

  // Where the money comes from, each with a switch. Pay that was only guessed at counts as one of them.
  const sources = $derived([...f.income.filter((x) => !x.stopped || x.ends).map((x) => ({ id: x.id, name: x.name, acc: x.acc, on: x.count !== 'none' && !x.stopped, over: x.stopped, was: base.income.find((y) => y.id === x.id)?.count !== 'none', amount: x.count === 'avg' ? x.avg : x.usual, ends: S.incomes?.find((y) => y.id === x.id)?.ends || '', own: true })),
    ...(base.pay ? [{ id: 'pay', name: 'Pay', acc: base.pay.acc, on: use.pay !== false, was: true, amount: base.pay.amount }] : [])]);
  const waiting = $derived(BGPlans.incomeGuesses(S.incomes, BGPlans.realTx(S.tx, data.transfers, data.accounts), data.accounts, S.learned, S.incomeNo, today(), S.names, S.payslip?.payer).length);
  const ending = $derived(data.accounts.some((a) => a.kind === 'regular'));
  const big = $derived(f.list.filter((e) => Math.abs(e.amount) >= 1000));
  function flip(x) { const next = { ...use }; if (x.on === x.was) next[x.id] = !x.on; else delete next[x.id]; use = next; }
  const term = $derived(termEnd(data.S));
  const near = (v) => fmt(Math.round(v / 100) * 100, { dp: 0 });

  function add(e) {
    e.preventDefault();
    const v = values(e.target), p = pence(v.amount);
    if (!(p > 0) || !v.date) return say('Add an amount and a date.');
    tries = [...tries, { name: v.name.trim() || (v.way === 'in' ? 'Extra money in' : 'Extra spending'), amount: v.way === 'in' ? p : -p, date: v.date, monthly: v.often === 'monthly' }];
    e.target.reset();
  }
  function daily(e) {
    e.preventDefault();
    const raw = values(e.target).daily.trim(), p = raw ? pence(raw) : null;
    if (raw && !(p >= 0)) return say('Type an amount, such as 12.50.');
    go('setDaily', { amount: p }, p == null ? 'Back to your usual spending' : 'Saved');
  }
</script>

{#if !has}
  <section class="card"><h2>No everyday accounts yet</h2><p>Log in to the bank you spend from, and your forecast will show up here.</p></section>
{:else}
  <section class="hero top">
    <div><h1>Lowest your everyday money gets, about</h1><p class={['big', f.lowest.total < 0 && 'bad']}>{near(f.lowest.total)}</p></div>
    <Facts items={[{ name: 'On', value: f.lowest.date === today() ? 'Today' : longDate(f.lowest.date), note: f.below ? `Below zero from ${longDate(f.below.date)}` : 'Stays above zero', strong: true }, { name: `Left on ${niceDate(f.end.date)}`, value: `About ${near(f.end.total)}`, note: trying && gap ? `${near(Math.abs(gap))} ${gap < 0 ? 'less' : 'more'} than without this` : `${near(f.start)} today` }, { name: 'Day-to-day spending', value: `${fmt(f.perDay)} a day`, note: S.daily != null ? 'Typed in by you' : f.spend.weeks ? `Your usual, from the last ${plural(f.spend.weeks, 'week')}` : 'Not enough read yet' }]} />
  </section>
  <div class="cols fill">
    <section class="card tall chart-card">
      <div class="split"><h2>Day by day</h2><div class="spans" role="group" aria-label="How far ahead">{#each [[31, '1 month'], [91, '3 months'], [182, '6 months']] as [n, name] (n)}<button aria-pressed={span === n} onclick={() => (span = n)}>{name}</button>{/each}</div></div>
      <ForecastChart points={f.points} before={trying ? base.points : null} lowest={f.lowest} />
    </section>
    <div class="stack">
      <section class="card">
        <div class="split"><h2>What if?</h2>{#if trying}<button class="link small" onclick={() => { tries = []; use = {}; savers = true; }}>Clear it all</button>{/if}</div>
        <form class="try" onsubmit={add} novalidate>
          <label>What<input name="name" placeholder="Weekend away" /></label><label>Amount<input name="amount" inputmode="decimal" /></label>
          <label>Way<select name="way"><option value="out">Going out</option><option value="in">Coming in</option></select></label>
          <label>How often<select name="often"><option value="once">Once</option><option value="monthly">Every month</option></select></label>
          <label>On<input name="date" type="date" min={today()} /></label><button>Try it</button>
        </form>
        {#if tries.length}<ul class="rows">{#each tries as x, i}<li><span class="grow">{x.name}<span class="sub">{x.monthly ? 'Every month from' : 'On'} {niceDate(x.date, true)}</span></span><span class={['num', x.amount > 0 && 'good']}>{fmt(x.amount, { plus: true })}</span><button class="link small" aria-label="Stop trying {x.name}" onclick={() => (tries = tries.filter((_, k) => k !== i))}>Remove</button></li>{/each}</ul>{/if}
        <p class="muted small">Only for trying out. It's gone when you leave this screen, and your plan stays as it is.</p>
      </section>
      <section class="card">
        <h2>Money coming in</h2>
        {#if sources.length}<p class="muted small">Untick one to see what happens if it doesn't come. A last date is saved.</p>
          <ul class="rows">{#each sources as x (x.id)}<li><label class="check"><input type="checkbox" aria-label="Count {called(x.name)}" checked={x.on} disabled={x.over} onchange={() => flip(x)} /></label><Badge bank={byId[x.acc]?.bank} /><Icon desc={x.name} plus /><span class="grow">{called(x.name)}<span class="sub">{x.over ? 'Ended' : `${fmt(x.amount)} each time`}</span></span>{#if x.own}<span class="ends-on"><label>Last date, if it ends<input type="date" value={x.ends} onchange={(e) => go('endIncome', { id: x.id, ends: e.target.value }, 'Saved')} /></label>{#if term && x.ends !== term}<button class="link small" aria-label="End {called(x.name)} at end of term" title="Your term ends on {niceDate(term, true)}" onclick={() => go('endIncome', { id: x.id, ends: term }, `Ends on ${niceDate(term, true)}`)}>End at end of term</button>{/if}</span>{/if}</li>{/each}</ul>
          {#if sources.some((x) => x.own && !x.over)}<label class="term">Last day of your school or college term, if you're at one<input type="date" value={data.S.term || ''} onchange={(e) => go('setTerm', { date: e.target.value }, 'Saved')} /></label>{/if}
        {:else}<p class="muted">Nothing counted yet, so this only goes down. Say yes to who pays you on the <a href="#income">Income screen</a>.</p>{/if}
        {#if waiting && sources.length}<p class="small">{plural(waiting, 'suggestion')} on the <a href="#income">Income screen</a> {waiting === 1 ? "isn't" : "aren't"} counted until you say yes.</p>{/if}
        {#if ending}<label class="check saver"><input type="checkbox" bind:checked={savers} />Regular savers pay back into my everyday money when they end</label>{/if}
      </section>
      <section class="card">
        <h2>Day-to-day spending</h2>
        <form onsubmit={daily} novalidate><label>Amount a day<input name="daily" inputmode="decimal" placeholder={pounds(f.spend.daily)} value={S.daily != null ? pounds(S.daily) || '0' : ''} style="width:130px" /></label><button>Save</button></form>
        <p class="muted small">{f.spend.weeks ? `Your usual is ${fmt(f.spend.daily)} a day. ` : ''}That's food, fun and everything else that isn't a bill or a standing order, without your dearest week. Leave it empty to use your usual.</p>
      </section>
    </div>
    <section class="card"><h2>Month by month</h2>
      <div class="scroll"><table><tbody><tr><th>Month</th><th class="num">In</th><th class="num">Bills and savers</th><th class="num">Day to day</th><th class="num">Lowest</th><th class="num">Left at the end</th></tr>{#each f.months as m, i (m.month)}<tr><td>{monthName(m.month)}{#if i === f.months.length - 1 && f.end.date !== BG.addDays(BG.addDays(m.month + '-28', 4).slice(0, 7) + '-01', -1)}<span class="sub">Up to {niceDate(f.end.date)}</span>{:else if !i}<span class="sub">From today</span>{/if}</td><td class="num">{fmt(m.in)}</td><td class="num">{fmt(m.out)}</td><td class="num">{fmt(m.daily)}</td><td class={['num', m.lowest.total < 0 && 'bad']}>{fmt(m.lowest.total)}<span class="sub">{niceDate(m.lowest.date)}</span></td><td class={['num', m.end < 0 && 'bad']}>{fmt(m.end)}</td></tr>{/each}</tbody></table></div>
      <p class="muted small after">This is a guess, and it gets rougher the further it goes. Money you move into savings by hand isn't in it, and moves between your own everyday accounts don't change it. One account can still run short: Plan checks that.</p>
    </section>
    <section class="card"><h2>What's in it</h2>
      {#if big.length}<ul class="rows list">{#each big as e (e.id)}<li><span class="day muted small">{niceDate(e.date)}</span><Icon desc={e.name} plus={e.amount > 0} /><span class="grow">{called(e.name)}{#if e.tried}<span class="sub">You're trying this</span>{/if}</span><span class={['num', e.amount > 0 && 'good']}>{fmt(e.amount, { plus: true })}</span></li>{/each}</ul>{:else}<p class="muted">No bills, standing orders or pay over £10 in this time.</p>{/if}
    </section>
  </div>
{/if}

<style>
  .term { margin-top: 14px; max-width: 360px; } .term input { width: 180px; }
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: minmax(420px, 1fr) auto; }
  .chart-card { grid-column: span 2; } .stack { grid-column: 3; grid-row: 1 / span 2; }
  .split > h2 { margin-bottom: 14px; } .spans { display: flex; gap: 6px; } .spans button { padding: 5px 11px; font-size: 13px; } .spans [aria-pressed='true'] { background: var(--button); color: var(--on-button); border-color: transparent; }
  .try { display: grid; grid-template-columns: 1fr 1fr; } .try > * { min-width: 0; } .try input, .try select { width: 100%; }
  form + p, form + .rows, .rows + p, p + .rows, .after { margin-top: 14px; } .saver { margin-top: 14px; color: var(--ink); }
  .ends-on input { width: 150px; } .day { width: 52px; flex: none; }
  .list { max-height: 330px; overflow-y: auto; padding-right: 8px; }
  td .sub { white-space: nowrap; }
  @media (max-width: 1500px) { .cols { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: auto; } .chart-card { min-height: 460px; } .stack { grid-column: 1 / -1; grid-row: auto; } }
  @media (max-width: 980px) { .cols { grid-template-columns: minmax(0, 1fr); } .chart-card, .stack { grid-column: auto; } .chart-card { min-height: 400px; } }
  @media (max-width: 560px) { .rows > li { flex-wrap: wrap; } .ends-on { flex-basis: 100%; } .split { flex-wrap: wrap; } }
</style>
