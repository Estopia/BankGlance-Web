<script>
  // Two jobs side by side: what each leaves you with once tax, travel and unpaid time are counted.
  import { BGShift, BGPlans, BGWork } from '../lib/bg.js';
  import { data, go } from '../lib/store.svelte.js';
  import { fmt, today, pence, pounds } from '../lib/format.js';
  const S = $derived(data.S), slip = $derived(S.payslip || {}), blank = (name) => ({ name, kind: 'hour', pay: '', hours: '', days: '5', break: '0', cost: '', travel: '0', pension: '0' });
  const show = (j) => ({ name: j.name, kind: j.kind, pay: pounds(j.pay), hours: String(j.hours), days: String(j.days), break: String(j.break), cost: pounds(j.cost), travel: String(j.travel), pension: String(j.pension) });
  let jobs = $state(data.S.compare?.map(show) || [blank('Job one'), blank('Job two')]);
  const num = (v) => { const n = parseFloat(String(v).replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
  const real = $derived(jobs.map((j) => ({ name: j.name.trim(), kind: j.kind, pay: pence(j.pay) || 0, hours: num(j.hours), days: num(j.days), break: num(j.break), cost: j.cost.trim() ? pence(j.cost) || 0 : 0, travel: num(j.travel), pension: num(j.pension) })));
  const r = $derived(BGShift.compareJobs(real, $state.snapshot(slip))), both = $derived(r.every(Boolean)), more = $derived(both ? r[0].keep - r[1].keep : 0), hour = $derived(both ? r[0].hour - r[1].hour : 0), figures = !!BGWork.PAY[BGPlans.taxYear(today())];
  // Kept as you type, once both make sense.
  let timer; $effect(() => { const l = $state.snapshot(real), ok = both && l.every((j) => j.name); clearTimeout(timer); if (ok && JSON.stringify(l) !== JSON.stringify((data.S.compare || []).map((c) => Object.fromEntries(Object.keys(l[0]).map((k) => [k, c[k]]))))) timer = setTimeout(() => go('setCompare', { jobs: l }), 900); return () => clearTimeout(timer); });
  const ROWS = [['Before tax', (m) => m.gross], ['Tax, National Insurance and loans', (m) => -m.off], ['Your pension', (m) => -m.pension], ['Travel', (m) => -m.travel], ['What you keep', (m) => m.keep]];
  const hrs = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
</script>

<section class="hero top"><div><h1 class="title">Compare jobs</h1><p class="muted">What each one really leaves you with</p></div>
  {#if both}<p class="verdict" id="verdict">{#if Math.abs(more) < 1200}Both leave you with about the same each month{:else}<strong>{real[more > 0 ? 0 : 1].name || 'One'}</strong> leaves you {fmt(Math.round(Math.abs(more) / 12))} more a month{/if}{#if Math.abs(hour) < 5}, and an hour of your time is worth about the same.{:else}, and {(more > 0) === (hour > 0) && Math.abs(more) >= 1200 ? '' : `${real[hour > 0 ? 0 : 1].name} `}pays {fmt(Math.round(Math.abs(hour)))} more for each hour of your time.{/if}</p>{/if}</section>
<div class="cols">
  {#each jobs as j, i (i)}<section class="card job" id="job{i + 1}"><h2>{j.name || (i ? 'Job two' : 'Job one')}</h2><div class="grid">
    <label>Name<input name="name" maxlength="40" autocomplete="off" bind:value={j.name} /></label><label>Paid by the<select name="kind" bind:value={j.kind}><option value="hour">Hour</option><option value="year">Year</option></select></label>
    <label>{j.kind === 'hour' ? 'An hour pays' : 'A year pays'}<input name="pay" inputmode="decimal" autocomplete="off" placeholder={j.kind === 'hour' ? '12.71' : '25000'} bind:value={j.pay} /></label><label>Paid hours a week<input name="hours" type="number" min="0" step="0.5" bind:value={() => j.hours, (v) => (j.hours = String(v ?? ''))} /></label>
    <label>Days a week<input name="days" type="number" min="0" max="7" step="0.5" bind:value={() => j.days, (v) => (j.days = String(v ?? ''))} /></label><label>Unpaid break a day, minutes<input name="break" type="number" min="0" bind:value={() => j.break, (v) => (j.break = String(v ?? ''))} /></label>
    <label>Travel a day, there and back<input name="cost" inputmode="decimal" autocomplete="off" placeholder="0.00" bind:value={j.cost} /></label><label>Time travelling a day, minutes<input name="travel" type="number" min="0" bind:value={() => j.travel, (v) => (j.travel = String(v ?? ''))} /></label><label>Pension you pay, %<input name="pension" type="number" min="0" max="100" step="0.5" bind:value={() => j.pension, (v) => (j.pension = String(v ?? ''))} /></label></div></section>{/each}
  <section class="card" id="result"><h2>Each month</h2>
    {#if both}<table><tbody><tr><th></th>{#each r as x, i (i)}<th class="num">{x.name || `Job ${i + 1}`}</th>{/each}</tr>{#each ROWS as [n, f] (n)}<tr class={{ total: n === 'What you keep' }}><td>{n}</td>{#each r as x, i (i)}<td class="num">{fmt(f(x.month) || 0)}</td>{/each}</tr>{/each}
      <tr><td>Your time a week<span class="sub">work, breaks and travel</span></td>{#each r as x, i (i)}<td class="num">{hrs(x.away)}</td>{/each}</tr><tr><td>Before tax, an hour of work</td>{#each r as x, i (i)}<td class="num">{fmt(Math.round(x.hourly))}</td>{/each}</tr><tr class="total"><td>What an hour of your time is worth</td>{#each r as x, i (i)}<td class="num">{fmt(Math.round(x.hour))}</td>{/each}</tr></tbody></table>
    {:else}<p class="muted">{figures ? 'Fill in the pay, hours and days for both, and it works out what you keep.' : 'There are no tax figures for this tax year yet.'}</p>{/if}
    <p class="small muted gap">Each is worked out as your only job, with {slip.code ? `your tax code, ${slip.code}${slip.loans?.length ? ', and your student loan' : ''}` : 'the usual tax code, 1257L'}. {slip.code ? '' : "If you live in Scotland or your code is different, add it on Payslip. "}Travel is left out of 5.6 weeks of paid holiday. It can't weigh up the things money doesn't show, like what your employer adds to a pension.</p></section>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(3, minmax(0, 1fr)); } .grid { display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); align-items: end; } .grid input, .grid select { width: 100%; } .verdict { flex: 1 1 420px; font-size: 19px; margin: 0; } .total td { font-weight: 600; } .gap { margin-top: 16px; } td { vertical-align: top; }
  @media (max-width: 1700px) { .cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } .cols > :last-child { grid-column: 1 / -1; } } @media (max-width: 900px) { .cols { grid-template-columns: minmax(0, 1fr); } }
</style>
