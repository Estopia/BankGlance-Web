<script>
  import { BG, BGPlans } from '../lib/bg.js';
  import { data, go, called } from '../lib/store.svelte.js';
  import { fmt, today, daysBetween, niceDate, age, plural } from '../lib/format.js';
  import Latest from '../lib/Latest.svelte';
  import Pace from '../lib/Pace.svelte';
  import Facts from '../lib/Facts.svelte';
  import Afford from '../lib/Afford.svelte';
  import Budgets from '../lib/Budgets.svelte';
  import Icon from '../lib/Icon.svelte';

  const S = $derived(data.S), s = $derived(S.settings);
  const everyday = $derived(data.accounts.filter((a) => a.kind === 'everyday'));
  const r = $derived(data.safe);
  const stale = $derived(everyday.filter((a) => a.balance == null || daysBetween(a.balanceAt, today()) > 3));
  // Savers finishing in the next month.
  const ending = $derived(BGPlans.endings(data.input).filter((x) => !x.over && x.days <= 31));
  const regular = $derived.by(() => { const known = new Set([...S.bills.flatMap((b) => [b.key, BG.merchant(b.name)]), ...(S.orders || []).filter((o) => !o.hide).flatMap((o) => [o.pay, BG.merchant(o.name)])]); return BGPlans.regulars(BG.findRecurring(S.tx, data.transfers, today(), S.learned), S.regular, S.cancelled).shown.filter((x) => !known.has(x.key)).slice(0, 8); });
</script>

{#if !everyday.length}
  <section class="card"><h2>Log in to a bank to get started</h2><p>Open your bank in another tab and log in as normal. Your accounts will show up here to check. Open each account once so its transactions get read too.</p></section>
{:else}
  <section class="hero top">
    <div>
      <h1>{r.left < 0 ? `Short before payday on ${niceDate(r.until)}` : `Safe to spend each day until ${niceDate(r.until)}`}</h1>
      <p class={['big', r.left < 0 && 'bad']}>{fmt(r.left < 0 ? -r.left : r.perDay)}</p>
      {#if !s.setUp}<p class="small">Payday is set to the {s.payday}th. <a href="#setup">Change it</a></p>{/if}
      {#each data.plan.steps.filter((x) => !S.ticks?.[x.key]).slice(0, 2) as x (x.key)}<p class="small">Move {fmt(x.amount)} to {x.to.name} by {niceDate(x.by)}. <a href="#plan">See the plan</a></p>{/each}
      {#each ending as x (x.a.id)}<p class="small">{x.a.name} finishes {x.guess ? 'around' : 'on'} {niceDate(x.ends)}{x.back ? `, with about ${fmt(x.back)} coming back` : ''}. <a href="#savings">See savings</a></p>{/each}
      {#if data.accounts.length && (!S.backupAt || daysBetween(S.backupAt, today()) > 30)}<p class="small">{S.backupAt ? `Your last backup was ${age(S.backupAt)}.` : 'You have no locked backup yet.'} <a href="#setup">Save one</a></p>{/if}
      {#if stale.length}<p class="small bad">Out of date: {stale.map((a) => a.name + (a.balanceAt ? ` (${age(a.balanceAt)})` : '')).join(', ')}. Log in to refresh.</p>{/if}
    </div>
    <Facts items={[{ name: 'In everyday accounts', value: fmt(r.balance) }, { name: 'Bills and saving', value: fmt(-r.dueTotal) }, r.buffer && { name: 'Kept back', value: fmt(-r.buffer) }, { name: `Left for ${plural(r.days, 'day')}`, value: fmt(r.left), strong: true }]} />
  </section>
  <div class="cols fill">
    <div class="stack"><Afford /><Budgets /></div>
    <Pace />
    <div class="stack"><section class="card">
        <h2>Going out before payday</h2>
        {#if r.due.length}
          <ul class="rows">{#each r.due as b}<li><span class="muted small when">{niceDate(b.due)}</span><Icon desc={b.name} /><span class="grow">{called(b.name)}{#if b.bank}<span class="sub">{b.bank}</span>{/if}</span><span class="num">{fmt(b.amount)}</span></li>{/each}</ul>
        {:else}<p class="muted">Nothing yet. Add your bills in Settings so this number is right.</p>{/if}
      </section>
      {#if regular.length}<section class="card spread">
          <h2>Looks like a regular payment</h2>
          <ul class="rows">{#each regular as x (x.id)}<li><Icon desc={x.name} /><span class="grow">{called(x.name)}<span class="sub">Around day {x.day} of the month{x.times === 1 ? ', seen once' : ''}{x.jump ? `. Last one was ${fmt(x.jump)}` : ''}</span></span><span class="num">{fmt(x.amount)}</span><button onclick={() => go('addBill', { name: x.name, amount: x.amount, day: x.day, key: x.key }, 'Added to bills')}>Add to bills</button></li>{/each}</ul>
        </section>{/if}</div>
    <Latest count={11} />
  </div>
{/if}

<style>
  a { color: inherit; }
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .when { min-width: 48px; }
  @media (min-width: 2000px) { .cols { grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.5fr) minmax(0, 0.9fr) minmax(0, 0.8fr); } }
  @media (max-width: 980px) { .cols { grid-template-columns: minmax(0, 1fr); } }
</style>
