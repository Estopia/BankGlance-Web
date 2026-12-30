// Regular savers, savings goals and month-by-month totals. Plain functions, worked out fresh from the saved data.
(function (root) {
  const { today, addDays, daysBetween, merchant, label, norm, similar, categorise, isInterest, notMine, nextPayday, nextDue } = root.BG || require('./core.js');
  const pad = (n) => String(n).padStart(2, '0');
  const monthOf = (d) => d.slice(0, 7);
  const shiftMonth = (m, n) => { const i = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + n; return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`; };
  const lastDay = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
  const dayIn = (m, day) => `${m}-${pad(Math.min(day, lastDay(m)))}`;
  const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);

  // Banks move standing orders that land on a weekend, Christmas or New Year's Day to the next working day.
  const closed = (d) => [0, 6].includes(new Date(d + 'T00:00:00Z').getUTCDay()) || /-(12-25|12-26|01-01)$/.test(d);
  const working = (d) => { while (closed(d)) d = addDays(d, 1); return d; };

  // Money going into a saver: from its own page, or from the other side when its own page hasn't been read.
  function payIns(acc, tx, transfers) {
    const own = tx.filter((t) => t.acc === acc.id && t.amount > 0 && !notMine(t));
    const spare = [...own];
    const outs = tx.filter((t) => {
      const x = t.amount < 0 && transfers.get(t.id);
      if (!x || x.other !== acc.id || x.why === 'pair') return false;
      const i = spare.findIndex((o) => o.amount === -t.amount && Math.abs(daysBetween(o.date, t.date)) <= 5);
      if (i >= 0) spare.splice(i, 1);
      return i < 0;
    });
    return [...own, ...outs].map((t) => ({ date: t.date, amount: Math.abs(t.amount) })).sort((a, b) => (a.date < b.date ? -1 : 1));
  }

  // The day of the month it's paid. A payment on Monday the 3rd still counts towards the 1st when the 1st was a Saturday.
  function usualPayIn(list) {
    const best = {};
    for (const p of list) if (!best[monthOf(p.date)] || p.amount >= best[monthOf(p.date)].amount) best[monthOf(p.date)] = p;
    const recent = Object.values(best).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 6);
    if (!recent.length) return null;
    let win = null;
    for (const { date } of recent) {
      const day = +date.slice(8);
      const times = recent.filter((p) => { const due = dayIn(monthOf(p.date), day); return p.date === due || p.date === working(due); }).length;
      if (!win || times > win.times) win = { day, times };
    }
    return { ...win, amount: recent[0].amount };
  }

  // The interest rate: what you typed, else what the bank's page said, else worked out from interest it has already paid.
  function rateOf(acc, tx) {
    if (acc.rate) return { rate: acc.rate, from: 'typed' };
    if (acc.seenRate) return { rate: acc.seenRate, from: 'bank' };
    const none = { rate: null, from: null };
    const own = tx.filter((t) => t.acc === acc.id).sort((a, b) => (a.date < b.date ? -1 : 1)), paid = own.filter(isInterest);
    if (!paid.length || acc.balance == null) return none;
    const opening = acc.balance - sum(own, (t) => t.amount), last = paid[paid.length - 1].date;
    // From the first pay-in if every payment has been read, otherwise between the first and last interest payments.
    const start = opening === 0 ? own[0].date : paid[0].date;
    const interest = sum(paid.filter((t) => opening === 0 || t.date > start), (t) => t.amount), days = daysBetween(start, last);
    if (days < 20 || interest < 20) return none;
    let area = 0, bal = opening, i = 0;
    for (let d = start; d < last; d = addDays(d, 1)) {
      while (i < own.length && own[i].date <= d) bal += own[i++].amount;
      if (bal < 0) return none;
      area += bal;
    }
    const rate = area ? Math.round((interest / area) * 365 * 1000) / 10 : 0;
    return rate >= 0.1 && rate <= 15 ? { rate, from: 'worked' } : none;
  }

  // When the saver was opened. If the pay-ins read don't cover the whole balance, the rest is taken as earlier months of the same amount.
  function firstPayIn(acc, list, usual, earned) {
    if (!list.length) return null;
    const short = (acc.balance || 0) - earned - sum(list, (p) => p.amount);
    const missing = short > 0 ? Math.round(short / usual.amount) : 0;
    if (!missing) return { date: list[0].date, sure: short === 0 };
    return { date: dayIn(shiftMonth(monthOf(list[0].date), -missing), usual.day), sure: false };
  }

  // Everything that moved an account's balance. The far side of a transfer counts too, even if this account's own page hasn't been read.
  function movesOf(acc, tx, transfers) {
    const own = tx.filter((t) => t.acc === acc.id), spare = [...own], far = [];
    for (const t of tx) {
      const x = transfers.get(t.id);
      if (t.acc === acc.id || x?.other !== acc.id || x.why === 'pair') continue;
      const i = spare.findIndex((o) => o.amount === -t.amount && Math.abs(daysBetween(o.date, t.date)) <= 5);
      if (i >= 0) spare.splice(i, 1); else far.push({ date: t.date, amount: -t.amount, desc: '', other: t.acc });
    }
    return own.concat(far);
  }

  // Interest earned but not paid out yet: each day's balance since the last interest payment, at today's rate.
  // With none paid yet it counts from the first pay-in, filling in unread months of a regular saver with its usual amount.
  // Null when there isn't enough to go on. `sure` is false when any of it had to be filled in or starts part-way through.
  function accrued(acc, tx, transfers, now = today()) {
    if (!acc.rate || acc.balance == null) return null;
    const moves = movesOf(acc, tx, transfers).filter((t) => t.date <= now), paid = moves.filter((t) => isInterest(t)).map((t) => t.date).sort();
    let from = paid[paid.length - 1] || null, opening = acc.balance - sum(moves.filter((t) => !from || t.date > from), (t) => t.amount), sure = true;
    const later = moves.filter((t) => !from || t.date > from).map((t) => ({ date: t.date, amount: t.amount }));
    if (!from) {
      if (!moves.length) return null;
      from = moves.reduce((d, t) => (t.date < d ? t.date : d), now); sure = opening === 0;
      if (acc.kind === 'regular' && opening > 0) {
        const list = payIns(acc, tx, transfers), usual = usualPayIn(list), missing = usual ? Math.round(opening / usual.amount) : 0, first = monthOf(from);
        for (let i = 1; i <= missing && i <= 24; i++) { const date = dayIn(shiftMonth(first, -i), usual.day); later.push({ date, amount: usual.amount }); opening -= usual.amount; if (date < from) from = date; }
        // Older than a year, so interest has probably been paid that hasn't been read.
        if (daysBetween(from, now) > 370) return null;
        opening = Math.max(0, opening);
      }
    }
    if (opening < 0) return null;
    const area = opening * daysBetween(from, now) + sum(later, (t) => t.amount * daysBetween(t.date, now));
    return { pence: Math.max(0, Math.round((area * acc.rate) / 36500)), from, sure };
  }

  // The next pay-in to each regular saver that a bank's own standing order list gives a date for: { account id: { on, amount } }.
  // Every page works from this, so the money Plan takes off is the same money Savings counts as going in.
  function bookedIn({ accounts, tx, transfers, orders = [] }, now = today()) {
    const out = {};
    for (const o of readyOrders(orders, accounts, tx, transfers, now)) if (o.source === 'bank' && o.sink?.kind === 'regular' && (o.every || 'month') === 'month' && o.next && o.when === o.next && !(out[o.sink.id]?.on <= o.when)) out[o.sink.id] = { on: o.when, amount: o.amount };
    return out;
  }
  const saverOf = (o, a, now = o.now || today()) => saverPlan(a, o.tx, o.transfers, now, o.orders?.length ? bookedIn(o, now)[a.id] : null);
  // Whether a saver still takes money on a day. The 13th month is never paid when the 12 months are counted from the first payment,
  // unless the bank has a date for it before the saver ends.
  const takes = (p, d) => !p.ends || (d < p.ends && (p.endsFrom === 'typed' || monthOf(d) < monthOf(p.ends) || d === p.booked?.on));

  // What you typed wins. Otherwise a saver lasts 12 months from its first payment, and its limit is the most paid in during one month.
  function saverPlan(account, tx, transfers, now = today(), booked = null) {
    const list = payIns(account, tx, transfers), usual = usualPayIn(list), month = monthOf(now);
    const found = rateOf(account, tx), acc = { ...account, rate: found.rate };
    // Interest the bank has already added.
    const earned = sum(tx.filter((t) => t.acc === acc.id && isInterest(t)), (t) => t.amount);
    let endsFrom = acc.ends ? 'typed' : null, limitFrom = acc.limit ? 'typed' : null;
    const first = firstPayIn(acc, list, usual, earned);
    if (!acc.ends) {
      const ends = first && dayIn(shiftMonth(monthOf(first.date), 12), +first.date.slice(8));
      // A date that's already gone means it isn't a plain 12-month saver, so don't guess.
      if (ends > now) { acc.ends = ends; endsFrom = first.sure ? 'first' : 'guess'; }
    }
    if (!acc.limit && list.length) {
      const by = {};
      for (const p of list) by[monthOf(p.date)] = (by[monthOf(p.date)] || 0) + p.amount;
      acc.limit = Math.max(...Object.values(by)); limitFrom = 'most';
    }
    const paid = sum(list.filter((p) => monthOf(p.date) === month), (p) => p.amount);
    const day = acc.payDay || usual?.day || (booked ? +booked.on.slice(8) : null);
    const sure = !!acc.payDay || (usual?.times || 0) >= 2 || !!booked;
    const over = !!acc.ends && acc.ends <= now;
    const amount = booked ? booked.amount : usual ? Math.min(usual.amount, acc.limit || Infinity) : null, runs = { ends: acc.ends, endsFrom, booked };
    const due = day && working(dayIn(month, day));
    const missed = !over && !!day && !!list.length && !paid && due < now && !(booked && monthOf(booked.on) === month);
    let coming = [];
    if (day && !over) {
      for (let m = paid || due < now ? shiftMonth(month, 1) : month, i = 0; i < 60; m = shiftMonth(m, 1), i++) {
        const d = working(dayIn(m, day));
        if (!takes(runs, d)) break;
        coming.push(d);
        if (!acc.ends) break;
      }
    }
    // The bank's own date takes the place of the one worked out for that month, and nothing goes in before it.
    if (booked && !over && takes(runs, booked.on)) { coming = [booked.on, ...coming.filter((d) => monthOf(d) > monthOf(booked.on))]; if (!acc.ends) coming.length = 1; }
    // How many months the saver runs for in all.
    const count = (m) => +m.slice(0, 4) * 12 + +m.slice(5, 7);
    const term = first && acc.ends ? count(acc.ends) - count(first.date) : null;
    const grow = (p, from, to) => (p * acc.rate / 100) * daysBetween(from, to) / 365;
    let interest = null, partial = false, future = null;
    if (acc.rate && acc.ends && !over && acc.balance != null) {
      // Interest already earned can only be worked out when the pay-ins read add up to the balance.
      const whole = list.length && sum(list, (p) => p.amount) + earned === acc.balance;
      partial = !whole;
      future = grow(acc.balance, now, acc.ends) + sum(coming, (d) => grow(amount || 0, d, acc.ends));
      interest = Math.round(future + (whole ? earned + (accrued(acc, tx, transfers, now)?.pence || 0) : 0)); future = Math.round(future);
    }
    return {
      rate: found.rate, rateFrom: found.from, ends: acc.ends || null, endsFrom, limitFrom, paid, limit: acc.limit || null, left: acc.limit ? Math.max(0, acc.limit - paid) : null,
      booked, day, sure, times: usual?.times || 0, typed: !!acc.payDay, amount, next: coming[0] || null, coming, missed, read: list.length,
      over, daysLeft: acc.ends && !over ? daysBetween(now, acc.ends) : null, toCome: acc.ends ? coming.length : null, interest, partial, future,
      earned, term,
      atEnd: interest == null ? null : acc.balance + coming.length * (amount || 0) + interest - (partial ? 0 : earned),
    };
  }

  // A rough year's interest, or up to the end date if that's sooner, for ordinary savings.
  // When each saver finishes and about how much comes back, soonest first. Ones that finished in the last month stay on for a while.
  function endings({ accounts, tx, transfers, orders }, now = today()) {
    return accounts.filter((a) => ['regular', 'savings'].includes(a.kind)).map((a) => {
      const p = a.kind === 'regular' ? saverOf({ accounts, tx, transfers, orders }, a, now) : null, ends = p ? p.ends : a.ends;
      if (!ends || daysBetween(ends, now) > 31) return null;
      const over = ends <= now, rate = rateOf(a, tx).rate, days = daysBetween(now, ends), base = a.balance == null ? null : a.balance + (p && !over ? p.toCome * (p.amount || 0) : 0);
      const interest = over ? null : p ? p.interest : rate && a.balance != null ? Math.round((a.balance * rate / 100) * days / 365) : null;
      return { a, ends, over, days, interest, guess: !!p && p.endsFrom !== 'typed', back: over ? a.balance : p?.atEnd ?? (base == null ? null : base + (interest || 0)) };
    }).filter(Boolean).sort((x, y) => (x.ends < y.ends ? -1 : 1));
  }
  function simpleInterest(acc, now = today()) {
    if (!acc.rate || acc.balance == null || (acc.ends && acc.ends <= now)) return null;
    const days = Math.min(365, acc.ends ? daysBetween(now, acc.ends) : 365);
    return { pence: Math.round((acc.balance * acc.rate / 100) * days / 365), toEnd: !!acc.ends && daysBetween(now, acc.ends) <= 365 };
  }

  // Saver payments due before payday, so they aren't counted as free to spend. Only when the day is known, not guessed from one payment.
  // `moved` are bills that turned out to be your own money on its way to a saver, so the saver is listed even on thinner evidence.
  function saverBills(accounts, tx, transfers, bills, now = today(), moved = []) {
    return accounts.filter((a) => a.kind === 'regular').map((a) => ({ a, p: saverPlan(a, tx, transfers, now) }))
      .filter(({ p }) => p.next && p.amount && (p.sure || moved.some((b) => b.amount === p.amount && Math.abs(b.day - p.day) <= 5)) && !bills.some((b) => b.amount === p.amount && Math.abs(b.day - p.day) <= 3))
      .map(({ a, p }) => ({ id: a.id, name: `Into ${a.name}`, bank: a.bank, amount: p.amount, day: p.day, on: p.next, ends: p.ends }));
  }

  // ---- standing orders ----
  const STEP = { week: 7, '2weeks': 14, '4weeks': 28 }, MONTHS = { month: 1, quarter: 3, half: 6, year: 12 };
  const apart = (a, b) => { const off = Math.abs(a - b); return Math.min(off, 31 - off); };
  const saysOrder = (d) => /\bstanding order\b|\bs\/o\b|\bsto\b/i.test(d), saysDebit = (d) => /\bdirect debit\b|\bd\/d\b/i.test(d);

  // Companies nearly always take Direct Debits, so only people are suggested: "J JONES" or "MRS A SMITH", or a full name the bank itself calls a standing order.
  const COMPANY = /&|\b(ltd|limited|plc|llp|inc|co|company|group|services?|sports?|leis(ure)?|gym|fitness|clubs?|council|trust|charity|insurance|energy|finance|bank|loans?|homes?|housing|lettings?|property|properties|schools?|colleges?|university|uni|academy|nursery|nhs|hospital|clinic|surgery|library|hotel|garage|stores?|shops?|salon|barbers?|studios?|solutions|centre|center|repayments?|church|society|association|membership|online|uk|the)\b|\.(com|co|uk|org)/i;
  const toPerson = (t) => {
    const name = label(t.desc).trim();
    if (COMPANY.test(name) || categorise({ amount: t.amount, desc: t.desc.replace(/\brent\b/i, '') }) !== 'Other') return false;
    return /^((mr|mrs|miss|ms|mx|dr)\.? [a-z]|[a-z] ([a-z] )?[a-z'-]{2,}\b)/i.test(name) || (saysOrder(t.desc) && !saysDebit(t.desc) && /^[a-z'-]{2,} [a-z'-]{2,}/i.test(name));
  };

  // The dates something is paid, from today up to (not including) `until`. `after` is the last time it was seen going out.
  function datesOf(o, now, until, after = null) {
    const out = [], how = o.every || 'month', gap = STEP[how];
    const ok = (d) => d >= now && d < until && !(after && daysBetween(after, d) <= (gap || 28) / 2);
    if (gap) {
      let d = o.next || (after ? addDays(after, gap) : null);
      while (d && d < now) d = addDays(d, gap);
      for (; d && d < until; d = addDays(d, gap)) if (ok(d)) out.push(d);
      return out;
    }
    const day = o.day || (o.next && +o.next.slice(8));
    if (!day || (how !== 'month' && !o.next)) return out;
    let m = o.next ? monthOf(o.next) : monthOf(now);
    // The date the bank gave is exact, unless it has passed since the list was read.
    if (o.next && o.next >= now) { if (ok(o.next)) out.push(o.next); m = shiftMonth(m, MONTHS[how]); } else m = shiftMonth(m, o.next ? 0 : -1);
    for (let i = 0; i < 400; i++, m = shiftMonth(m, MONTHS[how])) {
      const d = working(dayIn(m, day));
      if (d >= until) break;
      if (ok(d)) out.push(d);
    }
    return out;
  }

  // Your own money can be called one thing on the bank's list and another on the payment, so there the account, amount and day are enough.
  // Fills in what a standing order's own row doesn't say: which accounts it goes between, and when it was last seen.
  function readyOrders(orders, accounts, tx, transfers, now = today()) {
    const byId = Object.fromEntries(accounts.map((a) => [a.id, a])), used = new Set();
    return (orders || []).filter((o) => !o.hide).map((o) => {
      const at = accounts.filter((a) => a.bank === o.bank), spending = at.filter((a) => a.kind === 'everyday');
      const from = byId[o.acc] || (o.from && at.find((a) => a.last4 === o.from)) || null, day = o.day || (o.next ? +o.next.slice(8) : null);
      const called = (t) => (o.pay && merchant(t.desc) === o.pay) || similar(o.name, t.desc) || (norm(o.name).length >= 5 && norm(t.desc).includes(norm(o.name))) || (norm(o.ref || '').length >= 4 && norm(t.desc).includes(norm(o.ref)));
      const paid = tx.filter((t) => t.amount === -o.amount && (from ? t.acc === from.id : !o.bank || byId[t.acc]?.bank === o.bank) && (STEP[o.every] || !day || apart(+t.date.slice(8), day) <= 5) && (called(t) || (from && day && transfers.has(t.id) && apart(+t.date.slice(8), day) <= 3))).sort((x, y) => (x.date < y.date ? 1 : -1));
      const ends = paid.map((t) => ({ t, to: transfers.get(t.id)?.other })).filter((x) => x.to && byId[x.to]);
      let to = byId[o.to] || (o.toLast4 && accounts.filter((a) => a.last4 === o.toLast4).length === 1 && accounts.find((a) => a.last4 === o.toLast4)) || null;
      // Two orders for the same amount to your own name go to different accounts, so each is only claimed once.
      if (!to) to = byId[ends.find((x) => !used.has(`${x.to}|${o.amount}`))?.to] || null;
      if (to) used.add(`${to.id}|${o.amount}`);
      const own = to ? ends.filter((x) => x.to === to.id).map((x) => x.t) : [], last = (own.length ? own : paid)[0]?.date || null;
      const src = from || byId[(own.length ? own : paid)[0]?.acc] || (spending.length === 1 ? spending[0] : null);
      const best = { ...o, src, sink: to, last, day, bank: src?.bank || o.bank || null };
      best.when = datesOf(best, now, addDays(now, 400), last)[0] || null;
      const read = src && tx.reduce((d, t) => (t.acc === src.id && t.date > d ? t.date : d), '');
      // A monthly one that should have gone out by the last time its account was read, but didn't.
      best.quiet = !!last && !STEP[o.every] && (o.every || 'month') === 'month' && daysBetween(last, read) > 38;
      return best;
    });
  }

  // Payments that look like standing orders but that no bank has listed. Each needs a yes or no from you.
  function orderGuesses(orders, accounts, tx, transfers, no = {}, now = today()) {
    const byId = Object.fromEntries(accounts.map((a) => [a.id, a])), groups = {};
    for (const t of tx) {
      const a = byId[t.acc];
      if (t.amount >= 0 || !['everyday', 'savings'].includes(a?.kind)) continue;
      const x = transfers.get(t.id), said = saysOrder(t.desc);
      if (saysDebit(t.desc) && !said) continue;
      if (!x && !toPerson(t)) continue;
      const to = byId[x?.other] ? x.other : null, pay = merchant(t.desc);
      (groups[[t.acc, to ? '' : pay, -t.amount, to || ''].join('|')] ||= { acc: t.acc, to, pay, name: label(t.desc), amount: -t.amount, list: [], said: false }).list.push({ date: t.date, amount: -t.amount });
      if (said && !saysDebit(t.desc)) groups[[t.acc, to ? '' : pay, -t.amount, to || ''].join('|')].said = true;
    }
    const found = [];
    for (const [key, g] of Object.entries(groups)) {
      const list = g.list.sort((a, b) => (a.date < b.date ? -1 : 1)), last = list[list.length - 1].date, gaps = list.slice(-5).map((p, i, l) => (i ? daysBetween(l[i - 1].date, p.date) : 7)).slice(1);
      const base = { key, acc: g.acc, to: g.to, pay: g.pay, name: g.name, amount: g.amount, last };
      if (gaps.length >= 3 && gaps.every((n) => n >= 6 && n <= 8) && daysBetween(last, now) <= 14) { found.push({ ...base, every: 'week', day: +last.slice(8), times: gaps.length + 1 }); continue; }
      const u = usualPayIn(list), months = new Set(list.map((p) => monthOf(p.date))).size;
      if (daysBetween(last, now) > 40 || list.length > months * 1.5 || !(u.times >= 2 || (g.said && list.length === 1))) continue;
      found.push({ ...base, every: 'month', day: u.day, times: u.times });
    }
    // A saver that's paid every month from an account that hasn't been read.
    for (const a of accounts) if (a.kind === 'regular' && !found.some((f) => f.to === a.id)) {
      const p = saverPlan(a, tx, transfers, now);
      if (p.next && p.amount && p.times >= 2) found.push({ key: ['?', '', p.amount, a.id].join('|'), acc: null, to: a.id, pay: null, name: `Into ${a.name}`, amount: p.amount, every: 'month', day: p.day, times: p.times, last: null });
    }
    // Take away the ones already on the list, each accounting for one guess at most.
    const left = [...found], ready = readyOrders((orders || []).map((x) => ({ ...x, hide: false })), accounts, tx, transfers, now);
    // Sure matches first, then ones where only the account, amount and day agree.
    let open = ready;
    for (const least of [2, 0]) open = open.filter((o) => {
      const fits = (g) => g.key === o.key || (g.amount === o.amount && (!o.day || STEP[o.every] || apart(g.day, o.day) <= 5) && (!g.acc || !o.src || g.acc === o.src.id) && (o.sink ? !g.to || g.to === o.sink.id : true));
      const good = left.filter(fits).sort((x, y) => score(y) - score(x));
      function score(g) { return (g.key === o.key ? 8 : 0) + (g.to && g.to === o.sink?.id ? 4 : 0) + (similar(g.name, o.name) ? 2 : 0) + (g.acc === o.src?.id ? 1 : 0); }
      if (!good.length || score(good[0]) < least) return true;
      left.splice(left.indexOf(good[0]), 1);
      return false;
    });
    return left.filter((g) => !Object.hasOwn(no, g.key)).sort((a, b) => b.amount - a.amount);
  }

  // Everything due to leave. A saved bill can turn out to be you moving money between your own accounts, once both sides have been read.
  // Then it isn't a bill: the saver it ends up in is listed instead, or nothing if it only reaches another everyday account.
  // With `until`, lists every time each one is paid before then. Without, just the next.
  // Yearly bills join the rest, on the day each is next due. One paid a little early counts as this year's.
  function yearlyNext({ yearly = [], tx }, now = today()) {
    return yearly.map((y) => {
      const at = (n) => dayIn(`${n}-${y.date.slice(5, 7)}`, +y.date.slice(8)), paid = tx.filter((t) => t.amount < 0 && merchant(t.desc) === (y.key || merchant(y.name))).map((t) => t.date);
      let n = +now.slice(0, 4);
      while (at(n) < now || paid.some((d) => d <= now && Math.abs(daysBetween(d, at(n))) <= 40)) n++;
      return { ...y, on: at(n) };
    }).sort((a, b) => (a.on < b.on ? -1 : 1));
  }
  // ---- money you owe ----
  // What's left on each thing you're paying off, going by payments since you typed it in, and when it'll be clear.
  function loanList(loans, tx, names = {}, now = today()) {
    const taken = new Set(), all = loans || [];
    return all.map((l) => {
      const alone = all.filter((x) => norm(x.who) === norm(l.who)).length === 1, near = (n) => Math.abs(n - l.pay) <= Math.max(1, l.pay * 0.02);
      // Two things paid to the same company are told apart by the amount.
      const read = tx.filter((t) => t.amount < 0 && t.date > l.from && !taken.has(t.id) && !l.no?.includes(t.id) && (root.BG.fits(l.who, t.desc, names) || similar(l.who, payerName(t.desc))) && (alone || near(-t.amount)));
      for (const t of read) taken.add(t.id);
      const paid = [...read.map((t) => ({ id: t.id, on: t.date, amount: -t.amount, t })), ...(l.paid || [])].sort((a, b) => (a.on < b.on ? 1 : -1)), rate = (l.rate || 0) / 36500;
      // Interest builds up on what's left between one payment and the next.
      let left = l.left, at = l.from, interest = 0;
      const grow = (to) => { const n = left * rate * Math.max(0, daysBetween(at, to)); left += n; interest += n; if (to > at) at = to; };
      for (const p of [...paid].reverse()) { grow(p.on); left = Math.max(0, left - p.amount); }
      grow(now); left = Math.round(left);
      const dates = left ? datesOf({ every: l.every, next: l.next }, l.next, addDays(l.next, 366 * 31)).slice(paid.length) : [], coming = [];
      let rest = left, day = now, toCome = 0, clear = null;
      for (const on of dates) {
        const n = rest * rate * Math.max(0, daysBetween(day, on)); rest += n; toCome += n; if (on > day) day = on;
        const amount = Math.min(l.pay, Math.round(rest)); coming.push({ on, amount }); rest -= amount;
        if (rest < 1) { clear = on; break; }
      }
      const next = coming[0] || null;
      return { ...l, paid, now: left, done: !left, sofar: sum(paid, (p) => p.amount), coming, next, late: !!next && next.on < now, clear, never: !!left && !clear, interest: Math.round(toCome), part: l.left ? Math.min(1, Math.max(0, 1 - left / l.left)) : 1 };
    });
  }
  // As bills, so they come off what's safe to spend. One that's also saved as a bill is only counted there.
  const loanBills = (s, now) => loanList(s.loans, s.tx, s.names, now).filter((l) => l.next && !s.bills.some((b) => b.amount === l.pay && similar(b.name, l.who))).map((l) => ({ id: l.id, name: l.who, amount: l.next.amount, key: null, day: +l.next.on.slice(8), on: l.next.on < now ? now : l.next.on, loan: true, dates: l.coming.map((c) => ({ ...c, on: c.on < now ? now : c.on })) }));
  const billsOf = (s, now = today()) => [...s.bills, ...loanBills(s, now), ...yearlyNext(s, now).map((y) => ({ id: y.id, name: y.name, amount: y.amount, key: y.key, day: +y.on.slice(8), on: y.on, yearly: true }))];

  function upcoming(accounts, tx, transfers, bills, now = today(), { orders = [], until = null } = {}) {
    const kind = Object.fromEntries(accounts.map((a) => [a.id, a.kind]));
    const goes = (b) => {
      const key = merchant(b.name);
      const near = (t) => apart(+t.date.slice(8), b.day) <= 5;
      const paid = tx.filter((t) => t.amount < 0 && merchant(t.desc) === key && Math.abs(-t.amount - b.amount) <= b.amount * 0.05 && near(t)).sort((x, y) => (x.date < y.date ? 1 : -1)).slice(0, 3);
      const mine = paid.filter((t) => transfers.has(t.id));
      if (!paid.length || !transfers.has(paid[0].id) || mine.length * 2 <= paid.length) return null;
      return kind[mine.map((t) => transfers.get(t.id).other).find((id) => kind[id])] || 'unknown';
    };
    const own = [], rest = [];
    for (const b of bills) { const to = goes(b); (to ? own : rest).push({ b, to }); }
    const real = rest.map((x) => x.b), moved = own.map((x) => x.b);
    const all = readyOrders(orders, accounts, tx, transfers, now).filter((o) => o.when && (!o.src || o.src.kind === 'everyday'));
    const spare = [...real];
    const ordered = all.filter((o) => o.sink?.kind !== 'everyday').filter((o) => {
      // The same thing saved as a bill and listed as a standing order only counts once.
      const i = o.sink ? -1 : spare.findIndex((b) => b.amount === o.amount && o.day && apart(b.day, o.day) <= 3);
      if (i >= 0) spare.splice(i, 1);
      return i < 0;
    });
    // One that pays a saver takes the place of that saver's own line.
    const covered = new Set(ordered.map((o) => o.sink?.id).filter(Boolean));
    let savers = saverBills(accounts, tx, transfers, real.filter((b) => !b.yearly), now, moved).filter((s) => !covered.has(s.id));
    for (const o of ordered) if (!o.sink) { const i = savers.findIndex((s) => s.amount === o.amount && o.day && apart(s.day, o.day) <= 3); if (i >= 0) savers = savers.filter((_, k) => k !== i); }
    const line = (o) => ({ id: o.id, name: o.sink ? `Into ${o.sink.name}` : o.name, bank: o.sink ? o.sink.bank : o.bank, amount: o.amount, day: o.day || +o.when.slice(8), on: o.when, order: o });
    const orderLines = ordered.map(line);
    // Heading somewhere other than an everyday account, with nothing listed for it: still money you can't spend.
    const kept = own.filter(({ b, to }) => to !== 'everyday' && ![...savers, ...orderLines].some((s) => s.amount === b.amount && apart(s.day, b.day) <= 5)).map((x) => x.b);
    const spread = (x) => {
      if (x.order) return datesOf(x.order, now, until || (STEP[x.order.every] ? addDays(now, 31) : addDays(x.on, 1)), x.order.last).map((on, i) => ({ ...x, id: i ? `${x.id}|${on}` : x.id, on }));
      if (x.dates) return x.dates.filter((d) => d.on < (until || addDays(now, 31))).map((d, i) => ({ ...x, id: i ? `${x.id}|${d.on}` : x.id, on: d.on, amount: d.amount }));
      if (!until) return [x];
      if (x.yearly) return x.on < until ? [x] : [];
      const out = [], start = x.on || nextDue(x.day, now), ends = x.ends;
      for (let m = monthOf(start), on = start; on < until && !(ends && on >= ends); m = shiftMonth(m, 1), on = x.on ? working(dayIn(m, x.day)) : dayIn(m, x.day)) if (on >= start) out.push({ ...x, on, id: out.length ? `${x.id}|${on}` : x.id });
      return out;
    };
    // A saver takes nothing more once its pay-ins are done.
    const plans = {}, still = (x) => {
      const a = x.order ? x.order.sink : accounts.find((y) => y.id === x.id.split('|')[0]);
      return a?.kind !== 'regular' || takes(plans[a.id] ||= saverOf({ accounts, tx, transfers, orders }, a, now), x.on);
    };
    return { list: [...[...real, ...kept].flatMap(spread), ...[...savers, ...orderLines].flatMap(spread).filter(still)], between: all.filter((o) => o.sink?.kind === 'everyday').map(line).flatMap(spread), own: new Set(moved.filter((b) => !kept.includes(b)).map((b) => b.id)) };
  }

  // ---- income: who pays you, how often, and how much to expect ----
  // Who a payment is from. Banks put "faster payment received" before the name, and invoice numbers and months after it.
  const payerName = (desc) => {
    const d = label(desc).replace(/^.*\b(?:receipts?|received|credit)\b.*?\bfrom\s+/i, '').replace(/^(?:faster payments?( receipts?)?|bank giro credit|bank credit|bacs|bgc|fpi)\b[\s:,-]*(?:ref\.?\s*)?/i, '');
    // Invoice and reference numbers aren't part of the name, and some hold a National Insurance number.
    const name = d.replace(/(?<=\w)[\s,:#-]+(inv|invoice)\b.*$/i, '').replace(/\b\w*\d{4,}\w*\b/g, ' ').replace(/\s+/g, ' ').trim();
    return /[a-z]{2}/i.test(name) ? name.replace(/(?<=\w)[\s-]+payab\w*$/i, '') : label(desc);
  };
  // What your own names are kept under. The same whether it's given the bank's full wording or the tidied name.
  const nameKey = (text) => merchant(payerName(text));
  const payer = (desc) => norm(payerName(desc)).replace(/\b(inv|invoice|invoices|ref|payment|payments|ltd|limited|jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december|\w*\d\w*)\b/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 2).join(' ') || norm(desc);
  // Whether a payment is from one of these payers, or from a name you've merged with one. Saved payers keep their own keys, so undoing a merge changes nothing else.
  function paidBy(keys, tx, names = {}, also = []) {
    const own = (d) => (names[nameKey(d)] || '').toLowerCase(), set = new Set(keys), mine = new Set();
    if (Object.keys(names).length) { for (const d of [...tx.filter((t) => t.amount > 0 && set.has(payer(t.desc))).map((t) => t.desc), ...also]) if (own(d)) mine.add(own(d)); }
    // A shop can be merged with the people who pay you, but its refunds are never pay.
    return (d) => set.has(payer(d)) || (mine.size > 0 && !/\b(refund(ed)?|cashback|reversal|returned)\b/i.test(d) && mine.has(own(d)));
  }
  const JOB = /\b(salary|wages?|payroll)\b/i;

  // The day of the month pay lands on, allowing for it coming early when that's a weekend.
  function payDayOf(dates) {
    let win = null;
    for (const early of [true, false]) for (let day = 1; day <= 31; day++) {
      const times = dates.filter((d) => nextPayday(day, early, addDays(d, -1)) === d).length, exact = dates.filter((d) => +d.slice(8) === day).length;
      if (!win || times > win.times || (times === win.times && exact > win.exact)) win = { day, early, times, exact };
    }
    return win;
  }
  // How often a run of payments comes. Every gap has to be one step, or a few whole ones when some were skipped.
  // Counting on from whichever payment the most others land exactly in step with. `worst` is how far out the oddest one is.
  function inStep(list, step) {
    let best = null;
    for (const p of list) {
      const off = list.map((q) => { const n = daysBetween(p.date, q.date); return n - step * Math.round(n / step); }), exact = off.filter((n) => !n).length, worst = Math.max(...off.map(Math.abs));
      if (!best || exact > best.exact || (exact === best.exact && worst <= best.worst)) best = { exact, worst, off: exact >= 2 ? 0 : Math.min(4, worst), base: addDays(p.date, step * Math.round(daysBetween(p.date, list[list.length - 1].date) / step)) };
    }
    return best;
  }
  function rhythm(list, benefit) {
    const gaps = list.slice(1).map((p, i) => daysBetween(list[i].date, p.date));
    const fits = (step, slack) => gaps.every((g) => g / step > 0.5 && Math.abs(g - step * Math.round(g / step)) <= slack) && gaps.filter((g) => Math.round(g / step) === 1).length * 3 >= gaps.length;
    // Counting on from one payment, most land on the day. The odd one can be up to four days out, when a bank holiday moves it.
    const steady = (step, slack) => {
      if (list.length < 4) return null;
      let best = null;
      for (const [j, p] of list.entries()) {
        const off = list.map((q, i) => daysBetween(addDays(p.date, (i - j) * step), q.date)), good = off.filter((n) => Math.abs(n) <= slack);
        if (good.length >= 3 && good.length >= off.length * 0.6 && off.every((n) => Math.abs(n) <= 4) && !(best?.exact >= off.filter((n) => !n).length)) best = { exact: off.filter((n) => !n).length, base: addDays(p.date, (list.length - 1 - j) * step), off: Math.max(...good.map(Math.abs)) };
      }
      return best;
    };
    let every = 'varies', step = null, grid = null;
    // Most benefits are paid every four weeks, which looks monthly until there are a few of them, and bank holidays move some by a few days.
    if ((gaps.length >= 3 && gaps.every((g) => g >= 27 && g <= 29)) || (gaps.every((g) => g === 28) && (gaps.length === 2 || benefit))) [every, step] = ['4weeks', 28];
    else if (benefit && gaps.every((g) => g >= 24 && g <= 32) && (grid = inStep(list, 28)).worst <= 4) [every, step] = ['4weeks', 28];
    else if ((grid = null) || (fits(30.44, 5) && !(benefit && list.length < 5))) [every, step] = ['month', 30.44];
    else if ((grid = steady(7, 0) || steady(7, 1))) [every, step] = ['week', 7];
    else if ((grid = steady(14, 0) || steady(14, 2))) [every, step] = ['2weeks', 14];
    else if ((grid = steady(28, 1))) [every, step] = ['4weeks', 28];
    else if (gaps.length >= 2 && fits(14, 2)) [every, step] = ['2weeks', 14];
    else if (gaps.length >= 2 && fits(7, 1)) [every, step] = ['week', 7];
    return { list, gaps, every, step, grid, skips: !!step && !grid && gaps.some((g) => Math.round(g / step) > 1) };
  }
  // The amount that comes up most, if it's at least half of them.
  const usualOf = (amounts) => {
    const n = {};
    for (const a of amounts) n[a] = (n[a] || 0) + 1;
    const [a, times] = Object.entries(n).sort((x, y) => y[1] - x[1] || x[0] - y[0])[0] || [];
    return times >= 2 && times * 2 >= amounts.length ? +a : null;
  };
  // What to expect next from a list of payments. Null when there's too little to go on.
  // `said` is how often you've said it comes, which always wins.
  function incomePattern(payments, now = today(), said = null) {
    const byDay = {};
    for (const t of payments) byDay[t.date] = (byDay[t.date] || 0) + t.amount;
    const all = Object.entries(byDay).map(([date, amount]) => ({ date, amount })).sort((a, b) => (a.date < b.date ? -1 : 1)), n = Math.min(8, all.length);
    if (n < 2) return null;
    // A bigger first payment is usually back pay from when it was set up, so it says nothing about the next one.
    const later = all.slice(1).map((p) => p.amount), norm1 = usualOf(later), setup = n >= 3 && all[0].amount > (norm1 ?? Math.max(...later) * 1.5) ? all[0] : null;
    // Universal Credit is the one that really is monthly.
    const benefit = payments.some((t) => /\b(dwp|sss|pip|csp|adp|esa|jsa|child benefit)\b/i.test(t.desc || '') && !/\b(universal credit|uc)\b/i.test(t.desc)), told = said === 'month' || STEP[said] ? said : null;
    // Back pay comes whenever it's sorted out, so its date says nothing about the rest either.
    const recent = all.slice(-8).filter((p) => p !== setup || !(benefit || told));
    // The longest recent run with a steady rhythm. The first payment or two, or last year's, can be out of step.
    const runs = told ? [{ list: recent, gaps: recent.slice(1).map((p, i) => daysBetween(recent[i].date, p.date)), every: told, step: STEP[told] || 30.44, grid: STEP[told] ? inStep(recent, STEP[told]) : null, skips: false }] : recent.slice(0, -1).map((_, i) => rhythm(recent.slice(i), benefit));
    const enough = (r, i) => r.list.length >= 4 || (i <= 1 && (r.list.length === 3 || n <= 3));
    const r = runs.find((x, i) => x.step && !x.skips && enough(x, i)) || runs.find((x) => x.step && x.list.length >= 3) || runs[0];
    const { list, gaps, every, step, skips, grid } = r, last = list[list.length - 1].date, mid = [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
    if (!step && n < 3) return null;
    const amounts = all.filter((p) => p !== setup).slice(-6).map((p) => p.amount), low = Math.min(...amounts), high = Math.max(...amounts), avg = Math.round(sum(amounts, (x) => x) / amounts.length), common = usualOf(amounts);
    const usual = common ?? low;
    // When the next few should land: the earliest and latest day for each.
    const day = every === 'month' ? payDayOf(list.map((p) => p.date)) : null, windows = [];
    if (day) {
      const off = Math.min(5, Math.max(...list.map((p) => Math.min(...[-6, 0, 6].map((k) => Math.abs(daysBetween(p.date, nextPayday(day.day, day.early, addDays(p.date, k - 1)))))))));
      for (let d = nextPayday(day.day, day.early, addDays(last, 14)); windows.length < 14; d = nextPayday(day.day, day.early, d)) windows.push([addDays(d, -off), addDays(d, off)]);
    } else if (step) {
      // From the day the last one was due, which isn't always the day it came.
      const off = grid ? grid.off : Math.max(...gaps.map((g) => Math.abs(g - step * Math.round(g / step)))), base = grid ? grid.base : last;
      for (let k = 1; k <= 60; k++) windows.push([addDays(base, step * k - off), addDays(base, step * k + off)]);
    } else windows.push([addDays(last, Math.min(...gaps)), addDays(last, Math.max(...gaps))]);
    const coming = windows.filter(([, to]) => to >= now).map(([from, to]) => ({ from: from < now ? now : from, to }));
    const half = all.filter((p) => p !== setup && p.date >= addDays(last, -183));
    return {
      every, skips, usual, common: common != null, setup, low, high, avg, steady: high - low <= high * 0.02, times: list.length, first: list[0].date, last, day: day?.day || null, early: day?.early ?? null, coming,
      late: !!step && !skips && windows[0][1] < now ? windows[0][1] : null, stopped: daysBetween(last, now) > Math.max(45, mid * 2.5),
      // An average month: the usual amount at its usual pace, or what really came in when either isn't steady.
      month: step && !skips ? Math.round((common ?? avg) * (every === 'month' ? 1 : 30.44 / step)) : Math.round(sum(half, (p) => p.amount) / (daysBetween(half[0].date, last) + (step || mid)) * 30.44),
    };
  }
  const earned = (real, accounts, learned, sure = () => false) => { const kind = Object.fromEntries(accounts.map((a) => [a.id, a.kind])); return real.filter((t) => t.amount > 0 && kind[t.acc] === 'everyday' && (categorise(t, learned) === 'Income' || sure(t))); };
  // A shop can pay you too, so a category picked for shopping there says nothing about your pay. Refunds and interest still aren't pay.
  const payFrom = (from) => (t) => from(t.desc) && !isInterest(t) && !/\b(refund(ed)?|cashback|reversal|returned)\b/i.test(t.desc);
  // Income you've said yes to or typed in, with its pattern worked out afresh from what's been paid.
  function readyIncomes(incomes, real, accounts, learned = {}, now = today(), names = {}) {
    // One that says it's a refund only counts if you've put it under Income yourself.
    const any = earned(real, accounts, learned, () => true), GAP = { ...STEP, month: 30.44 };
    // One that's due to stop pays nothing after that.
    const until = (x) => (x.ends ? { ...x, coming: x.coming.filter((w) => w.to <= x.ends), stopped: x.stopped || x.ends < now, late: x.ends < now ? null : x.late } : x);
    // Two incomes that have been merged are worked out once, under the first.
    const taken = [];
    return (incomes || []).filter((x) => { if (taken.some((fits) => fits(x.name) || fits(x.key))) return false; taken.push(paidBy([x.key], any, names, [x.name])); return true; }).map((x, i) => {
      const sure = payFrom(taken[i]), paid = any.filter((t) => sure(t) || (taken[i](t.desc) && (t.cat || learned[merchant(t.desc)]) === 'Income')), p = incomePattern(paid, now, x.often), acc = paid.reduce((a, t) => (!a || t.date >= a.date ? t : a), null)?.acc || x.acc || null;
      if (p) return until({ ...x, ...p, acc, name: x.hand ? x.name : payerName(x.name), paid, count: x.count || (p.skips || p.every === 'varies' ? 'none' : 'low') });
      const every = GAP[x.every] ? x.every : 'varies', dates = x.next && every !== 'varies' ? datesOf({ every, next: x.next }, now, addDays(now, 400), paid.reduce((d, t) => (t.date > d ? t.date : d), '') || null) : x.next >= now ? [x.next] : [];
      const amount = x.amount || paid[0]?.amount || 0;
      return until({ ...x, every, acc, paid, typed: true, usual: amount, common: true, setup: null, low: amount, high: amount, avg: amount, steady: true, times: paid.length, last: paid[0]?.date || null, coming: dates.map((d) => ({ from: d, to: d })), late: null, stopped: false, skips: false, month: GAP[every] ? Math.round(amount * 30.44 / GAP[every]) : 0, count: x.count || (every === 'varies' ? 'none' : 'low') });
    });
  }
  // `job` is who your payslip says pays you, so that's always worth asking about.
  function incomeGuesses(incomes, real, accounts, learned = {}, no = {}, now = today(), names = {}, job = null) {
    const boss = job ? paidBy([job], real, names) : () => false, by = {}, got = earned(real, accounts, learned, payFrom(boss)), known = paidBy([...(incomes || []).map((x) => x.key), ...Object.keys(no)], got, names, [...(incomes || []).map((x) => x.name), ...Object.values(no)]);
    for (const t of got) {
      if (known(t.desc) || /\b(refund|cashback|reward|prize|reversal)\b/i.test(t.desc)) continue;
      const own = names[nameKey(t.desc)]; (by[own ? 'yours: ' + own.toLowerCase() : payer(t.desc)] ||= []).push(t);
    }
    return Object.values(by).map((paid) => {
      const p = incomePattern(paid, now), last = paid.reduce((a, t) => (t.date >= a.date ? t : a)), key = payer(last.desc);
      // Money back from a shop now and then isn't income. A shop that pays you like clockwork is, and so is a council.
      const shop = !boss(last.desc) && !paid.some((t) => JOB.test(t.desc)) && !['Other', 'Bills'].includes(categorise({ amount: -1, desc: last.desc }));
      if (shop && !(p?.every !== 'varies' && !p?.skips && p?.times >= 4)) return null;
      return p && !p.stopped && p.usual >= 2000 ? { ...p, key, name: payerName(last.desc), acc: last.acc, paid } : null;
    }).filter(Boolean).sort((a, b) => b.month - a.month);
  }
  // Whole months of income only: not this one, and not one that was only read from part way through.
  function incomeMonths(paid, tx, now = today()) {
    const first = tx.reduce((d, t) => (!d || t.date < d ? t.date : d), null), out = [];
    for (let m = shiftMonth(monthOf(now), -5); m <= monthOf(now); m = shiftMonth(m, 1)) out.push({ month: m, in: sum(paid.filter((t) => monthOf(t.date) === m), (t) => t.amount), out: 0, whole: m < monthOf(now) && !!first && first <= `${m}-05` });
    return out;
  }

  // ---- invoices ----
  // Which have been paid, going by who paid and how much. One payment can cover several, oldest first.
  // `maybe` is the right amount from a name that doesn't match, so it needs your say.
  const addsTo = (l, n) => { if (!n) return []; for (let k = 0; k < l.length; k++) if (l[k].amount <= n) { const rest = addsTo(l.slice(k + 1), n - l[k].amount); if (rest) return [l[k], ...rest]; } return null; };
  function invoiceList(list, real, names = {}, now = today()) {
    const all = [...(list || [])].sort((a, b) => (a.sent < b.sent ? -1 : a.sent > b.sent ? 1 : 0)), got = new Map(), taken = new Set(all.map((i) => i.paid?.tx).filter(Boolean));
    const mine = (i, t) => payer(t.desc) === payer(i.who) || similar(i.who, payerName(t.desc)) || root.BG.fits(i.who, t.desc, names);
    const ins = real.filter((t) => t.amount > 0 && !taken.has(t.id)).sort((a, b) => (a.date < b.date ? -1 : 1)), open = (t) => all.filter((i) => !i.paid && !got.has(i.id) && i.sent <= t.date && !i.no?.includes(t.id));
    for (const t of ins) {
      const own = open(t).filter((i) => mine(i, t)), one = own.find((i) => i.amount === t.amount);
      if (one) { got.set(one.id, t); taken.add(t.id); continue; }
      const several = addsTo(own.slice(0, 14), t.amount);
      if (several) { for (const i of several) got.set(i.id, t); taken.add(t.id); }
    }
    const byId = Object.fromEntries(real.map((t) => [t.id, t]));
    return all.map((i) => {
      const t = i.paid ? byId[i.paid.tx] || null : got.get(i.id) || null, on = t?.date || i.paid?.on || null, days = daysBetween(now, i.due);
      const maybe = on ? null : ins.find((x) => !taken.has(x.id) && x.amount === i.amount && x.date >= i.sent && !i.no?.includes(x.id) && !mine(i, x)) || null;
      return { ...i, on, t, maybe, days, took: on ? Math.max(0, daysBetween(i.sent, on)) : null, state: on ? 'paid' : maybe ? 'maybe' : days < 0 ? 'late' : 'waiting' };
    });
  }

  // ---- payday plan: is there enough in each account for what leaves it, and if not, what to move and by when ----
  // Pay is the biggest money in around each payday. The smallest of the last three is used, to be on the safe side.
  function usualPay(real, accounts, settings, learned = {}, skip = () => false) {
    const kind = Object.fromEntries(accounts.map((a) => [a.id, a.kind])), by = {};
    for (const t of real) {
      if (t.amount < 5000 || kind[t.acc] !== 'everyday' || categorise(t, learned) !== 'Income' || skip(t.desc)) continue;
      const day = nextPayday(settings.payday, settings.weekendsEarly, addDays(t.date, -5));
      if (Math.abs(daysBetween(day, t.date)) <= 4 && !(by[day]?.amount >= t.amount)) by[day] = t;
    }
    const list = Object.values(by).sort((a, b) => (a.date < b.date ? 1 : -1)), last = list[0];
    if (!last) return null;
    const same = list.filter((t) => t.acc === last.acc).slice(0, 3);
    return { acc: last.acc, amount: Math.min(...same.map((t) => t.amount)), last: last.date, times: same.length };
  }
  // Everything known to be coming in or going out of your everyday accounts before `until`, in date order.
  // `use` overrides whether an income is counted, by its id ('pay' for pay that was only guessed at).
  function moneyMoves({ accounts, tx, transfers, bills, orders, settings, learned, incomes = [], incomeNo = {}, invoices: billed = [], names = {}, now = today() }, until, use = {}) {
    const everyday = accounts.filter((a) => a.kind === 'everyday' && a.balance != null), byId = Object.fromEntries(everyday.map((a) => [a.id, a]));
    const real = realTx(tx, transfers, accounts), income = readyIncomes(incomes, real, accounts, learned, now, names).map((x) => (x.id in use ? { ...x, count: !use[x.id] ? 'none' : x.count === 'none' ? 'low' : x.count } : x));
    let pay = usualPay(real, accounts, settings, learned, paidBy([...income.map((x) => x.key), ...Object.keys(incomeNo), ...billed.map((i) => payer(i.who))], real, names, [...income.map((x) => x.name), ...billed.map((i) => i.who)]));
    // Once you've said what your income is, anything else near payday has to have happened twice to count.
    if (pay && income.length && pay.times < 2) pay = null;
    if (pay && (!byId[pay.acc] || daysBetween(pay.last, now) > 62)) pay = null;
    const best = income.filter((x) => byId[x.acc] && !x.stopped).sort((a, b) => b.month - a.month)[0];
    const main = byId[pay?.acc] || byId[best?.acc] || [...everyday].sort((a, b) => b.balance - a.balance)[0] || null;
    const events = [], up = upcoming(accounts, tx, transfers, bills, now, { orders, until });
    // Where something is paid from, going by the last time it was.
    const recent = [...tx].sort((a, b) => (a.date < b.date ? 1 : -1));
    const source = (x) => {
      if (x.order) return x.order.src?.id;
      const saver = accounts.find((a) => a.id === x.id.split('|')[0]);
      if (saver) { const t = recent.find((t) => t.amount < 0 && transfers.get(t.id)?.other === saver.id); return t?.acc; }
      return recent.find((t) => t.amount < 0 && [x.key, merchant(x.name)].includes(merchant(t.desc)))?.acc;
    };
    for (const x of [...up.list, ...up.between]) {
      const from = source(x), known = !!byId[from];
      if (from && !known && accounts.some((a) => a.id === from && a.kind !== 'everyday')) continue;
      events.push({ id: x.id, date: x.on, name: x.name, bank: x.bank, amount: -x.amount, acc: known ? from : main?.id, to: x.order?.sink?.kind === 'everyday' ? x.order.sink.id : null, into: x.order?.sink?.id || accounts.find((a) => a.id === x.id.split('|')[0])?.id || null, assumed: !known });
    }
    // Already paid, a few days early, counts as that payday's.
    if (pay && use.pay !== false) for (let d = nextPayday(settings.payday, settings.weekendsEarly, now); d < until; d = nextPayday(settings.payday, settings.weekendsEarly, d))
      if (Math.abs(daysBetween(pay.last, d)) > 5) events.push({ id: `pay|${d}`, date: d, name: 'Pay', amount: pay.amount, acc: pay.acc, to: null, pay: true });
    // Counted at the usual amount, on the latest day it's likely to land, so the plan doesn't lean on money that isn't there yet.
    // What you've really billed takes the place of the nearest guess for the same person. Late ones aren't leaned on.
    const taken = new Set();
    for (const i of invoiceList(billed, real, names, now)) if (i.state === 'waiting') {
      const x = income.find((y) => y.key === payer(i.who)), near = x && x.coming.filter((w) => !taken.has(w) && Math.abs(daysBetween(w.to, i.due)) <= (STEP[x.every] || 30) / 2 + 3).sort((a, b) => Math.abs(daysBetween(a.to, i.due)) - Math.abs(daysBetween(b.to, i.due)))[0];
      if (near) taken.add(near);
      if (x && use[x.id] === false) continue;
      if (i.due < until) events.push({ id: `invoice|${i.id}`, date: i.due, name: i.who, amount: i.amount, acc: byId[x?.acc] ? x.acc : main?.id, to: null, pay: true, invoice: true, assumed: !byId[x?.acc] });
    }
    for (const x of income) if (x.count !== 'none' && !x.stopped) for (const w of x.coming) if (w.to < until && !taken.has(w)) events.push({ id: `${x.id}|${w.to}`, date: w.to, name: x.name, amount: x.count === 'avg' ? x.avg : x.usual, acc: byId[x.acc] ? x.acc : main?.id, to: null, pay: true, assumed: !byId[x.acc] });
    events.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (b.amount > 0) - (a.amount > 0) || (!!b.to - !!a.to)));
    return { events, pay, income, main, everyday, real };
  }
  function paydayPlan(o) {
    const { accounts, settings, now = today() } = o, first = nextPayday(settings.payday, settings.weekendsEarly, now);
    // Close to payday, the month after it is the one worth planning.
    const until = daysBetween(now, first) <= 7 ? nextPayday(settings.payday, settings.weekendsEarly, first) : first;
    const { events, pay, income, main, everyday } = moneyMoves(o, until);
    const rows = everyday.map((a) => ({ a, start: a.balance, in: 0, out: 0, end: a.balance, low: a.balance, lowOn: now, short: null }));
    const at = Object.fromEntries(rows.map((r) => [r.a.id, r]));
    const move = (id, amount, e) => {
      const r = at[id];
      if (!r) return;
      r.end += amount; if (amount > 0) r.in += amount; else r.out -= amount;
      if (r.end < r.low) { r.low = r.end; r.lowOn = e.date; }
      if (r.end < 0 && amount < 0) (r.short ||= { on: e.date, names: [] }).names.push(e.name);
    };
    for (const e of events) { move(e.acc, e.amount, e); if (e.to) move(e.to, -e.amount, e); }
    const spare = Object.fromEntries(rows.map((r) => [r.a.id, Math.max(0, r.low)]));
    const steps = rows.filter((r) => r.short).sort((x, y) => (x.short.on < y.short.on ? -1 : 1)).map((r) => {
      const need = -r.low, from = rows.filter((x) => x !== r && !x.short).sort((x, y) => (y.a.id === main?.id) - (x.a.id === main?.id) || spare[y.a.id] - spare[x.a.id]), enough = from.find((x) => spare[x.a.id] >= need), pick = enough || [...from].sort((x, y) => spare[y.a.id] - spare[x.a.id])[0];
      if (pick) spare[pick.a.id] = Math.max(0, spare[pick.a.id] - need);
      const by = addDays(r.short.on, -1);
      return { key: `${r.a.id}|${r.short.on}|${need}`, to: r.a, from: enough ? enough.a : null, amount: need, by: by < now ? now : by, on: r.short.on, names: [...new Set(r.short.names)] };
    });
    return { first, until, pay, income, events, rows, steps, main, unread: accounts.filter((a) => a.kind === 'everyday' && a.balance == null) };
  }

  // ---- forecast: everyday money, day by day ----
  // Says whether a payment is one of your listed bills or standing orders.
  function listedIn({ accounts, tx, transfers, bills, orders, now = today() }) {
    const known = new Set(bills.flatMap((b) => [b.key, merchant(b.name)]).filter(Boolean)), set = readyOrders(orders, accounts, tx, transfers, now);
    return (t) => known.has(merchant(t.desc)) || set.some((o) => o.amount === -t.amount && ((o.pay && o.pay === merchant(t.desc)) || similar(o.name, t.desc)));
  }
  // What usually goes on food, fun and the rest, leaving out what's already listed as a bill or standing order.
  // Goes by whole weeks, without the dearest one, so a single big shop doesn't become a habit.
  // `only` gives one account's share.
  function usualSpend({ accounts, tx, transfers, bills, orders, now = today() }, real, only = null) {
    const listed = listedIn({ accounts, tx, transfers, bills, orders, now });
    const byWeek = [];
    let most = 0;
    for (const a of accounts) {
      if (a.kind !== 'everyday' || (only && a.id !== only)) continue;
      const own = tx.filter((t) => t.acc === a.id);
      if (!own.length) continue;
      // Up to when it was last read, so days that haven't been read don't look like days with no spending.
      const end = a.balanceAt && a.balanceAt < now ? a.balanceAt : now, first = own.reduce((d, t) => (t.date < d ? t.date : d), own[0].date), weeks = Math.min(13, Math.floor(daysBetween(first, end) / 7));
      if (weeks < 2) continue;
      const w = Array(weeks).fill(0);
      for (const t of real) if (t.acc === a.id && t.amount < 0 && !listed(t)) { const k = Math.floor((daysBetween(t.date, end) - (t.date < end ? 1 : 0)) / 7); if (k >= 0 && k < weeks) w[k] -= t.amount; }
      byWeek.push(w); most = Math.max(most, weeks);
    }
    if (!most) return { daily: 0, swing: 0, weeks: 0 };
    // Each account's average, then how much the weeks as a whole go up and down.
    const trim = (w) => (w.length >= 5 ? [...w].sort((a, b) => a - b).slice(0, -1) : w), mean = (w) => sum(w, (x) => x) / w.length;
    const total = Array.from({ length: Math.max(...byWeek.map((w) => w.length)) }, (_, k) => sum(byWeek, (w) => w[k] ?? mean(w))), kept = trim(total), m = mean(kept);
    return { daily: Math.round(m / 7), swing: Math.round(Math.sqrt(sum(kept, (x) => (x - m) ** 2) / kept.length)), weeks: most };
  }
  // `daily` replaces the worked-out spending. `extra` are things to try: { date, amount, name, monthly }.
  function forecast(o, { days = 91, daily = null, use = {}, extra = [], savers = true, stops = {} } = {}) {
    const { accounts, tx, transfers, now = today() } = o, until = addDays(now, days + 1);
    const { events, pay, income, everyday, real } = moneyMoves(o, until, use), spend = usualSpend(o, real), perDay = daily ?? spend.daily;
    const list = events.filter((e) => !e.to && !Object.entries(stops).some(([id, d]) => e.date >= d && e.id.startsWith(`${id}|`)));
    if (savers) for (const a of accounts) if (a.kind === 'regular') {
      const p = saverOf(o, a, now), back = p.atEnd ?? (p.ends && a.balance != null ? a.balance + (p.toCome || 0) * (p.amount || 0) : null);
      if (p.ends > now && p.ends < until && back > 0) list.push({ id: `end|${a.id}`, date: p.ends, name: `${a.name} ends`, bank: a.bank, amount: back, saver: true });
    }
    extra.forEach((x, i) => {
      // Something that started a while ago is still going, so the count runs to the end rather than for so many times.
      const every = x.every || (x.monthly ? 'month' : 'once');
      for (let k = 0; k < (every === 'once' ? 1 : 2000); k++) { const d = every === 'week' ? addDays(x.date, 7 * k) : dayIn(shiftMonth(monthOf(x.date), k), +x.date.slice(8)); if (d >= until || (x.until && d > x.until)) break; if (d >= now) list.push({ id: x.id ? `${x.id}|${d}` : `try|${i}|${k}`, date: d, name: x.name, amount: x.amount, tried: !x.id }); }
    });
    list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.amount - a.amount));
    let total = sum(everyday, (a) => a.balance), n = 0;
    const start = total, points = [];
    for (let i = 0; i <= days; i++) {
      const date = addDays(now, i), on = [];
      while (n < list.length && list[n].date === date) { on.push(list[n]); total += list[n++].amount; }
      if (i) total -= perDay;
      const off = daily == null ? Math.round(spend.swing * Math.sqrt(i / 7)) : 0;
      points.push({ date, total, low: total - off, high: total + off, on });
    }
    const months = [...new Set(points.map((p) => monthOf(p.date)))].map((m) => {
      const own = points.filter((p) => monthOf(p.date) === m), ev = own.flatMap((p) => p.on);
      return { month: m, in: sum(ev.filter((e) => e.amount > 0), (e) => e.amount), out: sum(ev.filter((e) => e.amount < 0), (e) => -e.amount), daily: perDay * own.filter((p) => p.date > now).length, end: own[own.length - 1].total, lowest: own.reduce((a, p) => (p.total < a.total ? p : a), own[0]) };
    });
    return { start, points, list, months, pay, income, spend, perDay, lowest: points.reduce((a, p) => (p.total < a.total ? p : a), points[0]), end: points[points.length - 1], below: points.find((p) => p.total < 0) || null };
  }

  // ---- interest in a tax year, 6 April to 5 April ----
  const taxYear = (d) => (d.slice(5) >= '04-06' ? +d.slice(0, 4) : +d.slice(0, 4) - 1);
  const isIsa = (a) => a.isa ?? /\b[lj]?isa\b/i.test(`${a.name} ${a.seenAs || ''}`);
  function interestIn(year, accounts, tx, transfers, now = today(), orders = []) {
    const from = `${year}-04-06`, to = `${year + 1}-04-05`, current = now >= from && now <= to;
    const list = accounts.filter((a) => a.kind !== 'bonds').map((a) => {
      const own = tx.filter((t) => t.acc === a.id), paid = own.filter((t) => isInterest(t) && t.date >= from && t.date <= to);
      const start = own.reduce((d, t) => (!d || t.date < d ? t.date : d), null);
      let soon = 0;
      if (current && a.balance > 0) {
        if (a.kind === 'regular') { const p = saverOf({ accounts, tx, transfers, orders }, a, now); if (p.ends && p.ends <= to && p.interest) soon = p.partial ? p.interest : Math.max(0, p.interest - p.earned); }
        else if (a.kind === 'savings') { const r = rateOf(a, tx).rate; if (r) soon = Math.round((a.balance * r / 100) * daysBetween(now, a.ends && a.ends < to ? (a.ends > now ? a.ends : now) : to) / 365); }
      }
      return { a, isa: isIsa(a), total: sum(paid, (t) => t.amount), times: paid.length, soon, from: start, partial: (!start || start > from) && !!a.balance };
    }).filter((x) => x.total || x.soon || (x.partial && ['savings', 'regular'].includes(x.a.kind))).sort((x, y) => y.total - x.total || y.soon - x.soon);
    const counts = list.filter((x) => !x.isa);
    return { from, to, current, list, taxed: sum(counts, (x) => x.total), free: sum(list.filter((x) => x.isa), (x) => x.total), soon: sum(counts, (x) => x.soon) };
  }

  // ---- everything earned: paid, building up and still to come ----
  // Savings and current accounts. `total` is what it should come to by the end date, or over the next year without one.
  function interestReport(accounts, tx, transfers, now = today(), orders = []) {
    const list = accounts.filter((a) => ['regular', 'savings', 'everyday'].includes(a.kind)).map((a) => {
      const own = tx.filter((t) => t.acc === a.id && isInterest(t)), paid = sum(own, (t) => t.amount), { rate, from: rateFrom } = rateOf(a, tx);
      const p = a.kind === 'regular' ? saverOf({ accounts, tx, transfers, orders }, a, now) : null, ends = p ? p.ends : a.ends || null, over = !!ends && ends <= now;
      const up = over ? null : accrued({ ...a, rate }, tx, transfers, now), s = p || a.kind === 'everyday' ? null : simpleInterest({ ...a, rate }, now), future = p ? p.future : s ? s.pence : null;
      return { a, isa: isIsa(a), rate, rateFrom, paid, times: own.length, last: own.reduce((d, t) => (t.date > (d || '') ? t.date : d), null), building: up?.pence ?? null, since: up?.from || null, sure: !!up?.sure, earned: paid + (up?.pence || 0),
        ends, over, future, toEnd: p ? future != null : !!s?.toEnd, perDay: rate && a.balance > 0 && !over ? (a.balance * rate) / 36500 : 0 };
    // Current accounts only belong here if they pay interest.
    }).filter((x) => x.a.kind !== 'everyday' || x.times || x.a.rate || x.a.seenRate).sort((x, y) => y.earned - x.earned || (y.a.balance || 0) - (x.a.balance || 0));
    const month = monthOf(now), all = tx.filter((t) => isInterest(t) && list.some((x) => x.a.id === t.acc));
    return {
      list, paid: sum(list, (x) => x.paid), building: sum(list, (x) => x.building || 0), future: sum(list, (x) => (x.a.kind === 'regular' && x.future) || 0), perDay: sum(list, (x) => x.perDay),
      from: all.reduce((d, t) => (!d || t.date < d ? t.date : d), null), unknown: list.filter((x) => x.a.kind !== 'everyday' && x.a.balance > 0 && !x.over && x.building == null),
      months: Array.from({ length: 12 }, (_, i) => { const m = shiftMonth(month, i - 11); return { month: m, in: sum(all.filter((t) => monthOf(t.date) === m), (t) => t.amount), out: 0 }; }),
    };
  }
  // Investments only ever show what they're worth. `gain` needs what you've put in; anything moved in or out after you typed it is added by itself.
  // `change` is the growth since BankGlance first read it, leaving out money moved in or out.
  function growth(acc, tx, transfers, snapshots = {}) {
    const moves = movesOf(acc, tx, transfers).filter((t) => !isInterest(t)), after = (d) => sum(moves.filter((t) => t.date > d), (t) => t.amount);
    const put = acc.putIn == null ? null : acc.putIn + after(acc.putInAt), first = Object.keys(snapshots).filter((d) => snapshots[d][acc.id] != null && d < (acc.balanceAt || '')).sort()[0] || null;
    return { put, gain: put == null || acc.balance == null ? null : acc.balance - put, found: sum(moves, (t) => t.amount), first, change: first && acc.balance != null ? acc.balance - snapshots[first][acc.id] - after(first) : null };
  }

  // ---- a calendar year, looked back on ----
  function yearReview(year, real, learned, now = today()) {
    const inYear = real.filter((t) => t.date.startsWith(`${year}-`)), names = {};
    const months = Array.from({ length: 12 }, (_, i) => monthTotals(inYear, learned, `${year}-${pad(i + 1)}`));
    for (const t of inYear) if (t.amount < 0) { const x = (names[merchant(t.desc)] ||= { key: merchant(t.desc), desc: t.desc, spent: 0, times: 0 }); x.spent -= t.amount; x.times++; }
    const cats = {};
    for (const m of months) for (const c in m.cats) cats[c] = (cats[c] || 0) + m.cats[c];
    const used = months.filter((m) => m.in || m.out), whole = used.filter((m) => m.month < monthOf(now) && m.in && m.out), by = (f) => [...whole].sort((a, b) => f(b) - f(a))[0] || null;
    const places = Object.values(names), i = sum(months, (m) => m.in), o = sum(months, (m) => m.out);
    return {
      in: i, out: o, kept: i - o, months, read: used.length, whole: whole.length, from: inYear.reduce((d, t) => (!d || t.date < d ? t.date : d), null),
      cats: Object.entries(cats).sort((a, b) => b[1] - a[1]), places: places.sort((a, b) => b.spent - a.spent).slice(0, 6), often: [...places].sort((a, b) => b.times - a.times || b.spent - a.spent).filter((x) => x.times > 1).slice(0, 6),
      biggest: inYear.filter((t) => t.amount < 0).sort((a, b) => a.amount - b.amount).slice(0, 5), best: by((m) => m.kept), dearest: by((m) => m.out), cheapest: by((m) => -m.out),
    };
  }

  // Regular payments with your own choices applied: removed ones set apart, and a jump in price confirmed or put down as a one-off.
  function regulars(found, choices = {}, cancelled = {}) {
    const { hide = {}, price = {}, once = {} } = choices, seen = {};
    // One place can charge you for two things, even at the same price, so each has its own id.
    const shown = found.filter((x) => !(x.key in hide) && !(x.key in cancelled)).map((x) => ({ ...x, id: (seen[x.key] = (seen[x.key] || 0) + 1) > 1 ? `${x.key}|${seen[x.key]}` : x.key })).map((x) => {
      if (!x.jump) return x;
      if (price[x.key] === x.jump) return { ...x, amount: x.jump, yearly: x.jump * 12, was: x.amount, since: x.jumpOn, jump: null, jumpOn: null };
      return once[x.key] === x.jumpOn ? { ...x, jump: null, jumpOn: null } : x;
    });
    return { shown, hidden: Object.entries(hide).map(([key, name]) => ({ key, name })) };
  }

  function goalPlan(goal, accounts, now = today()) {
    const have = sum(accounts.filter((a) => goal.accs.includes(a.id)), (a) => a.balance || 0);
    const left = Math.max(0, goal.target - have);
    const days = goal.by ? daysBetween(now, goal.by) : null;
    const months = days > 0 ? Math.max(1, Math.floor(days / 30.4)) : null;
    return { have, left, done: left === 0, late: left > 0 && days != null && days <= 0, months, perMonth: left && months ? Math.ceil(left / months) : null, part: goal.target ? Math.max(0, Math.min(1, have / goal.target)) : 0 };
  }

  // Real money in and out. Savings accounts only count for interest and prizes: anything else there is your own money moving.
  function realTx(tx, transfers, accounts) {
    const kind = Object.fromEntries(accounts.map((a) => [a.id, a.kind]));
    return tx.filter((t) => kind[t.acc] && !t.skip && !transfers.has(t.id) && (kind[t.acc] === 'everyday' || notMine(t)));
  }
  function monthTotals(real, learned, month, toDay = 31) {
    const r = { month, in: 0, out: 0, cats: {} };
    for (const t of real) {
      if (monthOf(t.date) !== month || +t.date.slice(8) > toDay) continue;
      if (t.amount > 0) r.in += t.amount;
      else { r.out -= t.amount; for (const p of root.BG.partsOf(t, learned)) r.cats[p.cat] = (r.cats[p.cat] || 0) + p.amount; }
    }
    r.kept = r.in - r.out;
    return r;
  }

  // Past totals. Starts from balances the banks showed and undoes each payment, day by day.
  // `sure` is false while any account is being held at its oldest known balance because nothing older has been read.
  // `all` goes back to the oldest payment read, for any account.
  function history(accounts, tx, transfers, snapshots, now = today(), all = false) {
    const list = accounts.filter((a) => a.balance != null).map((a) => {
      const own = tx.filter((t) => t.acc === a.id);
      const known = Object.keys(snapshots).filter((d) => snapshots[d][a.id] != null).sort().map((d) => [d, snapshots[d][a.id]]);
      if (!known.length) known.push([a.balanceAt || now, a.balance]);
      const first = own.reduce((d, t) => (t.date < d ? t.date : d), known[0][0]);
      return { a, own, known, first, moves: movesOf(a, tx, transfers).sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : 0)) };
    });
    const starts = list.filter((x) => x.own.length).map((x) => x.first).sort();
    const firstSeen = list.map((x) => x.known[0][0]).sort()[0];
    if (!firstSeen) return { points: [], held: [] };
    // Go back to where about half the accounts with payments have some, and a year at most.
    let start = [firstSeen, starts[Math.floor(starts.length / 2)] || firstSeen].sort()[0];
    if (all) start = [firstSeen, ...starts].sort()[0];
    else if (start < addDays(now, -365)) start = addDays(now, -365);
    // Each account's payments are walked through once as the days go by, so years of them stay quick.
    for (const x of list) {
      const upTo = (d) => sum(x.moves.filter((t) => t.date <= d), (t) => t.amount);
      x.base = x.known.map(([d, balance]) => balance - upTo(d)); x.i = x.done = x.k = 0;
    }
    const at = (x, d) => {
      while (x.i < x.moves.length && x.moves[x.i].date <= d) x.done += x.moves[x.i++].amount;
      while (x.k < x.known.length && x.known[x.k][0] < d) x.k++;
      return x.k < x.known.length ? x.base[x.k] + x.done : x.known[x.known.length - 1][1];
    };
    const points = [];
    for (let d = start; d <= now; d = addDays(d, 1)) points.push({ date: d, total: sum(list, (x) => at(x, d)), sure: list.every((x) => d >= x.first) });
    return { points, held: list.filter((x) => x.first > start && x.a.balance).map((x) => ({ name: x.a.name, from: x.first })) };
  }

  const api = { dayIn, payFrom, loanList, invoiceList, movesOf, accrued, interestReport, growth, rateOf, history, payIns, usualPayIn, saverPlan, saverOf, endings, simpleInterest, saverBills, upcoming, yearlyNext, billsOf, readyOrders, orderGuesses, datesOf, usualPay, moneyMoves, usualSpend, listedIn, forecast, payer, payerName, nameKey, paidBy, incomePattern, readyIncomes, incomeGuesses, incomeMonths, paydayPlan, taxYear, isIsa, interestIn, yearReview, COMPANY, regulars, goalPlan, realTx, monthTotals, shiftMonth, monthOf, working };
  root.BGPlans = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
