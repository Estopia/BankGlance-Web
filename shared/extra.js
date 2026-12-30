// Low balances, the payday checklist, pots and big costs. No page and no saving, so it can all be tested alone.
(function (root) {
  const { addDays, daysBetween, today, nextPayday, categorise } = root.BG, P = root.BGPlans, W = root.BGWatch;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);

  // Accounts heading under an amount soon, counting what's due and what you usually spend from each. Ones with nothing going out are left alone.
  function lowSoon(o, { under = 0, days = 3 } = {}, now = today()) {
    const { events, everyday, real } = P.moneyMoves({ ...o, now }, addDays(now, days + 1));
    return everyday.map((a) => {
      const daily = P.usualSpend({ ...o, now }, real, a.id).daily, own = events.filter((e) => e.acc === a.id || e.to === a.id).map((e) => ({ ...e, amount: e.to === a.id ? -e.amount : e.amount })), outs = own.filter((e) => e.amount < 0);
      if (!daily && !outs.length) return null;
      let total = a.balance;
      for (let i = 0; i <= days; i++) {
        const date = addDays(now, i);
        for (const e of own) if (e.date === date) total += e.amount;
        if (i) total -= daily;
        if (total < under || (!i && a.balance < under)) return { a, on: date, total, already: a.balance < under, names: [...new Set(outs.filter((e) => e.date <= date).map((e) => e.name))] };
      }
      return null;
    }).filter(Boolean);
  }

  // ---- payday checklist ----
  // How your last pay is being shared out until the next: bills, savers, your own lines, and what's left to spend.
  // `others` is the rest of your income for the same stretch: what has already landed since, and what's expected before the next payday.
  function payShare(o, share = [], ticks = {}, now = today()) {
    const { accounts, tx, transfers, settings: s, learned } = o, kind = Object.fromEntries(accounts.map((a) => [a.id, a.kind])), real = P.realTx(tx, transfers, accounts);
    let last = nextPayday(s.payday, s.weekendsEarly, addDays(now, -40));
    for (let d = last; d <= now; d = nextPayday(s.payday, s.weekendsEarly, d)) last = d;
    const upNext = nextPayday(s.payday, s.weekendsEarly, now), near = daysBetween(now, upNext) <= 5 ? upNext : null;
    const find = (day) => real.filter((t) => t.amount >= 5000 && kind[t.acc] === 'everyday' && categorise(t, learned) === 'Income' && t.date >= addDays(day, -5) && t.date <= now && t.date <= addDays(day, 10)).sort((a, b) => b.amount - a.amount)[0];
    // Paid early counts as the next payday's.
    const early = near && find(near), day = early ? near : last, pay = early || find(last) || null, until = nextPayday(s.payday, s.weekendsEarly, day);
    if (!pay) return { pay: null, day, next: upNext, until, lines: [] };
    const from = pay.date, flow = P.moneyMoves({ ...o, now }, until), known = new Map();
    for (const x of flow.income) for (const t of x.paid) known.set(t.id, x);
    for (const i of P.invoiceList(o.invoices || [], real, o.names, now)) if (i.t && !known.has(i.t.id)) known.set(i.t.id, { id: `invoice|${i.id}`, name: i.who });
    const by = {}, more = (id, name, amount, got) => { const x = (by[id] ||= { id, name, got: 0, due: 0 }); x[got ? 'got' : 'due'] += amount; };
    for (const t of real) if (t.id !== pay.id && t.amount > 0 && kind[t.acc] === 'everyday' && t.date >= from && t.date <= now && known.has(t.id)) more(known.get(t.id).id, known.get(t.id).name, t.amount, true);
    // The next of the same monthly pay, when it might land a few days early, belongs to the payday after.
    const main = known.get(pay.id), often = ['week', '2weeks', '4weeks'].includes(main?.every);
    for (const e of flow.events) if (e.pay && e.amount > 0 && !(e.date >= addDays(until, -5) && (e.id.startsWith('pay|') || (main && !often && e.id.startsWith(`${main.id}|`))))) { const id = e.invoice ? e.id : e.id.split('|')[0]; more(id, e.name, e.amount, false); }
    const others = Object.values(by).sort((a, b) => b.got + b.due - a.got - a.due), got = pay.amount + sum(others, (x) => x.got), toCome = sum(others, (x) => x.due), money = got + toCome;
    const moved = (id) => sum(P.payIns(accounts.find((a) => a.id === id), tx, transfers).filter((p) => p.date >= from), (p) => p.amount);
    const up = P.upcoming(accounts, tx, transfers, o.bills, now, { orders: o.orders, until }).list, target = (x) => x.order?.sink?.id || (accounts.some((a) => a.id === x.id.split('|')[0]) ? x.id.split('|')[0] : null);
    const bills = up.filter((x) => !target(x)), listed = P.listedIn({ ...o, now }), gone = real.filter((t) => t.amount < 0 && t.date >= from && kind[t.acc] === 'everyday' && listed(t));
    const lines = [], due = sum(bills, (x) => x.amount), paid = sum(gone, (t) => -t.amount);
    if (due || paid) lines.push({ id: 'bills', type: 'bills', amount: due + paid, moved: paid, left: bills.length, done: !bills.length, list: bills });
    const ids = new Set(accounts.filter((a) => a.kind === 'regular').map((a) => a.id)); for (const x of up) if (target(x)) ids.add(target(x));
    for (const id of ids) {
      const a = accounts.find((x) => x.id === id), next = up.filter((x) => target(x) === id), had = moved(id), amount = sum(next, (x) => x.amount) + had;
      if (amount) lines.push({ id, type: 'saver', a, amount, moved: had, on: next[0]?.on || null, done: !next.length });
    }
    for (const x of share) {
      const a = accounts.find((y) => y.id === x.to) || null;
      // A saver that's already on the list isn't counted twice.
      if (a && lines.some((l) => l.id === a.id)) continue;
      const had = a ? moved(a.id) : 0, key = `share|${x.id}|${from}`;
      lines.push({ id: x.id, type: 'own', name: x.name, a, amount: x.amount, moved: had, key, own: x, done: a && had >= x.amount ? true : !!ticks[key], auto: !!a });
    }
    const rest = money - sum(lines, (l) => l.amount), days = Math.max(1, daysBetween(from, until));
    return { pay, others, got, due: toCome, money, day, next: upNext, until, lines, rest, perDay: Math.floor(rest / days), days, done: lines.filter((l) => l.done).length };
  }

  // ---- pots ----
  // Accounts that have pots, with what isn't in any. `short` is how much more the pots hold than the account does.
  function potList(pots = [], accounts) {
    return accounts.map((a) => ({ a, pots: pots.filter((p) => p.acc === a.id) })).filter((x) => x.pots.length).map((x) => { const free = (x.a.balance || 0) - sum(x.pots, (p) => p.amount); return { ...x, free: Math.max(0, free), short: Math.max(0, -free) }; });
  }

  // ---- big costs ahead ----
  // The next year's one-offs, and the least to put aside each month so that every one is covered in time.
  function costsAhead(s, accounts, now = today()) {
    const end = addDays(now, 365), next = (c) => { let d = c.date; if (c.yearly) for (let y = +now.slice(0, 4) - 1; d < now; y++) d = c.date.slice(5) === '02-29' ? addDays(`${y}-03-01`, -1) : y + c.date.slice(4); return d; };
    const all = [...root.BGKeep.withGifts((s.costs || []).map((c) => ({ ...c, on: next(c) })), s.gifts, now), ...W.yearlyPlan(s, now).map((y) => ({ id: y.id, name: y.name, amount: y.amount, on: y.on, bill: true, yearly: true }))].sort((a, b) => (a.on < b.on ? -1 : 1));
    const [k, id] = String(s.costsFrom || '').split(/:(.*)/s), pot = k === 'pot' && s.pots?.find((p) => p.id === id), acc = accounts.find((a) => a.id === (pot ? pot.acc : k === 'acc' ? id : null)) || null, have = pot ? pot.amount : acc?.balance || 0;
    const month = P.monthOf(now), apart = (d) => (+d.slice(0, 4) - +month.slice(0, 4)) * 12 + +d.slice(5, 7) - +month.slice(5);
    let run = 0, perMonth = 0, tight = null;
    // Counting this month, so something due this month has one go at it.
    const list = all.filter((c) => c.on >= now && c.on <= end).map((c) => { run += c.amount; const need = Math.max(0, run - have) / (apart(c.on) + 1); if (need > perMonth) { perMonth = need; tight = c; } return { ...c, days: daysBetween(now, c.on), covered: have >= run }; });
    return { list, total: run, have, acc, pot: pot || null, perMonth: Math.ceil(perMonth), tight, later: all.filter((c) => c.on > end), past: all.filter((c) => c.on < now), months: Array.from({ length: 12 }, (_, i) => { const m = P.shiftMonth(month, i); return { month: m, amount: sum(list.filter((c) => P.monthOf(c.on) === m), (c) => c.amount) }; }) };
  }

  // ---- receipts ----
  // Each with the days left to take it back and until its warranty ends. The soonest thing to do comes first.
  function receiptList(list = [], tx = [], now = today()) {
    const by = Object.fromEntries(tx.map((t) => [t.id, t])), left = (d) => (d ? daysBetween(now, d) : null);
    return list.map((r) => { const back = left(r.back), cover = left(r.cover), next = [back, cover].filter((n) => n != null && n >= 0).sort((a, b) => a - b)[0]; return { ...r, t: by[r.tx] || null, backIn: back, coverIn: cover, next: next ?? null, warn: back != null && back >= 0 && back <= 3 ? 'back' : cover != null && cover >= 0 && cover <= 14 ? 'cover' : null }; })
      .sort((a, b) => (a.next ?? 1e6) - (b.next ?? 1e6) || (a.on < b.on ? 1 : -1));
  }

  // ---- trip budgets ----
  // Things paid before you go come off the total first. What's left is shared over the days still to come, today included.
  function tripBudget(tag, r, now = today()) {
    if (!tag.budget || !tag.from) return null;
    const days = daysBetween(tag.from, tag.to) + 1, spent = r.total, left = tag.budget - spent, on = now >= tag.from && now <= tag.to;
    const spentToday = on ? r.days.find((d) => d.date === now)?.spent || 0 : 0, togo = now > tag.to ? 0 : on ? daysBetween(now, tag.to) + 1 : days;
    const perDay = togo ? Math.floor((left + spentToday) / togo) : 0;
    return { budget: tag.budget, spent, left, days, state: now > tag.to ? 'over' : on ? 'on' : 'before', day: on ? daysBetween(tag.from, now) + 1 : null, starts: daysBetween(now, tag.from), togo, perDay, spentToday, leftToday: on ? perDay - spentToday : null, before: sum(r.days.filter((d) => d.date < tag.from), (d) => d.spent), part: Math.max(0, spent / tag.budget) };
  }

  // ---- monthly report ----
  function report(o, month, { budgets = {} } = {}, now = today()) {
    const F = root.BGFun, real = P.realTx(o.tx, o.transfers, o.accounts), from = month + '-01', end = addDays(P.shiftMonth(month, 1) + '-01', -1), going = end >= now, to = going ? now : end, was = P.shiftMonth(month, -1), a = P.monthTotals(real, o.learned, month), b = P.monthTotals(real, o.learned, was, going ? +now.slice(8) : 31), hasWas = !!(b.in || b.out);
    const list = real.filter((t) => P.monthOf(t.date) === month), group = (l) => { const by = {}; for (const t of l) { const x = (by[F.shopKey(o, t.desc)] ||= { desc: t.desc, times: 0, amount: 0 }); x.times++; x.amount += Math.abs(t.amount); } return Object.values(by).sort((x, y) => y.amount - x.amount); };
    const points = P.history(o.accounts, o.tx, o.transfers, o.snapshots || {}, now).points, at = (d) => { const p = points.find((x) => x.date === d); return p?.sure ? p.total : null; };
    return { month, from, to, going, was, hasWas, in: a.in, out: a.out, kept: a.kept, inWas: b.in, outWas: b.out, days: daysBetween(from, to) + 1, count: list.length,
      cats: [...new Set([...Object.keys(a.cats), ...Object.keys(budgets)])].map((cat) => ({ cat, spent: a.cats[cat] || 0, was: b.cats[cat] || 0, budget: budgets[cat] ?? null })).sort((x, y) => y.spent - x.spent),
      shops: group(list.filter((t) => t.amount < 0)).slice(0, 8), incomes: group(list.filter((t) => t.amount > 0)).slice(0, 6), big: list.filter((t) => t.amount < 0).sort((x, y) => x.amount - y.amount).slice(0, 6),
      saved: sum(F.putAway(o, from, to), (t) => -t.amount), start: at(addDays(from, -1)), finish: at(to) };
  }

  root.BGExtra = { lowSoon, payShare, potList, costsAhead, receiptList, tripBudget, report };
  if (typeof module !== 'undefined') module.exports = root.BGExtra;
})(globalThis);
