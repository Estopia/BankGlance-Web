<script>
  // When each contract ends, what it costs after, and whether you're still paying for one that has.
  import { BG, BGAhead, BGPlans } from '../lib/bg.js';
  import { data, go, called, arrive } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, pence, pounds, plural, values } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Icon from '../lib/Icon.svelte';
  const S = $derived(data.S), { KINDS } = BGAhead, list = $derived(BGAhead.contractList(data.input, S.contracts)), soon = $derived(list.filter((c) => c.state === 'soon')), still = $derived(list.filter((c) => c.still)), rise = $derived(list.filter((c) => c.after && c.now && c.after > c.now && c.days >= 0));
  const month = (c, k) => Math.round((c[k] || 0) / (c.each === 'year' ? 12 : 1));
  // A yearly bill, brought over from Checks.
  const from = arrive('checks/contracts'), bill = from.yearly ? data.S.yearly?.find((y) => y.id === from.yearly) : null;
  let editing = $state(null);
  const shops = $derived([...new Map(BGPlans.realTx(S.tx, data.transfers, data.accounts).filter((t) => t.amount < 0 && t.date >= BG.addDays(today(), -400)).sort((a, b) => (a.date < b.date ? -1 : 1)).map((t) => [BG.merchant(t.desc), t.desc])).entries()].filter(([k]) => k).sort((a, b) => called(a[1]).localeCompare(called(b[1]))));
  const kindOf = (name) => (/insur/i.test(name) ? 'insurance' : /mobile|phone/i.test(name) ? 'phone' : /broadband|internet|tv/i.test(name) ? 'internet' : /gym/i.test(name) ? 'gym' : 'other');
  async function save(e, c) {
    e.preventDefault(); const el = e.target, f = values(el);
    if (await go('saveContract', { id: c?.id, name: f.name, kind: f.kind, ends: f.ends, now: f.now.trim() ? pence(f.now) : null, after: f.after.trim() ? pence(f.after) : null, each: f.each, notice: parseInt(f.notice, 10) || null, remind: parseInt(f.remind, 10) || 40, key: f.key || null, yearly: c?.yearly || null }, c?.id ? 'Saved' : 'Contract added')) { editing = null; if (!c?.id) el.reset(); }
  }
  const when = (c) => (c.days < 0 ? `Ended ${niceDate(c.ends, true)}` : c.days === 0 ? 'Ends today' : `Ends ${niceDate(c.ends, true)}, in ${plural(c.days, 'day')}`);
</script>

{#snippet form(c)}<form class="grid" onsubmit={(e) => save(e, c)} novalidate><label>Name<input name="name" maxlength="60" autocomplete="off" placeholder="Phone" value={c?.name || ''} /></label><label>What it is<select name="kind" value={c?.kind || 'phone'}>{#each Object.entries(KINDS) as [id, n] (id)}<option value={id}>{n}</option>{/each}</select></label>
  <label>Ends on<input name="ends" type="date" value={c?.ends || ''} /></label><label>Price now<input name="now" inputmode="decimal" autocomplete="off" value={pounds(c?.now)} /></label><label>Price after<input name="after" inputmode="decimal" autocomplete="off" placeholder="If you know it" value={pounds(c?.after)} /></label><label>Paid<select name="each" value={c?.each || 'month'}><option value="month">Every month</option><option value="year">Every year</option></select></label>
  <label>Notice to give, days<input name="notice" type="number" min="0" max="366" value={c?.notice ?? ''} /></label><label>Remind me, days before<input name="remind" type="number" min="1" max="366" value={c?.remind ?? 40} /></label><label>The payment<select name="key" value={c?.key || ''}><option value="">Not linked</option>{#if c?.key && !shops.some(([k]) => k === c.key)}<option value={c.key}>{c.name}</option>{/if}{#each shops as [k, d] (k)}<option value={k}>{called(d)}</option>{/each}</select></label>
  <div class="all"><button class="primary">{c?.id ? 'Save' : 'Add it'}</button>{#if c?.id}<button type="button" class="link small" onclick={() => (editing = null)}>Cancel</button><button type="button" class="link small" onclick={() => go('removeContract', { id: c.id }, 'Removed')}>Remove</button>{/if}</div></form>{/snippet}

<section class="hero top"><div><h1 class="title">Contracts</h1><p class="muted">{list.length ? (still.length ? `Still paying for ${plural(still.length, 'contract')} that ended` : soon.length ? `${plural(soon.length, 'contract')} ending soon` : 'Nothing ending soon') : 'When each one ends, and what it costs after'}</p></div>
  {#if list.length}<Facts items={[{ name: 'Next to end', value: list.find((c) => c.days >= 0) ? niceDate(list.find((c) => c.days >= 0).ends) : 'None', note: list.find((c) => c.days >= 0)?.name }, { name: 'Your contracts cost', value: `${fmt(list.reduce((n, c) => n + (c.days >= 0 ? month(c, 'now') : 0), 0))} a month`, note: 'at the prices now' }, rise.length && { name: 'If you let them roll on', value: `${fmt(rise.reduce((n, c) => n + month(c, 'after') - month(c, 'now'), 0))} more a month`, note: `from ${plural(rise.length, 'price rise')}` }]} />{/if}</section>
<div class="cols">
  <section class="card" id="contracts"><h2>Yours</h2>{#if list.length}<ul class="rows">{#each list as c (c.id)}<li>{#if editing === c.id}{@render form(c)}{:else}<Icon desc={c.last?.desc || c.name} /><span class="grow">{c.name}<span class={['sub', c.state === 'soon' && 'warn']}>{when(c)}</span>
      {#if c.by && c.days >= 0}<span class="sub">{c.toNotice >= 0 ? `Give notice by ${niceDate(c.by, true)}` : `The day to give notice was ${niceDate(c.by, true)}`}</span>{/if}
      {#if c.still}<span class="sub bad">Still paying: {fmt(c.still.amount)} on {niceDate(c.last.date)}{c.still.more > 0 ? `, ${fmt(c.still.more)} more than before it ended` : ''}</span>{/if}
      {#if c.yearly}<span class="sub">Counted once, as a yearly bill on Checks</span>{/if}</span><span class="num">{c.now ? fmt(c.now) : ''}{#if c.after}<span class="sub">then {fmt(c.after)}</span>{/if}</span><button class="link small" aria-label="Change {c.name}" onclick={() => (editing = c.id)}>Change</button>{/if}</li>{/each}</ul>{:else}<p class="muted">None added yet.</p>{/if}</section>
  <div class="stack"><section class="card" id="add"><h2>{bill ? `Add ${called(bill.name)}` : 'Add a contract'}</h2>{@render form(bill && !S.contracts?.some((c) => c.yearly === bill.id) ? { name: called(bill.name), kind: kindOf(bill.name), ends: BGPlans.yearlyNext({ yearly: [bill], tx: S.tx })[0].on, now: bill.amount, each: 'year', key: bill.key, yearly: bill.id } : null)}</section>
    <section class="card" id="notes"><h2>Good to know</h2><p>Phone and broadband companies have to tell you 10 to 40 days before your contract ends, and what they'd charge after. If you signed up since January 2025, your contract also has to say any price rise in pounds and pence.</p><p class="muted">Turn on the Chrome reminder in <a href="#setup">Settings</a>, under Pay and bills. Linking the payment lets it tell you if you're still being charged. BankGlance can't cancel anything for you.</p></section></div>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr)); } .grid { width: 100%; display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr)); align-items: end; } .grid input, .grid select { width: 100%; } .all { grid-column: 1 / -1; } .rows > li { align-items: start; } .sub.warn { color: var(--ink); font-weight: 600; } .sub.bad { color: var(--bad); } a { color: inherit; }
</style>
