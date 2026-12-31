// Tags, exports and things worth keeping an eye on. No page and no saving, so it can all be tested alone.
(function (root) {
  const { partsOf, merchant, similar, label, today, addDays, daysBetween } = root.BG, P = root.BGPlans, F = root.BGFun;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const newest = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);

  // ---- tags ----
  // What everything with a tag came to, after money back. Moves between your own accounts can't cost anything, so they're left out.
  function tagTotals(o, tag, tagged = {}) {
    const list = o.tx.filter((t) => tagged[t.id]?.includes(tag.id) && !o.transfers.has(t.id)).sort(newest), cats = {}, days = {};
    for (const t of list) {
      if (t.amount < 0) for (const p of partsOf(t, o.learned)) cats[p.cat] = (cats[p.cat] || 0) + p.amount;
      days[t.date] = (days[t.date] || 0) - t.amount;
    }
    const out = sum(list, (t) => Math.max(0, -t.amount)), back = sum(list, (t) => Math.max(0, t.amount));
    return { list, out, back, total: out - back, cats: Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([cat, spent]) => ({ cat, spent })), days: Object.entries(days).sort().map(([date, spent]) => ({ date, spent })) };
  }
  // Things you bought between a tag's dates that don't have it yet. Bills and standing orders would have gone out anyway.
  function tagIdeas(o, tag, tagged = {}) {
    if (!tag.from) return [];
    const chose = F.choice(o);
    return P.realTx(o.tx, o.transfers, o.accounts).filter((t) => t.date >= tag.from && t.date <= tag.to && chose(t) && !tagged[t.id]?.includes(tag.id)).sort(newest);
  }

  // ---- spreadsheet ----
  // Wording that starts like a formula gets a ' in front, so a spreadsheet shows it and never runs it. Numbers stay numbers.
  const cell = (v) => {
    if (typeof v === 'number') return String(v);
    const s = String(v ?? ''), safe = /^\s*[=+\-@]|^[\t\r\n]/.test(s) ? `'${s}` : s;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  // The mark at the start tells Excel the file has £ signs and accents in it.
  const csv = (heads, rows) => '\ufeff' + [heads, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';

  const realOf = (o) => P.realTx(o.tx, o.transfers, o.accounts);
  const middle = (l) => { const v = [...l].sort((a, b) => a - b), k = v.length >> 1; return v.length % 2 ? v[k] : Math.round((v[k - 1] + v[k]) / 2); };

  // ---- odd payments ----
  // The last 30 days' payments that look like a double charge, are far more than usual there, or are big and somewhere new.
  function odd(o, fine = {}, now = today()) {
    const real = realOf(o), span = F.readDays(o.accounts, real), from = addDays(now, -30), by = {}, out = [];
    for (const t of real) if (t.amount < 0) (by[F.shopKey(o, t.desc)] ||= []).push(t);
    for (const list of Object.values(by)) {
      list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
      let pairs = 0, at = null, usually = null;
      list.forEach((t, i) => {
        const spent = -t.amount, dayBefore = addDays(t.date, -1); let twin; for (let k = i - 1; k >= 0 && list[k].date >= dayBefore; k--) if (list[k].amount === t.amount) { twin = list[k]; break; }
        // Somewhere you often pay the same twice in a day, such as a bus, isn't odd.
        const often = pairs >= 2; if (twin) pairs++;
        if (t.date < from) return;
        // What came before is the same for everything that day, and only matters for something big enough to stand out.
        if (spent >= 1500 && at !== t.date) { const before = list.slice(0, i).filter((x) => x.date < t.date).map((x) => -x.amount); at = t.date; usually = before.length >= 5 ? middle(before) : null; }
        const usual = spent >= 1500 ? usually : null;
        if (twin && spent >= 200 && !often) out.push({ id: `twice|${t.id}`, kind: 'twice', t, twin });
        else if (usual && spent >= usual * 3 && spent - usual >= 1500) out.push({ id: `big|${t.id}`, kind: 'big', t, usual });
        else if (!i && spent >= 10000 && span && daysBetween(span.from, t.date) >= 60) out.push({ id: `new|${t.id}`, kind: 'new', t });
      });
    }
    return out.filter((x) => !fine[x.id]).sort((a, b) => newest(a.t, b.t));
  }

  // ---- refunds ----
  const REFUND = /\b(refund(ed)?|reversal|returned)\b/gi;
  // Whether each thing you sent back has been paid. The same place and amount is sure enough. Anything less only gets asked about.
  function refunds(o, list = [], now = today()) {
    const byId = new Map(o.tx.map((t) => [t.id, t])), used = new Set(list.map((r) => r.got).filter(Boolean));
    const ins = o.tx.filter((t) => t.amount > 0 && !o.transfers.has(t.id)).sort((a, b) => (a.date < b.date ? -1 : 1));
    return [...list].sort((a, b) => (byId.get(a.tx)?.date < byId.get(b.tx)?.date ? -1 : 1)).map((r) => {
      const t = byId.get(r.tx);
      if (!t) return null;
      if (byId.has(r.got)) return { ...r, t, got: byId.get(r.got), state: 'back' };
      const near = ins.filter((x) => !used.has(x.id) && !r.no?.includes(x.id) && x.date >= t.date && daysBetween(t.date, x.date) <= 180);
      const there = (x) => similar(x.desc.replace(REFUND, ' '), t.desc) || F.shopKey(o, x.desc.replace(REFUND, ' ')) === F.shopKey(o, t.desc), said = (x) => x.desc.search(REFUND) >= 0;
      const sure = near.find((x) => x.amount === r.amount && there(x));
      if (sure) { used.add(sure.id); return { ...r, t, got: sure, state: 'back' }; }
      const maybe = near.find((x) => (there(x) && x.amount <= -t.amount) || (x.amount === r.amount && said(x)));
      return { ...r, t, got: null, maybe: maybe || null, state: maybe ? 'maybe' : r.by < now ? 'late' : 'waiting' };
    }).filter(Boolean);
  }

  // ---- trials and cancelled subscriptions ----
  // What each trial is up to, and the first payment to it after it ended.
  const trials = (o, list = [], now = today()) => list.map((x) => {
    const paid = o.tx.filter((t) => t.amount < 0 && t.date >= x.ends && similar(t.desc, x.name)).sort((a, b) => (a.date < b.date ? -1 : 1))[0] || null;
    return { ...x, days: daysBetween(now, x.ends), paid };
  }).sort((a, b) => (a.ends < b.ends ? -1 : 1));
  // Payments to something after the day you said you'd cancelled it.
  const cancelled = (o, map = {}, fine = {}) => Object.entries(map).map(([key, c]) => ({ key, ...c, again: o.tx.filter((t) => t.amount < 0 && t.date > c.on && (merchant(t.desc) === key || similar(t.desc, c.name)) && !fine[`again|${t.id}`]).sort(newest) })).sort((a, b) => b.again.length - a.again.length || (a.on < b.on ? 1 : -1));

  // ---- yearly bills ----
  const YEARLY = /insurance|\binsure|\bmot\b|road tax|vehicle tax|\bdvla\b|tv licen|\bdomains?\b|namecheap|godaddy|\bhosting\b|\bannual|\byearly\b|\brenewal\b|membership/i;
  // Paid about a year apart, or once to somewhere that usually charges yearly. Only ever suggested.
  function yearlyIdeas(o, { yearly = [], yearlyNo = {}, bills = [] } = {}, now = today()) {
    const by = {}, known = new Set([...yearly.flatMap((y) => [y.key, merchant(y.name)]), ...bills.flatMap((b) => [b.key, merchant(b.name)]), ...Object.keys(yearlyNo)]);
    for (const t of realOf(o)) if (t.amount < 0) (by[merchant(t.desc)] ||= []).push(t);
    return Object.entries(by).filter(([key]) => !known.has(key)).map(([key, list]) => {
      list.sort(newest);
      const [t, last] = list, gap = last ? daysBetween(last.date, t.date) : 0;
      const apart = list.every((x, i) => !i || daysBetween(x.date, list[i - 1].date) >= 300);
      const twice = apart && gap >= 350 && gap <= 380 && Math.max(t.amount / last.amount, last.amount / t.amount) <= 1.5 && daysBetween(t.date, now) <= 380;
      // A lone payment has to be old enough that a monthly one would have come round again.
      const once = list.length === 1 && -t.amount >= 500 && YEARLY.test(t.desc) && daysBetween(t.date, now) >= 40 && daysBetween(t.date, now) <= 380;
      return twice || once ? { key, name: label(t.desc), amount: -t.amount, date: t.date, times: list.length } : null;
    }).filter(Boolean).sort((a, b) => b.amount - a.amount);
  }
  // Every yearly bill with when it's next due and what to put aside each month from now to have it by then.
  const yearlyPlan = (s, now = today()) => P.yearlyNext(s, now).map((y) => { const days = daysBetween(now, y.on); return { ...y, days, perMonth: Math.ceil(y.amount / Math.max(1, Math.floor(days / 30.4))) }; });

  // ---- habits and the weekly catch-up ----
  const weekday = (d) => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7, monday = (d) => addDays(d, -weekday(d));
  const spentIn = (list, from, to) => list.reduce((n, t) => (t.date >= from && t.date <= to ? n - t.amount : n), 0);
  // Money you chose to spend, without bills, subscriptions and standing orders.
  const bought = (o) => { const chose = F.choice(o); return realOf(o).filter((t) => t.amount < 0 && chose(t)); };
  // Your dearest day of the week, the week after payday, and small buys. Needs 8 whole weeks.
  function habits(o, now = today()) {
    const span = F.readDays(o.accounts, realOf(o)), to = span ? [span.to, addDays(now, -1)].sort()[0] : null, days = span ? daysBetween(span.from, to) + 1 : 0, weeks = Math.floor(days / 7);
    if (weeks < 8) return { weeks, ready: false };
    const from = addDays(to, 1 - weeks * 7), list = bought(o).filter((t) => t.date >= from && t.date <= to), total = spentIn(list, from, to);
    const by = Array(7).fill(0); for (const t of list) by[weekday(t.date)] -= t.amount;
    const each = by.map((n) => Math.round(n / weeks)), top = each.indexOf(Math.max(...each)), rest = Math.round((total - by[top]) / weeks / 6);
    // Whole weeks starting on a payday, against an ordinary 7 days outside them.
    const { payday, weekendsEarly } = o.settings, pays = [];
    for (let d = root.BG.nextPayday(payday, weekendsEarly, addDays(from, -1)); addDays(d, 6) <= to; d = root.BG.nextPayday(payday, weekendsEarly, d)) pays.push(d);
    const after = pays.reduce((n, d) => n + spentIn(list, d, addDays(d, 6)), 0), others = weeks * 7 - pays.length * 7;
    const small = list.filter((t) => t.amount > -1000), smallSum = spentIn(small, from, to), months = (weeks * 7) / 30.4;
    return { ready: true, weeks, from, to, total, days: each, top, rest,
      pay: pays.length > 1 && others >= 28 ? { times: pays.length, after: Math.round(after / pays.length), usual: Math.round(((total - after) / others) * 7) } : null,
      small: { count: small.length, total: smallSum, perMonth: Math.round(smallSum / months), part: total ? smallSum / total : 0 } };
  }
  // One week, Monday to Sunday. A week that's still going is held against the same days of earlier ones.
  function week(o, start = monday(today()), now = today()) {
    start = monday(start);
    const end = addDays(start, 6), going = end >= now && start <= now, upto = going ? now : end, n = daysBetween(start, upto), span = F.readDays(o.accounts, realOf(o)), list = bought(o);
    const before = [];
    for (let i = 1; i <= 8; i++) { const s = addDays(start, -7 * i); if (span && s >= span.from) before.push(spentIn(list, s, addDays(s, n))); }
    const mine = list.filter((t) => t.date >= start && t.date <= end), all = realOf(o).filter((t) => t.date >= start && t.date <= end);
    return { start, end, going, read: !!span && span.from <= end && span.to >= start, whole: !!span && span.from <= start && span.to >= upto, spent: spentIn(mine, start, end), usual: before.length >= 2 ? middle(before) : null, weeks: before.length,
      days: Array.from({ length: 7 }, (_, i) => { const date = addDays(start, i); return { date, spent: spentIn(mine, date, date) }; }),
      big: [...mine].sort((a, b) => a.amount - b.amount).slice(0, 5), out: all.reduce((s, t) => (t.amount < 0 ? s - t.amount : s), 0), in: all.reduce((s, t) => (t.amount > 0 ? s + t.amount : s), 0), first: span ? monday(span.from) : null };
  }

  // ---- safety net ----
  // How many of your usual months the money you could get at would cover.
  const NET = { everyday: true, savings: true, bonds: true };
  function safetyNet(o, { target = 3, count = {} } = {}, now = today()) {
    const real = realOf(o), span = F.readDays(o.accounts, real), list = o.accounts.filter((a) => a.balance != null).map((a) => ({ a, on: count[a.id] ?? !!NET[a.kind] })), have = list.reduce((n, x) => n + (x.on ? x.a.balance : 0), 0);
    const months = [];
    for (let i = 1; i <= 6; i++) { const m = P.shiftMonth(P.monthOf(now), -i); if (span && `${m}-07` >= span.from) months.push(P.monthTotals(real, o.learned, m).out); }
    const usual = months.length >= 2 ? middle(months) : null, goal = usual == null ? null : usual * target;
    return { list, have, months: months.length, usual, target, goal, covers: usual ? have / usual : null, short: goal == null ? null : Math.max(0, goal - have) };
  }

  root.BGWatch = { tagTotals, tagIdeas, csv, odd, refunds, trials, cancelled, yearlyIdeas, yearlyPlan, habits, week, monday, safetyNet };
  if (typeof module !== 'undefined') module.exports = root.BGWatch;
})(globalThis);
