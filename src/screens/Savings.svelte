<script>
  import { BGPlans } from '../lib/bg.js';
  import { data } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, longDate, total, plural, age, RATE_FROM, rateText } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Facts from '../lib/Facts.svelte';
  import Goal from '../lib/Goal.svelte';
  import GoalForm from '../lib/GoalForm.svelte';
  import Pots from '../lib/Pots.svelte';
  import Net from '../lib/Net.svelte';
  import Saver from '../lib/Saver.svelte';
  import SaverForm from '../lib/SaverForm.svelte';
  import RoundUps from '../lib/RoundUps.svelte';
  let adding = $state(false);

  const savers = $derived(data.accounts.filter((a) => a.kind === 'regular').map((a) => ({ a, p: BGPlans.saverPlan(a, data.S.tx, data.transfers) })));
  const soon = $derived(savers.filter(({ p }) => p.next).sort((x, y) => (x.p.next < y.p.next ? -1 : 1)));
  const others = $derived(data.accounts.filter((a) => a.kind === 'savings').map((a) => {
    const r = BGPlans.rateOf(a, data.S.tx), i = BGPlans.simpleInterest({ ...a, rate: r.rate });
    return { a, text: [r.rate && `${rateText(r.rate, r.from)} interest${i ? `, about ${fmt(i.pence)} ${i.toEnd ? 'by the end' : 'over a year'} if the balance stays the same` : ''}.`, a.ends && `${a.ends <= today() ? 'Ended' : 'Ends'} ${niceDate(a.ends, true)}.`, RATE_FROM[r.from]].filter(Boolean).join(' ') };
  }));
  const sum = (l, f) => l.reduce((n, x) => n + (f(x) || 0), 0);
  const running = $derived(savers.filter((x) => !x.p.over)), toCome = $derived(sum(running, (x) => x.p.interest)), unknown = $derived(running.filter((x) => x.p.interest == null).length);
  // Savers nothing is known about yet share one card, rather than each saying so four times.
  const blank = ({ p }) => !p.read && !p.day && !p.ends && !p.rate;
  const known = $derived(savers.filter((x) => !blank(x))), unread = $derived(savers.filter(blank));
  const ends = $derived(BGPlans.endings(data.input));
  const endless = $derived(savers.filter((x) => !x.p.ends).map((x) => `${x.a.name} (${x.a.bank})`));
  const goals = $derived(data.S.goals || []);
</script>

{#if !data.accounts.length}
  <section class="card"><h2>No accounts yet</h2><p>Log in to a bank first, then your savings will show up here.</p></section>
{:else}
  <section class="hero top"><div><h1>In your savings accounts</h1><p class="big">{fmt(total([...savers, ...others].map((x) => x.a)))}</p></div>
    <Facts items={[savers.length && { name: 'Regular savers', value: fmt(total(savers.map((x) => x.a))) }, others.length && { name: 'Other savings', value: fmt(total(others.map((x) => x.a))) }, savers.length && { name: 'Paid in this month', value: fmt(sum(savers, (x) => x.p.paid)) }, toCome && { name: 'Interest to come, about', value: fmt(toCome), note: unknown ? `Not counting ${plural(unknown, 'saver')} with no rate or end date` : 'From your regular savers, by the time they end' }]} /></section>
  <div class="two">
    <section class="card">
      <h2>Next pay-ins</h2>
      {#if soon.length}<ul class="rows">{#each soon as { a, p } (a.id)}<li><span class="small when">{longDate(p.next)}</span><span class="grow">{a.name}<span class="sub">{a.bank}</span></span><span class="num">{p.amount ? fmt(p.amount) : 'Amount not known'}</span></li>{/each}</ul>
      {:else}<p class="muted">None known yet. Open each regular saver in your bank so its pay-ins get read.</p>{/if}
    </section>
    {#if ends.length}<section class="card">
      <h2>When your savers finish</h2>
      <ul class="rows">{#each ends as x (x.a.id)}<li><Badge bank={x.a.bank} small /><span class="grow">{x.a.name}<span class="sub">{x.over ? 'Finished' : x.guess ? 'Around' : 'On'} {niceDate(x.ends, true)}{x.over ? `, ${age(x.ends)}` : `, in ${plural(x.days, 'day')}`}</span>{#if x.over || x.days <= 31}<span class="sub soon">{x.over ? 'Check your bank has paid it out, and where it went.' : 'Decide where the money goes next.'}</span>{/if}</span><span class="num">{x.back == null ? 'Not known' : `${x.over ? '' : 'About '}${fmt(x.back)}`}{#if !x.over && x.back != null}<span class="sub">{x.interest == null ? 'before interest' : `${fmt(x.interest)} of it interest to come`}</span>{/if}</span></li>{/each}</ul>
      {#if endless.length}<p class="small muted">No end date yet for {endless.join(', ')}. Type it in on the saver below.</p>{/if}
    </section>{/if}
    <section class="card">
      <h2>Goals</h2>
      {#each goals as g (g.id)}<Goal {g} />{:else}<p class="muted">Pick something to save for and BankGlance works out how much to put away each month.</p>{/each}
      <details bind:open={adding}><summary>{goals.length ? 'Add another goal' : 'Add a goal'}</summary><GoalForm saved={() => (adding = false)} /></details>
    </section>
  <Pots />
  <Net />
  <RoundUps />
  {#if others.length}
    <section class="card more"><h2>Other savings</h2>
      <div class="others">{#each others as { a, text } (a.id)}
        <div class="other"><Badge bank={a.bank} /><div class="grow"><p class="split"><span><strong>{a.name}</strong><span class="sub">{a.bank}</span></span><span class="num">{a.balance == null ? 'No balance' : fmt(a.balance)}</span></p>{#if text}<p class="small">{text}</p>{/if}<SaverForm {a} /></div></div>
      {/each}</div>
    </section>
  {/if}
  </div>
  {#if savers.length}
    <div class="savers fill">{#each known as { a, p } (a.id)}<Saver {a} {p} />{/each}
      {#if unread.length}<section class={['card', known.length % 2 === 0 && 'wide']}><h2>Waiting to be read</h2>
        <p class="muted">Open each of these in your bank, or the account you pay it from. The pay-in day, end date and interest then fill in by themselves.</p>
        <ul class="rows">{#each unread as { a } (a.id)}<li class="wait"><Badge bank={a.bank} /><div class="grow"><p class="split"><span>{a.name}<span class="sub">{a.bank}</span></span><span class="num">{a.balance == null ? 'No balance' : fmt(a.balance)}</span></p><SaverForm {a} /></div></li>{/each}</ul></section>{/if}</div>
  {:else}<section class="card"><h2>Regular savers</h2><p class="muted">None yet. In Settings, change an account's type to "Regular savers".</p></section>{/if}
{/if}

<style>
  .savers { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 400px), 1fr)); } .rows { margin-top: 16px; } .rows > .wait { align-items: start; } .wait :global(details) { margin-top: 2px; } .two { align-items: stretch; } @media (min-width: 2600px) { .two { grid-template-columns: repeat(auto-fit, minmax(330px, 1fr)); } }
  @media (min-width: 1070px) and (max-width: 1520px) { .wide { grid-column: 1 / -1; } }
  .soon { color: var(--ink); }
  .when { min-width: 80px; color: var(--soft); }
  .more { grid-column: 1 / -1; }
  .others { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 22px 48px; } .other { display: flex; gap: 12px; } .other :global(details) { margin-top: 4px; }
</style>
