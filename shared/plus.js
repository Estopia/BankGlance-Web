// Planning ahead: regular savers month by month, paying loans off sooner, student loans, and alerts you make yourself.
(function (root) {
  const { today, addDays, daysBetween, partsOf, isInterest } = root.BG, P = root.BGPlans, F = root.BGFun;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const middle = (l) => { const v = [...l].sort((a, b) => a - b), k = v.length >> 1; return v.length % 2 ? v[k] : Math.round((v[k - 1] + v[k]) / 2); };
  const later = (day, n) => P.dayIn(P.shiftMonth(P.monthOf(day), n), +day.slice(8));

  // ---- regular savers, month by month ----
  // What a usual month leaves, from the last six whole ones. Moving money to your own savings isn't spending, so it's still in here.
  function spareMonth(o, now = today()) {
    const real = P.realTx(o.tx, o.transfers, o.accounts), span = F.readDays(o.accounts, real), kept = [];
    for (let i = 1; i <= 6; i++) { const m = P.shiftMonth(P.monthOf(now), -i); if (span && `${m}-07` >= span.from) kept.push(P.monthTotals(real, o.learned, m).kept); }
    return { spare: kept.length >= 2 ? middle(kept) : null, months: kept.length };
  }
  // A saver you're only thinking about.
  function trySaver(t) {
    const dates = Array.from({ length: t.months }, (_, i) => later(t.start, i)), ends = later(t.start, t.months);
    const interest = Math.round(sum(dates, (d) => (t.each * t.rate / 100) * daysBetween(d, ends) / 365));
    return { dates, ends, interest, back: t.each * t.months + interest };
  }
  // `to` says where each one's money goes when it ends: 'spend' for everyday accounts, or one of your accounts. Until you say, it isn't leant on.
  function saversAhead(o, { to = {}, tries = [], buffer = 0 } = {}, now = today()) {
    const ends = Object.fromEntries(P.endings(o, now).map((x) => [x.a.id, x])), month = P.monthOf(now), list = [];
    for (const a of o.accounts) if (a.kind === 'regular') {
      const p = P.saverPlan(a, o.tx, o.transfers, now); if (p.over) continue;
      const dates = p.coming.map((on) => ({ on, amount: p.amount || 0 }));
      // With no end date it's taken to carry on, and says so.
      if (!p.ends && p.next) for (let i = 1; i < 12; i++) dates.push({ on: later(p.next, i), amount: p.amount || 0 });
      list.push({ id: a.id, a, name: a.name, dates, ends: p.ends, guess: !!p.ends && p.endsFrom !== 'typed', interest: ends[a.id]?.interest ?? null, back: ends[a.id]?.back ?? null, unknown: !p.amount, to: to[a.id] || null });
    }
    for (const t of tries) { const x = trySaver(t); list.push({ id: t.id, t, name: t.name, dates: x.dates.filter((d) => d >= now).map((on) => ({ on, amount: t.each })), ends: x.ends, interest: x.interest, back: x.back, begun: t.start < now, to: to[t.id] || null }); }
    const last = list.reduce((m, x) => (x.ends && P.monthOf(x.ends) > m ? P.monthOf(x.ends) : m), P.shiftMonth(month, 5)), usual = spareMonth(o, now);
    const everyday = sum(o.accounts.filter((a) => a.kind === 'everyday'), (a) => a.balance || 0), left = 1 - (+now.slice(8) - 1) / +P.dayIn(month, 31).slice(8);
    const months = []; let have = everyday;
    for (let m = month, i = 0; m <= last && i < 36; m = P.shiftMonth(m, 1), i++) {
      const pays = Object.fromEntries(list.map((x) => [x.id, sum(x.dates.filter((d) => P.monthOf(d.on) === m), (d) => d.amount)])), ending = list.filter((x) => x.ends && P.monthOf(x.ends) === m);
      const total = sum(Object.values(pays), (n) => n), back = sum(ending, (x) => x.back || 0), free = sum(ending.filter((x) => x.to === 'spend'), (x) => x.back || 0);
      if (usual.spare != null) have += Math.round(usual.spare * (i ? 1 : left)) - total + free;
      months.push({ month: m, pays, total, ending: ending.map((x) => x.id), back, have: usual.spare == null ? null : have, short: usual.spare != null && have < buffer });
    }
    const short = months.find((m) => m.short) || null, most = Math.max(0, ...months.map((m) => m.total));
    // 'yes' fits in a usual month. 'leans' only works by using what's already there.
    const answer = usual.spare == null || !list.length ? null : short ? 'no' : months.slice(1).some((m) => m.total > usual.spare) ? 'leans' : 'yes';
    const landing = {}; for (const x of list) if (x.to && x.back != null) landing[x.to] = (landing[x.to] || 0) + x.back;
    return { list, spare: usual.spare, used: usual.months, months, everyday, answer, short: short?.month || null, most, landing, back: sum(list, (x) => x.back || 0), interest: sum(list, (x) => x.interest || 0) };
  }

  // ---- paying it off faster ----
  // Goes through every payment on its own day, the same way You owe does. `extra` is once a month from a month's time, to one loan at a time.
  function payFaster(loans, { extra = 0, first = 'dear', roll = false } = {}, now = today()) {
    const open = loans.filter((l) => !l.done && l.now > 0 && l.next), far = addDays(now, 366 * 31);
    const L = open.map((l) => ({ l, rest: l.now, day: now, rate: (l.rate || 0) / 36500, interest: 0, clear: null }));
    const order = [...L].sort(first === 'small' ? (a, b) => a.rest - b.rest : (a, b) => (b.l.rate || 0) - (a.l.rate || 0) || a.rest - b.rest);
    // Puts money on one of them, and gives back what it didn't need.
    const pay = (x, amount, on) => {
      const n = x.rest * x.rate * Math.max(0, daysBetween(x.day, on)); x.rest += n; x.interest += n; if (on > x.day) x.day = on;
      const paid = Math.min(amount, Math.round(x.rest)); x.rest -= paid; if (x.rest < 1) { x.rest = 0; x.clear = on; } return amount - paid;
    };
    const spread = (amount, on) => { for (const x of order) { if (amount <= 0) break; if (!x.clear) amount = pay(x, amount, on); } };
    const events = L.flatMap((x) => { const from = x.l.next.on; return P.datesOf({ every: x.l.every, next: from }, from, far).map((on) => ({ on, x })); });
    if (extra > 0) for (let i = 1; i <= 372; i++) events.push({ on: later(now, i), extra: true });
    events.sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : !!a.extra - !!b.extra));
    for (const e of events) {
      if (L.every((x) => x.clear)) break;
      if (e.extra) spread(extra, e.on);
      else if (!e.x.clear) { const over = pay(e.x, e.x.l.pay, e.on); if (roll && over) spread(over, e.on); }
      else if (roll) spread(e.x.l.pay, e.on);
    }
    const all = L.every((x) => x.clear);
    return { clear: all && L.length ? L.map((x) => x.clear).sort().at(-1) : null, interest: all ? sum(L, (x) => Math.round(x.interest)) : null, list: order.map((x) => ({ id: x.l.id, name: x.l.name, clear: x.clear, interest: Math.round(x.interest) })), unrated: open.filter((l) => !l.rate).length, count: open.length };
  }

  // ---- student loans ----
  // Interest and write-off from GOV.UK on the day below. The starting points come from the payslip figures, so there's one place to change them.
  //   gov.uk/repaying-your-student-loan/what-you-pay and /when-your-student-loan-gets-written-off-or-cancelled
  const STUDENT = { checked: '2026-12-29', plans: { 1: { name: 'Plan 1', rate: 4.1, years: 25 }, 2: { name: 'Plan 2', rate: 4.1, top: 6, from: 2938500, to: 5288500, years: 30 }, 4: { name: 'Plan 4', rate: 4.1, years: 30 }, 5: { name: 'Plan 5', rate: 4.1, years: 40 }, post: { name: 'Postgraduate', rate: 6, years: 30 } } };
  const monthFrom = (f, plan) => (plan === 'post' ? f.post : f.loans[plan]).month * 100;
  const startsAt = (f, plan) => Math.round(monthFrom(f, plan) * 12 / 100) * 100;
  // The April one is written off. The oldest Plan 1 and 4 loans go by your 65th birthday instead.
  function writtenOff(l, born) {
    const by = `${l.due + STUDENT.plans[l.plan].years}-04`; if (!l.old || !['1', '4'].includes(l.plan)) return by; if (!born) return null;
    const old = `${+born.slice(0, 4) + 65}${born.slice(4, 7)}`; return l.plan === '1' || old < by ? old : by;
  }
  const rateAt = (plan, year) => { const p = STUDENT.plans[plan]; return p.top ? p.rate + (p.top - p.rate) * Math.min(1, Math.max(0, (year - p.from) / (p.to - p.from))) : p.rate; };
  // One month's repayment, as a payslip takes it: rounded down to the pound.
  const repay = (plan, pay, from) => Math.floor((Math.max(0, Math.round(pay / 12) - from) * (plan === 'post' ? 6 : 9)) / 10000) * 100;
  // Month by month until each is paid or written off. `raise` is what pay goes up by each April, and `lift` what the starting points do.
  function studentLoan(x, { pay = x.pay } = {}, now = today()) {
    const all = root.BGWork.PAY, year = P.taxYear(now), known = Object.keys(all).map(Number).sort((a, b) => b - a), f = all[year] || all[known[0]];
    const L = x.loans.map((l) => ({ ...l, name: STUDENT.plans[l.plan].name, rest: l.left, from: monthFrom(f, l.plan), starts: startsAt(f, l.plan), off: writtenOff(l, x.born), paid: 0, interest: 0, how: null, on: null, gone: 0 }));
    if (L.some((l) => !l.off)) return { need: 'born' };
    const years = {}; let earn = pay;
    for (let i = 1; i <= 780 && L.some((l) => !l.how); i++) {
      const m = P.shiftMonth(P.monthOf(now), i), y = P.taxYear(`${m}-28`), row = (years[y] ||= { year: y, paid: 0, interest: 0, left: 0 });
      if (m.endsWith('-04')) { earn *= 1 + (x.raise || 0) / 100; for (const l of L) l.from *= 1 + (x.lift || 0) / 100; }
      for (const l of L) {
        if (l.how) continue;
        if (m >= l.off) { l.how = 'off'; l.on = m; l.gone = Math.round(l.rest); l.rest = 0; continue; }
        const n = (l.rest * rateAt(l.plan, earn)) / 1200; l.rest += n; l.interest += n; row.interest += n;
        if (m >= `${l.due}-04`) { const p = Math.min(repay(l.plan, earn, l.from), Math.round(l.rest)); l.rest -= p; l.paid += p; row.paid += p; if (l.rest < 1) { l.rest = 0; l.how = 'paid'; l.on = m; } }
      }
      row.left = Math.round(sum(L, (l) => l.rest));
    }
    const month = sum(L, (l) => (P.monthOf(now) >= `${l.due}-04` ? repay(l.plan, pay, monthFrom(f, l.plan)) : 0));
    return { list: L.map(({ rest, from, ...l }) => ({ ...l, interest: Math.round(l.interest) })), years: Object.values(years).map((r) => ({ ...r, interest: Math.round(r.interest) })), month, paid: sum(L, (l) => l.paid), gone: sum(L, (l) => l.gone), on: L.map((l) => l.on).sort().at(-1), stale: !all[year], first: L.map((l) => l.due).sort()[0] };
  }

  // ---- alerts you make yourself ----
  // Every time one would have gone off since `from`. A week or month over the amount counts on the day it got there; one under it only once it has finished and been read.
  function hitsOf(o, x, now = today(), from = addDays(now, -91)) {
    const real = P.realTx(o.tx, o.transfers, o.accounts), dir = x.flow === 'in' ? 1 : -1, all = o.tx.filter((t) => !t.skip && !isInterest(t));
    const who = x.on === 'person' ? F.personKey(o, x.key) : x.on === 'shop' ? F.shopKey(o, x.key) : null;
    const list = (x.on === 'cat' ? real.filter((t) => t.amount < 0).map((t) => ({ t, amount: sum(partsOf(t, o.learned).filter((p) => p.cat === x.key), (p) => p.amount) })).filter((r) => r.amount)
      : (x.on === 'acc' ? all.filter((t) => t.acc === x.key) : x.on === 'person' ? all.filter((t) => F.personKey(o, t.desc) === who) : real.filter((t) => F.shopKey(o, t.desc) === who)).filter((t) => t.amount * dir > 0).map((t) => ({ t, amount: Math.abs(t.amount) })))
      .sort((a, b) => (a.t.date < b.t.date ? -1 : a.t.date > b.t.date ? 1 : a.t.id < b.t.id ? -1 : 1));
    if (x.per === 'one') return list.filter((r) => r.t.date >= from && r.t.date <= now && (x.way === 'over' ? r.amount > x.amount : r.amount < x.amount)).map((r) => ({ id: r.t.id, on: r.t.date, amount: r.amount, t: r.t }));
    const startOf = (d) => (x.per === 'week' ? root.BGWatch.monday(d) : `${d.slice(0, 7)}-01`), endOf = (d) => (x.per === 'week' ? addDays(d, 6) : P.dayIn(d.slice(0, 7), 31)), by = {}, out = [];
    for (const r of list) { const k = startOf(r.t.date), g = (by[k] ||= { total: 0, on: null }); g.total += r.amount; if (!g.on && g.total > x.amount) g.on = r.t.date; }
    if (x.way === 'over') { for (const [k, g] of Object.entries(by)) if (g.on && g.on >= from && g.on <= now) out.push({ id: k, on: g.on, amount: g.total, start: k }); }
    else {
      const a = x.on === 'acc' && o.accounts.find((y) => y.id === x.key), own = a && all.filter((t) => t.acc === a.id).map((t) => t.date).sort(), span = a ? own.length && { from: own[0], to: a.txAt || own.at(-1) } : F.readDays(o.accounts, real);
      if (span) for (let k = startOf(from); ; k = addDays(endOf(k), 1)) { const end = endOf(k); if (end >= now || end > span.to) break; if (k < span.from || end < from) continue; const total = by[k]?.total || 0; if (total < x.amount) out.push({ id: k, on: end, amount: total, start: k }); }
    }
    return out.sort((p, q) => (p.on < q.on ? -1 : 1));
  }
  // Each one with its last three months, and what's new. Nothing from before you made it, or more than two weeks old, is news.
  function ownAlerts(o, list = [], now = today()) {
    return list.map((x) => { const hits = hitsOf(o, x, now).reverse(); return { ...x, hits, fresh: x.off ? [] : hits.filter((h) => h.on >= x.made && daysBetween(h.on, now) <= 14 && !x.seen.includes(h.id)) }; });
  }

  // ---- shopping lists ----
  // Prices are only ever ones you typed. The food budget is what's left of it this month.
  const priceKey = (name) => root.BG.norm(name).trim();
  function basket(o, s, l, now = today()) {
    const items = l.items.map((i) => ({ ...i, total: i.price == null ? null : i.price * i.qty })), month = P.monthOf(now), real = P.realTx(o.tx, o.transfers, o.accounts), budget = root.BGEarn.budgetsFor(o, s, month).Groceries ?? null;
    const total = sum(items, (i) => i.total || 0), got = sum(items.filter((i) => i.got), (i) => i.total || 0), t = l.tx && o.tx.find((x) => x.id === l.tx), left = budget == null ? null : budget - (P.monthTotals(real, o.learned, month).cats.Groceries || 0);
    const near = l.done && !t ? real.filter((x) => x.amount < 0 && Math.abs(daysBetween(l.done, x.date)) <= 3 && !(s.lists || []).some((y) => y.tx === x.id)).map((x) => ({ x, food: partsOf(x, o.learned).some((p) => p.cat === 'Groceries') })).sort((a, b) => b.food - a.food || Math.abs(-a.x.amount - (got || total)) - Math.abs(-b.x.amount - (got || total))).slice(0, 6).map((r) => r.x) : [];
    return { ...l, items, total, got, unknown: items.filter((i) => i.price == null).length, budget, left, after: left == null ? null : left - total, t: t || null, off: t ? -t.amount - (got || total) : null, near };
  }

  // ---- trips ----
  // A booking is paid by the payments linked to it, plus anything you typed as paid in cash. What's left is still to pay.
  function bookingsOf(o, plan) {
    return (plan?.bookings || []).map((b) => { const list = b.txs.map((id) => o.tx.find((t) => t.id === id)).filter(Boolean), paid = sum(list, (t) => -t.amount) + b.cash; return { ...b, list, paid, left: Math.max(0, b.cost - paid) }; }).sort((a, b) => ((a.on || '9') < (b.on || '9') ? -1 : 1));
  }
  // Tagged payments are what's been spent. Linked ones are tagged as well, so each is only counted once, whichever way it got here.
  function tripPlan(o, s, tag, now = today()) {
    const plan = s.tripPlans?.[tag.id] || {}, bookings = bookingsOf(o, plan), r = root.BGWatch.tagTotals(o, tag, s.tagged), mine = new Set(bookings.flatMap((b) => b.txs)), tagged = new Set(r.list.map((t) => t.id));
    const cash = sum(bookings, (b) => b.cash) + sum(bookings.flatMap((b) => b.list).filter((t) => !tagged.has(t.id)), (t) => -t.amount), spent = r.total + cash, due = sum(bookings, (b) => b.left);
    const loose = r.list.filter((t) => !mine.has(t.id)), on = {}; for (const t of loose) on[t.date] = (on[t.date] || 0) - t.amount;
    const state = !tag.from ? null : now > tag.to ? 'over' : now >= tag.from ? 'on' : 'before', togo = !tag.from || state === 'over' ? 0 : daysBetween(state === 'on' ? now : tag.from, tag.to) + 1, left = tag.budget ? tag.budget - spent - due : null, spentToday = state === 'on' ? on[now] || 0 : 0;
    const days = tag.from ? Array.from({ length: Math.min(120, daysBetween(tag.from, tag.to) + 1) }, (_, i) => { const d = addDays(tag.from, i); return { date: d, n: i + 1, bookings: bookings.filter((b) => b.on === d), spent: on[d] || 0 }; }) : [];
    return { tag, bookings, spent, due, cash, state, togo, left, spentToday, perDay: left == null || !togo ? null : Math.floor((left + spentToday) / togo), days, starts: tag.from ? daysBetween(now, tag.from) : null, other: bookings.filter((b) => !b.on || !days.some((d) => d.date === b.on)), money: plan.money || null, count: plan.count !== false, loose };
  }
  // Bookings still to pay, for Forecast. One whose day has gone isn't guessed at: it needs its payment linking.
  function tripsDue(o, s, now = today()) {
    return (s.tags || []).filter((t) => s.tripPlans?.[t.id] && s.tripPlans[t.id].count !== false).flatMap((tag) => bookingsOf(o, s.tripPlans[tag.id]).map((b) => ({ id: `trip|${b.id}`, tag, name: `${b.name} (${tag.name})`, amount: -b.left, date: b.due || b.on })).filter((x) => x.amount && x.date && x.date >= now));
  }
  // What something abroad costs in pounds, in pence, with the card's own fee on top.
  const convert = (amount, m) => Math.round((amount / m.rate) * (1 + (m.fee || 0) / 100));

  // ---- a car or bike ----
  const GALLON = 4.54609, YEARLY = ['mot', 'tax', 'insurance'], FILL = /\b(shell|bp|esso|texaco|gulf|jet|murco|applegreen|petrol|diesel|fuel|pfs|pay at pump|filling)\b/i, FOOD = /\b(tesco|asda|sainsbury'?s?|morrisons?|co-?op|waitrose|costco)\b/i;
  // Miles to the gallon needs two full tanks with the mileage at each, and nothing missed in between.
  function vehicle(o, v, now = today()) {
    const fills = [...v.fills].sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : (a.miles || 0) - (b.miles || 0))), spans = []; let from = null, litres = 0;
    for (const f of fills) {
      if (f.missed || !f.litres) from = null;
      if (from) litres += f.litres;
      if (f.full && f.miles && f.litres) { if (from && f.miles > from.miles) spans.push({ id: f.id, on: f.on, miles: f.miles - from.miles, litres, mpg: (f.miles - from.miles) / (litres / 100 / GALLON) }); from = f; litres = 0; }
    }
    const read = [...fills, ...v.costs].filter((f) => f.miles).sort((a, b) => a.miles - b.miles), a = read[0], b = read.at(-1), miles = a && b ? b.miles - a.miles : 0, span = miles > 0 && a.on < b.on ? daysBetween(a.on, b.on) : 0;
    // The first fill was for miles before you started. A yearly cost is spread over its year, so one bill doesn't land on a few miles.
    const over = !span ? null : sum(fills.filter((f) => f.on > a.on && f.on <= b.on), (f) => f.cost) + sum(v.costs, (c) => (YEARLY.includes(c.kind) ? (c.amount * Math.max(0, daysBetween(c.on > a.on ? c.on : a.on, addDays(c.on, 365) < b.on ? addDays(c.on, 365) : b.on))) / 365 : c.on > a.on && c.on <= b.on ? c.amount : 0));
    const all = [...fills.map((f) => ({ ...f, kind: 'fuel', amount: f.cost })), ...v.costs].sort((x, y) => (x.on < y.on ? 1 : -1)), year = all.filter((c) => c.on > addDays(now, -365) && c.on <= now), kinds = {}; for (const c of year) kinds[c.kind] = (kinds[c.kind] || 0) + c.amount;
    const dates = YEARLY.map((k) => ({ kind: k, on: v[k] || null, days: v[k] ? daysBetween(now, v[k]) : null, early: k === 'mot' && v[k] ? addDays(later(v[k], -1), 1) : null })).filter((d) => d.on);
    return { ...v, fills: fills.reverse(), spans: spans.reverse(), mpg: spans.length ? sum(spans, (s) => s.miles) / (sum(spans, (s) => s.litres) / 100 / GALLON) : null, last: spans[0]?.mpg ?? null, miles, perMile: over == null ? null : over / miles, all, year: sum(year, (c) => c.amount), kinds, dates: dates.sort((x, y) => (x.on < y.on ? -1 : 1)), next: dates.filter((d) => d.days >= 0)[0] || null, at: b?.miles || null };
  }
  // Payments that look like fuel. A supermarket's own pumps are marked, since that could be food.
  function fuelIdeas(o, list = [], no = [], now = today()) {
    const used = new Set([...no, ...list.flatMap((v) => [...v.fills, ...v.costs].map((f) => f.tx)).filter(Boolean)]);
    return P.realTx(o.tx, o.transfers, o.accounts).filter((t) => t.amount < 0 && t.date >= addDays(now, -120) && !used.has(t.id) && FILL.test(t.desc)).sort((a, b) => (a.date < b.date ? 1 : -1)).map((t) => ({ t, maybe: FOOD.test(t.desc) || -t.amount < 500 }));
  }

  // ---- important dates ----
  // Never a number off the document. Costs are GOV.UK's for renewing online, checked on 29 Dec 2026: gov.uk/passport-fees and gov.uk/driving-licence-fees
  const DOCS = { passport: { name: 'Passport', remind: 180, cost: 10200 }, licence: { name: 'Driving licence', remind: 60, cost: 1400 }, railcard: { name: 'Railcard', remind: 30 }, card: { name: 'Bank card', remind: 30 }, other: { name: 'Something else', remind: 30 } };
  const docDates = (list = [], now = today()) => list.map((d) => { const days = daysBetween(now, d.ends); return { ...d, days, state: days < 0 ? 'over' : days <= d.remind ? 'soon' : 'fine' }; }).sort((a, b) => (a.ends < b.ends ? -1 : 1));

  root.BGPlus = { priceKey, basket, bookingsOf, tripPlan, tripsDue, convert, vehicle, fuelIdeas, DOCS, docDates, spareMonth, trySaver, saversAhead, payFaster, STUDENT, startsAt, studentLoan, hitsOf, ownAlerts };
  if (typeof module !== 'undefined') module.exports = root.BGPlus;
})(globalThis);
