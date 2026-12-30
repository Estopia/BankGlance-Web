<script>
  import { BG, BGPlans } from '../lib/bg.js';
  import { data, go, say, called, visit } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, longDate, monthName, plural, pence, values } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Name from '../lib/Name.svelte';
  import Facts from '../lib/Facts.svelte';
  import InOut from '../lib/InOut.svelte';
  import Icon from '../lib/Icon.svelte';
  import Same from '../lib/Same.svelte';
  import Lost from '../lib/Lost.svelte';
  const OFTEN = { week: 'Every week', '2weeks': 'Every 2 weeks', '4weeks': 'Every 4 weeks', month: 'Monthly', quarter: 'Every 3 months', half: 'Every 6 months', year: 'Yearly', varies: 'No set pattern' };

  const S = $derived(data.S);
  const byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a]))), everyday = $derived(data.accounts.filter((a) => a.kind === 'everyday'));
  const real = $derived(BGPlans.realTx(S.tx, data.transfers, data.accounts));
  const list = $derived([...data.plan.income].sort((a, b) => a.stopped - b.stopped || b.month - a.month)), going = $derived(list.filter((x) => !x.stopped));
  const guesses = $derived(BGPlans.incomeGuesses(S.incomes, real, data.accounts, S.learned, S.incomeNo, today(), S.names, S.payslip?.payer));
  // Until something's been accepted, the figures at the top are for the suggestions, and say so.
  const showing = $derived(list.length ? going : guesses), trial = $derived(!list.length);
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const paid = $derived([...new Map(showing.flatMap((x) => x.paid).map((t) => [t.id, t])).values()]);
  const months = $derived(BGPlans.incomeMonths(paid, S.tx)), since = $derived(paid.reduce((d, t) => (t.date < d ? t.date : d), '9').slice(0, 7)), whole = $derived(months.filter((m) => m.whole && m.month >= since).sort((a, b) => a.in - b.in));
  const next = $derived(showing.filter((x) => x.coming[0]).sort((a, b) => (a.coming[0].to < b.coming[0].to ? -1 : 1))[0]);
  const recent = $derived([...paid].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 6));
  const hidden = $derived(Object.keys(S.incomeNo || {}).length);

  const when = ({ from, to }) => (from === to ? (to === today() ? 'today' : longDate(to)) : from === today() ? `by ${longDate(to)}` : `${niceDate(from)} to ${niceDate(to)}`);
  const amount = (x) => fmt(x.usual);
  const often = (x) => `${OFTEN[x.every]}${x.day ? `, around day ${x.day}` : ''}${x.skips ? ', sometimes skipped' : ''}`;
  const basis = (x) => (x.typed ? 'Typed in by you' : `${x.often ? 'You said how often. ' : ''}Worked out from ${x.every === 'varies' ? '' : 'the last '}${plural(x.times, 'payment')}, since ${niceDate(x.first, true)}${x.times < 4 ? ', so still rough' : ''}${x.setup ? `. The first one, ${fmt(x.setup.amount)}, is left out as a set-up payment` : ''}`);
  // Only worth a mention when it isn't always the same.
  const varies = (x) => (x.steady ? '' : x.common ? (x.low < x.usual && x.high > x.usual ? `${fmt(x.low)} to ${fmt(x.high)} at times` : `sometimes ${fmt(x.low < x.usual ? x.low : x.high)}`) : `lowest, up to ${fmt(x.high)}`);

  // Monthly pay that lands on a different day from the payday in Settings.
  const payday = $derived.by(() => {
    const x = [...going, ...guesses].filter((x) => x.every === 'month' && x.day && x.times >= 2 && !x.skips).sort((a, b) => b.avg - a.avg)[0];
    return x && (x.day !== S.settings.payday || x.early !== S.settings.weekendsEarly) && BG.nextPayday(x.day, x.early) !== BG.nextPayday(S.settings.payday, S.settings.weekendsEarly) ? x : null;
  });
  async function add(e) {
    e.preventDefault();
    const el = e.target, f = values(el), p = pence(f.amount), name = f.name.trim();
    if (!name || !(p > 0)) return say('Add who pays you and a usual amount.');
    if (f.every !== 'varies' && !f.next) return say('Add the next date you expect it.');
    if (await go('addIncome', { key: BGPlans.payer(name), name, amount: p, every: f.every, next: f.next || null, acc: f.acc }, (r) => (r?.added ? 'Added' : "That one's already on your list"))) el.reset();
  }
</script>

{#if !everyday.length}
  <section class="card"><h2>No everyday accounts yet</h2><p>Log in to the bank you get paid into, and your income will show up here.</p></section>
{:else}
  <section class="hero top">
    <div><h1>{trial && guesses.length ? 'Looks like you get about, in a month' : 'Expect about, in an average month'}</h1><p class="big">{fmt(Math.round(sum(showing, (x) => x.month) / 100) * 100, { dp: 0 })}</p></div>
    <Facts items={[next && { name: 'Next expected', value: when(next.coming[0]).replace(/^./, (c) => c.toUpperCase()), note: `${called(next.name)}, ${amount(next)}` }, whole.length > 1 && { name: 'Lowest month so far', value: fmt(whole[0].in), note: monthName(whole[0].month) }, whole.length > 1 && { name: 'Highest month so far', value: fmt(whole.at(-1).in), note: monthName(whole.at(-1).month) }]} />
  </section>
  {#if payday}<section class="card tip-card"><p class="grow">{called(payday.name)} lands around day {payday.day} of the month{payday.early ? ', or the Friday before a weekend' : ''}, but your payday is set to day {S.settings.payday}. Your daily amount on Spend counts down to payday.</p><button class="primary" onclick={() => go('setSettings', { payday: payday.day, weekendsEarly: payday.early }, `Payday is now day ${payday.day}`)}>Set payday to day {payday.day}</button></section>{/if}
  <Same only="pays" />
  <div class="cols fill">
    <div class="stack">
      {#if guesses.length}<section class="card">
        <h2>Is this income?</h2>
        <p class="muted small">Say no to friends paying you back and other one-offs.</p>
        <ul class="rows">{#each guesses as x (x.key)}<li><Badge bank={byId[x.acc]?.bank} /><Icon desc={x.name} plus /><span class="grow">{called(x.name)}<span class="sub">{often(x)}. {basis(x)}</span></span><span class="num">{amount(x)}{#if varies(x)}<span class="sub">{varies(x)}</span>{/if}</span><span class="pick"><button aria-label="Yes, {called(x.name)} is income" onclick={() => go('acceptIncome', { key: x.key, name: x.name, acc: x.acc }, 'Added to your income')}>Yes</button><button class="link small" aria-label="No, {called(x.name)} is not income" onclick={() => go('refuseIncome', { key: x.key, name: x.name }, "Won't ask again")}>No</button></span></li>{/each}</ul>
      </section>{/if}
      <section class="card">
        <h2>Add one yourself</h2>
        <form onsubmit={add} novalidate>
          <label>Who pays you<input name="name" style="width:170px" /></label><label>Usual amount<input name="amount" inputmode="decimal" style="width:110px" /></label>
          <label>How often<select name="every">{#each ['week', '2weeks', '4weeks', 'month', 'varies'] as v}<option value={v} selected={v === '2weeks'}>{OFTEN[v]}</option>{/each}</select></label><label>Next expected<input name="next" type="date" min={today()} /></label>
          <label>Paid into<select name="acc">{#each everyday as a}<option value={a.id} selected={a.id === data.plan.main?.id}>{a.name} ({a.bank})</option>{/each}</select></label><button>Add</button>
        </form>
        <p class="muted small">Use the name your bank shows. After two or three payments, the real dates and amounts take over.</p>
      </section>
      <Lost />
      {#if recent.length}<section class="card"><h2>Latest from {trial ? 'these' : 'your income'}</h2><ul class="rows latest">{#each recent as t (t.id)}<li><Badge bank={byId[t.acc]?.bank} /><Icon desc={t.desc} plus /><span class="grow" >{called(t.desc)}<span class="sub">{longDate(t.date)}</span></span><span class="num good">{fmt(t.amount, { plus: true })}</span></li>{/each}</ul></section>{/if}
    </div>
    <section class="card tall"><h2>Month by month</h2>{#if paid.length}<InOut list={months} only />{:else}<p class="muted">Nothing to draw yet.</p>{/if}<p class="muted small after">This month is only part done.</p></section>
    <section class="card spread">
      <h2>Your income</h2>
      {#if list.length}<ul class="rows">{#each list as x (x.id)}<li><Badge bank={byId[x.acc]?.bank} /><Icon desc={x.name} plus /><span class="grow"><Name desc={x.name} /><span class="sub">{often(x)}. {basis(x)}</span>
          {#if x.stopped && x.ends && x.ends < today()}<span class="small muted">Ended on {niceDate(x.ends, true)}. Change that on the Forecast screen.</span>{:else if x.stopped}<span class="small bad">Nothing since {niceDate(x.last, true)}, so it's not counted any more. If they've paid you since, it might be under another name. <button class="link small" onclick={() => visit('transactions', { search: called(x.name).split(' ')[0] })}>Look for it</button></span>{:else if x.late}<span class="small bad">Expected by {longDate(x.late)} and not seen yet.</span>{/if}
          {#if !x.stopped}<span class="small">{x.coming[0] ? `Next: ${when(x.coming[0])}` : 'Next date not known'}</span>
            <span class="count"><select aria-label="How much of {called(x.name)} the plan counts on" value={x.count} onchange={(e) => go('countIncome', { id: x.id, count: e.target.value }, 'Saved')}><option value="low">Plan on {x.steady ? '' : x.common ? 'the usual, ' : 'the lowest, '}{fmt(x.usual)}</option>{#if !x.steady}<option value="avg">Plan on the average, {fmt(x.avg)}</option>{/if}<option value="none">Leave out of the plan</option></select>{#if !x.typed}<select aria-label="How often {called(x.name)} pays you" value={x.often || ''} onchange={(e) => go('paceIncome', { id: x.id, every: e.target.value }, 'Saved')}><option value="">{x.often ? 'Work out how often' : 'How often: worked out'}</option>{#each ['week', '2weeks', '4weeks', 'month'] as v}<option value={v}>{OFTEN[v]}</option>{/each}</select>{/if}<button class="link small" aria-label="Remove {called(x.name)}" onclick={() => go('removeIncome', { id: x.id }, 'Removed')}>Remove</button></span>{:else}<span class="count"><button class="link small" aria-label="Remove {called(x.name)}" onclick={() => go('removeIncome', { id: x.id }, 'Removed')}>Remove</button></span>{/if}</span><span class="num">{amount(x)}{#if varies(x)}<span class="sub">{varies(x)}</span>{/if}</span></li>{/each}</ul>
      {:else}<p class="muted">{guesses.length ? 'Say yes to a suggestion and it moves here.' : 'None yet. Suggestions appear once someone has paid you two or three times, or add one yourself.'}</p>{/if}
      <p class="muted small">Income with gaps or no pattern is left out of the plan unless you choose otherwise. None of it is added to your daily amount on Spend until it's in your account.</p>
      {#if hidden}<p><button class="link small" onclick={() => go('unrefuseIncomes', {}, 'They are back')}>Bring back {plural(hidden, 'removed or refused one')}</button></p>{/if}
    </section>
  </div>
{/if}

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .tip-card { display: flex; flex-wrap: wrap; gap: 12px 24px; align-items: center; padding: 16px 22px; } .tip-card p { margin: 0; flex-basis: 320px; }
  p + .rows { margin-top: 14px; } .rows + p, form + p, .after { margin-top: 14px; } .pick, .count { display: flex; gap: 6px 10px; align-items: center; } .count { margin-top: 6px; flex-wrap: wrap; } .grow > .small { display: block; }
  .num .sub { font-weight: 400; } .spread > .rows > li { max-height: none; flex: 0 0 auto; align-items: start; } .spread > .rows { flex: 1 1 auto; }
  @media (max-width: 1700px) { .cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } .cols > :last-child { grid-column: 1 / -1; } }
  @media (max-width: 980px) { .cols { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 560px) { .rows > li { flex-wrap: wrap; } .rows .grow { flex-basis: 60%; } .num { white-space: normal; } }
</style>
