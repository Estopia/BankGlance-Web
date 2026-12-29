<script>
  import { BGPlans } from './bg.js';
  import { data } from './store.svelte.js';
  import { fmt, niceDate, longDate, plural, monthName, shortMonth, RATE_FROM, rateText } from './format.js';
  import Badge from './Badge.svelte';
  import SaverForm from './SaverForm.svelte';
  let { a, p } = $props();
  const guess = $derived(p.limitFrom === 'most');
  const rate = $derived(p.rate ? rateText(p.rate, p.rateFrom) : null);
  // One block for each month the saver runs, when that can be told.
  const done = $derived(p.term >= 1 && p.term <= 24 && (p.over || (p.day && p.toCome <= p.term)) ? (p.over ? p.term : p.term - p.toCome) : null);
  // What was in it at the end of each month, then what's still to come if the pay-ins carry on.
  const bars = $derived.by(() => {
    if (done == null) return [];
    const { points } = BGPlans.history([a], data.S.tx, data.transfers, {}), start = BGPlans.shiftMonth(BGPlans.monthOf(p.ends), -p.term);
    const list = Array.from({ length: p.term }, (_, i) => {
      const m = BGPlans.shiftMonth(start, i);
      return i < done ? { m, done: true, v: points.findLast((q) => BGPlans.monthOf(q.date) <= m)?.total ?? null } : { m, v: (a.balance || 0) + (p.amount || 0) * (i - done + 1) };
    });
    return list;
  });
  const top = $derived(Math.max(1, ...bars.map((b) => b.v || 0)));
  const facts = $derived([
    p.over ? null : ['This month',
      p.limit ? (p.left ? `${fmt(p.paid)} of ${fmt(p.limit)} paid in` : `${fmt(p.paid)} paid in`) : p.paid ? `${fmt(p.paid)} paid in` : p.read ? 'Nothing paid in yet' : 'No pay-ins read yet',
      p.limit ? (p.left ? `${fmt(p.left)} left. ` : `That's ${guess ? 'the usual most' : 'the full limit'}. `) + (guess ? `Limit taken as ${fmt(p.limit)}, the most you've paid in during one month.` : '') : p.read ? null : 'Open this account in your bank, or the account you pay it from.'],
    p.over ? null : ['Next pay-in', p.next ? longDate(p.next) : p.day ? 'None left' : 'Not known yet',
      !p.day ? 'Needs a pay-in to work from, or type the day below.' : `Day ${p.day} of the month. ${p.typed ? 'You typed this day.' : p.times >= 2 ? `Worked out from ${plural(p.times, 'pay-in')}.` : 'A guess from one pay-in.'}`],
    ['Ends', p.ends ? `${p.endsFrom === 'guess' ? 'About ' : ''}${niceDate(p.ends, true)}` : 'Not known yet',
      !p.ends ? (p.read ? 'It looks older than 12 months, so type the date below.' : 'Needs a pay-in to work from, or type the date below.') : p.over ? 'This saver has ended.' : `In ${plural(p.daysLeft, 'day')}.${{ first: ' 12 months from your first payment.', guess: ' 12 months from your first payment, which is estimated from the balance.' }[p.endsFrom] || ''}`],
    ['Interest', rate || 'Rate not known yet',
      !rate ? `${p.earned ? `${fmt(p.earned)} added so far. ` : ''}Not on the pages read so far. Open this account in your bank, or type the rate below.` : [p.interest != null ? `About ${fmt(p.interest)}${p.partial ? ' more' : ''} by the end.` : p.over ? '' : 'Needs an end date to work out what you will earn.', p.earned ? `${fmt(p.earned)} added so far.` : '', RATE_FROM[p.rateFrom]].filter(Boolean).join(' ')],
  ].filter(Boolean));
</script>

<section class="card tall">
  <div class="head"><Badge bank={a.bank} /><h2 class="grow">{a.name}<span class="sub">{a.bank}</span></h2><span class="num sum">{a.balance == null ? 'No balance' : fmt(a.balance)}</span></div>
  {#if done != null}
    <div class="bars" aria-hidden="true">{#each bars as b, i (b.m)}<div title="{monthName(b.m)}: {b.v == null ? 'not read' : `${b.done ? '' : 'about '}${fmt(b.v)}`}"><span><i class={{ done: b.done, none: b.v == null }} style:height="{b.v == null ? 100 : Math.max(2, (b.v / top) * 100)}%"></i></span>{#if p.term <= 13}{shortMonth(b.m)[0]}{/if}</div>{/each}</div>
    <p class="split small"><span>{p.over ? 'Finished' : `${plural(p.toCome, 'pay-in')} to go`}</span>{#if p.atEnd != null}<span>{fmt(p.atEnd)} at the end{p.toCome && p.amount ? `, paying in ${fmt(p.amount)}` : ''}</span>{/if}</p>
  {:else if p.atEnd != null}<p class="small">{fmt(p.atEnd)} at the end{p.toCome && p.amount ? `, paying in ${fmt(p.amount)}` : ''}</p>{/if}
  {#if p.missed}<p class="bad small">Expected around day {p.day} but not seen this month. Your bank page may just need opening.</p>{/if}
  <dl>{#each facts as [name, value, note]}<div><dt>{name}</dt><dd>{value}</dd>{#if note}<dd class="note">{note}</dd>{/if}</div>{/each}</dl>
  <SaverForm {a} />
</section>

<style>
  .head { display: flex; gap: 12px; align-items: center; margin-bottom: 18px; } h2 { margin: 0; line-height: 1.3; } .sum { font-size: 22px; font-weight: 600; letter-spacing: -0.02em; }
  .bars { display: flex; gap: 4px; margin-bottom: 10px; flex: 1 1 auto; min-height: 104px; max-height: 340px; } .bars div { flex: 1; display: flex; flex-direction: column; text-align: center; font-size: 12px; color: var(--soft); } .bars span { flex: 1; display: flex; align-items: end; margin-bottom: 4px; } .bars i { flex: 1; border-radius: 4px 4px 0 0; background: var(--track); } .bars .done { background: var(--regular); } .bars .none { background: none; border: 1px dashed var(--line); }
  dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 16px 20px; margin: 18px 0 0; }
  dt, .note { font-size: 13px; color: var(--soft); } dd { margin: 0; font-weight: 600; } .note { font-weight: 400; margin-top: 2px; }
</style>
