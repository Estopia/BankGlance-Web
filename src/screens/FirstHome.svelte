<script>
  // Saving for a first home: the deposit, everything else it costs, and what a Lifetime ISA adds.
  import { BGAhead, BGMore } from '../lib/bg.js';
  import { data, go } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, monthName, pence, pounds, plural } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Bar from '../lib/Bar.svelte';
  const S = $derived(data.S), h = $derived(S.firstHome), r = $derived(h && BGAhead.home(data.input, h)), { LISA, takeOut, toGet } = BGAhead;
  const pots = $derived(data.accounts.filter((a) => ['savings', 'regular', 'bonds', 'investments'].includes(a.kind))), isa = (a) => BGMore.isaType(a) === 'lifetime';
  const USUAL = ['Solicitor or conveyancer', 'Survey', 'Mortgage fees', 'Tax on the purchase', 'Moving', 'Furniture'];
  let costs = $state((data.S.firstHome?.costs || USUAL.map((name) => ({ name, amount: null }))).map((c) => ({ name: c.name, amount: pounds(c.amount) }))), way = $state('take'), typed = $state('');
  const tried = $derived(typed.trim() ? pence(typed) : null), out = $derived(tried > 0 ? (way === 'take' ? { take: tried, ...takeOut(tried) } : { take: toGet(tried), ...takeOut(toGet(tried)) }) : null);
  async function save(e) {
    e.preventDefault(); const f = new FormData(e.target), v = (k) => f.get(k)?.toString().trim() || '', p = (k) => (v(k) ? pence(v(k)) : null);
    await go('setFirstHome', { price: p('price'), deposit: p('deposit'), by: v('by') || null, accs: f.getAll('accs'), monthly: p('monthly'), born: v('born') || null, opened: v('opened') || null, lisa: !!f.get('lisa'), costs: $state.snapshot(costs).filter((c) => c.name.trim()).map((c) => ({ name: c.name, amount: c.amount.trim() ? pence(c.amount) : null })) }, 'Worked out');
  }
  const eg = (n) => fmt(n * 100, { dp: 0 });
  const RULE = {
    price: (c) => [c.ok == null ? 'Add the price to check it' : c.ok ? 'The home is within the limit' : 'The home costs too much for it', `Up to ${fmt(LISA.price, { dp: 0 })}. Above that you'd pay the charge to take it out.`],
    age: (c) => [c.ok == null ? 'Add your date of birth to check your age' : c.ok ? (r.mine.length ? 'You already have one' : "You're the right age to open one") : "You're not the right age to open one", 'You can open one from 18 until the day before you turn 40, and pay in until you turn 50.'],
    wait: (c) => [c.ok == null ? 'Add your first payment to check the wait' : c.ok ? "You'll be past the 12-month wait" : 'That date is too soon', c.ready ? `You can use it from ${niceDate(c.ready, true)}.` : 'You can use it 12 months after the first payment goes in, even a small one.'],
  };
</script>

{#if r}<section class="hero top"><div><h1>{r.left ? 'Still to save' : "You're there, going by what you typed"}</h1><p class="big">{fmt(r.left, { dp: 0 })}</p></div>
  <Facts items={[{ name: 'Saved so far', value: fmt(r.have, { dp: 0 }), note: `${Math.floor(r.part * 100)}% of ${fmt(r.need, { dp: 0 })}` }, r.left > 0 && r.each != null && { name: 'Put aside each month', value: fmt(r.each), note: r.bonus ? `with about ${fmt(r.bonus, { dp: 0 })} of bonus` : `for ${plural(r.months, 'month')}` , strong: true }, r.percent != null && { name: 'Deposit', value: `${+r.percent.toFixed(1)}%`, note: `of ${fmt(h.price, { dp: 0 })}` }, r.when && { name: `At ${fmt(h.monthly, { dp: 0 })} a month`, value: monthName(r.when), note: h.by && r.at ? (r.at.total >= r.need ? 'in time' : `${fmt(r.need - r.at.total, { dp: 0 })} short on ${niceDate(h.by)}`) : 'is when you get there' }]} /></section>
{:else}<section class="hero top"><div><h1 class="title">First home</h1><p class="muted">What to put aside each month, and what a Lifetime ISA would add</p></div></section>{/if}
<form class="cols fill" onsubmit={save} novalidate>
  <section class="card" id="plan"><h2>The plan</h2><div class="grid">
    <label>Price of the home<input name="price" inputmode="decimal" autocomplete="off" placeholder="180000" value={pounds(h?.price)} /></label><label>Deposit you want<input name="deposit" inputmode="decimal" autocomplete="off" placeholder="18000" value={pounds(h?.deposit)} /></label>
    <label>When you'd like to buy<input name="by" type="date" value={h?.by || ''} /></label><label>What you put aside a month (optional)<input name="monthly" inputmode="decimal" autocomplete="off" value={pounds(h?.monthly)} /></label></div>
    <fieldset><legend>Accounts you're saving in</legend>{#each pots as a (a.id)}<label class="check"><input type="checkbox" name="accs" value={a.id} checked={!!h?.accs.includes(a.id)} />{a.name}{a.bank ? ` (${a.bank})` : ''}<span class="num">{fmt(a.balance || 0)}</span></label>{:else}<p class="muted small">No savings accounts read yet.</p>{/each}</fieldset>
    {#if r}<div class="bar"><Bar part={r.part} label="{Math.floor(r.part * 100)}% saved" /></div>{/if}
    {#if r?.late}<p class="small bad">That date has passed. Pick a new one to see what to put aside.</p>{:else if r && !h.by}<p class="small muted">Add a date and it works out what to put aside each month.</p>{/if}
    <div class="gap"><button class="primary">Work it out</button>{#if h}<button type="button" class="link small" onclick={() => go('clearFirstHome', {}, 'Cleared')}>Clear</button>{/if}</div></section>
  <section class="card" id="costs"><h2 class="split"><span>What else it costs</span><span class="muted small">{r ? fmt(r.costs, { dp: 0 }) : ''}</span></h2>
    <ul class="list">{#each costs as c, i (i)}<li><input aria-label="Name" maxlength="40" autocomplete="off" bind:value={c.name} /><input aria-label="Amount for {c.name || 'this'}" class="money" inputmode="decimal" autocomplete="off" placeholder="0.00" bind:value={c.amount} /><button type="button" class="link small" aria-label="Remove {c.name || 'this'}" onclick={() => costs.splice(i, 1)}>Remove</button></li>{/each}</ul>
    <button type="button" onclick={() => costs.push({ name: '', amount: '' })}>Add a cost</button>
    <p class="small muted gap">Added to the deposit once you press Work it out. The tax depends on where in the UK you buy: <a href="https://www.gov.uk/stamp-duty-land-tax" target="_blank" rel="noopener noreferrer">England and Northern Ireland</a>, <a href="https://revenue.scot/taxes/land-buildings-transaction-tax" target="_blank" rel="noopener noreferrer">Scotland</a> or <a href="https://www.gov.wales/land-transaction-tax-guide" target="_blank" rel="noopener noreferrer">Wales</a>. This doesn't say what you could borrow.</p></section>
  <section class="card" id="lisa"><h2>Lifetime ISA</h2><p>You get 25% on top of what you pay in, on up to {fmt(LISA.most, { dp: 0 })} each tax year. That's up to {fmt(LISA.most * LISA.bonus, { dp: 0 })} a year.</p>
    <div class="grid"><label>Your date of birth<input name="born" type="date" value={h?.born || ''} /></label><label>First payment into it<input name="opened" type="date" value={h?.opened || ''} /></label></div>
    {#if !pots.some(isa)}<label class="check"><input type="checkbox" name="lisa" checked={!!h?.lisa} />Work it out as if I had one</label>{/if}
    {#if r}<ul class="rows rules">{#each r.checks as c (c.id)}{@const [a, b] = RULE[c.id](c)}<li><b class={c.ok == null ? 'muted' : c.ok ? 'good' : 'bad'} aria-hidden="true">{c.ok == null ? '?' : c.ok ? '✓' : '✕'}</b><span class="grow">{a}<span class="sub">{b}</span></span></li>{/each}</ul>
      {#if r.mine.length}<p class="small">{r.partial ? 'At least ' : ''}{fmt(r.used)} paid in this tax year, so {fmt(r.spare)} more can get the bonus.</p>{/if}{/if}
    <h3>If you took money out for something else</h3><div class="grid"><label>I'd<select bind:value={way}><option value="take">take out</option><option value="get">need to be left with</option></select></label><label>Amount<input inputmode="decimal" autocomplete="off" placeholder="1000" bind:value={typed} name="out" /></label></div>
    {#if out}<p class="came" id="out">Take out {fmt(out.take)} and {fmt(out.charge)} is charged, which leaves you <strong>{fmt(out.left)}</strong>.</p>{/if}
    <p class="small muted gap">The charge is 25% of what you take, so you get back less than you put in: pay in {eg(800)}, get a {eg(200)} bonus, take out {eg(1000)}, and you're left with {eg(750)}. It has to be your first home, bought with a mortgage. <a href="https://www.gov.uk/lifetime-isa" target="_blank" rel="noopener noreferrer">All the rules on gov.uk</a></p></section>
</form>

<style>
  form.cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: stretch; } .grid { display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); align-items: end; } .grid input, .grid select { width: 100%; } .gap { margin-top: 16px; }
  form.cols > section { min-width: 0; } fieldset { min-width: 0; border: 0; margin: 18px 0 0; padding: 0; } legend { font-size: 13px; color: var(--soft); padding: 0 0 6px; } fieldset .check { min-height: 36px; width: 100%; } fieldset .check + .check { border-top: 1px solid var(--line); } fieldset .num { margin-left: auto; } .bar { margin-top: 16px; } .list { list-style: none; margin: 0 0 14px; padding: 0; display: grid; gap: 8px; } .list li { display: flex; gap: 8px; align-items: center; } .list input:first-child { flex: 1; min-width: 0; width: 100%; } .list .money { width: 120px; }
  .rules { margin: 14px 0; } .rules b { width: 18px; text-align: center; } h3 { margin: 18px 0 10px; font-size: 15px; } .came { background: var(--note); border-radius: calc(var(--round) * 10px); padding: 11px 15px; margin: 14px 0 0; } a { color: inherit; } #lisa > .check { margin-top: 8px; }
  @media (max-width: 1500px) { form.cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } #lisa { grid-column: 1 / -1; } } @media (max-width: 900px) { form.cols { grid-template-columns: minmax(0, 1fr); } }
</style>
