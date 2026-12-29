// Looking ahead: plans you're thinking about, a first home, contracts that end, and what's getting dearer.
(function (root) {
  const { today, addDays, daysBetween, categorise, merchant } = root.BG, P = root.BGPlans, M = root.BGMore, F = root.BGFun;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);

  // ---- saved what-ifs ----
  // The usual headings for each. Never with prices, as those are yours to find out.
  const STARTERS = {
    move: { name: 'Moving out', items: [['Deposit', 'once'], ['Rent', 'month'], ['Council tax', 'month'], ['Gas and electricity', 'month'], ['Internet', 'month'], ['Food shopping', 'week'], ['Furniture', 'once'], ['Contents insurance', 'month']] },
    car: { name: 'Getting a car', items: [['The car', 'once'], ['Insurance', 'month'], ['Fuel', 'week'], ['Car tax', 'month'], ['MOT and service', 'once'], ['Repairs', 'once']] },
    job: { name: 'Losing my job', items: [['Final pay', 'once', 'in'], ['Help from benefits', 'month', 'in'], ['Things I would cancel', 'month', 'in']] },
    own: { name: 'My plan', items: [] },
  };
  const starter = (id, on) => ({ name: STARTERS[id].name, items: STARTERS[id].items.map(([name, every, way]) => ({ name, amount: null, way: way || 'out', every, date: on, until: null })), stops: [] });
  function whatIf(o, plan, { days = 365, daily = null } = {}) {
    const items = plan.items.filter((x) => x.amount > 0);
    const f = P.forecast(o, { days, daily, extra: items.map((x) => ({ name: x.name, amount: x.way === 'in' ? x.amount : -x.amount, date: x.date, every: x.every, until: x.until })), stops: Object.fromEntries((plan.stops || []).map((x) => [x.id, x.from])) });
    return { plan, f, blank: plan.items.length - items.length, monthly: sum(items.filter((x) => x.every !== 'once'), (x) => Math.round((x.way === 'in' ? 1 : -1) * x.amount * (x.every === 'week' ? 52 / 12 : 1))), once: sum(items.filter((x) => x.every === 'once'), (x) => (x.way === 'in' ? 1 : -1) * x.amount) };
  }

  // ---- a first home ----
  // Lifetime ISA rules, read on gov.uk on 29 Dec 2026:
  //   gov.uk/lifetime-isa, /lifetime-isa/who-can-open-a-lifetime-isa and /withdrawing-money-from-your-lifetime-isa
  // Pay in up to £4,000 a tax year for 25% on top. Open one from 18 and before 40. The home can cost up to £450,000, and it has to be
  // 12 months or more after your first payment. Taking it out for anything else costs 25% of what you take.
  const LISA = { most: 400000, bonus: 0.25, charge: 0.25, price: 45000000, open: 18, before: 40, wait: 12 };
  // Taking money out early: what's charged, and what you're left with.
  const takeOut = (amount) => { const charge = Math.round(amount * LISA.charge); return { charge, left: amount - charge }; };
  // How much to take out to be left with a certain amount.
  const toGet = (amount) => Math.ceil(amount / (1 - LISA.charge));
  const ageOn = (born, on) => +on.slice(0, 4) - +born.slice(0, 4) - (on.slice(5) < born.slice(5) ? 1 : 0);
  function home(o, h, now = today()) {
    const accs = o.accounts.filter((a) => h.accs.includes(a.id)), have = sum(accs, (a) => a.balance || 0), costs = sum(h.costs || [], (c) => c.amount || 0), need = h.deposit + costs, left = Math.max(0, need - have);
    const isa = M.isaYear(o, now), mine = accs.filter((a) => M.isaType(a) === 'lifetime'), row = isa.list.filter((x) => mine.some((a) => a.id === x.a.id)), used = sum(isa.list.filter((x) => x.type === 'lifetime'), (x) => x.used), partial = row.some((x) => x.partial), year = P.taxYear(now);
    // One payment a month, from this month up to the month before you buy.
    const months = []; for (let m = P.monthOf(now), i = 0; h.by && m < P.monthOf(h.by) && i < 600; m = P.shiftMonth(m, 1), i++) months.push(m);
    const room = isa.lifetime.left ?? Math.max(0, LISA.most - used);
    // What saving so much a month comes to, with the bonus on whatever fits in each tax year's limit.
    const lisa = mine.length > 0 || !!h.lisa, reach = (each, start = have, stop = months.length) => { let total = start, bonus = 0; const spare = { [year]: room }; for (let i = 0; i < stop; i++) { total += each; if (!lisa) continue; const y = P.taxYear(`${months[i]}-28`), can = Math.min(each, spare[y] ?? LISA.most); spare[y] = (spare[y] ?? LISA.most) - can; bonus += Math.round(can * LISA.bonus); } return { total: total + bonus, bonus }; };
    const least = () => { if (!left) return 0; if (!months.length) return null; let lo = 0, hi = left; while (lo < hi) { const mid = (lo + hi) >> 1; if (reach(mid).total >= need) hi = mid; else lo = mid + 1; } return lo; };
    const each = least(), at = h.monthly ? reach(h.monthly) : null, age = h.born ? ageOn(h.born, now) : null, opened = h.opened || null, ready = opened ? P.dayIn(P.shiftMonth(P.monthOf(opened), LISA.wait), +opened.slice(8)) : null;
    // Going on past the date, to say when what you're putting in gets there.
    let when = null; if (h.monthly && left) { const far = Array.from({ length: 600 }, (_, i) => P.shiftMonth(P.monthOf(now), i)), keep = months.splice(0, months.length, ...far), n = far.findIndex((_, i) => reach(h.monthly, have, i + 1).total >= need); when = n < 0 ? null : P.shiftMonth(far[n], 1); months.splice(0, months.length, ...keep); }
    const checks = [
      { id: 'price', ok: h.price ? h.price <= LISA.price : null }, { id: 'age', ok: mine.length ? true : age == null ? null : age >= LISA.open && age < LISA.before }, { id: 'wait', ok: ready ? (h.by ? h.by >= ready : null) : null, ready }];
    return { have, costs, need, left, part: need ? Math.min(1, have / need) : 0, percent: h.price ? (h.deposit / h.price) * 100 : null, months: months.length, each, plain: months.length ? Math.ceil(left / months.length) : null, bonus: each && lisa ? reach(each).bonus : 0, at, when, lisa, mine, used, spare: room, limits: !!isa.limits, partial, age, checks, late: !!h.by && h.by <= now };
  }

  // ---- contracts ----
  const KINDS = { phone: 'Phone', internet: 'Broadband or TV', insurance: 'Insurance', energy: 'Gas and electricity', rent: 'Rent', gym: 'Gym', finance: 'Finance', other: 'Something else' };
  function contractList(o, list = [], now = today()) {
    const real = P.realTx(o.tx, o.transfers, o.accounts);
    return list.map((c) => {
      const days = daysBetween(now, c.ends), notice = c.notice ? addDays(c.ends, -c.notice) : null, paid = c.key ? real.filter((t) => t.amount < 0 && merchant(t.desc) === c.key).sort((a, b) => (a.date < b.date ? 1 : -1)) : [], since = paid.filter((t) => t.date > c.ends), last = paid[0] || null, before = paid.find((t) => t.date <= c.ends) || null;
      // Anything you're still paying a while after the end, and whether it's gone up.
      const still = days < 0 && since.length ? { times: since.length, amount: -since[0].amount, more: before ? -since[0].amount + before.amount : 0, total: sum(since, (t) => -t.amount) } : null;
      return { ...c, days, by: notice, toNotice: notice ? daysBetween(now, notice) : null, last, still, state: days < 0 ? 'over' : days <= c.remind || (notice && daysBetween(now, notice) <= 14 && notice >= now) ? 'soon' : 'on' };
    }).sort((a, b) => (a.ends < b.ends ? -1 : 1));
  }

  // ---- what's getting dearer ----
  // One stretch of days against the one before it, for places you went to often enough in both. The two parts always add up to the change.
  const LEAST = 4, SKIP = { Bills: true, Subscriptions: true, Gifts: true };
  function priceChange(o, days = 91, now = today()) {
    const cover = root.BGWhy.coverage(o, now).list.filter((x) => x.a.kind === 'everyday' && x.count), fresh = cover.filter((x) => x.behind <= 21), to = fresh.map((x) => x.upTo).sort()[0] || now, mid = addDays(to, -days), from = addDays(mid, -days);
    // Only accounts read right through both.
    const used = fresh.filter((x) => x.first <= addDays(from, 7) && !x.quiet.some((q) => q.to >= P.monthOf(addDays(from, 10)) && q.from <= P.monthOf(to))), ids = new Set(used.map((x) => x.a.id)), out = cover.filter((x) => !ids.has(x.a.id)).map((x) => x.a), by = {};
    if (ids.size) for (const t of P.realTx(o.tx, o.transfers, o.accounts)) if (t.amount < 0 && ids.has(t.acc) && t.date > from && t.date <= to && !SKIP[categorise(t, o.learned)]) { const x = (by[F.shopKey(o, t.desc)] ||= { desc: t.desc, was: [], is: [] }); (t.date > mid ? x.is : x.was).push(-t.amount); x.desc = t.desc; }
    const total = (l) => sum(l, (n) => n), list = Object.entries(by).filter(([, x]) => x.was.length >= LEAST && x.is.length >= LEAST).map(([key, x]) => {
      const a = total(x.was), b = total(x.is), each = [a / x.was.length, b / x.is.length], often = Math.round((x.is.length - x.was.length) * each[0]);
      return { key, desc: x.desc, was: a, is: b, change: b - a, often, dearer: b - a - often, visits: [x.was.length, x.is.length], each: each.map(Math.round), up: each[1] / each[0] - 1 };
    }).sort((x, y) => Math.abs(y.change) - Math.abs(x.change));
    return { from: addDays(from, 1), mid: addDays(mid, 1), to, used: used.map((x) => x.a), out, list, change: total(list.map((x) => x.change)), often: total(list.map((x) => x.often)), dearer: total(list.map((x) => x.dearer)), few: Object.keys(by).length - list.length };
  }

  root.BGAhead = { STARTERS, starter, whatIf, LISA, takeOut, toGet, home, KINDS, contractList, priceChange };
  if (typeof module !== 'undefined') module.exports = root.BGAhead;
})(globalThis);
