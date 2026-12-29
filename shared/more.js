// ISA allowance, the future, milestones, round-ups and the wish list. No page and no saving, so it can all be tested alone.
(function (root) {
  const { addDays, daysBetween, today, isInterest, categorise } = root.BG, P = root.BGPlans, F = root.BGFun, W = root.BGWatch;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const middle = (l) => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };

  // ---- ISA allowance ----
  // From gov.uk, by the year the tax year starts in. A year that isn't here has no limit shown, rather than a guess.
  const ISA_LIMITS = { 2026: { all: 2000000, lifetime: 400000, junior: 900000 } };
  const ISA_TYPES = ['cash', 'stocks', 'lifetime', 'junior'];
  function isaType(a) {
    if (!P.isIsa(a)) return null;
    if (ISA_TYPES.includes(a.isaType)) return a.isaType;
    const n = `${a.name} ${a.seenAs || ''}`;
    return /junior|\bjisa\b/i.test(n) ? 'junior' : /lifetime|\blisa\b/i.test(n) ? 'lifetime' : a.kind === 'investments' ? 'stocks' : 'cash';
  }
  // What you've paid into each ISA since 6 April. Interest, bonuses and moves between your own ISAs don't count.
  function isaYear({ accounts, tx, transfers }, now = today()) {
    const year = P.taxYear(now), from = `${year}-04-06`, to = `${year + 1}-04-05`, limits = ISA_LIMITS[year] || null;
    const isas = accounts.filter((a) => P.isIsa(a)), mine = new Set(isas.map((a) => a.id));
    const list = isas.map((a) => {
      const moves = P.movesOf(a, tx, transfers), first = moves.reduce((d, t) => (!d || t.date < d ? t.date : d), null);
      const counted = moves.filter((t) => t.date >= from && t.date <= now && !(t.desc && (isInterest(t) || /\b(dividend|bonus)\b/i.test(t.desc))) && !mine.has(t.id ? transfers.get(t.id)?.other : t.other));
      const put = sum(counted, (t) => Math.max(0, t.amount)), taken = sum(counted, (t) => Math.max(0, -t.amount));
      const typed = a.isaExtra?.year === year ? a.isaExtra.amount : null;
      // An investment's worth moves by itself, so its balance can't show whether every payment was read.
      const whole = a.kind !== 'investments' && a.balance != null && a.balance === sum(moves, (t) => t.amount);
      return { a, type: isaType(a), put, taken, flex: !!a.flex, typed, used: Math.max(0, put - (a.flex ? taken : 0)) + (typed || 0), first, partial: typed == null && !!a.balance && !whole && (!first || first > from) };
    });
    const group = (types, limit) => { const own = list.filter((x) => types.includes(x.type)), used = sum(own, (x) => x.used); return { count: own.length, used, limit, left: limit == null ? null : Math.max(0, limit - used), over: limit == null ? 0 : Math.max(0, used - limit) }; };
    const all = group(['cash', 'stocks', 'lifetime'], limits?.all), lifetime = group(['lifetime'], limits?.lifetime), junior = group(['junior'], limits?.junior);
    if (limits) lifetime.left = Math.min(lifetime.left, all.left);
    return { year, from, to, days: daysBetween(now, to), limits, list, all, lifetime, junior };
  }

  // ---- savings: where they're going, and the round numbers on the way ----
  const PUT_BY = { savings: true, regular: true, bonds: true };
  const pots = (accounts) => accounts.filter((a) => PUT_BY[a.kind] && a.balance != null);
  // Your own starting numbers. An account with no known rate counts as earning nothing, so the rate is never flattering.
  function savingNow({ accounts, tx, transfers }, now = today()) {
    const list = pots(accounts), mine = new Set(list.map((a) => a.id)), start = sum(list, (a) => a.balance);
    const moves = list.flatMap((a) => P.movesOf(a, tx, transfers)).filter((t) => !(t.desc && isInterest(t)) && !mine.has(t.id ? transfers.get(t.id)?.other : t.other));
    const first = moves.reduce((d, t) => (!d || t.date < d ? t.date : d), null), months = [];
    for (let i = 1; i <= 6; i++) { const m = P.shiftMonth(P.monthOf(now), -i); if (first && `${m}-07` >= first) months.push(sum(moves.filter((t) => P.monthOf(t.date) === m), (t) => t.amount)); }
    const rated = list.map((a) => ({ a, rate: a.kind === 'bonds' ? null : P.rateOf(a, tx).rate }));
    return { list, start, monthly: months.length ? Math.max(0, middle(months)) : null, months: months.length, rate: start > 0 ? Math.round((sum(rated, (x) => x.a.balance * (x.rate || 0)) / start) * 10) / 10 : 0, unrated: rated.filter((x) => !x.rate && x.a.balance > 0).length };
  }
  // Month by month. The rate is a yearly one with its interest left in, and each month's saving goes in at the end of that month.
  function future({ start, monthly, rate, years = 10, prices = 0 }) {
    const grow = (1 + rate / 100) ** (1 / 12), points = [{ month: 0, put: start, total: start }];
    for (let i = 1, total = start; i <= years * 12; i++) {
      total = total * grow + monthly;
      const fade = (1 + prices / 100) ** (i / 12);
      points.push({ month: i, put: Math.round((start + monthly * i) / fade), total: Math.round(total / fade) });
    }
    return points;
  }
  const STEPS = [500, 1000, 2500, 5000, 10000, 15000, 20000, 25000, 30000, 40000, 50000, 75000, 100000, 150000, 200000, 250000, 500000, 1000000].map((n) => n * 100);
  function milestones({ accounts, tx, transfers, snapshots = {} }, now = today()) {
    const list = pots(accounts), have = sum(list, (a) => a.balance), { points } = P.history(list, tx, transfers, snapshots, now);
    const passed = STEPS.filter((n) => n <= have).map((n) => {
      // The last time it went past and stayed there. Already past on the first day read means some time before.
      let i = points.length - 1; while (i >= 0 && points[i].total >= n) i--;
      return { amount: n, on: i < 0 ? null : points[i + 1]?.date || now, sure: i >= 0 && !!points[i].sure };
    }).reverse();
    const next = STEPS.find((n) => n > have) || null, back = points[Math.max(0, points.length - 181)], days = back ? daysBetween(back.date, now) : 0;
    const perDay = days >= 60 ? (have - back.total) / days : null, wait = perDay > 0 && next ? Math.ceil((next - have) / perDay) : null;
    return { have, passed, next, from: points[0]?.date || null, days, perMonth: perDay == null ? null : Math.round(perDay * 30.44), on: wait && wait <= 3653 ? addDays(now, wait) : null, far: wait > 3653, prev: STEPS.filter((n) => n <= have).pop() || 0 };
  }

  // ---- round-ups ----
  // The spare change from what you chose to buy, a week at a time. A bigger or smaller step only changes weeks from then on.
  function roundUps(o, saved, now = today()) {
    const chose = F.choice(o), this_ = W.monday(now), steps = saved?.steps || [], first = steps[0]?.from || this_;
    const buys = P.realTx(o.tx, o.transfers, o.accounts).filter((t) => t.date >= first && t.date <= now && chose(t) && categorise(t, o.learned) !== 'Cash');
    const weeks = [];
    for (let start = this_; start >= first; start = addDays(start, -7)) {
      const to = steps.filter((s) => s.from <= start).pop()?.to || 100, end = addDays(start, 6), own = buys.filter((t) => t.date >= start && t.date <= end);
      const total = sum(own, (t) => (to - (-t.amount % to)) % to), moved = saved?.moved?.[start] || 0, over = end < now;
      weeks.push({ start, end, to, total, times: own.length, moved, over, due: over ? Math.max(0, total - moved) : 0 });
    }
    return { on: !!saved, to: steps[steps.length - 1]?.to || 100, week: weeks[0], weeks, due: sum(weeks, (w) => w.due), waiting: weeks.filter((w) => w.due), moved: sum(Object.values(saved?.moved || {}), (n) => n) };
  }

  // ---- wish list ----
  // When you could buy each one, taking the ones above it as bought. One that's out of reach is left out of the sums for those below.
  function wishes(points, list, buffer = 0) {
    let left = points;
    const skipped = [];
    return list.map((w) => {
      if (!left?.length) return { w, answer: null, skipped: [] };
      const v = F.afford(left, w.price, buffer), over = [...skipped];
      if (v.answer === 'no') skipped.push(w); else { const day = v.on || left[0].date; left = left.map((p) => (p.date >= day ? { ...p, total: p.total - w.price } : p)); }
      return { w, ...v, skipped: over };
    });
  }
  // Payments that could be the one, bills left out, nearest in price first.
  function wishMatches(o, w, now = today()) {
    const from = addDays([w.added || now, now].sort()[0], -30), chose = F.choice(o);
    return P.realTx(o.tx, o.transfers, o.accounts).filter((t) => chose(t) && t.date >= from && t.date <= now && -t.amount >= w.price / 2 && -t.amount <= w.price * 1.5)
      .sort((a, b) => Math.abs(-a.amount - w.price) - Math.abs(-b.amount - w.price) || (a.date < b.date ? 1 : -1)).slice(0, 6);
  }

  // ---- two months side by side ----
  // Both are counted to the same day when one of them isn't over.
  function compare(o, a, b, now = today()) {
    const month = P.monthOf(now), toDay = a === month || b === month ? +now.slice(8) : 31, real = P.realTx(o.tx, o.transfers, o.accounts);
    const inside = (m) => o.tx.filter((t) => P.monthOf(t.date) === m && +t.date.slice(8) <= toDay), side = (m) => P.monthTotals(real, o.learned, m, toDay), A = side(a), Z = side(b);
    const biggest = (x, y) => Math.abs(y.diff) - Math.abs(x.diff) || (x.id < y.id ? -1 : 1), state = (x, y) => (!x && y ? 'new' : x && !y ? 'gone' : null);
    const cats = [...new Set([...Object.keys(A.cats), ...Object.keys(Z.cats)])].map((id) => { const x = A.cats[id] || 0, y = Z.cats[id] || 0; return { id, a: x, b: y, diff: y - x }; }).filter((x) => x.diff).sort(biggest);
    const by = {};
    for (const [k, m] of [['a', a], ['b', b]]) for (const s of F.shops({ ...o, tx: inside(m) }, null, now)) { const x = (by[s.key] ||= { id: s.key, a: 0, b: 0 }); x[k] = s.total; x.desc = s.desc; }
    const shops = Object.values(by).map((x) => ({ ...x, diff: x.b - x.a, state: state(x.a, x.b) })).filter((x) => x.diff).sort(biggest);
    return { a: A, b: Z, toDay: toDay < 31 ? toDay : null, cats, shops };
  }

  // ---- how prices have changed ----
  // A price counts once it's been charged twice in a row, or you've said it's right. Bills that are rarely the same twice are left out.
  function prices(o, choices = {}, cancelled = {}, now = today()) {
    const { merchant, findRecurring } = root.BG, real = P.realTx(o.tx, o.transfers, o.accounts), subs = P.regulars(findRecurring(real, o.transfers, now, o.learned), choices, cancelled).shown;
    const far = (x, n) => Math.max(x.amount / n, n / x.amount), varies = [], list = [];
    for (const x of subs) {
      const twins = subs.filter((y) => y.key === x.key);
      const paid = real.filter((t) => t.amount < 0 && merchant(t.desc) === x.key && twins.every((y) => y === x || far(x, -t.amount) < far(y, -t.amount))).sort((p, q) => (p.date < q.date ? -1 : 1));
      const runs = [];
      for (const t of paid) { const last = runs[runs.length - 1]; if (last?.amount === -t.amount) { last.times++; last.to = t.date; } else runs.push({ amount: -t.amount, from: t.date, to: t.date, times: 1 }); }
      const sure = runs.filter((r) => r.times > 1 || choices.price?.[x.key] === r.amount);
      if (!sure.length || sum(sure, (r) => r.times) * 2 < paid.length) { if (paid.length > 2) varies.push(x); continue; }
      const steps = [];
      for (const r of sure) { const last = steps[steps.length - 1]; if (last?.amount === r.amount) { last.times += r.times; last.to = r.to; } else steps.push({ ...r }); }
      const first = steps[0].amount, current = steps[steps.length - 1].amount;
      list.push({ key: x.key, id: x.id, name: x.name, steps, first, current, change: current - first, cost: sum(steps, (s) => Math.max(0, s.amount - first) * s.times) });
    }
    list.sort((p, q) => q.cost - p.cost || q.change - p.change || q.current - p.current);
    return { list, varies, cost: sum(list, (x) => x.cost), yearly: sum(list, (x) => Math.max(0, x.change) * 12) };
  }

  // ---- the money map ----
  // Both sides always add up to the same. `named` turns a payment into who it's from.
  function flows(o, from, to, named = (t) => t.desc) {
    const real = P.realTx(o.tx, o.transfers, o.accounts).filter((t) => t.date >= from && t.date <= to), ins = {}, outs = {};
    const put = (all, id, name, t, amount) => { const x = (all[id] ||= { id, name, amount: 0, list: [] }); x.amount += amount; x.list.push({ t, amount }); };
    for (const t of real) {
      if (t.amount > 0) { const name = named(t); put(ins, `from|${name}`, name, t, t.amount); }
      else for (const p of root.BG.partsOf(t, o.learned)) put(outs, `cat|${p.cat}`, p.cat, t, p.amount);
    }
    const moved = F.putAway(o, from, to), saved = -sum(moved, (t) => t.amount), mine = moved.map((t) => ({ t, amount: Math.abs(t.amount), back: t.amount > 0 }));
    // The biggest few by name, and the rest as one, so every part is wide enough to read.
    const top = (all, n, id) => { const l = Object.values(all).sort((a, b) => b.amount - a.amount || (a.id < b.id ? -1 : 1)); return l.length <= n + 1 ? l : [...l.slice(0, n), { id, amount: sum(l.slice(n), (x) => x.amount), list: l.slice(n).flatMap((x) => x.list), rest: l.length - n }]; };
    const left = top(ins, 7, 'rest|in'), right = top(outs, 11, 'rest|out'), came = sum(left, (x) => x.amount), spent = sum(right, (x) => x.amount);
    // Bills first, then savings, then the rest by size.
    const bill = (x) => /^cat\|(Bills|Subscriptions)$/.test(x.id); right.sort((a, b) => bill(b) - bill(a));
    if (saved > 0) right.splice(right.filter(bill).length, 0, { id: 'saved', amount: saved, list: mine }); else if (saved < 0) left.push({ id: 'unsaved', amount: -saved, list: mine });
    const over = came - spent - saved;
    if (over > 0) right.push({ id: 'left', amount: over, list: [] }); else if (over < 0) left.push({ id: 'had', amount: -over, list: [] });
    for (const x of [...left, ...right]) x.list.sort((a, b) => (a.t.date < b.t.date ? 1 : -1));
    return { left, right, total: sum(left, (x) => x.amount), came, spent, saved, over };
  }

  // ---- days with nothing bought ----
  // A day only counts once every account you buy things with has been read past it.
  function streak(o, now = today()) {
    const chose = F.choice(o), since = addDays(now, -90), real = P.realTx(o.tx, o.transfers, o.accounts), used = o.accounts.filter((a) => a.kind === 'everyday' && real.some((t) => t.acc === a.id && t.date >= since && chose(t)));
    const read = used.map((a) => ({ a, to: F.readTo(a, real.reduce((d, t) => (t.acc === a.id && t.date > d ? t.date : d), '')) })), to = read.map((x) => x.to).sort()[0] || null;
    const days = F.allDays(o, now).map((d) => (to && d.date > to && !d.bought ? { ...d, read: false } : d)), run = F.quiet(days, now), at = days.findIndex((d) => d.date === now);
    return { ...run, days, to, behind: read.filter((x) => x.to < addDays(now, -1)).map((x) => x.a), today: at < 0 ? 0 : days[at].bought, recent: days.slice(Math.max(0, at - 27), at + 1) };
  }

  root.BGMore = { compare, prices, flows, streak, ISA_LIMITS, ISA_TYPES, isaType, isaYear, savingNow, future, milestones, roundUps, wishes, wishMatches };
  if (typeof module !== 'undefined') module.exports = root.BGMore;
})(globalThis);
