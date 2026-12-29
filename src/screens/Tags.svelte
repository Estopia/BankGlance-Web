<script>
  import { BG, BGExtra, BGWatch } from '../lib/bg.js';
  import { data, go, make, say, payee, catName, arrive } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, plural, pence, pounds, values, daysBetween } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Bar from '../lib/Bar.svelte';
  import Facts from '../lib/Facts.svelte';
  import Icon from '../lib/Icon.svelte';
  let picked = $state(arrive('tags').key || null), editing = $state(false), left = $state({});
  const tags = $derived((data.S.tags || []).map((t) => ({ ...t, r: BGWatch.tagTotals(data.input, t, data.S.tagged) })).sort((a, b) => ((b.r.list[0]?.date || b.to || '9') < (a.r.list[0]?.date || a.to || '9') ? -1 : 1)));
  const x = $derived(tags.find((t) => t.id === picked) || tags[0]), byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a])));
  const ideas = $derived(x ? BGWatch.tagIdeas(data.input, x, data.S.tagged) : []), ticked = $derived(ideas.filter((t) => !left[t.id]));
  // Every day from the first payment to the last, so quiet days show as gaps. A long one goes by the days that have something.
  const days = $derived.by(() => {
    const d = x?.r.days || [], n = d.length ? daysBetween(d[0].date, d[d.length - 1].date) + 1 : 0, at = Object.fromEntries(d.map((y) => [y.date, y.spent]));
    return n > 45 ? d : Array.from({ length: n }, (_, i) => BG.addDays(d[0].date, i)).map((date) => ({ date, spent: at[date] || 0 }));
  });
  const top = $derived(Math.max(1, ...days.map((d) => d.spent))), trip = $derived(x?.from ? daysBetween(x.from, x.to) + 1 : 0);
  // Something booked months before isn't part of what each day there cost.
  const during = $derived(x?.from ? x.r.days.filter((d) => d.date >= x.from && d.date <= x.to).reduce((n, d) => n + d.spent, 0) : 0);
  const b = $derived(x ? BGExtra.tripBudget(x, x.r) : null);
  // Undefined when what's typed isn't an amount.
  const money = (v) => { if (!v?.trim()) return null; const n = pence(v); return n > 0 ? n : undefined; };
  function read(el) {
    const f = values(el), budget = money(f.budget);
    if (budget === undefined) { say('Check the budget.'); return null; }
    if (budget && !(f.from && f.to)) { say('Add the dates too, so the budget can be shared over the days.'); return null; }
    return { name: f.name, from: f.from || null, to: f.to || null, budget };
  }
  async function add(e) {
    e.preventDefault();
    const el = e.target, f = read(el), r = f && (await make('saveTag', f));
    if (r) { el.reset(); picked = r.id; say('Tag added'); }
  }
  async function save(e) { e.preventDefault(); const f = read(e.target); if (f && (await go('saveTag', { id: x.id, ...f }, 'Saved'))) editing = false; }
</script>

<section class="hero top"><div><h1 class="title">Tags</h1><p class="muted">What a holiday, a birthday or Christmas cost you altogether, across every bank</p></div></section>
<div class="cols fill">
  <div class="stack">
    <section class="card"><h2>New tag</h2>
      <form onsubmit={add} novalidate><label class="wide">Name<input name="name" maxlength="40" autocomplete="off" placeholder="Holiday" /></label><label>From<input name="from" type="date" /></label><label>To<input name="to" type="date" /></label><label>Budget<input name="budget" inputmode="decimal" autocomplete="off" placeholder="Optional" style="width:120px" /></label><button class="primary">Add</button></form>
      <p class="muted small gap">Dates are only for trips and events. With them, BankGlance lists what you bought on those days for you to tick. A budget shows what's left for each day.</p>
    </section>
    {#if tags.length}<section class="card"><h2>Your tags</h2><ul class="tags">{#each tags as t (t.id)}<li><button aria-pressed={t.id === x.id} onclick={() => { picked = t.id; editing = false; left = {}; }}><span class="grow">{t.name}<span class="sub">{plural(t.r.list.length, 'payment')}{t.from ? `, ${niceDate(t.from)} to ${niceDate(t.to, true)}` : ''}</span></span><span class="num">{fmt(t.r.total)}</span></button></li>{/each}</ul></section>{/if}
    {#if x && ideas.length}<section class="card"><h2>Bought between {niceDate(x.from)} and {niceDate(x.to)}</h2><p class="muted small">Untick anything that wasn't part of it. Bills and standing orders aren't listed.</p>
      <ul class="rows">{#each ideas as t (t.id)}<li><label class="check grow"><input type="checkbox" checked={!left[t.id]} onchange={(e) => (left[t.id] = !e.target.checked)} /><Icon t={t} /><span class="grow">{payee(t)}<span class="sub">{niceDate(t.date)}, {catName(BG.categorise(t, data.S.learned))}</span></span></label><span class="num">{fmt(-t.amount)}</span></li>{/each}</ul>
      <button class="primary" disabled={!ticked.length} onclick={() => go('tagTx', { tag: x.id, ids: ticked.map((t) => t.id), on: true }, `${plural(ticked.length, 'payment')} tagged ${x.name}`)}>Tag {plural(ticked.length, 'payment')}</button></section>{/if}
  </div>
  {#if !x}<section class="card"><h2>No tags yet</h2><p>Add one here, or press <strong>Tag</strong> beside any payment in <a href="#transactions">Transactions</a>. To tag lots at once, search for them there first.</p></section>
  {:else}
    <div class="stack">
      <section class="card one"><div class="split"><h2 class="name">{x.name}</h2><span><button class="link small" aria-expanded={editing} onclick={() => (editing = !editing)}>Edit</button><button class="link small" onclick={() => confirm(`Remove the tag "${x.name}"? The payments stay.`) && go('removeTag', { id: x.id }, 'Removed')}>Remove</button></span></div>
        {#if editing}{#key x.id}<form class="edit" onsubmit={save} novalidate><label>Name<input name="name" maxlength="40" value={x.name} /></label><label>From<input name="from" type="date" value={x.from} /></label><label>To<input name="to" type="date" value={x.to} /></label><label>Budget<input name="budget" inputmode="decimal" autocomplete="off" value={x.budget ? pounds(x.budget) : ''} style="width:120px" /></label><button>Save</button></form>{/key}{/if}
        {#if b}<div class="trip"><p class="split"><span class="day">{b.state === 'over' ? (b.left < 0 ? `${fmt(-b.left)} over budget` : `${fmt(b.left)} under budget`) : b.state === 'on' ? (b.leftToday < 0 ? `${fmt(-b.leftToday)} over for today` : `${fmt(b.leftToday)} left today`) : b.left < 0 ? `${fmt(-b.left)} over already` : `${fmt(b.perDay)} a day`}</span><span class="num">{fmt(b.spent)}<span class="muted">{' '}of {fmt(b.budget)}</span></span></p><Bar part={b.part} over={b.left < 0} label="{Math.round(b.part * 100)}% of the budget used" />
          <p class="small muted">{b.state === 'over' ? `The trip's finished. It came to ${fmt(Math.round(b.spent / b.days))} a day with everything counted.` : b.state === 'on' ? `Day ${b.day} of ${b.days}. ${b.left > 0 ? `${fmt(b.left)} left for ${plural(b.togo, 'day')}, about ${fmt(Math.max(0, b.perDay))} each.` : 'Nothing left for the rest of it.'}` : `Starts ${b.starts === 1 ? 'tomorrow' : `in ${plural(b.starts, 'day')}`}. ${b.before ? `${fmt(b.before)} already paid has come off first.` : 'Tag what you book beforehand and it comes off first.'}`}{ideas.length ? ` ${plural(ideas.length, 'payment')} from those days not tagged yet, so not counted.` : ''}</p></div>{/if}
        <Facts items={[{ name: 'Cost you', value: fmt(x.r.total), note: x.r.back ? 'After money back' : plural(x.r.list.length, 'payment') }, x.r.back > 0 && { name: 'Money back', value: fmt(x.r.back), note: `From ${fmt(x.r.out)} spent` }, trip > 1 && { name: 'A day', value: fmt(Math.round(during / trip)), note: `Over ${plural(trip, 'day')}, not counting other dates` }]} />
        {#if days.length > 1}<div class="days" role="img" aria-label="Spent each day, up to {fmt(top)}">{#each days as d (d.date)}<i title="{niceDate(d.date)}: {fmt(d.spent)}" style:height="{Math.max(0, d.spent / top) * 100}%"></i>{/each}</div><p class="split small muted"><span>{niceDate(days[0].date)}</span><span>{niceDate(days[days.length - 1].date)}</span></p>{/if}
        {#if x.r.cats.length}<div class="cats">{#each x.r.cats as c (c.cat)}<div class="cat"><p class="split"><span><Icon cat={c.cat} small />{catName(c.cat)}</span><span class="num">{fmt(c.spent)}</span></p><Bar part={c.spent / x.r.cats[0].spent} /></div>{/each}</div>{/if}
      </section>
    </div>
    <div class="stack">
      <section class="card"><h2>Payments</h2>
        {#if x.r.list.length}<ul class="rows">{#each x.r.list as t (t.id)}<li><Badge bank={byId[t.acc]?.bank} /><Icon t={t} /><span class="grow">{payee(t)}<span class="sub">{niceDate(t.date, t.date.slice(0, 4) !== today().slice(0, 4))}</span></span><span class={['num', t.amount > 0 && 'good']}>{fmt(t.amount, { plus: true })}</span><button class="link small" aria-label="Take {x.name} off {t.desc}" onclick={() => go('tagTx', { tag: x.id, ids: [t.id], on: false }, 'Taken off')}>Remove</button></li>{/each}</ul>
        {:else}<p class="muted">{ideas.length ? 'None yet.' : 'None yet. Press Tag beside a payment in Transactions.'}</p>{/if}
      </section>
    </div>
  {/if}
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.2fr) minmax(0, 1fr); } a { color: inherit; } .gap { margin-top: 12px; } .wide { flex: 1 1 100%; } .wide input { width: 100%; }
  .tags { list-style: none; margin: -6px -8px; padding: 0; } .tags button { display: flex; width: 100%; gap: 14px; align-items: center; text-align: left; border-color: transparent; background: none; padding: 9px 10px; font-weight: 500; } .tags button:hover, .tags [aria-pressed='true'] { background: var(--press); } .tags [aria-pressed='true'] { border-color: var(--line); }
  .name { font-size: 26px; letter-spacing: -0.02em; } .edit { margin-bottom: 18px; } .one :global(dl) { flex: none; margin-left: -22px; } .one :global(dl > :first-child) { border: 0; }
  .trip { border-bottom: 1px solid var(--line); padding-bottom: 18px; margin-bottom: 20px; } .trip p { margin: 0 0 8px; } .trip p:last-child { margin: 8px 0 0; } .day { font-size: 21px; font-weight: 600; letter-spacing: -0.015em; }
  .days { display: flex; align-items: flex-end; gap: 3px; height: 150px; margin: 24px 0 6px; border-bottom: 1px solid var(--line); } .days i { flex: 1 1 0; background: var(--series); border-radius: 4px 4px 0 0; }
  .cats { margin-top: 24px; } .cat + .cat { margin-top: 16px; } .cat p { margin: 0 0 6px; } .check .sub { margin-top: 0; }
  @media (max-width: 1520px) { .cols { grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); } .cols > :nth-child(3) { grid-column: 1 / -1; } } @media (max-width: 900px) { .cols { grid-template-columns: minmax(0, 1fr); } } @media (max-width: 760px) { .one :global(dl) { margin-left: -14px; } }
</style>
