<script>
  // What you've billed, and whether it's been paid.
  import { BG, BGPlans } from '../lib/bg.js';
  import { data, go, say, payee, called, visit } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, longDate, plural, pence, pounds, values, daysBetween } from '../lib/format.js';
  import InOut from '../lib/InOut.svelte';
  import Facts from '../lib/Facts.svelte';
  import Icon from '../lib/Icon.svelte';
  const S = $derived(data.S), real = $derived(BGPlans.realTx(S.tx, data.transfers, data.accounts)), all = $derived(BGPlans.invoiceList(S.invoices, real, S.names));
  const RANK = { maybe: 0, late: 1, waiting: 2 }, open = $derived(all.filter((i) => i.state !== 'paid').sort((a, b) => RANK[a.state] - RANK[b.state] || (a.due < b.due ? -1 : 1))), paid = $derived(all.filter((i) => i.state === 'paid').sort((a, b) => (a.on < b.on ? 1 : -1)));
  const late = $derived(open.filter((i) => i.days < 0)), sum = (l) => l.reduce((n, i) => n + i.amount, 0), year = BGPlans.taxYear(today()), thisYear = $derived(paid.filter((i) => BGPlans.taxYear(i.on) === year));
  const waits = $derived(paid.map((i) => i.took).sort((a, b) => a - b)), usual = $derived(waits.length > 1 ? waits[waits.length >> 1] : null);
  const people = $derived([...new Set([...(S.invoices || []).map((i) => i.who), ...data.plan.income.map((x) => called(x.name))])]);
  // The next number and the same number of days to pay as last time.
  const last = $derived((S.invoices || []).at(-1)), number = $derived(last?.number ? last.number.replace(/\d+(?!.*\d)/, (n) => String(+n + 1).padStart(n.length, '0')) : ''), terms = $derived(last ? Math.max(0, daysBetween(last.sent, last.due)) : 14);
  const months = $derived(Array.from({ length: 6 }, (_, k) => BGPlans.shiftMonth(today().slice(0, 7), k - 5)).map((month) => ({ month, in: sum(paid.filter((i) => i.on.startsWith(month))), out: 0 })));
  let editing = $state(null), marking = $state(null), shown = $state(12);
  async function save(e, id) {
    e.preventDefault();
    const el = e.target, f = values(el), amount = pence(f.amount);
    if (!f.who.trim() || !(amount > 0)) return say('Add who it is for and the amount.');
    if (await go('saveInvoice', { id, who: f.who, number: f.number, amount, sent: f.sent, due: f.due }, id ? 'Saved' : 'Invoice added')) editing = null;
  }
  const answer = async (args, said) => { if (await go('answerInvoice', args, said)) marking = null; };
  const near = (i) => real.filter((t) => t.amount > 0 && t.date >= i.sent).sort((a, b) => Math.abs(a.amount - i.amount) - Math.abs(b.amount - i.amount) || (a.date < b.date ? 1 : -1)).slice(0, 5);
  const when = (i) => (i.days < 0 ? `${plural(-i.days, 'day')} late` : i.days === 0 ? 'Due today' : i.days === 1 ? 'Due tomorrow' : `Due in ${i.days} days`);
</script>

{#snippet form(i)}
  <form onsubmit={(e) => save(e, i?.id)} novalidate>
    <label class="who">Who it's for<input name="who" list="payers" maxlength="80" autocomplete="off" value={i?.who || ''} /></label><label>Amount<input name="amount" inputmode="decimal" autocomplete="off" value={i ? pounds(i.amount) : ''} placeholder="0.00" style="width:110px" /></label><label>Number<input name="number" maxlength="30" autocomplete="off" value={i ? i.number || '' : number} placeholder="1" style="width:110px" /></label>
    <label>Sent<input name="sent" type="date" value={i?.sent || today()} onchange={(e) => { const f = e.target.form; if (e.target.value && !i) f.elements.due.value = BG.addDays(e.target.value, terms); }} /></label><label>Due<input name="due" type="date" value={i?.due || BG.addDays(today(), terms)} /></label>
    <button class="primary">{i ? 'Save' : 'Add'}</button>{#if i}<button type="button" class="link small" onclick={() => (editing = null)}>Cancel</button><button type="button" class="link small" onclick={() => go('removeInvoice', { id: i.id }, 'Removed')}>Remove</button>{/if}
  </form>
{/snippet}
{#snippet title(i)}{i.who}{#if i.number}{' '}<span class="muted">{i.number}</span>{/if}{/snippet}

<datalist id="payers">{#each people as p (p)}<option value={p}></option>{/each}</datalist>
<section class="hero top">{#if all.length}<div><h1>Waiting to be paid</h1><p class="big">{fmt(sum(open))}</p></div>
  <Facts items={[{ name: 'Late', value: fmt(sum(late)), note: plural(late.length, 'invoice') }, { name: 'Paid this tax year', value: fmt(sum(thisYear)), note: `${plural(thisYear.length, 'invoice')} since 6 April` }, usual != null && { name: 'Usually paid', value: usual ? `In ${plural(usual, 'day')}` : 'Same day', note: `Going by ${plural(waits.length, 'invoice')}` }]} />{:else}<div><h1 class="title">Invoices</h1><p class="muted">What you've billed, and who still has to pay</p></div>{/if}</section>
<div class="cols fill">
  <section class="card"><h2>Still to come</h2>
    {#if open.length}<ul class="rows">{#each open as i (i.id)}<li>{#if editing === i.id}{@render form(i)}{:else}
      <div class="one"><span class="grow">{@render title(i)}<span class="sub">Sent {niceDate(i.sent)}, due {longDate(i.due)}</span></span><span class="num">{fmt(i.amount)}<span class={['sub', i.days < 0 && 'late']}>{when(i)}</span></span></div>
      {#if i.maybe}<div class="ask"><p>Is this it? {payee(i.maybe)} paid you {fmt(i.maybe.amount)} on {niceDate(i.maybe.date)}.</p><button onclick={() => answer({ id: i.id, got: i.maybe.id }, 'Marked as paid')}>Yes</button><button class="link small" onclick={() => answer({ id: i.id, no: i.maybe.id }, "Won't ask about that one again")}>No</button></div>{/if}
      <p class="do"><button class="small" aria-expanded={marking === i.id} aria-label="Mark {i.who} {i.number || ''} as paid" onclick={() => (marking = marking === i.id ? null : i.id)}>Mark as paid</button><button class="link small" aria-label="Change {i.who} {i.number || ''}" onclick={() => (i.lines ? visit('invoices/make', { id: i.id }) : (editing = i.id))}>{i.lines ? 'Open' : 'Change'}</button></p>
      {#if marking === i.id}{const list = $derived(near(i))}<div class="match"><p>{list.length ? 'Which payment was it?' : 'Nothing has come in since you sent it.'}</p>{#each list as t (t.id)}<button class="pay" onclick={() => answer({ id: i.id, got: t.id }, 'Marked as paid')}><Icon t={t} /><span class="grow">{payee(t)}<span class="sub">{niceDate(t.date)}</span></span><span class="num">{fmt(t.amount)}</span></button>{/each}<button class="link small" onclick={() => answer({ id: i.id, on: today() }, 'Marked as paid')}>It was paid another way</button></div>{/if}{/if}</li>{/each}</ul>
    {:else}<p class="muted">{all.length ? 'Everything has been paid.' : 'Add an invoice and it shows here until the money arrives.'}</p>{/if}
  </section>
  <div class="stack">
    <section class="card"><h2>Add an invoice</h2>{#key S.invoices?.length}{@render form(null)}{/key}<p class="small muted">Not written it yet? <a href="#invoices/make">Make one here</a> and save it as a PDF.</p></section>
    <section class="card"><h2>How it works</h2><p>Use the name your bank shows, or your own name for them. When a payment of the right amount comes in from them, the invoice is ticked off by itself. One payment for several invoices works too.</p><p class="muted small">Invoices that aren't late count as money coming in on <a href="#forecast">Forecast</a> and <a href="#plan">Plan</a>, on the day they're due. Late ones are left out until they're paid.</p></section>
  </div>
  <div class="stack"><section class="card"><h2>Paid</h2>{#if paid.length}<ul class="rows">{#each paid.slice(0, shown) as i (i.id)}<li><span class="grow">{@render title(i)}<span class="sub">{niceDate(i.on, true)}{i.took ? `, ${plural(i.took, 'day')} after you sent it` : ''}</span></span><span class="num good">{fmt(i.amount)}</span><button class="link small" aria-label="{i.who} {i.number || ''} is not paid" onclick={() => go('answerInvoice', { id: i.id, no: i.t?.id }, 'Back to waiting')}>Not paid</button>{#if i.lines}<button class="link small" aria-label="Open {i.who} {i.number || ''}" onclick={() => visit('invoices/make', { id: i.id })}>Open</button>{/if}<button class="link small" aria-label="Remove {i.who} {i.number || ''}" onclick={() => go('removeInvoice', { id: i.id }, 'Removed')}>Remove</button></li>{/each}</ul>{#if paid.length > shown}<button onclick={() => (shown += 40)}>Show more ({paid.length - shown} left)</button>{/if}{:else}<p class="muted">Paid invoices move here.</p>{/if}</section>
  {#if months.some((m) => m.in)}<section class="card tall"><h2>Paid, month by month</h2><InOut list={months} only /></section>{/if}</div>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); } .cols > .card > .rows > li:has(.one, form) { display: grid; gap: 10px; } .one { display: flex; gap: 12px; align-items: center; } .late { color: var(--bad); } a { color: inherit; } .who { flex: 1 1 170px; } .who input { width: 100%; }
  .do, .ask { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin: 0; } .ask { background: var(--note); border-radius: calc(var(--round) * 10px); padding: 10px 14px; } .ask p { margin: 0; flex: 1 1 220px; } .do button.small:not(.link) { padding: 4px 11px; font-size: 13px; } .match { display: grid; gap: 6px; justify-items: start; } .match p { margin: 0; } .pay { display: flex; gap: 12px; width: 100%; text-align: left; align-items: center; }
  @media (min-width: 1130px) and (max-width: 1560px) { .cols > :last-child { grid-column: 1 / -1; } }
</style>
