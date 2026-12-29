<script>
  // Klarna, loans and money you've borrowed: what's left and when you'll be clear.
  import { BG, BGPlans } from '../lib/bg.js';
  import { data, go, say, payee } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, longDate, plural, pence, pounds, values } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Bar from '../lib/Bar.svelte';
  import Faster from '../lib/Faster.svelte';
  import InOut from '../lib/InOut.svelte';
  const EVERY = { week: 'every week', '2weeks': 'every 2 weeks', '4weeks': 'every 4 weeks', month: 'every month' };
  const S = $derived(data.S), all = $derived(BGPlans.loanList(S.loans, S.tx, S.names)), open = $derived(all.filter((l) => !l.done).sort((a, b) => (a.next?.on < b.next?.on ? -1 : 1))), done = $derived(all.filter((l) => l.done)), sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const coming = $derived(open.flatMap((l) => l.coming.map((c) => ({ ...c, l }))).sort((a, b) => (a.on < b.on ? -1 : 1))), soon = $derived(coming.filter((c) => c.on < BG.addDays(today(), 30)));
  const clear = $derived(open.length && open.every((l) => l.clear) ? open.map((l) => l.clear).sort().at(-1) : null);
  const months = $derived(Array.from({ length: 12 }, (_, i) => BGPlans.shiftMonth(today().slice(0, 7), i)).map((month, i) => ({ month, in: sum(coming.filter((c) => c.on.startsWith(month) || (!i && c.on < month)), (c) => c.amount), out: 0 })));
  let editing = $state(null), paying = $state(null), shown = $state(6);
  async function save(e, id) {
    e.preventDefault();
    const el = e.target, f = values(el), left = pence(f.left), pay = pence(f.pay), rate = f.rate ? +f.rate.replace('%', '') : null;
    if (!f.name.trim() || !(left > 0) || !(pay > 0)) return say("Add what it is, how much is left and what each payment is.");
    if (f.rate && !(rate >= 0)) return say('Type the interest rate as a number, like 6.9.');
    if (await go('saveLoan', { id, name: f.name, who: f.who, left, pay, every: f.every, next: f.next, rate }, id ? 'Saved' : `${f.name.trim()} added`)) { editing = null; if (!id) el.reset(); }
  }
  async function paid(e, id) {
    e.preventDefault();
    const f = values(e.target), amount = pence(f.amount);
    if (!(amount > 0)) return say('Type how much you paid.');
    if (await go('payLoan', { id, amount, on: f.on }, 'Payment added')) paying = null;
  }
</script>

{#snippet form(l)}
  <form onsubmit={(e) => save(e, l?.id)} novalidate><label class="wide">What it is<input name="name" maxlength="60" autocomplete="off" value={l?.name || ''} placeholder="Trainers on Klarna" /></label><label class="wide">Who you pay, as your bank shows it<input name="who" maxlength="60" autocomplete="off" value={l?.who || ''} placeholder="Klarna" /></label>
    <label>Left to pay today<input name="left" inputmode="decimal" autocomplete="off" value={l ? pounds(l.now) : ''} placeholder="0.00" style="width:125px" /></label><label>Each payment<input name="pay" inputmode="decimal" autocomplete="off" value={l ? pounds(l.pay) : ''} placeholder="0.00" style="width:110px" /></label>
    <label>How often<select name="every" value={l?.every || 'month'}>{#each Object.entries(EVERY) as [k, name] (k)}<option value={k}>{name[0].toUpperCase() + name.slice(1)}</option>{/each}</select></label><label>Next one<input name="next" type="date" value={l?.next && l.coming[0] ? l.coming[0].on : BG.addDays(today(), 14)} /></label><label>Interest a year, %<input name="rate" inputmode="decimal" autocomplete="off" value={l?.rate || ''} placeholder="0" style="width:110px" /></label>
    <button class="primary">{l ? 'Save' : 'Add'}</button>{#if l}<button type="button" class="link small" onclick={() => (editing = null)}>Cancel</button><button type="button" class="link small" onclick={() => go('removeLoan', { id: l.id }, 'Removed')}>Remove</button>{/if}</form>
{/snippet}

<section class="hero top">{#if open.length}<div><h1>You owe</h1><p class="big">{fmt(sum(open, (l) => l.now))}</p></div>
  <Facts items={[{ name: 'Clear by', value: clear ? niceDate(clear, true) : 'Not known', note: clear ? 'If you keep to these payments' : 'One of them never clears at this rate' }, { name: 'In the next 30 days', value: fmt(sum(soon, (c) => c.amount)), note: plural(soon.length, 'payment') }, { name: 'Paid off so far', value: fmt(sum(all, (l) => l.sofar)) }, sum(open, (l) => l.interest) && { name: 'Interest still to come', value: fmt(sum(open, (l) => l.interest)), note: 'An estimate' }]} />{:else}<div><h1 class="title">Money you owe</h1><p class="muted">{done.length ? "You're clear. Nothing left to pay off." : 'Klarna, loans and money you have borrowed'}</p></div>{/if}</section>
<div class="cols fill">
  <section class="card"><h2>What's left</h2>
    {#if open.length}<ul class="rows">{#each open as l (l.id)}<li>{#if editing === l.id}{@render form(l)}{:else}
      <p class="split"><strong>{l.name}</strong><span class="num">{fmt(l.now)}{' '}<span class="muted">of {fmt(l.left)}</span></span></p><Bar part={l.part} label="{Math.floor(l.part * 100)}% paid off" />
      <p class={['small', l.late ? 'bad' : 'muted']}>{l.late ? `${fmt(l.next.amount)} was due ${longDate(l.next.on)} and hasn't been seen.` : l.next ? `${fmt(l.next.amount)} next on ${longDate(l.next.on)}, then ${EVERY[l.every]}.` : ''} {l.clear ? `Clear on ${niceDate(l.clear, true)}, ${plural(l.coming.length, 'payment')} to go.` : 'At this rate the payments never clear it.'}</p>
      <p class="do"><button class="small" aria-label="Add a payment to {l.name}" aria-expanded={paying === l.id} onclick={() => (paying = paying === l.id ? null : l.id)}>Add a payment</button><button class="link small" aria-label="Change {l.name}" onclick={() => (editing = l.id)}>Change</button></p>
      {#if paying === l.id}<form onsubmit={(e) => paid(e, l.id)} novalidate><label>Paid<input name="amount" inputmode="decimal" autocomplete="off" value={pounds(l.next?.amount || l.pay)} style="width:110px" /></label><label>On<input name="on" type="date" max={today()} min={l.from} value={today()} /></label><button>Add</button></form><p class="small muted">Only for ones your banks won't show, like cash. The rest are found by themselves.</p>{/if}
      {#if l.paid.length}<details><summary>{plural(l.paid.length, 'payment')} so far</summary><ul class="rows">{#each l.paid as p (p.id)}<li class="line"><span class="grow">{p.t ? payee(p.t) : 'Added by you'}<span class="sub">{niceDate(p.on)}</span></span><span class="num">{fmt(p.amount)}</span><button class="link small" onclick={() => go('notLoan', { id: l.id, tx: p.id }, 'Taken off')}>Not this</button></li>{/each}</ul></details>{/if}{/if}</li>{/each}</ul>
    {:else}<p class="muted">{done.length ? 'All paid off.' : 'Add something you are paying off, and each payment is ticked off as your bank shows it.'}</p>{/if}
    {#if done.length}<h3>Paid off</h3><ul class="rows">{#each done as l (l.id)}<li class="line"><span class="grow">{l.name}<span class="sub">{l.paid[0] ? `Finished ${niceDate(l.paid[0].on, true)}` : 'Finished'}</span></span><span class="num good">{fmt(l.sofar)}</span><button class="link small" aria-label="Remove {l.name}" onclick={() => go('removeLoan', { id: l.id }, 'Removed')}>Remove</button></li>{/each}</ul>{/if}
  </section>
  <div class="stack"><section class="card"><h2>Add something you owe</h2>{@render form(null)}</section>
    <section class="card"><h2>How it works</h2><p>Payments to that company come off what's left as soon as they're read. Each one still to come is counted in <a href="#spend">Spend</a>, <a href="#plan">Plan</a> and <a href="#forecast">Forecast</a>, so don't add it as a bill too.</p><p class="muted small">Two things with the same company are told apart by the size of the payment. Money between you and friends is on <a href="#people">People</a>.</p></section></div>
  <section class="card"><h2>Coming up</h2>{#if coming.length}<ul class="rows">{#each coming.slice(0, shown) as c, i (c.l.id + c.on + i)}<li class="line"><span class={['small when', c.on < today() && 'bad']}>{longDate(c.on)}</span><span class="grow">{c.l.name}</span><span class="num">{fmt(c.amount)}</span></li>{/each}</ul>{#if coming.length > shown}<button onclick={() => (shown += 24)}>Show more ({coming.length - shown} left)</button>{/if}{:else}<p class="muted">Nothing due.</p>{/if}</section>
  {#if open.length}<Faster loans={open} />{/if}
  {#if coming.length}<section class="card tall all"><h2>To pay, month by month</h2><InOut list={months} only /></section>{/if}
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); } .rows > li:not(.line) { display: grid; gap: 9px; } li p { margin: 0; } .wide { flex: 1 1 200px; } .wide input { width: 100%; } a { color: inherit; } .when { min-width: 84px; color: var(--soft); } .when.bad { color: var(--bad); } .do { display: flex; gap: 10px; align-items: center; } .do button:not(.link) { padding: 4px 11px; } h3 { font-size: 15px; margin: 22px 0 10px; font-weight: 600; }
  @media (min-width: 1130px) and (max-width: 1560px) { .cols > :nth-child(3) { grid-column: 1 / -1; } }
  .all { grid-column: 1 / -1; } @media (min-width: 1561px) { .cols { grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: auto 1fr; } }
</style>
