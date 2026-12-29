<script>
  // Bank switch bonuses, and what's left to do for each.
  import { BGEarn } from '../lib/bg.js';
  import { data, go, say } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, longDate, plural, pence, pounds, values } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Bar from '../lib/Bar.svelte';
  import Facts from '../lib/Facts.svelte';
  let editing = $state(null);
  const list = $derived(BGEarn.offerList(data.input, data.S.offers)), open = $derived(list.filter((f) => f.state !== 'paid')), paid = $derived(list.filter((f) => f.state === 'paid')), sum = (l) => l.reduce((n, f) => n + f.bonus, 0);
  const TEXT = { payIn: 'Pay in', debits: 'Direct debits moved' }, next = $derived(list.find((f) => f.state === 'open')), accs = $derived(data.accounts.filter((a) => a.kind === 'everyday'));
  const says = (f) => (f.state === 'waiting' ? 'All done. Waiting for the bonus.' : f.state === 'missed' ? `The last day was ${niceDate(f.by, true)}` : f.days ? `${plural(f.days, 'day')} left, until ${longDate(f.by)}` : 'Today is the last day');
  async function save(e, id) {
    e.preventDefault(); const el = e.target, f = values(el), bonus = pence(f.bonus), payIn = f.payIn.trim() ? pence(f.payIn) : null;
    if (!(bonus > 0)) return say('Type the bonus as an amount, like 175.');
    if (f.payIn.trim() && !(payIn > 0)) return say('Type what to pay in as an amount, like 1500.');
    if (await go('saveOffer', { id, bank: f.bank, bonus, by: f.by, from: f.from, payIn, debits: +f.debits || null, other: f.other, acc: f.acc }, 'Saved')) { editing = null; if (!id) el.reset(); }
  }
</script>

{#snippet form(f)}
  <form onsubmit={(e) => save(e, f?.id)} novalidate>
    <label>Bank<input name="bank" maxlength="60" autocomplete="off" value={f?.bank || ''} /></label><label>Bonus<input name="bonus" inputmode="decimal" autocomplete="off" placeholder="175" value={pounds(f?.bonus)} style="width:100px" /></label>
    <label>Started<input name="from" type="date" value={f?.from || today()} /></label><label>Do it all by<input name="by" type="date" value={f?.by || ''} /></label>
    <label>Pay in<input name="payIn" inputmode="decimal" autocomplete="off" placeholder="None" value={pounds(f?.payIn)} style="width:110px" /></label><label>Direct debits<input name="debits" inputmode="numeric" autocomplete="off" placeholder="None" value={f?.debits || ''} style="width:100px" /></label>
    <label class="wide">Anything else to do<input name="other" maxlength="120" autocomplete="off" placeholder="Log in to the app" value={f?.other || ''} /></label><label>New account<select name="acc" value={f?.acc || ''}><option value="">Not read yet</option>{#each accs as a (a.id)}<option value={a.id}>{a.name}, {a.bank}</option>{/each}</select></label>
    <button class="primary">{f ? 'Save' : 'Add'}</button>{#if f}<button type="button" class="link small" onclick={() => (editing = null)}>Cancel</button>{/if}
  </form>
{/snippet}

<section class="hero top"><div><h1 class="title">Switch offers</h1><p class="muted">{next ? `${next.bank}: ${says(next)}` : 'Bonuses for moving your current account'}</p></div>
  <Facts items={[{ name: 'Still to come', value: fmt(sum(open.filter((f) => f.state !== 'missed'))) }, { name: 'Bonuses paid', value: fmt(sum(paid)), note: plural(paid.length, 'offer') }]} /></section>
<div class="cols">
  <section class="card" id="open"><h2>Your offers</h2>
    {#if open.length}{#each open as f (f.id)}<article>{#if editing === f.id}{@render form(f)}{:else}
      <div class="head"><Badge bank={f.a?.bank || f.bank} /><span class="grow"><strong>{f.bank}</strong><span class={['sub', f.state === 'missed' || (f.state === 'open' && f.days <= 7) ? 'soon' : '']}>{says(f)}</span></span><strong class="num">{fmt(f.bonus)}</strong></div>
      {#each f.steps as x (x.id)}<div class="step"><label class="check"><input type="checkbox" checked={x.done} disabled={x.seen} onchange={(e) => go('tickOffer', { id: f.id, step: x.id, on: e.target.checked }, 'Saved')} /><span class="grow">{x.name || TEXT[x.id]}{#if x.need}<span class="sub">{x.id === 'payIn' ? `${fmt(x.have)} of ${fmt(x.need)}` : `${x.have} of ${x.need} seen`}{x.done && !x.seen ? ', ticked by you' : ''}</span>{/if}</span></label>{#if x.need}<Bar part={x.done ? 1 : x.have / x.need} />{/if}</div>{:else}<p class="muted small">Nothing to do but wait.</p>{/each}
      {#if !f.a}<p class="small muted">Once the new account has been read, press Change and pick it. Then payments tick these off.</p>{/if}
      <p class="do"><button onclick={() => go('tickOffer', { id: f.id, step: 'bonus', on: true }, 'Bonus paid')}>Bonus arrived</button><button class="link small" aria-label="Change the {f.bank} offer" onclick={() => (editing = f.id)}>Change</button><button class="link small" aria-label="Remove the {f.bank} offer" onclick={() => go('removeOffer', { id: f.id }, 'Removed')}>Remove</button></p>{/if}</article>{/each}
    {:else}<p class="muted">None being tracked. Add one when you start a switch.</p>{/if}</section>
  <div class="stack">
    <section class="card" id="add"><h2>Add an offer</h2>{#key data.S.offers?.length}{@render form(null)}{/key}</section>
    <section class="card" id="how"><h2>How it works</h2><p>Copy the terms from the bank's offer page. Money in and direct debits are ticked off from the new account's payments, and the bonus when that exact amount arrives.</p><p class="muted">Banks count things in their own way, and some wording hides whether a payment is a direct debit. Tick anything it misses, and go by the bank's terms. BankGlance never goes online, so it can't look up offers.</p></section>
    {#if paid.length}<section class="card" id="paid"><h2>Bonuses paid</h2><ul class="rows">{#each paid as f (f.id)}<li><Badge bank={f.a?.bank || f.bank} /><span class="grow">{f.bank}<span class="sub">{f.got ? niceDate(f.got.date, true) : 'Ticked by you'}</span></span><span class="num good">{fmt(f.bonus)}</span>{#if !f.got}<button class="link small" aria-label="{f.bank} bonus not paid yet" onclick={() => go('tickOffer', { id: f.id, step: 'bonus', on: false }, 'Back to waiting')}>Not yet</button>{/if}<button class="link small" aria-label="Remove the {f.bank} offer" onclick={() => go('removeOffer', { id: f.id }, 'Removed')}>Remove</button></li>{/each}</ul></section>{/if}
  </div>
</div>

<style> .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr)); align-items: start; } article { display: grid; gap: 14px; } article + article { border-top: 1px solid var(--line); margin-top: 20px; padding-top: 20px; } .head { display: flex; gap: 12px; align-items: center; } .head .num { font-size: 21px; } strong { font-weight: 600; } .soon { color: var(--bad); } .step { display: grid; gap: 7px; } .check .sub { margin: 0; } .do { display: flex; gap: 12px; align-items: center; margin: 0; } article > p { margin: 0; } .wide { flex: 1 1 220px; } .wide input { width: 100%; } </style>
