<script>
  // Passports, licences, cards and anything else that runs out. Never the number.
  import { BGPlus } from '../lib/bg.js';
  import { data, go, say } from '../lib/store.svelte.js';
  import { fmt, niceDate, pence, pounds, plural, values } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  const { DOCS } = BGPlus, S = $derived(data.S), list = $derived(BGPlus.docDates(S.docs)), soon = $derived(list.filter((d) => d.state !== 'fine')), next = $derived(list.find((d) => d.days >= 0)), costs = $derived(list.filter((d) => d.days >= 0 && d.days <= 365 && d.renew));
  let editing = $state(null), kind = $state('passport');
  const when = (d) => (d.days < 0 ? `Ran out ${niceDate(d.ends, true)}` : d.days === 0 ? 'Runs out today' : `Runs out ${niceDate(d.ends, true)}, in ${d.days > 730 ? `${Math.floor(d.days / 365.25)} years` : d.days > 90 ? plural(Math.floor(d.days / 30.44), 'month') : plural(d.days, 'day')}`);
  // Changing the kind fills in what's usual for it.
  function usual(e) { const f = e.target.form.elements, k = DOCS[kind]; f.name.value = kind === 'other' ? '' : k.name; f.remind.value = k.remind; f.renew.value = pounds(k.cost); }
  async function save(e, d) {
    e.preventDefault(); const el = e.target, f = values(el), renew = f.renew.trim() ? pence(f.renew) : null; if (f.renew.trim() && !(renew > 0)) return say('Check the cost.');
    if (await go('saveDoc', { id: d?.id, kind: d?.kind || kind, name: f.name, ends: f.ends, remind: parseInt(f.remind, 10) || 30, renew, budget: !!f.budget }, d ? 'Saved' : 'Added')) { editing = null; if (!d) el.elements.ends.value = ''; }
  }
</script>

{#snippet form(d)}<form onsubmit={(e) => save(e, d)} novalidate>{#if !d}<label>What it is<select name="kind" bind:value={kind} onchange={usual}>{#each Object.entries(DOCS) as [id, k] (id)}<option value={id}>{k.name}</option>{/each}</select></label>{/if}<label class="wide">Name<input name="name" maxlength="60" autocomplete="off" value={d?.name || DOCS.passport.name} /></label><label>Runs out<input name="ends" type="date" value={d?.ends || ''} /></label><label>Remind me, days before<input name="remind" type="number" min="1" max="730" value={d?.remind ?? DOCS.passport.remind} style="width:110px" /></label><label>About what it costs to renew<input name="renew" inputmode="decimal" autocomplete="off" placeholder="0.00" value={pounds(d ? d.renew : DOCS.passport.cost)} style="width:120px" /></label>
  <label class="check full"><input type="checkbox" name="budget" checked={!!d?.cost} />Put that in Big costs</label><button class="primary">{d ? 'Save' : 'Add it'}</button>{#if d}<button type="button" class="link small" onclick={() => (editing = null)}>Cancel</button><button type="button" class="link small" onclick={() => { editing = null; go('removeDoc', { id: d.id }, 'Removed'); }}>Remove</button>{/if}</form>{/snippet}

<section class="hero top"><div><h1 class="title">Important dates</h1><p class="muted">{soon.length ? `${plural(soon.length, 'thing')} to sort out` : list.length ? 'Nothing running out soon' : 'Know before your passport, licence or cards run out'}</p></div>{#if list.length}<Facts items={[next && { name: 'Next', value: niceDate(next.ends, true), note: next.name }, costs.length && { name: 'To renew in the next year', value: fmt(costs.reduce((n, d) => n + d.renew, 0)), note: plural(costs.length, 'thing') }]} />{/if}</section>
<div class="cols">
  <section class="card" id="dates"><h2>Yours</h2>{#if list.length}<ul class="rows">{#each list as d (d.id)}<li>{#if editing === d.id}{@render form(d)}{:else}<span class="grow">{d.name}<span class={['sub', d.state !== 'fine' && 'warn']}>{when(d)}</span></span>{#if d.renew}<span class="num">{fmt(d.renew)}<span class="sub">{d.cost ? 'in Big costs' : 'to renew'}</span></span>{/if}<button class="link small" aria-label="Change {d.name}" onclick={() => (editing = d.id)}>Change</button>{/if}</li>{/each}</ul>{:else}<p class="muted">Nothing here yet.</p>{/if}
    {#if list.length && !S.alerts?.doc}<p class="small gap"><button class="link small" onclick={() => go('setAlerts', { kind: 'doc', on: true }, 'Turned on')}>Send me a Chrome notification too</button></p>{/if}</section>
  <section class="card" id="add"><h2>Add one</h2>{@render form(null)}<p class="small gap"><strong>Never type the number.</strong> The name and the date are all it needs.</p><p class="small muted">The costs filled in are for renewing online in the UK, from GOV.UK on 29 December 2026: an adult passport, and the photocard on a licence. Some countries want months left on a passport, which is why its reminder is early.</p></section>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); align-items: start; } @media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } } .wide { flex: 1 1 170px; } .wide input { width: 100%; } .full { flex-basis: 100%; } .gap { margin-top: 14px; } .warn { color: var(--bad); }
</style>
