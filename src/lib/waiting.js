import { BG, BGPlans, BGWatch, BGExtra, BGKeep, BGAhead, BGTidy, BGPlus } from './bg.js';
import { data, called } from './store.svelte.js';
import { veil } from './look.svelte.js';
import { whereIs } from './stickies.js';
import { fmt, today, daysBetween, niceDate, monthName, age, plural, LOGIN } from './format.js';

// Everything that needs you to say yes, look, or log in. Screens that are switched off are left out.
export function waiting() {
  const S = data.S, out = [], on = (id) => !S.off?.[id], add = (id, text, note, to) => out.push({ id, text, note, to });
  const real = BGPlans.realTx(S.tx, data.transfers, data.accounts);
  if (on('checks')) {
    for (const c of BGWatch.cancelled(data.input, S.cancelled, S.fine)) if (c.again[0]) add(`again|${c.key}`, `${called(c.name)} charged you after you cancelled it`, `${fmt(-c.again[0].amount)} on ${niceDate(c.again[0].date)}`, '#checks');
    for (const x of BGWatch.trials(data.input, S.trials)) if (!x.paid && x.days >= 0 && x.days <= 3) add(`trial|${x.id}`, `${x.name} trial ends ${x.days ? (x.days === 1 ? 'tomorrow' : `in ${x.days} days`) : 'today'}`, `Then it costs ${fmt(x.amount)}`, '#checks');
    const refunds = BGWatch.refunds(data.input, S.refunds), maybe = refunds.filter((r) => r.state === 'maybe'), late = refunds.filter((r) => r.state === 'late');
    if (maybe.length) add('maybe', `Is this your refund from ${called(maybe[0].t.desc)}?`, `${fmt(maybe[0].maybe.amount)} on ${niceDate(maybe[0].maybe.date)}`, '#checks');
    if (late.length) add('late', `${plural(late.length, 'refund')} late`, late.map((r) => called(r.t.desc)).slice(0, 3).join(', '), '#checks');
    const odd = BGWatch.odd(data.input, S.fine); if (odd.length) add('odd', `${plural(odd.length, 'odd payment')} to look at`, [...new Set(odd.map((x) => called(x.t.desc)))].slice(0, 3).join(', '), '#checks');
    const yearly = BGWatch.yearlyIdeas(data.input, S); if (yearly.length) add('yearly', `${plural(yearly.length, 'possible yearly bill')}`, yearly.map((x) => called(x.name)).slice(0, 3).join(', '), '#checks');
  }
  if (on('checks') && on('checks/contracts')) for (const c of BGAhead.contractList(data.input, S.contracts)) if (c.state === 'soon' || c.still) add(`contract|${c.id}|${c.state}`, c.still ? `Still paying for ${c.name}` : `${c.name} contract ends ${niceDate(c.ends)}`, c.still ? `It ended on ${niceDate(c.ends)}` : c.after ? `Then it costs ${fmt(c.after)}` : 'Time to look around', '#checks/contracts');
  if (on('months') && on('months/checkin') && BGKeep.checkDue(S)) add('checkin', `Check in on ${monthName(BGKeep.checkMonth())}`, 'Six short steps', '#months/checkin');
  if (on('months')) for (const x of BGPlans.regulars(BG.findRecurring(real, data.transfers, today(), S.learned), S.regular, S.cancelled).shown) if (x.jump) add(`price|${x.id}`, `Has ${called(x.name)} changed price?`, `${fmt(x.jump)} last time, usually ${fmt(x.amount)}`, '#months');
  if (on('plan')) { const g = BGPlans.orderGuesses(S.orders, data.accounts, S.tx, data.transfers, S.orderNo); if (g.length) add('orders', plural(g.length, 'possible standing order'), 'Say yes to the ones that are', '#plan'); }
  if (on('income')) { const g = BGPlans.incomeGuesses(S.incomes, real, data.accounts, S.learned, S.incomeNo, today(), S.names, S.payslip?.payer); if (g.length) add('income', plural(g.length, 'possible income').replace('incomes', 'kinds of income'), g.map((x) => called(x.name)).slice(0, 3).join(', '), '#income'); }
  if (on('invoices')) { const list = BGPlans.invoiceList(S.invoices, real, S.names); for (const i of list) if (i.state === 'late' || i.state === 'maybe') add(`invoice|${i.id}`, i.state === 'late' ? `${i.who} is late paying you` : `Has ${i.who} paid you?`, `${fmt(i.amount)}, due ${niceDate(i.due)}`, '#invoices'); }
  if (S.alerts?.low) for (const x of BGExtra.lowSoon(data.input, S.low)) add(`low|${x.a.id}`, `${x.a.name} ${x.already ? 'is' : 'is about to run'} low`, x.already ? `${fmt(x.a.balance)} in it now` : `About ${fmt(x.total)} on ${niceDate(x.on)}`, on('plan') ? '#plan' : '#spend');
  if (on('receipts')) for (const r of BGExtra.receiptList(S.receipts, S.tx)) if (r.warn) add(`receipt|${r.id}|${r.warn}`, r.warn === 'back' ? `Last chance to return ${r.name}` : `${r.name} warranty is ending`, `${r.warn === 'back' ? 'By' : 'On'} ${niceDate(r[r.warn], true)}`, '#receipts');
  if (on('checks') && on('checks/mine')) for (const x of BGPlus.ownAlerts(data.input, S.mine)) for (const h of x.fresh) add(`own|${x.id}|${h.id}`, veil(x.name), h.t ? `${called(h.t.desc)}, ${fmt(h.amount)} on ${niceDate(h.on)}` : `${fmt(h.amount)} in the ${x.per} from ${niceDate(h.start)}`, '#checks/mine');
  if (on('checks') && on('checks/dates')) for (const d of BGPlus.docDates(S.docs)) if (d.state !== 'fine') add(`doc|${d.id}|${d.state}`, `${d.name} ${d.days < 0 ? 'ran' : 'runs'} out ${niceDate(d.ends, true)}`, d.renew ? `About ${fmt(d.renew)} to renew` : 'Time to renew it', '#checks/dates');
  if (on('costs') && on('costs/car')) for (const v of S.vehicles || []) for (const [k, n] of [['mot', 'MOT'], ['tax', 'tax'], ['insurance', 'insurance']]) if (v[k] && daysBetween(today(), v[k]) <= 30) add(`car|${v.id}|${k}|${v[k]}`, `${v.name}: ${n} ${v[k] < today() ? 'has run out' : 'is due'}`, `${v[k] < today() ? 'On' : 'By'} ${niceDate(v[k], true)}`, '#costs/car');
  if (on('tags') && on('tags/trips')) for (const t of S.tags || []) if (S.tripPlans?.[t.id]) for (const b of BGPlus.bookingsOf(data.input, S.tripPlans[t.id])) if (b.left && b.due && daysBetween(today(), b.due) <= 7 && daysBetween(today(), b.due) >= -30) add(`trip|${b.id}|${b.due}`, `${b.name} ${b.due < today() ? 'was due' : 'needs paying'}`, `${fmt(b.left)}, ${b.due < today() ? 'due' : 'by'} ${niceDate(b.due)}`, '#tags/trips');
  if (on('fun') && on('fun/capsule')) for (const c of S.capsules || []) if (c.opens <= today() && !c.seen) add(`capsule|${c.id}`, 'A time capsule is ready to open', `Made ${niceDate(c.made, true)}`, '#fun/capsule');
  for (const n of S.stickies || []) if (n.back && n.back <= today()) add(`note|${n.id}|${n.back}`, veil(n.text).split('\n')[0].slice(0, 80), `Your note on ${whereIs(n)}`, on('home/notes') && on('home') ? '#home/notes' : '#home');
  if (on('cash') && on('cash/cards')) for (const c of BGTidy.cards(S.cards)) if (c.state === 'soon') add(`card|${c.id}`, `${c.name} runs out ${niceDate(c.ends)}`, c.value ? `${fmt(c.value)} left on it` : 'Use it before then', '#cash/cards');
  const old = {}; for (const a of data.accounts) if (a.bank && a.balanceAt && a.kind !== 'bonds' && !(old[a.bank] < a.balanceAt)) old[a.bank] = a.balanceAt;
  for (const [bank, at] of Object.entries(old).sort((a, b) => (a[1] < b[1] ? -1 : 1))) if (S.stale?.[bank] !== 0 && daysBetween(at, today()) > 3) add(`bank|${bank}`, `Log in to ${bank}`, `Last read ${age(at)}`, LOGIN[bank] || '#everything');
  if (data.accounts.length && (!S.backupAt || daysBetween(S.backupAt, today()) > 30)) add('backup', 'Save a locked backup', S.backupAt ? `The last one was ${age(S.backupAt)}` : "You haven't saved one yet", '#setup');
  return out;
}
