<script>
  import { BGFun, BGPlans } from '../lib/bg.js';
  import { data, go, say } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, plural, pence, pounds, values, rateText, total } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Bar from '../lib/Bar.svelte';
  import Facts from '../lib/Facts.svelte';
  import InOut from '../lib/InOut.svelte';
  import SaverForm from '../lib/SaverForm.svelte';
  import IsaCard from '../lib/IsaCard.svelte';
  const S = $derived(data.S), r = $derived(BGPlans.interestReport(data.accounts, S.tx, data.transfers, undefined, S.orders));
  const regular = $derived(r.list.filter((x) => x.a.kind === 'regular')), others = $derived(r.list.filter((x) => x.a.kind !== 'regular'));
  const invest = $derived(data.accounts.filter((a) => a.kind === 'investments').map((a) => ({ a, g: BGPlans.growth(a, S.tx, data.transfers, S.snapshots) })));
  const tax = $derived(BGPlans.interestIn(BGPlans.taxYear(today()), data.accounts, S.tx, data.transfers, undefined, S.orders)), allowance = $derived(S.allowance ?? 100000);
  const bonds = $derived(data.accounts.filter((a) => a.kind === 'bonds' && a.balance > 0)), prizes = $derived([...S.tx.filter(BGFun.isPrize), ...(S.prizes || [])]);
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);

  const what = (x) => [x.rate ? `${rateText(x.rate, x.rateFrom)}` : 'Needs its interest rate', x.isa && 'ISA', x.over ? `finished ${niceDate(x.ends, true)}` : x.ends && `ends ${niceDate(x.ends, true)}`].filter(Boolean).join(', ');
  const split = (x) => [x.paid ? `${fmt(x.paid)} paid` : 'None paid yet', x.building != null && `about ${fmt(x.building)} building up${x.paid ? '' : ` since ${niceDate(x.since, true)}`}`].filter(Boolean).join(', ');
  const later = (x) => (x.future == null || x.over ? null : x.toEnd ? `About ${fmt(x.earned + x.future)} by the end` : `About ${fmt(x.future)} over the next year`);
  const missing = (x) => (x.over || !x.rate ? null : x.building == null && x.a.balance > 0 ? "What it's earned so far can't be worked out, because its payments haven't all been read." : x.building && !x.sure && !x.paid ? (x.a.kind === 'regular' ? "Some earlier pay-ins haven't been read, so they're filled in with your usual amount." : 'Only counts from the first payment read.') : null);

  async function putIn(e, a) {
    e.preventDefault();
    const v = values(e.target).put.trim(), p = v ? pence(v) : null;
    if (v && !(p >= 0)) return say('Type what you put in as an amount, like 1500');
    await go('setDetails', { id: a.id, putIn: p }, 'Saved');
  }
</script>

{#snippet row(x)}
  <li><Badge bank={x.a.bank} /><div class="grow"><p class="split"><span><strong>{x.a.name}</strong><span class="sub">{what(x)}</span></span><span class="num"><strong class={{ good: x.earned }}>{!x.earned && x.building == null && x.a.balance > 0 && !x.over ? 'Not known' : `${x.building ? 'About ' : ''}${fmt(x.earned)}`}</strong>{#if later(x)}<span class="sub">{later(x)}</span>{/if}</span></p>
    {#if x.toEnd && x.earned + x.future > 0}<Bar part={x.earned / (x.earned + x.future)} label="{fmt(x.earned)} of about {fmt(x.earned + x.future)} earned" />{/if}
    <p class="small muted">{split(x)}</p>{#if missing(x)}<p class="small muted">{missing(x)}</p>{/if}
    {#if x.a.kind !== 'everyday' && !x.rate}<SaverForm a={x.a} />{/if}</div></li>
{/snippet}

{#if !data.accounts.length}
  <section class="card"><h2>No accounts yet</h2><p>Log in to a bank first, then your interest will show up here.</p></section>
{:else}
  <section class="hero top"><div><h1>Interest earned so far{r.building ? ', about' : ''}</h1><p class="big">{fmt(r.paid + r.building)}</p></div>
    <Facts items={[{ name: 'Paid to you', value: fmt(r.paid), note: r.from ? `Since ${niceDate(r.from, true)}` : 'None read yet' }, { name: 'Building up, about', value: fmt(r.building), note: r.unknown.length ? `Not counting ${plural(r.unknown.length, 'account')}` : 'Earned, but not paid yet' }, r.future && { name: 'Still to come, about', value: fmt(r.future), note: 'By the time your savers end' }, r.perDay >= 0.5 && { name: 'Earning now, about', value: `${fmt(Math.round(r.perDay))} a day` }]} /></section>
  <div class="cols fill">
    <section class="card"><h2>Regular savers</h2>
      {#if regular.length}<ul class="rows">{#each regular as x (x.a.id)}{@render row(x)}{/each}</ul>{:else}<p class="muted">None yet. In Settings, change an account's type to "Regular savers".</p>{/if}
    </section>
    <div class="stack"><section class="card"><h2>Other accounts</h2>
        {#if others.length}<ul class="rows">{#each others as x (x.a.id)}{@render row(x)}{/each}</ul>{:else}<p class="muted">Savings show here, and any current account that pays interest.</p>{/if}
    </section><IsaCard edit /></div>
    <div class="stack">
      <section class="card"><h2>Investments</h2>
        {#each invest as { a, g } (a.id)}
          <div class="one"><Badge bank={a.bank} /><div class="grow"><p class="split"><span><strong>{a.name}</strong><span class="sub">Worth {a.balance == null ? 'not known' : fmt(a.balance)}</span></span>{#if g.gain != null}<span class="num"><strong class={g.gain < 0 ? 'bad' : 'good'}>{fmt(g.gain, { plus: true })}</strong>{#if g.put > 0}<span class="sub">{((g.gain / g.put) * 100).toFixed(1)}% on {fmt(g.put)}</span>{/if}</span>{/if}</p>
            {#if g.change != null}<p class="small muted">{g.change ? `${g.change > 0 ? 'Up' : 'Down'} ${fmt(Math.abs(g.change))}` : 'No change'} since {niceDate(g.first, true)}, leaving out money moved in or out.</p>{/if}
            {#key a.putIn}<form onsubmit={(e) => putIn(e, a)} novalidate><label>What you've put in altogether<input name="put" inputmode="decimal" value={pounds(g.put)} placeholder={g.found > 0 ? pounds(g.found) : '1500'} style="width:170px" /></label><button>Save</button></form>{/key}
            <p class="small muted">{g.put == null ? `Your bank page only shows what it's worth, so this is needed to see your gain.${g.found > 0 ? ` ${fmt(g.found)} of payments into it have been read, but there may be older ones.` : ''}` : `Payments in or out after ${niceDate(a.putInAt)} are added by themselves when your bank names them.`}</p></div></div>
        {:else}<p class="muted">None yet.</p>{/each}
        {#if bonds.length}<div class="one"><Badge bank="NS&I" /><div class="grow"><p class="split"><span><strong>Premium Bonds</strong><span class="sub">{fmt(total(bonds))} held</span></span><span class="num"><strong class={{ good: prizes.length }}>{fmt(sum(prizes, (p) => p.amount))}</strong><span class="sub">{plural(prizes.length, 'prize')}</span></span></p><p class="small muted">Prizes, not interest, so they're tax-free. See how lucky you've been on <a href="#fun">Fun</a>.</p></div></div>{/if}
      </section>
      <section class="card tall"><h2>Paid each month</h2><InOut list={r.months} only dp={2} />
        <div class="tax"><p class="split"><span>{fmt(tax.taxed)} paid this tax year</span><span class="muted">{fmt(allowance, { dp: 0 })} tax-free</span></p>
          <Bar part={allowance ? tax.taxed / allowance : tax.taxed ? 1 : 0} over={tax.taxed > allowance} label="{fmt(tax.taxed)} of {fmt(allowance)} used" />
          <p class="small muted">{tax.soon ? `About ${fmt(tax.soon)} more expected by 5 April. ` : ''}The full list is on <a href="#year">Year</a>.</p></div></section>
    </div>
  </div>
  <p class="muted small foot">Amounts marked "about" are estimates: each day's balance at today's rate, so they'll be a little off if a rate has changed. Your bank's own figure is the one that counts. Investments can go down as well as up, and aren't part of the interest total.</p>
{/if}

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(3, minmax(0, 1fr)); } strong { font-weight: 600; } .grow { display: grid; gap: 8px; } .grow p { margin: 0; } .rows > li, .one { align-items: start; } .num { text-align: right; } .rows .sub { font-weight: 400; }
  .rows > li { padding: 16px 0; } .one { display: flex; gap: 12px; } .one + .one { border-top: 1px solid var(--line); margin-top: 18px; padding-top: 18px; } form { margin: 4px 0 0; } .tax { display: grid; gap: 8px; margin-top: 20px; } .tax p { margin: 0; } .foot { margin: 0 4px; } a { color: inherit; }
  @media (max-width: 1600px) { .cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } .cols > :last-child { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 980px) { .cols, .cols > :last-child { grid-template-columns: minmax(0, 1fr); } .cols > :last-child { grid-column: auto; } }
</style>
