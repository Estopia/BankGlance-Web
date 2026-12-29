<script>
  // This month against an earlier you, day by day. The lowest spend wins.
  import { BGPast, BGPlans } from '../lib/bg.js';
  import { data } from '../lib/store.svelte.js';
  import { fmt, today, monthName, niceDate, plural } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Lines from '../lib/Lines.svelte';
  const now = today(), here = now.slice(0, 7), WHO = { last: 'The month before', average: 'Your average', year: 'The same month last year' };
  let against = $state('last'), bills = $state(false), month = $state(here);
  const r = $derived(BGPast.race(data.input, { against, bills, month })), past = $derived(BGPast.races(data.input, { bills })), wins = $derived(past.filter((x) => x.won).length), short = (m) => monthName(m).split(' ')[0];
  const them = $derived(r.ready ? (against === 'average' ? 'your average' : monthName(r.months[0])) : ''), name = $derived(month === here ? 'This month' : short(month)), level = $derived(r.ready && Math.abs(r.ahead) < 100);
</script>

<section class="hero top">{#if r.ready}<div><h1>{level ? 'Neck and neck' : r.ahead > 0 ? (r.done ? 'You won by' : "You're ahead by") : r.done ? 'Lost by' : "You're behind by"}</h1><p class={['big', r.ahead > 0 && !level && 'good']}>{fmt(Math.abs(r.ahead))}</p></div>
  <Facts items={[{ name, value: fmt(r.mine.at(-1) || 0), note: r.done ? 'the whole month' : `after ${plural(r.mine.length, 'day')}` }, { name: against === 'average' ? 'Your average' : short(r.months[0]), value: fmt(r.rival[r.mine.length - 1] || 0), note: 'by the same day' }, !r.done && { name: 'They finished on', value: fmt(r.rival.at(-1)), note: r.rival.at(-1) > r.mine.at(-1) ? `${fmt(Math.floor((r.rival.at(-1) - r.mine.at(-1)) / Math.max(1, r.days - r.mine.length)))} a day keeps you under` : 'already passed' }, past.length > 0 && { name: 'Races won', value: `${wins} of ${past.length}`, note: 'each month against the one before' }]} />
  {:else}<div><h1 class="title">Race</h1><p class="muted">This month against an earlier you. The lowest spend wins</p></div>{/if}
  <div class="controls" id="rival"><label>Racing<select bind:value={against}>{#each Object.entries(WHO) as [id, n] (id)}<option value={id}>{n}</option>{/each}</select></label><label class="check"><input type="checkbox" bind:checked={bills} />Count bills too</label></div></section>
<div class="cols fill">
  <section class="card chart-card" id="track"><h2>{r.ready ? `${name} against ${them}` : 'No race yet'}</h2>{#if r.ready}<Lines series={[{ name: against === 'average' ? 'Your average' : monthName(r.months[0]), points: r.rival.map((total) => ({ total })) }, { name: monthName(month), points: r.mine.map((total) => ({ total })) }]} day={(i) => `Day ${i + 1}`} days={r.days} zero label="Spending added up over the month. {name} is at {fmt(r.mine.at(-1) || 0)}, against {fmt(r.rival[r.mine.length - 1] || 0)} by the same day." />
    {:else}<p>{r.why === 'mine' ? `${monthName(month)} has no payments read yet. Log in to your bank to start.` : against === 'average' ? 'It needs at least one whole earlier month read.' : `It needs all of ${monthName(r.months[0])}, and that hasn't all been read. Open older payments in your bank, or race someone else.`}</p>{/if}
    {#if r.ready && !r.done && r.upTo < now}<p class="small muted">Your bank was last read on {niceDate(r.upTo)}, so it stops there.</p>{/if}</section>
  <section class="card" id="past"><h2>Past races</h2>{#if past.length}<ul class="rows">{#if month !== here}<li><button class="link grow" onclick={() => (month = here)}>Back to this month</button></li>{/if}{#each past as x (x.month)}<li><button class="link grow" aria-pressed={month === x.month} onclick={() => { month = x.month; against = 'last'; }}>{monthName(x.month)}<span class="sub">against {short(BGPlans.shiftMonth(x.month, -1))}</span></button><span class="num">{fmt(x.total)}<span class={['sub', x.won && 'good']}>{x.won ? `Won by ${fmt(x.by)}` : x.by ? `Lost by ${fmt(-x.by)}` : 'A draw'}</span></span></li>{/each}</ul>{:else}<p class="muted">Two whole months in a row need to be read first.</p>{/if}
    <p class="small muted gap">{bills ? 'Everything you paid counts.' : 'Only what you chose to buy counts, so bills, subscriptions and standing orders are left out.'} Win one to earn a badge on <a href="#fun">Fun</a>.</p></section>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 2.4fr) minmax(0, 1fr); } .chart-card { display: flex; flex-direction: column; min-height: 440px; } .chart-card :global(.plot) { flex: 1; } .hero .controls { margin-left: auto; } .rows button { text-align: left; } .sub.good, .big.good { color: var(--good); } .gap { margin-top: 14px; } a { color: inherit; } [aria-pressed='true'] { font-weight: 600; }
  @media (max-width: 1100px) { .cols { grid-template-columns: minmax(0, 1fr); } }
</style>
