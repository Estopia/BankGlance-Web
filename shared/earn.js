// Making money go further: tax on your own work, rates, switch offers, budgets that roll over and a weekly limit.
(function (root) {
  const { today, addDays, daysBetween, partsOf, merchant } = root.BG, P = root.BGPlans, F = root.BGFun, W = root.BGWatch, M = root.BGMore;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), realOf = (o) => P.realTx(o.tx, o.transfers, o.accounts);

  // ---- tax on your own work ----
  // Figures for each tax year, in pounds, checked on gov.uk on 29 Dec 2026. Add each new year's from the same pages; without them a screen says so.
  //   Scotland: gov.uk/scottish-income-tax   Rest of the UK: gov.uk/income-tax-rates   National Insurance: gov.uk/self-employed-national-insurance-rates
  //   Trading allowance: gov.uk/guidance/tax-free-allowances-on-property-and-trading-income   Dates: gov.uk/self-assessment-tax-returns/deadlines
  // Each band is where it stops, counting from the first pound of income, and its rate.
  const TAX = {
    2026: { trading: 1000, most: 100000, ni: [[12570, 0], [50270, 6], [Infinity, 2]],
      scotland: [[12570, 0], [16537, 19], [29526, 20], [43662, 21], [75000, 42], [125140, 45]],
      uk: [[12570, 0], [50270, 20], [125140, 40]] },
  };
  const onBands = (bands, pence) => { let from = 0, tax = 0; for (const [to, rate] of bands) { const top = Math.min(pence, to * 100); if (top > from) tax += ((top - from) * rate) / 100; from = to * 100; if (pence <= from) break; } return tax; };
  // What a profit adds to your bill, on top of the job that's already taxed.
  function taxOn(profit, { place = 'scotland', pay = 0 }, figures) {
    if (pay + profit > figures.most * 100) return null;
    const income = Math.round(onBands(figures[place], pay + profit) - onBands(figures[place], pay)), ni = Math.round(onBands(figures.ni, profit));
    return { income, ni, total: income + ni };
  }
  // `trips` are miles for your own work, which count as a cost.
  function taxPot(o, { tax = {}, invoices, names, pots = [], trips = [] } = {}, year = P.taxYear(today()), now = today()) {
    const from = `${year}-04-06`, to = `${year + 1}-04-05`, within = (d) => d >= from && d <= to, real = realOf(o), mine = P.paidBy(tax.payers || [], real, names);
    const billed = P.invoiceList(invoices, real, names, now).filter((i) => i.state === 'paid'), byInvoice = new Set(billed.map((i) => i.t?.id).filter(Boolean));
    // An invoice paid some way that wasn't read still counts, on the day you said.
    const income = [...real.filter((t) => t.amount > 0 && within(t.date) && (byInvoice.has(t.id) || mine(t.desc))).map((t) => ({ id: t.id, date: t.date, name: t.desc, amount: t.amount, t, invoice: byInvoice.has(t.id) })), ...billed.filter((i) => !i.t && within(i.on)).map((i) => ({ id: i.id, date: i.on, name: i.who, amount: i.amount, invoice: true }))].sort((a, b) => (a.date < b.date ? 1 : -1));
    const isCost = (t) => t.amount < 0 && (tax.costs?.[t.id] ?? !!tax.shops?.[merchant(t.desc)]);
    const costs = real.filter((t) => within(t.date) && isCost(t)).map((t) => ({ id: t.id, date: t.date, name: t.desc, amount: -t.amount, t, always: tax.costs?.[t.id] == null })).sort((a, b) => (a.date < b.date ? 1 : -1));
    const travel = root.BGWork.travel(trips, year).own; for (const t of travel.list) if (t.worth) costs.push({ id: t.id, date: t.on, name: `Travel: ${t.where}, ${t.far / 10} miles`, amount: t.worth, trip: true }); costs.sort((a, b) => (a.date < b.date ? 1 : -1));
    const gross = sum(income, (x) => x.amount), spent = sum(costs, (x) => x.amount), figures = TAX[year] || null, set = { place: tax.place || 'scotland', pay: tax.pay || 0 };
    const out = { year, from, to, travel, income, costs, gross, spent, profit: gross - spent, figures, ...set, know: tax.pay != null, register: `${year + 1}-10-05`, due: `${year + 2}-01-31`, registered: !!tax.registered };
    const [k, id] = String(tax.from || '').split(/:(.*)/s), pot = k === 'pot' && pots.find((p) => p.id === id), acc = o.accounts.find((a) => a.id === (pot ? pot.acc : k === 'acc' ? id : null)) || null;
    Object.assign(out, { acc, pot: pot || null, have: pot ? pot.amount : acc?.balance ?? null });
    // Who else has paid you this year, for ticking.
    const others = {}; for (const t of real) if (t.amount > 0 && within(t.date) && !byInvoice.has(t.id) && !root.BG.isInterest(t)) { const own = names?.[P.nameKey(t.desc)]?.toLowerCase(), key = P.payer(t.desc), x = (others[own ? `yours: ${own}` : key] ||= { key, keys: [], name: t.desc, times: 0, amount: 0, on: mine(t.desc) }); if (!x.keys.includes(key)) x.keys.push(key); x.times++; x.amount += t.amount; }
    out.payers = Object.values(others).filter((x) => x.key).sort((a, b) => b.on - a.on || b.amount - a.amount);
    if (!figures) return out;
    const trading = figures.trading * 100; out.over = gross > trading;
    if (!out.over) return { ...out, taxable: 0, way: 'under', bill: { income: 0, ni: 0, total: 0 }, next: 0 };
    // The allowance is instead of your costs, so the bigger of the two is used.
    out.way = spent > trading ? 'costs' : 'allowance'; out.taxable = Math.max(0, gross - Math.max(spent, trading));
    out.bill = taxOn(out.taxable, set, figures);
    const more = out.bill && taxOn(out.taxable + 10000, set, figures); out.next = more ? Math.round((more.total - out.bill.total) / 100) : null;
    return out;
  }
  const taxRows = (r, name) => [...r.income.map((x) => [x.date, 'Money in', name(x), (x.amount / 100).toFixed(2)]), ...r.costs.map((x) => [x.date, 'Cost', name(x), (-x.amount / 100).toFixed(2)])].sort((a, b) => (a[0] < b[0] ? -1 : 1));

  // ---- spare cash ----
  // Fills your own accounts from the best rate down. Only a sort: it can't tell whether you could take the money out again.
  function spare(o, amount, loans = [], now = today()) {
    const isa = M.isaYear(o, now), used = {}, list = [], unknown = [];
    const open = o.accounts.filter((a) => ['everyday', 'savings', 'regular'].includes(a.kind) && !(a.ends && a.ends <= now)).map((a) => ({ a, r: P.rateOf(a, o.tx), p: a.kind === 'regular' ? P.saverPlan(a, o.tx, o.transfers, now) : null })).filter((x) => !x.p?.over);
    for (const x of open) if (!x.r.rate) { if (x.a.kind !== 'everyday') unknown.push(x.a); }
    let left = amount;
    for (const { a, r, p } of open.filter((x) => x.r.rate).sort((x, y) => y.r.rate - x.r.rate)) {
      const own = isa.list.find((x) => x.a.id === a.id), group = own && (own.type === 'junior' ? 'junior' : own.type === 'lifetime' ? 'lifetime' : 'all');
      // A Lifetime ISA also uses up the ordinary allowance.
      const allowance = !own ? Infinity : isa.limits == null ? null : Math.max(0, Math.min(isa[group].left - (used[group] || 0), group === 'lifetime' ? isa.all.left - (used.all || 0) : Infinity));
      const month = p ? p.left : null, room = Math.max(0, Math.min(month ?? Infinity, allowance ?? 0)), put = Math.min(left, room);
      left -= put; if (group) { used[group] = (used[group] || 0) + put; if (group === 'lifetime') used.all = (used.all || 0) + put; }
      list.push({ a, rate: r.rate, from: r.from, put, room: room === Infinity ? null : room, ends: a.ends || p?.ends || null, year: Math.round((put * r.rate) / 100), junior: own?.type === 'junior', why: allowance === null ? 'isa-unknown' : room > 0 ? null : allowance === 0 ? 'isa' : 'month', guess: p?.limitFrom === 'most' });
    }
    const best = list.find((x) => x.put || amount === 0)?.rate ?? list[0]?.rate ?? 0;
    return { list, left, unknown, bonds: o.accounts.filter((a) => a.kind === 'bonds'), owe: P.loanList(loans, o.tx, o.names, now).filter((l) => !l.done && l.rate > best).sort((a, b) => b.rate - a.rate), year: sum(list, (x) => x.year) };
  }

  // ---- rate watch ----
  // Only rates from the same place are compared, so typing one yourself never looks like the bank changing it.
  function rateList(o, now = today()) {
    return o.accounts.filter((a) => !['bonds', 'investments'].includes(a.kind)).map((a) => {
      const r = P.rateOf(a, o.tx), from = r.from === 'typed' ? 'typed' : 'bank', points = r.from === 'worked' ? [] : (a.rates || []).filter((x) => x.from === from).sort((x, y) => (x.on < y.on ? -1 : 1));
      const last = points.at(-1), was = points.at(-2), change = was ? +(last.rate - was.rate).toFixed(4) : null;
      return { a, rate: r.rate, from: r.from, points, was: was?.rate ?? null, on: was ? last.on : null, days: was ? daysBetween(last.on, now) : null, change, year: change ? Math.round((Math.max(0, a.balance || 0) * change) / 100) : null };
    }).filter((x) => x.rate || x.a.kind !== 'everyday').sort((x, y) => (y.rate || 0) - (x.rate || 0));
  }

  // ---- switch offers ----
  // Some banks label standing orders and direct debits the same way, so those are left for you to tick.
  const DEBIT = /\b(direct debit|dd|ddr)\b(?!\s*\/)/i;
  function offerList(o, offers = [], now = today()) {
    return offers.map((f) => {
      const a = o.accounts.find((x) => x.id === f.acc) || null, own = a ? o.tx.filter((t) => t.acc === a.id && t.date >= f.from) : [], tick = f.ticks || {};
      // Paying in can come from your own accounts, and most offers count it.
      const paid = sum(own.filter((t) => t.amount > 0 && t.date <= f.by && t.amount !== f.bonus), (t) => t.amount), debits = new Set(own.filter((t) => t.amount < 0 && t.date <= f.by && DEBIT.test(t.desc)).map((t) => merchant(t.desc))).size;
      const steps = [f.payIn && { id: 'payIn', need: f.payIn, have: Math.min(paid, f.payIn), seen: paid >= f.payIn }, f.debits && { id: 'debits', need: f.debits, have: Math.min(debits, f.debits), seen: debits >= f.debits }, ...(f.other ? [{ id: 'other', name: f.other, seen: false }] : [])].filter(Boolean).map((s) => ({ ...s, done: s.seen || !!tick[s.id] }));
      const got = own.find((t) => t.amount === f.bonus) || null, done = steps.every((s) => s.done), days = daysBetween(now, f.by);
      return { ...f, a, steps, got, done, days, state: got || tick.bonus ? 'paid' : done ? 'waiting' : days < 0 ? 'missed' : 'open' };
    }).sort((x, y) => { const r = { open: 0, waiting: 1, missed: 2, paid: 3 }; return r[x.state] - r[y.state] || (x.by < y.by ? -1 : 1); });
  }

  // ---- budgets that roll over ----
  // `rolls[cat]` has the month it started and each budget since, so changing one never rewrites a month that's gone.
  function rolled(o, { budgets = {}, rolls = {} } = {}, month = P.monthOf(today())) {
    const real = realOf(o), span = F.readDays(o.accounts, real), out = {}, spent = {}, cats = (m) => (spent[m] ||= P.monthTotals(real, o.learned, m).cats);
    for (const cat in budgets) {
      const r = rolls[cat], at = (m) => r.list.filter((x) => x.month <= m).at(-1)?.amount ?? budgets[cat];
      if (!r || month < r.from) { out[cat] = { base: budgets[cat], amount: budgets[cat], carry: 0, rolls: !!r, sure: true }; continue; }
      let carry = 0, sure = true;
      for (let m = r.from; m < month; m = P.shiftMonth(m, 1)) { carry += at(m) - (cats(m)[cat] || 0); if (!span || span.to < addDays(P.shiftMonth(m, 1) + '-01', -1)) sure = false; }
      out[cat] = { base: at(month), amount: at(month) + carry, carry, rolls: true, sure };
    }
    return out;
  }
  // The same as plain amounts, never below nothing.
  const budgetsFor = (o, s, month) => Object.fromEntries(Object.entries(rolled(o, s, month)).map(([k, x]) => [k, Math.max(0, x.amount)]));

  // ---- weekly limit ----
  // `cats` is which categories count. Without any, it's everything but bills and subscriptions.
  function weekLimit(o, limit, now = today()) {
    if (!limit?.amount) return null;
    const start = W.monday(now), end = addDays(start, 6), chose = F.choice(o), cats = new Set(limit.cats || []), days = daysBetween(now, end) + 1;
    const list = realOf(o).filter((t) => t.amount < 0 && t.date >= start && t.date <= now).map((t) => ({ t, amount: cats.size ? sum(partsOf(t, o.learned).filter((p) => cats.has(p.cat)), (p) => p.amount) : chose(t) ? -t.amount : 0 })).filter((x) => x.amount > 0);
    const spent = sum(list, (x) => x.amount), left = limit.amount - spent;
    return { amount: limit.amount, start, end, spent, left, days, perDay: Math.floor(Math.max(0, left) / days), part: spent / limit.amount, list, cats: [...cats], whole: W.week(o, start, now).whole };
  }

  root.BGEarn = { TAX, taxOn, taxPot, taxRows, spare, rateList, offerList, rolled, budgetsFor, weekLimit };
  if (typeof module !== 'undefined') module.exports = root.BGEarn;
})(globalThis);
