<script>
  // Shifts, what they should pay, what arrived, and the holiday they build up.
  import { BG, BGShift, BGWork } from '../lib/bg.js';
  import { data, go, say, payee } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, longDate, pence, pounds, plural } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import PayerPick from '../lib/PayerPick.svelte';
  const S = $derived(data.S), jobs = $derived(S.jobs || []), now = today(), EVERY = BGShift.EVERY;
  let pick = $state(null), setting = $state(false), editing = $state(null), shown = $state(6), week = $state(BG.addDays(now, -((new Date(now + 'T00:00:00Z').getUTCDay() + 6) % 7)));
  const job = $derived(jobs.find((j) => j.id === pick) || jobs[0]), many = $derived(jobs.length > 1);
  const works = $derived(job ? BGShift.work(job, S.shifts) : []), periods = $derived(job ? BGShift.payPeriods(data.input, S, job) : []), hol = $derived(job ? BGShift.holiday(S, job) : null), wage = $derived(job ? BGShift.wageCheck(job) : null), rate = $derived(job ? BGShift.rateOn(job, now) : null);
  const next = $derived([...periods].reverse().find((p) => p.pay >= now && p.gross) || periods.find((p) => p.now)), last = $derived(periods.find((p) => p.state === 'paid')), slip = $derived(job?.payer && S.payslip?.payer === job.payer);
  const days = $derived(Array.from({ length: 7 }, (_, i) => BG.addDays(week, i))), these = $derived(works.filter((x) => x.on >= week && x.on <= days[6])), before = $derived(works.some((x) => x.on >= BG.addDays(week, -7) && x.on < week));
  const hrs = (m) => { const h = Math.floor(m / 60), r = Math.round(m % 60); return [h && `${h} h`, r && `${r} min`].filter(Boolean).join(' ') || '0 h'; }, num = (n) => String(+n.toFixed(1)), amount = (n, u) => (u === 'd' ? plural(+num(n), 'day') : `${num(n)} h`);
  const EXTRA = { night: 'at the night rate', sunday: 'at the Sunday rate', over: 'overtime' }, extras = (x) => Object.entries(x.by).filter(([k, n]) => k !== 'hour' && n).map(([k, n]) => `${hrs(n)} ${EXTRA[k]}`).join(', ');
  const STATE = { due: 'Not due yet', untold: 'Pick who pays you to compare', waiting: 'Due any day', unread: 'Not read from your bank yet', missing: 'Nothing has arrived', none: '' };
  const latest = $derived(works.at(-1));
  async function add(e, id) {
    e.preventDefault(); const el = e.target, f = Object.fromEntries(new FormData(el));
    if (await go('saveShift', { id, job: job.id, on: f.on, start: f.start, end: f.end, break: Math.round(+f.break || 0) }, id ? 'Saved' : `Added ${longDate(f.on)}`)) { editing = null; if (!id) { el.elements.on.value = BG.addDays(f.on, 1); week = BG.addDays(f.on, -((new Date(f.on + 'T00:00:00Z').getUTCDay() + 6) % 7)); } }
  }
  async function off(e) { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); if (await go('saveLeave', { job: job.id, on: f.on, n: parseFloat(f.n) || 0, unit: hol.unit }, 'Added')) e.target.reset(); }
  // Typing a job. Night, Sunday and overtime rates are only kept when they're filled in.
  let vary = $state(true), extra = $state(false);
  function open(j) { setting = j ? 'edit' : 'new'; vary = j?.hours !== 'fixed'; extra = !!(j && (j.night || j.overAfter || rateOf(j).sunday)); }
  const rateOf = (j) => BGShift.rateOn(j, now);
  async function saveJob(e) {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), old = setting === 'edit' ? job : null, money = (v) => (v?.trim() ? pence(v) : null), hour = money(f.hour);
    if (f.nightFrom && f.nightTo && !(money(f.night) > 0)) return say('Type what an hour pays at night, or clear the night times.');
    const same = old && rateOf(old).hour === hour && f.since === rateOf(old).from;
    const r = await go('saveJob', { id: old?.id, name: f.name, payer: f.payer || null, age: f.age, every: f.every, end: f.end, paid: f.paid, hours: f.hours, days: parseFloat(f.days) || null, holiday: f.holiday || 'no', leaveFrom: `${f.leaveMonth}-${f.leaveDay.padStart(2, '0')}`, night: f.nightFrom && f.nightTo ? { from: f.nightFrom, to: f.nightTo } : null, overAfter: parseFloat(f.overAfter) || null, rate: { from: f.since, hour, night: money(f.night), sunday: money(f.sunday), over: money(f.over) } }, same ? 'Saved' : old ? `The new rate counts from ${niceDate(f.since, true)}` : 'Job added. Now add a shift');
    if (r) setting = false;
  }
  const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2026, i, 1)).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }));
</script>

{#snippet jobForm(j)}{const r = $derived(j ? rateOf(j) : null)}<form class="grid" onsubmit={saveJob} novalidate>
  <label>Name<input name="name" maxlength="40" autocomplete="off" placeholder="Shop job" value={j?.name || ''} /></label>
  <label>Who pays you<PayerPick value={j?.payer || ''} none="Not paid yet" /></label>
  <label>An hour pays, before tax<input name="hour" inputmode="decimal" autocomplete="off" placeholder="12.71" value={pounds(r?.hour)} /></label><label>That rate started on<input type="date" name="since" value={r?.from || BG.addDays(now, -365)} /></label>
  <label>Your age group<select name="age" value={j?.age || '21'}>{#each ['21', '18', 'under', 'app'] as id (id)}<option value={id}>{BGShift.AGES[id]}</option>{/each}</select></label>
  <label>Paid<select name="every" value={j?.every || 'month'}>{#each Object.entries(EVERY) as [id, x] (id)}<option value={id}>{x.name}</option>{/each}</select></label>
  <label>Last day of one pay period<input type="date" name="end" value={j?.end || ''} /></label><label>The day that one was paid<input type="date" name="paid" value={j?.paid || ''} /></label>
  <label>Your hours<select name="hours" value={vary ? 'vary' : 'fixed'} onchange={(e) => (vary = e.target.value === 'vary')}><option value="vary">Change from week to week</option><option value="fixed">The same days every week</option></select></label>
  {#if vary}<label>Holiday pay<select name="holiday" value={j?.holiday || 'no'}><option value="no">Paid when I take time off</option><option value="top">Added on top each payday</option><option value="in">Already inside my hourly rate</option></select></label>{:else}<label>Days a week<input name="days" inputmode="decimal" autocomplete="off" value={j?.days ?? 5} /></label>{/if}
  <label>Holiday year starts<span class="pair"><input name="leaveDay" type="number" min="1" max="31" aria-label="Day" value={+(j?.leaveFrom || '01-01').slice(3)} /><select name="leaveMonth" aria-label="Month" value={(j?.leaveFrom || '01-01').slice(0, 2)}>{#each MONTHS as m, i (m)}<option value={String(i + 1).padStart(2, '0')}>{m}</option>{/each}</select></span></label>
  <details class="all" bind:open={extra}><summary>Night, Sunday or overtime rates</summary><div class="grid">
    <label>Night starts<input type="time" name="nightFrom" value={j?.night?.from || ''} /></label><label>Night ends<input type="time" name="nightTo" value={j?.night?.to || ''} /></label><label>An hour at night<input name="night" inputmode="decimal" autocomplete="off" value={pounds(r?.night)} /></label><label>An hour on Sunday<input name="sunday" inputmode="decimal" autocomplete="off" value={pounds(r?.sunday)} /></label>
    <label>Overtime after (hours a week)<input name="overAfter" inputmode="decimal" autocomplete="off" value={j?.overAfter ?? ''} /></label><label>An hour of overtime<input name="over" inputmode="decimal" autocomplete="off" value={pounds(r?.over)} /></label></div><p class="small muted">When two fit the same time, the higher one counts.</p></details>
  <div class="all"><button class="primary">{j ? 'Save' : 'Add the job'}</button>{#if jobs.length}<button type="button" class="link small" onclick={() => (setting = false)}>Cancel</button>{/if}</div>
  {#if j}<p class="all small muted">Got a pay rise? Type the new rate and the day it started. Shifts before then keep the old one.</p>{/if}
</form>{/snippet}
{#snippet shiftForm(x)}<form class="shift" onsubmit={(e) => add(e, x?.id)} novalidate><label>Day<input type="date" name="on" value={x?.on || now} /></label><label>Start<input type="time" name="start" value={x?.start || latest?.start || '09:00'} /></label><label>Finish<input type="time" name="end" value={x?.end || latest?.end || '17:00'} /></label><label>Unpaid break<input type="number" name="break" min="0" max="719" value={x?.break ?? latest?.break ?? 30} style="width:92px" /></label><button class="primary">{x ? 'Save' : 'Add'}</button>{#if x}<button type="button" class="link small" onclick={() => (editing = null)}>Cancel</button><button type="button" class="link small" onclick={() => go('removeShift', { id: x.id }, 'Removed')}>Remove</button>{/if}</form>{/snippet}

{#if !job}
  <section class="hero top"><div><h1 class="title">Shifts</h1><p class="muted">Add your job, then your shifts, to see what your next pay should be</p></div></section>
  <section class="card" id="job"><h2>Your job</h2>{@render jobForm(null)}</section>
{:else}
  <section class="hero top"><div><h1>{next?.gross ? `${next.pay === now ? "Due today" : `Due ${longDate(next.pay)}`}, before tax` : `${job.name}, no shifts yet`}</h1><p class="big">{fmt(next?.gross || 0)}</p></div>
    <Facts items={[next?.net != null && { name: 'After tax', value: fmt(next.net), note: 'going by your payslip' }, { name: 'In this pay period', value: hrs(periods.find((p) => p.now)?.mins || 0), note: `${plural(periods.find((p) => p.now)?.shifts.length || 0, 'shift')}, up to ${niceDate(periods.find((p) => p.now)?.to || now)}` }, last && { name: 'Last pay', value: fmt(last.came), note: last.off == null ? niceDate(last.got[0].date) : Math.abs(last.off) <= 200 ? 'matches your shifts' : `${fmt(Math.abs(last.off))} ${last.off < 0 ? 'less' : 'more'} than expected` }, { name: 'Holiday left', value: amount(Math.max(0, hol.left), hol.unit), note: hol.rolled ? 'already paid each payday' : 'about' }]} />
    {#if many}<div class="controls"><label>Job<select value={job.id} onchange={(e) => ((pick = e.target.value), (setting = false), (editing = null))}>{#each jobs as j (j.id)}<option value={j.id}>{j.name}</option>{/each}</select></label></div>{/if}</section>
  {#if wage.low}<section class="card warn" id="wage"><p><strong>That's under the minimum wage.</strong> {job.holiday === 'in' ? `Without the holiday pay inside it, an hour pays ${fmt(wage.hour)}` : `An hour pays ${fmt(wage.hour)}`}, and the least for your age group is {fmt(wage.need)}. Check your payslip first, then <a href="https://www.gov.uk/pay-and-work-rights" target="_blank" rel="noopener noreferrer">gov.uk explains what to do</a>.</p></section>
  {:else if wage.next}<section class="card warn" id="wage"><p>From {niceDate(wage.next.from, true)} the least for your age group is {fmt(wage.next.need)} an hour, so your rate should go up.</p></section>{/if}
  <div class="cols fill">
    <div class="stack">
      <section class="card" id="add"><h2>Add a shift</h2>{@render shiftForm(null)}<p class="small muted gap">If it finishes past midnight, type the finish time as normal. Breaks are in minutes.</p></section>
      <section class="card" id="week"><h2 class="split"><span>{week <= now && days[6] >= now ? 'This week' : `Week of ${niceDate(week)}`}</span><span class="muted small">{hrs(these.reduce((n, x) => n + x.mins, 0))}, {fmt(these.reduce((n, x) => n + x.pay, 0))}</span></h2>
        <div class="controls turn"><button onclick={() => (week = BG.addDays(week, -7))}>Week before</button><button onclick={() => (week = BG.addDays(week, 7))}>Week after</button>{#if before}<button onclick={() => go('repeatWeek', { week }, (r) => `Copied ${plural(r.added, 'shift')}`)}>Same as the week before</button>{/if}</div>
        {#if these.length}<ul class="rows gap">{#each these as x (x.id)}<li>{#if editing === x.id}{@render shiftForm(x)}{:else}<span class="grow">{longDate(x.on)}<span class="sub">{x.start} to {x.end}, {hrs(x.mins)} paid{extras(x) ? `, ${extras(x)}` : ''}</span></span><span class="num">{fmt(x.pay)}</span><button class="link small" aria-label="Change {longDate(x.on)}" onclick={() => (editing = x.id)}>Change</button>{/if}</li>{/each}</ul>{:else}<p class="muted gap">No shifts this week.</p>{/if}</section>
    </div>
    <section class="card" id="pay"><h2>Paydays</h2><ul class="rows">{#each periods.slice(0, shown) as p (p.to)}<li><span class="grow">{p.pay > now ? 'Due' : 'Paid'} {longDate(p.pay)}<span class="sub">{niceDate(p.from)} to {niceDate(p.to)}, {hrs(p.mins)}{p.leave ? `, with ${fmt(p.leave)} holiday pay` : p.top ? `, with ${fmt(p.top)} holiday pay on top` : ''}</span>
        {#if p.got.length}<span class={['sub', p.off == null ? '' : p.off < -200 ? 'bad' : 'good']}>{fmt(p.came)} arrived{p.off == null ? '' : Math.abs(p.off) <= 200 ? ', which matches' : `, ${fmt(Math.abs(p.off))} ${p.off < 0 ? 'less' : 'more'} than your shifts say`}</span>{:else if STATE[p.state]}<span class={['sub', p.state === 'missing' && 'bad']}>{STATE[p.state]}</span>{/if}</span>
        <span class="num">{fmt(p.gross)}<span class="sub">{p.net != null ? `${fmt(p.net)} after tax` : 'before tax'}</span></span></li>{:else}<li class="muted">Add a shift and it shows here.</li>{/each}</ul>
      {#if periods.length > shown}<button class="link small" onclick={() => (shown += 12)}>Show older</button>{/if}
      <p class="small muted gap">{slip ? 'After tax uses your payslip details, so sick pay, tips and one-off extras can make it differ.' : job.payer ? 'Fill in your payslip for this job and it can show what you take home.' : 'Pick who pays you in the job below to compare it with what arrives.'} {#if !slip}<a href="#income/payslip">Payslip</a>{/if}</p></section>
    <div class="stack">
      <section class="card" id="holiday"><h2>Holiday</h2>
        <div class="figures"><div><span class="muted small">{hol.unit === 'h' ? 'Built up' : 'For the year'}</span><strong>{amount(hol.total, hol.unit)}</strong></div><div><span class="muted small">Taken</span><strong>{amount(hol.used, hol.unit)}</strong></div><div><span class="muted small">Left</span><strong class={hol.left < 0 ? 'bad' : ''}>{amount(hol.left, hol.unit)}</strong></div>{#if hol.worth != null && !hol.rolled}<div><span class="muted small">Worth about</span><strong>{fmt(hol.worth)}</strong></div>{/if}</div>
        <p class="small gap">{hol.unit === 'h' ? `Builds up at 12.07% of the hours you work, once each pay period ends.${hol.growing >= 0.05 ? ` About ${num(hol.growing)} h more so far in this one.` : ''}` : 'By law you get at least 5.6 weeks a year, up to 28 days. In your first or last year it is less.'}{hol.rolled ? ' Yours is paid with each payday, so time off adds nothing on the day.' : ''}</p>
        <form class="shift" onsubmit={off} novalidate><label>Day off<input type="date" name="on" value={now} /></label><label>{hol.unit === 'h' ? 'Hours' : 'Days'} taken<input name="n" inputmode="decimal" autocomplete="off" placeholder={hol.unit === 'h' ? '8' : '1'} style="width:92px" /></label><button>Add</button></form>
        {#if hol.taken.length}<ul class="rows gap">{#each [...hol.taken].sort((a, b) => (a.on < b.on ? 1 : -1)).slice(0, 8) as x (x.id)}<li><span class="grow">{longDate(x.on)}</span><span>{amount(x.n, x.unit)}</span><button class="link small" aria-label="Remove the time off on {longDate(x.on)}" onclick={() => go('removeLeave', { id: x.id }, 'Removed')}>Remove</button></li>{/each}</ul>{/if}
        <p class="small muted gap">An estimate, since {niceDate(hol.year.from, true)}, from the shifts you've added. {hol.avg ? `Pay uses your average over ${plural(hol.avg.weeks, 'paid week')}, up to 52.` : 'Its pay needs a finished week of shifts.'} Your contract can give more, and any carried over isn't counted. <a href="https://www.gov.uk/holiday-entitlement-rights" target="_blank" rel="noopener noreferrer">The rules on gov.uk</a></p></section>
      <section class="card" id="job"><h2>{setting === 'new' ? 'Another job' : job.name}</h2>{#if setting}{#key setting}{@render jobForm(setting === 'edit' ? job : null)}{/key}{:else}
        <ul class="rows">{#each [...job.rates].reverse() as r (r.from)}<li><span class="grow">{fmt(r.hour)} an hour<span class="sub">From {niceDate(r.from, true)}{r.night ? `, ${fmt(r.night)} at night` : ''}{r.sunday ? `, ${fmt(r.sunday)} on Sunday` : ''}{r.over ? `, ${fmt(r.over)} overtime` : ''}</span></span>{#if job.rates.length > 1}<button class="link small" aria-label="Remove the rate from {niceDate(r.from, true)}" onclick={() => go('removeRate', { id: job.id, from: r.from }, 'Removed')}>Remove</button>{/if}</li>{/each}</ul>
        <p class="small muted gap">{EVERY[job.every].name}. {job.hours === 'fixed' ? `${plural(job.days, 'day')} a week.` : 'Hours that change.'}</p>
        <div class="controls gap"><button onclick={() => open(job)}>Change it or add a pay rise</button><button onclick={() => open(null)}>Add another job</button><button class="link small" onclick={() => confirm(`Remove ${job.name} and all its shifts?`) && go('removeJob', { id: job.id }, 'Removed')}>Remove</button></div>{/if}</section>
    </div>
  </div>
{/if}

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(3, minmax(0, 1fr)); } .grid { display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); align-items: end; } .grid input, .grid select { width: 100%; } .all { grid-column: 1 / -1; } .pair { display: flex; gap: 6px; } .pair input { flex: 0 0 74px; width: 74px; } details .grid { margin-top: 12px; }
  .gap { margin-top: 14px; } .warn { background: var(--note); } .warn p { margin: 0; } a { color: inherit; } .figures { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(92px, 1fr)); } .figures strong { display: block; font-size: 20px; font-weight: 600; } .sub.good { color: var(--good); } .sub.bad { color: var(--bad); } .hero .controls { flex: 0 1 auto; } .rows > li { align-items: start; }
  @media (max-width: 1700px) { .cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } .cols > :last-child { grid-column: 1 / -1; } } @media (max-width: 980px) { .cols { grid-template-columns: minmax(0, 1fr); } }
</style>
