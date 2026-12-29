<script>
  import { BG, BGPlans, BGWatch } from '../lib/bg.js';
  import { data, go, called, payee, visit } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, monthName, shortMonth, plural, pence, pounds, values } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Facts from '../lib/Facts.svelte';
  import Refund from '../lib/Refund.svelte';
  import Icon from '../lib/Icon.svelte';

  const S = $derived(data.S), byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a])));
  const thisYear = (d) => d.slice(0, 4) !== today().slice(0, 4), sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const odd = $derived(BGWatch.odd(data.input, S.fine)), stopped = $derived(BGWatch.cancelled(data.input, S.cancelled, S.fine)), again = $derived(stopped.flatMap((c) => c.again.map((t) => ({ c, t }))));
  const refunds = $derived(BGWatch.refunds(data.input, S.refunds)), open = $derived(refunds.filter((r) => r.state !== 'back')), back = $derived(refunds.filter((r) => r.state === 'back').reverse());
  const trials = $derived(BGWatch.trials(data.input, S.trials)), yearly = $derived(BGWatch.yearlyPlan(S)), ideas = $derived(BGWatch.yearlyIdeas(data.input, S));
  const toLook = $derived(odd.length + again.length + open.filter((r) => r.state !== 'waiting').length + trials.filter((x) => x.days <= 2 || x.paid).length);
  // What falls in each of the next 12 months.
  const ahead = $derived(Array.from({ length: 12 }, (_, i) => { const m = BGPlans.shiftMonth(today().slice(0, 7), i); return { m, due: sum(yearly.filter((y) => y.on.startsWith(m)), (y) => y.amount) }; })), most = $derived(Math.max(1, ...ahead.map((x) => x.due)));
  let changing = $state(null), editing = $state(null);

  const why = (x) => (x.kind === 'twice' ? `Paid ${fmt(-x.t.amount)} here ${x.twin.date === x.t.date ? 'twice that day' : 'the day before too'}` : x.kind === 'big' ? `You usually pay about ${fmt(x.usual)} here` : "You hadn't paid them before");
  const ends = (n) => (n < 0 ? `Ended ${plural(-n, 'day')} ago` : n === 0 ? 'Ends today' : n === 1 ? 'Ends tomorrow' : `Ends in ${n} days`);
  const stop = (x) => go('cancelSub', { key: BG.merchant(x.paid?.desc || x.name), name: x.paid?.desc || x.name, amount: x.amount }).then((ok) => ok && go('removeTrial', { id: x.id }, `You'll be told if ${x.name} charges you`));
  async function add(e, name, what, said) { e.preventDefault(); const el = e.target; if (await go(name, what(values(el)), said)) { el.reset(); editing = null; } }
</script>

<section class="hero top"><div><h1 class="title">Checks</h1><p class="muted">{toLook ? `${plural(toLook, 'thing')} to look at` : 'Nothing needs looking at'}</p></div>
  <Facts items={[{ name: 'Still to come back', value: fmt(sum(open, (r) => r.amount)), note: open.length ? plural(open.length, 'refund') : 'No refunds waiting' }, { name: 'Yearly bills', value: fmt(sum(yearly, (y) => y.amount)), note: yearly.length ? `Next is ${called(yearly[0].name)}, ${niceDate(yearly[0].on, thisYear(yearly[0].on))}` : 'None added yet' }, { name: 'Put aside each month', value: fmt(sum(yearly, (y) => y.perMonth)), note: 'To have each one by its date' }]} />
</section>

<div class="cols">
  <div class="stack">
    <section class="card" id="odd"><h2>Odd payments</h2>
      {#if again.length || odd.length}<ul class="rows">
        {#each again as { c, t } (t.id)}<li><Badge bank={byId[t.acc]?.bank} /><Icon desc={c.name} /><span class="grow">{called(c.name)}<span class="small bad">Charged you on {niceDate(t.date)}, after you cancelled it on {niceDate(c.on)}</span></span><span class="num">{fmt(-t.amount)}</span><button aria-label="{called(c.name)} on {niceDate(t.date)} is fine" onclick={() => go('markFine', { id: `again|${t.id}` }, "Won't mention it again")}>That's fine</button></li>{/each}
        {#each odd as x (x.id)}<li><Badge bank={byId[x.t.acc]?.bank} /><Icon t={x.t} /><span class="grow">{payee(x.t)}<span class="sub">{niceDate(x.t.date)}. {why(x)}</span></span><span class="num">{fmt(-x.t.amount)}</span><button aria-label="{payee(x.t)} on {niceDate(x.t.date)} is fine" onclick={() => go('markFine', { id: x.id }, "Won't mention it again")}>That's fine</button></li>{/each}
      </ul>{:else}<p>Nothing odd in the last 30 days.</p>{/if}
      <p class="muted small gap">Looks for paying the same twice within a day, 3 times your usual somewhere, and £100 or more somewhere new.</p>
    </section>
    <section class="card" id="refunds"><h2>Refunds</h2>
      {#if open.length}<ul class="rows">{#each open as r (r.id)}<li><Badge bank={byId[r.t.acc]?.bank} /><Icon t={r.t} /><span class="grow">{payee(r.t)}<span class="sub">Paid {fmt(-r.t.amount)} on {niceDate(r.t.date)}</span>
          {#if r.maybe}<span class="small">Is this it? {fmt(r.maybe.amount)} from {payee(r.maybe)} on {niceDate(r.maybe.date)}</span><span class="choose"><button onclick={() => go('answerRefund', { id: r.id, got: r.maybe.id }, 'Refund ticked off')}>Yes</button><button class="link small" onclick={() => go('answerRefund', { id: r.id, no: r.maybe.id }, 'Still watching for it')}>No</button></span>
          {:else}<span class={['small', r.state === 'late' ? 'bad' : 'muted']}>{r.state === 'late' ? `Should have come by ${niceDate(r.by)}` : `Expected by ${niceDate(r.by)}`}</span>{/if}</span><span class="num">{fmt(r.amount)}</span><button class="link small" aria-label="Change the refund from {payee(r.t)}" aria-expanded={changing === r.id} onclick={() => (changing = changing === r.id ? null : r.id)}>Change</button></li>
          {#if changing === r.id}<li><Refund t={r.t} refund={r} close={() => (changing = null)} /></li>{/if}{/each}</ul>
      {:else}<p>{back.length ? 'Everything you sent back has been paid.' : 'None to watch.'}</p>{/if}
      <p class="muted small gap">Sent something back? Press <strong>Edit</strong> beside it, then <strong>Sent back</strong>, in <a href="#transactions">Transactions</a>.</p>
      {#if back.length}<h3>Paid back</h3><ul class="rows">{#each back.slice(0, 8) as r (r.id)}<li><Icon t={r.t} /><span class="grow">{payee(r.t)}<span class="sub">Came back {niceDate(r.got.date)}</span></span><span class="num good">{fmt(r.got.amount)}</span><button class="link small" aria-label="Clear the refund from {payee(r.t)}" onclick={() => go('removeRefund', { id: r.id }, 'Cleared')}>Clear</button></li>{/each}</ul>{/if}
    </section>
  </div>

  <div class="stack">
    <section class="card" id="trials"><h2>Free trials</h2>
      {#if trials.length}<ul class="rows">{#each trials as x (x.id)}<li><span class="grow">{x.name}<span class={['small', x.days <= 2 || x.paid ? 'bad' : 'muted']}>{x.paid ? `Charged you ${fmt(-x.paid.amount)} on ${niceDate(x.paid.date)}` : `${ends(x.days)}, ${niceDate(x.ends)}`}</span></span><span class="num">{fmt(x.amount)}</span><button aria-label="You cancelled {x.name}" onclick={() => stop(x)}>Cancelled it</button><button class="link small" aria-label="Remove {x.name}" onclick={() => go('removeTrial', { id: x.id }, 'Removed')}>Remove</button></li>{/each}</ul>{/if}
      <form class={{ after: trials.length }} onsubmit={(e) => add(e, 'addTrial', (f) => ({ name: f.trial, ends: f.ends, amount: pence(f.cost) }), 'Trial added')} novalidate><label>Name<input name="trial" maxlength="60" autocomplete="off" placeholder="Netflix" /></label><label>Ends<input name="ends" type="date" /></label><label>Then costs<input name="cost" class="money" inputmode="decimal" autocomplete="off" placeholder="9.99" /></label><button class="primary">Add</button></form>
      <p class="muted small gap">BankGlance can't cancel anything for you. It reminds you before a trial ends.</p>
    </section>
    <section class="card" id="cancelled"><h2>Cancelled</h2>
      {#if stopped.length}<ul class="rows">{#each stopped as c (c.key)}<li><Icon desc={c.name} /><span class="grow">{called(c.name)}<span class={['small', c.again.length ? 'bad' : 'muted']}>Cancelled {niceDate(c.on, thisYear(c.on))}. {c.again.length ? `Charged you ${c.again.length === 1 ? 'once' : `${c.again.length} times`} since` : 'No charges since'}</span></span>{#if c.amount}<span class="num">{fmt(c.amount)}</span>{/if}<button class="link small" aria-label="Undo cancelling {called(c.name)}" onclick={() => go('uncancelSub', { key: c.key }, `${called(c.name)} counts again`)}>Undo</button></li>{/each}</ul>
      {:else}<p>Nothing yet.</p>{/if}
      <p class="muted small gap">When you've cancelled a subscription with the company, press <strong>Cancelled</strong> beside it in <a href="#months">Months</a>. If it charges you again, it shows up here.</p>
    </section>
  </div>

  <div class="stack">
    {#if ideas.length}<section class="card" id="ideas"><h2>Are these yearly?</h2><ul class="rows">{#each ideas as x (x.key)}<li><Icon desc={x.name} /><span class="grow">{called(x.name)}<span class="sub">{x.times > 1 ? `Paid about a year apart, last on ${niceDate(x.date, true)}` : `Paid once, ${niceDate(x.date, true)}. It looks like something you pay each year`}</span></span><span class="num">{fmt(x.amount)}</span><button aria-label="Yes, {called(x.name)} is yearly" onclick={() => go('saveYearly', { name: x.name, amount: x.amount, date: x.date, key: x.key }, `${called(x.name)} added`)}>Yes</button><button class="link small" aria-label="No, {called(x.name)} isn't yearly" onclick={() => go('refuseYearly', { key: x.key }, "Won't ask again")}>No</button></li>{/each}</ul></section>{/if}
    <section class="card" id="yearly"><h2>Yearly bills</h2>
      {#if yearly.length}<ul class="rows">{#each yearly as y (y.id)}<li><Icon desc={y.name} /><span class="grow">{called(y.name)}<span class="sub">{y.days === 0 ? 'Due today' : `${niceDate(y.on, true)}, in ${plural(y.days, 'day')}`}</span><span class="sub">Put aside {fmt(y.perMonth)} a month</span></span><span class="num">{fmt(y.amount)}</span><button class="link small" aria-label="Change {called(y.name)}" aria-expanded={editing === y.id} onclick={() => (editing = editing === y.id ? null : y.id)}>Change</button>{#if !S.off?.['checks/contracts'] && !S.contracts?.some((c) => c.yearly === y.id)}<button class="link small" aria-label="Make {called(y.name)} a contract" onclick={() => visit('checks/contracts', { yearly: y.id })}>Contract</button>{/if}<button class="link small" aria-label="Remove {called(y.name)}" onclick={() => go('removeYearly', { id: y.id }, 'Removed')}>Remove</button></li>
        {#if editing === y.id}<li><form onsubmit={(e) => add(e, 'saveYearly', (f) => ({ id: y.id, key: y.key, name: f.name, amount: pence(f.amount), date: f.date }), 'Saved')} novalidate><label>Name<input name="name" maxlength="60" value={y.name} /></label><label>Amount<input name="amount" class="money" inputmode="decimal" value={pounds(y.amount)} /></label><label>Next due<input name="date" type="date" value={y.on} /></label><button>Save</button></form></li>{/if}{/each}</ul>
        <ul class="ahead" aria-label="Yearly bills in the next 12 months">{#each ahead as x (x.m)}<li title="{monthName(x.m)}: {fmt(x.due)}"><i>{#if x.due}<b style:height="{Math.max(8, (x.due / most) * 100)}%"></b>{/if}</i>{shortMonth(x.m)}</li>{/each}</ul>{/if}
      <form class={{ after: yearly.length }} onsubmit={(e) => add(e, 'saveYearly', (f) => ({ name: f.bill, amount: pence(f.price), date: f.due }), 'Yearly bill added')} novalidate><label>Name<input name="bill" maxlength="60" autocomplete="off" placeholder="Car insurance" /></label><label>Amount<input name="price" class="money" inputmode="decimal" autocomplete="off" placeholder="450" /></label><label>Next due<input name="due" type="date" /></label><button class="primary">Add</button></form>
      <p class="muted small gap">Each one shows in Plan and Forecast. It only comes off safe to spend when it's due before payday.</p>
    </section>
  </div>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(3, minmax(0, 1fr)); } a { color: inherit; } .gap { margin-top: 14px; } .after { margin-top: 18px; }
  .grow > .small { display: block; } .choose { display: flex; gap: 8px; align-items: center; margin-top: 6px; } .money { width: 100px; } h3 { margin: 18px 0 0; font-size: 14px; color: var(--soft); font-weight: 500; }
  .cols { align-items: start; } .ahead { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 4px; margin: 18px 0 4px; padding: 0; list-style: none; } .ahead li { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 12px; color: var(--soft); } .ahead i { display: flex; align-items: flex-end; width: 100%; height: 64px; background: var(--press); border-radius: 4px; overflow: hidden; } .ahead b { width: 100%; background: var(--series); border-radius: 4px 4px 0 0; }
  @media (max-width: 1700px) { .cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } .cols > :last-child { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 400px), 1fr)); } }
  @media (max-width: 980px) { .cols { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 560px) { .rows > li { flex-wrap: wrap; } .rows .grow { flex-basis: 60%; } }
</style>
