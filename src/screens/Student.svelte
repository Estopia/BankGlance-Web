<script>
  // Student loans: what comes out of your pay, what's left each year, and when the rest is written off.
  import { BGPlus } from '../lib/bg.js';
  import { data, go, say } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, monthName, pence, pounds, values } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import LineChart from '../lib/LineChart.svelte';
  const { STUDENT } = BGPlus, S = $derived(data.S), x = $derived(S.student), whole = (n) => fmt(n, { dp: 0 });
  let at = $state(null), editing = $state(false), plan = $state(''), old = $state(false);
  const r = $derived(x && BGPlus.studentLoan(x)), more = $derived(x && at != null && at !== x.pay ? BGPlus.studentLoan(x, { pay: at }) : null), see = $derived(more || r);
  const points = $derived(see ? [{ date: today(), total: x.loans.reduce((n, l) => n + l.left, 0) }, ...see.years.map((y) => ({ date: `${y.year + 1}-04-01`, total: y.left }))] : []);
  const main = $derived(x?.loans.find((l) => l.plan !== 'post')), post = $derived(x?.loans.find((l) => l.plan === 'post')), most = $derived(Math.max(10000000, Math.ceil((x?.pay || 0) / 5000000) * 10000000));
  const range = (y) => `${y} to ${y + 1}`, open = () => { plan = main?.plan || ''; old = !!main?.old; editing = true; };
  async function save(e) {
    e.preventDefault(); const f = values(e.target), n = (v) => (v?.trim() ? +v.replace('%', '') : 0), loans = [];
    if (plan) loans.push({ plan, left: pence(f.left), due: parseInt(f.due, 10), old: old && ['1', '4'].includes(plan) });
    if (f.postLeft?.trim()) loans.push({ plan: 'post', left: pence(f.postLeft), due: parseInt(f.postDue, 10) });
    if (!loans.length) return say('Pick your plan, or fill in the Postgraduate part.');
    if (await go('saveStudent', { loans, pay: pence(f.pay) || 0, raise: n(f.raise), lift: n(f.lift), born: f.born || null }, 'Saved')) { editing = false; at = null; }
  }
</script>

{#snippet form()}<form onsubmit={save} novalidate>
  <label>Plan<select bind:value={plan} name="plan"><option value="">None, or not sure</option>{#each ['1', '2', '4', '5'] as p (p)}<option value={p}>{STUDENT.plans[p].name}</option>{/each}</select></label>
  {#if plan}<label>Left to repay<input name="left" inputmode="decimal" autocomplete="off" placeholder="0.00" value={pounds(main?.left)} style="width:140px" /></label><label>April you start repaying<input name="due" type="number" min="1990" max="2060" placeholder="2027" value={main?.due ?? ''} style="width:120px" /></label>{/if}
  {#if plan === '1' || plan === '4'}<label class="check full"><input type="checkbox" bind:checked={old} />{plan === '1' ? 'My first loan was before 1 September 2006' : 'My first loan was before 1 August 2007'}</label>{#if old}<label>Month you were born<input name="born" type="month" value={x?.born || ''} /></label>{/if}{/if}
  <label>Yearly pay before tax<input name="pay" inputmode="decimal" autocomplete="off" placeholder="28000" value={pounds(x?.pay ?? S.payslip?.salary)} style="width:150px" /></label><label>Pay goes up each year, %<input name="raise" inputmode="decimal" autocomplete="off" value={x?.raise ?? 2} style="width:110px" /></label><label>Starting point goes up, %<input name="lift" inputmode="decimal" autocomplete="off" value={x?.lift ?? 2} style="width:110px" /></label>
  <details class="full" open={!!post}><summary>I have a Postgraduate loan too</summary><div class="post"><label>Left to repay<input name="postLeft" inputmode="decimal" autocomplete="off" placeholder="0.00" value={pounds(post?.left)} style="width:140px" /></label><label>April you start repaying<input name="postDue" type="number" min="1990" max="2060" value={post?.due ?? ''} style="width:120px" /></label></div></details>
  <button class="primary">{x ? 'Save' : 'Work it out'}</button>{#if x}<button type="button" class="link small" onclick={() => (editing = false)}>Cancel</button><button type="button" class="link small" onclick={() => { editing = false; go('removeStudent', {}, 'Removed'); }}>Remove</button>{/if}</form>{/snippet}

{#if x && r && !r.need}
  <section class="hero top"><div><h1>{see.gone ? 'Written off' : 'Paid off'}</h1><p class="big">{monthName(see.on)}</p></div><Facts items={[{ name: 'Out of your pay', value: see.month ? `${whole(see.month)} a month` : 'Nothing yet', note: see.month ? 'Before you see it, like tax' : x.pay && see.first > +today().slice(0, 4) ? `Starts April ${see.first} at the earliest` : 'Your pay is under the starting point' }, { name: 'You repay in all, about', value: whole(see.paid) }, see.gone && { name: 'Never repaid, about', value: whole(see.gone), note: 'Written off, with nothing to pay' }]} /><div class="controls turn"><button onclick={open}>Change</button></div></section>
{:else}<section class="hero top"><div><h1 class="title">Student loan</h1><p class="muted">What comes out of your pay, and when the rest is written off</p></div></section>{/if}
<div class="cols">
  {#if !x || editing}<section class="card" id="yours"><h2>Your loan</h2>{@render form()}<p class="small muted gap">Your balance and plan are on your student loan account at gov.uk.</p></section>{/if}
  {#if x}<section class="card wide tall" id="left"><h2>What's left each year</h2>
    <label class="slide"><span class="split">If you earned <strong class="num">{whole(at ?? x.pay)}</strong></span><input type="range" name="earn" min="0" max={most} step="50000" value={at ?? x.pay} aria-valuetext="{whole(at ?? x.pay)} a year" oninput={(e) => (at = +e.target.value)} /></label>
    {#if more}<p class="small">{more.month - r.month ? `${whole(Math.abs(more.month - r.month))} ${more.month > r.month ? 'more' : 'less'} a month out of your pay.` : 'The same out of your pay.'} About {whole(Math.abs(more.paid - r.paid))} {more.paid >= r.paid ? 'more' : 'less'} repaid in all. <button class="link small" onclick={() => (at = null)}>Back to your pay</button></p>{/if}
    <LineChart {points} /></section>
  <section class="card" id="each"><h2>Each loan</h2><ul class="rows">{#each see.list as l (l.plan)}<li><span class="grow">{l.name}<span class="sub">{l.plan === 'post' ? 6 : 9}% of what you earn over {whole(l.starts)} a year. {l.how === 'paid' ? `Paid off ${monthName(l.on)}` : `Written off ${monthName(l.off)} if any is left`}.</span></span><span class="num">{fmt(l.left)}</span></li>{/each}</ul></section>
  <section class="card" id="years"><h2>Year by year</h2><div class="scroll list"><table><thead><tr><th>Tax year</th><th class="num">Repaid</th><th class="num">Interest</th><th class="num">Left</th></tr></thead><tbody>{#each see.years as y (y.year)}<tr><td>{range(y.year)}</td><td class="num">{whole(y.paid)}</td><td class="num">{whole(y.interest)}</td><td class="num">{whole(y.left)}</td></tr>{/each}</tbody></table></div></section>{/if}
  <section class="card" id="which"><h2>Which plan?</h2><ul class="plain"><li><strong>Scotland:</strong> Plan 4.</li><li><strong>England:</strong> Plan 5 if the course started on or after 1 August 2023, Plan 2 from 1 September 2012, and Plan 1 before that.</li><li><strong>Wales:</strong> Plan 2 from 1 September 2012, and Plan 1 before that.</li><li><strong>Northern Ireland:</strong> Plan 1.</li></ul>
    <h3>How it's worked out</h3><p class="small">Interest and starting points are from GOV.UK on {niceDate(STUDENT.checked, true)}{r?.stale ? ', and a new tax year has begun since' : ''}. Interest rates change, usually every September, and are kept the same here, so later years are a rough guide.</p><p class="small muted">It comes out of your pay and is written off in the end, so it isn't added to You owe or your total. This is a sum, not advice.</p></section>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; } @media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } } @media (min-width: 1700px) { .cols { grid-template-columns: repeat(3, minmax(0, 1fr)); } } .wide { grid-column: 1 / -1; } .full { flex-basis: 100%; } .post { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px; } .turn { margin-left: auto; }
  .slide { display: grid; gap: 6px; max-width: 620px; margin-bottom: 14px; } .slide input { width: 100%; padding: 0; accent-color: var(--series); min-height: 24px; } .slide .split { color: var(--ink); } .slide strong { font-size: 18px; font-weight: 600; } .list { max-height: 420px; overflow-y: auto; } .plain { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; font-size: 14px; } h3 { font-size: 15px; margin: 22px 0 8px; font-weight: 600; } .gap { margin-top: 14px; }
</style>
