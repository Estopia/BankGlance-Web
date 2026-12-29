// Work and home: payslips, travel, meter readings, and what an invoice still needs.
(function (root) {
  const { today, addDays, daysBetween } = root.BG, P = root.BGPlans;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);

  // ---- payslips ----
  // Figures for each tax year, in pounds, checked on gov.uk on 29 Dec 2026. Add each new year's from the same page; without them a screen says so.
  //   gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027
  // Tax bands count from the end of the tax-free amount. Everything else is for one payday: a month, or a week.
  const PAY = {
    2026: {
      uk: [[37700, 20], [125140, 40], [Infinity, 45]], scotland: [[3967, 19], [16956, 20], [31092, 21], [62430, 42], [125140, 45], [Infinity, 48]],
      ni: { month: [1048, 4189], week: [242, 967] }, letters: { A: [8, 2], B: [1.85, 2], C: [0, 0], H: [8, 2], M: [8, 2], V: [8, 2], Z: [2, 2] },
      loans: { 1: { month: 2241.66, week: 517.30 }, 2: { month: 2448.75, week: 565.09 }, 4: { month: 2816.25, week: 649.90 }, 5: { month: 2083.33, week: 480.76 } }, post: { month: 1750, week: 403.84 },
    },
  };
  const FREQ = { month: { name: 'Every month', times: 12 }, four: { name: 'Every 4 weeks', times: 13, weeks: 4 }, two: { name: 'Every 2 weeks', times: 26, weeks: 2 }, week: { name: 'Every week', times: 52, weeks: 1 } };
  // What each code that isn't a number does: one rate on everything.
  const FLAT = { uk: { BR: 20, D0: 40, D1: 45 }, scotland: { BR: 20, D0: 21, D1: 42, D2: 45, D3: 48 } };
  // gov.uk/tax-codes: S is Scottish, C is Welsh, K adds to your pay instead of taking off, and W1, M1, X or NONCUM is an emergency code.
  function taxCode(text) {
    const all = String(text || '').toUpperCase().replace(/[\s/]/g, ''), m = all.match(/^([SC])?(?:(NT|BR|D[0-3]|0T)|(K)?(\d{1,5})([LMNT])?)(W1M1|W1|M1|X|NONCUM)?$/);
    if (!m) return null;
    const [, from, word, k, num, letter, now] = m, place = from === 'S' ? 'scotland' : 'uk', out = { code: all, place, welsh: from === 'C', emergency: !!now };
    if (word === 'NT') return { ...out, none: true };
    if (word === '0T') return { ...out, free: 0 };
    if (word) return FLAT[place][word] ? { ...out, flat: FLAT[place][word] } : null;
    if (!k && !letter) return null;
    if (k && letter) return null;
    return { ...out, free: (k ? -1 : 1) * (+num ? +num * 10 + 9 : 0) };
  }
  // Follows HMRC's "Specification for PAYE tax table routines" and the 2026 to 2027 "Employer further guide to PAYE" (CWG2), read on 29 Dec 2026.
  // The tax-free amount for one month or week. Codes over 500 are split into 500s, each rounded up to a penny (4.3.1).
  const freePay = (free, units) => { const code = Math.floor(Math.abs(free) / 10); if (!code) return 0; const q = Math.floor((code - 1) / 500), rest = ((code - 1) % 500) + 1; return Math.sign(free) * (Math.ceil(((rest * 10 + 9) * 100) / units) + q * Math.ceil(500000 / units)); };
  // Tax on everything up to the nth payday of the year. Taxable pay is rounded down to the pound, and the tax down to the penny.
  function taxTo(c, f, every, n, taxed) {
    if (c.none) return 0;
    if (c.flat) return Math.max(0, (Math.floor(taxed / 100) * 100 * c.flat) / 100);
    const free = freePay(c.free, every.weeks ? 52 : 12) * (every.weeks || 1) * n, taxable = Math.max(0, Math.floor((taxed - free) / 100) * 100);
    let tax = 0, from = 0;
    for (const [to, rate] of f[c.place]) { const end = (to * 100 * n) / every.times, top = Math.min(taxable, end); if (top > from) tax += ((top - from) * rate) / 100; from = end; if (taxable <= from) break; }
    return Math.floor(tax + 1e-6);
  }
  // Everything but the tax, which is worked out on each payday by itself. `usual` is the pay the pension comes off when it leaves out the extra.
  function deductions({ pension = null, loans = [], letter = 'A' }, f, every, gross, usual = gross) {
    const per = (x) => (every.weeks ? x.week * every.weeks : x.month) * 100;
    const into = !pension ? 0 : Math.min(gross, pension.percent ? Math.round((usual * pension.percent) / 100) : pension.amount || 0), how = pension?.how || 'net';
    // Given up before anything is worked out, taken off before tax, or taken after with basic-rate tax added by the pension.
    const paid = gross - (how === 'sacrifice' ? into : 0), taxed = paid - (how === 'net' ? into : 0), taken = how === 'relief' ? Math.round(into * 0.8) : into;
    const [low, high] = f.ni[every.weeks ? 'week' : 'month'].map((x) => x * (every.weeks || 1) * 100), [main, over] = f.letters[letter] || f.letters.A;
    const ni = Math.round((Math.max(0, Math.min(paid, high) - low) * main + Math.max(0, paid - high) * over) / 100);
    // With more than one plan, 9% is taken once, from the lowest starting point. Both are rounded down to the pound.
    const plans = loans.filter((l) => f.loans[l]), start = plans.length ? Math.min(...plans.map((l) => per(f.loans[l]))) : null, off = (from, rate) => Math.floor((Math.max(0, paid - from) * rate) / 10000) * 100;
    return { gross, into, how, pension: taken, taxed, ni, loan: start == null ? 0 : off(start, 9), post: loans.includes('post') ? off(per(f.post), 6) : 0 };
  }
  const finish = (d, tax, more) => ({ ...d, tax, net: d.gross - d.pension - tax - d.ni - d.loan - d.post, ...more });
  // Never more than half of one payday's pay goes in tax, whatever the code.
  const atMost = (tax, d) => Math.min(tax, Math.floor(d.taxed / 2));
  // One usual payday, in pence.
  function payslip(p, year = P.taxYear(today())) {
    const f = PAY[year], c = taxCode(p.code), every = FREQ[p.freq || 'month']; if (!f || !c || !every || !(p.salary > 0)) return null;
    const d = deductions(p, f, every, Math.round(p.salary / every.times));
    return finish(d, atMost(taxTo(c, f, every, 1, d.taxed), d), { year, code: c, times: every.times });
  }
  // Which payday of its tax year a date is. Months run from the 6th. Paid every 2 or 4 weeks, the first after 5 April counts as week 2 or 4.
  function periodOf(freq, on) {
    const year = P.taxYear(on), every = FREQ[freq || 'month'], from = `${year}-04-06`;
    return { year, n: every.weeks ? Math.ceil((Math.floor(daysBetween(from, on) / 7) + 1) / every.weeks) : (((+on.slice(5, 7) - 4 - (+on.slice(8) < 6 ? 1 : 0)) % 12) + 12) % 12 + 1 };
  }
  // `start` is a job begun partway through a year: its first payday, and the pay and tax so far from your P45. Nothing comes before it.
  // Every payday of a tax year up to the `last`, using the pay you typed for the ones that differ and your usual pay for the rest.
  // Tax is on the running total, less what's been taken already, so a big payday can mean some back on the next. An emergency code, or a 53rd week, looks at that payday alone.
  function payYear(p, year, last = null) {
    const f = PAY[year], c = taxCode(p?.code), every = FREQ[p?.freq || 'month']; if (!f || !c || !every || !(p.salary > 0)) return null;
    const usual = Math.round(p.salary / every.times), odd = {}, out = []; let taxed = 0, taken = 0;
    for (const x of p.paid || []) { const k = periodOf(p.freq, x.on); if (k.year === year) odd[k.n] = x; }
    const b = p.start && periodOf(p.freq, p.start.on); if (b && b.year > year) return out; const first = b?.year === year ? b.n : 1; if (b?.year === year) { taxed = p.start.pay; taken = p.start.tax; }
    for (let n = first; n <= (last ?? every.times); n++) {
      const x = odd[n], d = deductions(p, f, every, x ? x.gross : usual, x?.basic ? Math.min(usual, x.gross) : undefined), alone = c.emergency || n > every.times;
      taxed += d.taxed; const tax = atMost(alone ? taxTo(c, f, every, 1, d.taxed) : taxTo(c, f, every, n, taxed) - taken, d); taken += tax;
      out.push(finish(d, tax, { year, code: c, times: every.times, n, extra: d.gross - usual, paid: x || null }));
    }
    return out;
  }
  const payday = (p, on) => { const { year, n } = periodOf(p.freq, on); return payYear(p, year, n)?.at(-1) || null; };
  const without = (p, on) => { const k = periodOf(p.freq, on); return { ...p, paid: (p.paid || []).filter((x) => { const y = periodOf(p.freq, x.on); return y.year !== k.year || y.n !== k.n; }) }; };
  // The pay before tax that would come to `net` on that day, to the nearest pound, or nothing when none does.
  function payFor(p, on, net, basic = false) {
    const rest = without(p, on), at = (gross) => payday({ ...rest, paid: [...rest.paid, { on, gross, basic }] }, on)?.net; if (at(0) == null) return null;
    let lo = 0, hi = 100000; while (at(hi) < net && hi < 1e9) hi *= 2;
    while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (at(mid) < net) lo = mid; else hi = mid; }
    const gross = Math.round(hi / 100) * 100; return Math.abs(at(gross) - net) <= 200 ? gross : null;
  }
  // What arrived from whoever pays you, against what that payday should have come to. Newest first. `net` is empty for days with no figures.
  // Two payments in one pay period, such as wages and then a bonus, are taxed as one, so they can match together.
  function payChecks(o, key, p) {
    if (!key) return [];
    const same = (a, b) => { const x = periodOf(p.freq, a), y = periodOf(p.freq, b); return x.year === y.year && x.n === y.n; }, real = P.realTx(o.tx, o.transfers, o.accounts), from = P.paidBy([key], real, o.names), all = real.filter((t) => t.amount > 0 && from(t.desc)).sort((a, b) => (a.date < b.date ? 1 : -1));
    return all.slice(0, 6).map((t) => {
      const r = payday(p, t.date), base = { t, date: t.date, amount: t.amount, net: r?.net ?? null }; if (!r) return base;
      const period = all.filter((x) => same(x.date, t.date)), total = sum(period, (x) => x.amount), one = Math.abs(t.amount - r.net) <= 200, both = !one && period.length > 1 && Math.abs(total - r.net) <= 200, off = (one ? t.amount : total) - r.net;
      return { ...base, off, count: period.length, close: one || both, both, told: !!r.paid, fits: one || both || r.paid ? null : payFor(p, t.date, total), total };
    });
  }

  // ---- travel ----
  // Pence a mile, checked on gov.uk on 29 Dec 2026. The first number is for up to 10,000 miles in a tax year.
  //   Your own work: gov.uk/simpler-income-tax-simplified-expenses/vehicles   For an employer: gov.uk/government/publications/rates-and-allowances-travel-mileage-and-fuel-allowances
  const MILES = {
    2025: { own: { car: [45, 25], motorbike: [24, 24] }, job: { car: [45, 25], motorbike: [24, 24], bike: [20, 20] } },
    2026: { own: { car: [55, 25], motorbike: [24, 24] }, job: { car: [55, 25], motorbike: [24, 24], bike: [20, 20] } },
  };
  const FIRST = 100000;
  // The rates before April 2026 were the same for years.
  const milesFor = (year) => MILES[Math.max(year, 2025)] || null;
  // Miles are kept in tenths. Trips there and back count twice.
  function travel(trips = [], year = P.taxYear(today())) {
    const rates = milesFor(year), done = {};
    const list = trips.filter((t) => P.taxYear(t.on) === year).sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0)).map((t) => {
      const far = t.miles * (t.back ? 2 : 1), k = `${t.kind} ${t.by}`, before = done[k] || 0, r = rates?.[t.kind]?.[t.by], full = Math.max(0, Math.min(far, FIRST - before)); done[k] = before + far;
      return { ...t, far, worth: r ? Math.round((full * r[0] + (far - full) * r[1]) / 10) : null };
    });
    const part = (kind) => { const l = list.filter((t) => t.kind === kind); return { list: l, far: sum(l, (t) => t.far), worth: sum(l, (t) => t.worth || 0), paid: sum(l, (t) => t.paid || 0), cars: done[`${kind} car`] || 0 }; };
    const own = part('own'), job = part('job');
    return { year, rates, list: list.reverse(), own, job: { ...job, claim: Math.max(0, job.worth - job.paid) } };
  }
  // Payments for running a vehicle, which the miles already cover.
  const FUEL = /\b(shell|bp|esso|texaco|gulf|jet|murco|applegreen|petrol|diesel|fuel|pfs|pay at pump|filling|mot|dvla|kwik ?fit|halfords|car insurance|motor insurance)\b/i;
  const fuelTwice = (trips, costs) => (trips.some((t) => t.kind === 'own' && t.by !== 'bike') ? costs.filter((c) => c.t && FUEL.test(c.t.desc)) : []);

  // ---- meters ----
  // { id, name, fuel, unit: 'kwh' | 'm3' | 'ft3', cv, dd, readings: [{ on, value, fresh }], prices: [{ from, unit, standing }] }
  // Prices are in pence. Gas is turned into kWh the way gov.uk shows: gov.uk/guidance/gas-meter-readings-and-bill-calculation
  const kwh = (m, used) => (m.unit === 'kwh' ? used : ((m.unit === 'ft3' ? used * 2.83 : used) * (m.cv || 39.5) * 1.02264) / 3.6);
  function meter(m, now = today()) {
    const readings = [...m.readings].sort((a, b) => (a.on < b.on ? -1 : 1)), prices = [...m.prices].sort((a, b) => (a.from < b.from ? -1 : 1)), priceOn = (d) => prices.findLast((p) => p.from <= d) || null;
    const parts = readings.slice(1).map((r, i) => {
      const was = readings[i], days = daysBetween(was.on, r.on); if (r.fresh) return { from: was.on, to: r.on, days, fresh: true };
      const used = kwh(m, r.value - was.value), each = used / days; let cost = 0;
      for (let d = was.on; d < r.on; d = addDays(d, 1)) { const p = priceOn(d); cost = p && cost != null ? cost + each * p.unit + p.standing : null; }
      return { from: was.on, to: r.on, days, used, each, cost: cost == null ? null : Math.round(cost) };
    });
    // The last year of readings, or as much as there is. A year of them covers every season.
    const known = parts.filter((p) => !p.fresh), last = readings.at(-1), recent = known.filter((p) => p.to > addDays(last?.on || now, -365)), days = sum(recent, (p) => p.days), each = days ? sum(recent, (p) => p.used) / days : null, price = priceOn(now), enough = days >= 28;
    const year = enough && price ? Math.round((each * price.unit + price.standing) * 365) : null, month = year == null ? null : Math.round(year / 12);
    return { ...m, readings, prices, parts: parts.reverse(), last: last || null, since: last ? daysBetween(last.on, now) : null, days, each, price, year, month, yearUsed: enough ? each * 365 : null, rough: days < 350, wait: enough ? 0 : 28 - days, short: month != null && m.dd ? month - m.dd : null };
  }

  // ---- what an invoice needs ----
  // gov.uk/invoicing-and-taking-payment-from-customers/invoices-what-they-must-include
  const lineTotal = (l) => Math.round((l.qty * l.price) / 100);
  function invoiceGaps(me = {}, i = {}) {
    const out = [], need = (ok, text) => { if (!ok) out.push(text); };
    need(me.name, 'Your own name'); need(me.address, me.trading ? 'Your address, needed with a business name' : 'Your address'); need(me.email || me.phone, 'Your email or phone number');
    need(i.number, 'An invoice number nothing else has'); need(i.who, "Your customer's name"); need(i.address, "Your customer's address");
    need(i.lines?.length && i.lines.every((l) => l.what), 'What each line is for'); need(i.lines?.some((l) => lineTotal(l) > 0), 'An amount'); need(i.sent, 'The invoice date'); need(i.supplied, 'The day you did the work');
    return out;
  }

  root.BGWork = { PAY, FREQ, taxCode, payslip, periodOf, payYear, payday, without, payFor, payChecks, MILES, milesFor, travel, fuelTwice, meter, kwh, lineTotal, invoiceGaps };
  if (typeof module !== 'undefined') module.exports = root.BGWork;
})(globalThis);
