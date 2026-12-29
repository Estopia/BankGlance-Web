<script>
  // Birthdays, Christmas, trips and other one-offs over the next year, and what to put aside for them.
  import { BG, BGExtra } from '../lib/bg.js';
  import { data, go, say, called } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, longDate, plural, pence, pounds, values } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import InOut from '../lib/InOut.svelte';
  const S = $derived(data.S), r = $derived(BGExtra.costsAhead(S, data.accounts)), next = $derived(r.list[0]);
  const from = $derived(data.accounts.filter((a) => a.kind === 'savings' || a.kind === 'regular' || a.kind === 'everyday'));
  let editing = $state(null);
  async function save(e, id) {
    e.preventDefault();
    const el = e.target, f = values(el), amount = pence(f.amount);
    if (!f.name.trim() || !(amount > 0)) return say('Add a name and an amount.');
    if (await go('saveCost', { id, name: f.name, amount, date: f.date, yearly: el.elements.yearly.checked }, id ? 'Saved' : `${f.name.trim()} added`)) { editing = null; if (!id) { el.reset(); el.elements.name.focus(); } }
  }
  // A quick start for the ones nearly everyone has.
  const christmas = () => { const y = +today().slice(0, 4); return today() > `${y}-12-25` ? `${y + 1}-12-25` : `${y}-12-25`; };
  function fill(e, name, date) { const f = e.target.closest('section').querySelector('form').elements; f.name.value = name; if (date) f.date.value = date; f.yearly.checked = name !== 'Holiday'; f.amount.focus(); }
</script>

{#snippet form(c)}
  <form onsubmit={(e) => save(e, c?.id)} novalidate><label class="name">What<input name="name" maxlength="60" autocomplete="off" value={c?.name || ''} placeholder="Mum's birthday" /></label><label>About how much<input name="amount" inputmode="decimal" autocomplete="off" value={c ? pounds(c.planned ?? c.amount) : ''} placeholder="0.00" style="width:120px" /></label><label>When<input name="date" type="date" value={c?.on || BG.addDays(today(), 30)} /></label>
    <label class="check"><input name="yearly" type="checkbox" checked={c?.yearly} />Every year</label><button class="primary">{c ? 'Save' : 'Add'}</button>{#if c}<button type="button" class="link small" onclick={() => (editing = null)}>Cancel</button><button type="button" class="link small" onclick={() => go('removeCost', { id: c.id }, 'Removed')}>Remove</button>{/if}</form>
{/snippet}
{#snippet row(c)}<li>{#if editing === c.id}{@render form(c)}{:else}<span class="grow">{c.bill ? called(c.name) : c.name}<span class="sub">{c.on.slice(0, 4) === today().slice(0, 4) ? longDate(c.on) : niceDate(c.on, true)}{c.days != null ? `, ${c.days === 0 ? 'today' : c.days === 1 ? 'tomorrow' : `in ${c.days} days`}` : ''}{c.bill ? '. Yearly bill' : c.yearly ? '. Every year' : ''}{c.gifts && c.spent ? `. ${fmt(c.spent)} of gifts already bought` : ''}</span></span><span class="num">{fmt(c.amount)}{#if c.covered}<span class="sub good">Covered</span>{/if}</span>{#if c.gifts}<a class="small" href="#costs/gifts">Gifts</a>{/if}{#if !c.bill && !c.own}<button class="link small" aria-label="Change {c.name}" onclick={() => (editing = c.id)}>Change</button>{/if}{/if}</li>{/snippet}

<section class="hero top">{#if r.list.length}<div><h1>To put aside each month</h1><p class="big">{fmt(r.perMonth)}</p></div>
  <Facts items={[{ name: 'Over the next year', value: fmt(r.total), note: plural(r.list.length, 'cost') }, { name: 'Next', value: next.bill ? called(next.name) : next.name, note: `${fmt(next.amount)} on ${longDate(next.on)}` }, r.acc && { name: 'Already put by', value: fmt(r.have), note: r.pot ? `${r.pot.name} pot` : r.acc.name }]} />{:else}<div><h1 class="title">Big costs ahead</h1><p class="muted">Birthdays, Christmas, trips and other one-offs</p></div>{/if}</section>
<div class="cols fill">
  <section class="card"><h2>The next year</h2>{#if r.list.length}<ul class="rows">{#each r.list as c (c.id)}{@render row(c)}{/each}</ul>{:else}<p class="muted">Nothing added yet. Yearly bills you've saved in Checks show here too.</p>{/if}
    {#if r.later.length}<h3>After that</h3><ul class="rows">{#each r.later as c (c.id)}{@render row(c)}{/each}</ul>{/if}{#if r.past.length}<h3>Gone</h3><ul class="rows">{#each r.past as c (c.id)}{@render row(c)}{/each}</ul>{/if}</section>
  <div class="stack"><section class="card"><h2>Add a big cost</h2>{@render form(null)}<p class="quick">{#if !(S.costs || []).some((c) => /christmas/i.test(c.name))}<button class="link small" onclick={(e) => fill(e, 'Christmas', christmas())}>Christmas</button>{/if}<button class="link small" onclick={(e) => fill(e, 'Birthday')}>A birthday</button><button class="link small" onclick={(e) => fill(e, 'Holiday')}>A holiday</button></p></section>
    <section class="card"><h2>Where you keep the money</h2><label>Account or pot<select value={S.costsFrom || ''} onchange={(e) => go('setCostsFrom', { from: e.target.value }, 'Saved')}><option value="">I haven't started</option>{#each S.pots || [] as p (p.id)}<option value="pot:{p.id}">{p.name} pot</option>{/each}{#each from as a (a.id)}<option value="acc:{a.id}">{a.name} ({a.bank})</option>{/each}</select></label>
      {#if r.list.length}<p class="why">{r.perMonth ? `${fmt(r.perMonth)} a month, starting this month, covers every one on time.${r.tight ? ` ${called(r.tight.name)} is what sets the amount.` : ''}` : 'What you have put by already covers all of them.'}</p>{/if}<p class="muted small">Nothing is moved for you. Add it to the payday checklist on <a href="#plan">Plan</a> if you want reminding.</p></section></div>
  <section class="card tall all"><h2>Month by month</h2>{#if r.total}<InOut list={r.months.map((m) => ({ month: m.month, in: m.amount, out: 0 }))} only />{:else}<p class="muted">Shows when in the year the money goes.</p>{/if}</section>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: auto 1fr; } .all { grid-column: 1 / -1; } .name { flex: 1 1 180px; } .name input { width: 100%; } a { color: inherit; } .quick { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 12px; } .why { margin-top: 14px; } h3 { font-size: 15px; margin: 22px 0 10px; font-weight: 600; } .sub.good { color: var(--good); }
  @media (max-width: 1060px) { .cols { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; } }
</style>
