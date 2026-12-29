// Looking back: your money on any day, racing an earlier month, and a year on one page.
(function (root) {
  const { today, addDays, categorise } = root.BG, P = root.BGPlans, F = root.BGFun;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), realOf = (o) => P.realTx(o.tx, o.transfers, o.accounts), lastDay = (m) => addDays(P.shiftMonth(m, 1) + '-01', -1), daysIn = (m) => +lastDay(m).slice(8);

  // ---- time machine ----
  // Each account's first known day: its first payment, or the first time its balance was read.
  function starts(o) {
    const first = {}; for (const t of o.tx) if (!first[t.acc] || t.date < first[t.acc]) first[t.acc] = t.date;
    return o.accounts.filter((a) => a.balance != null).map((a) => { const known = Object.keys(o.snapshots || {}).filter((d) => o.snapshots[d][a.id] != null).sort().map((d) => [d, o.snapshots[d][a.id]]); if (!known.length) known.push([a.balanceAt || today(), a.balance]); return { a, known, from: [first[a.id], known[0][0]].filter(Boolean).sort()[0] }; });
  }
  const firstDay = (o) => starts(o).map((x) => x.from).sort()[0] || null;
  // The same sums as the chart on Everything: back from the next balance that was really read, taking off what's happened since.
  function asAt(o, day, now = today()) {
    const list = starts(o).map(({ a, known, from }) => { const next = known.find(([d]) => d >= day); const balance = next ? next[1] - sum(P.movesOf(a, o.tx, o.transfers).filter((t) => t.date > day && t.date <= next[0]), (t) => t.amount) : known.at(-1)[1]; return { a, balance, from, sure: day >= from }; });
    const real = realOf(o), since = addDays(day, -30), span = F.readDays(o.accounts, real), inside = real.filter((t) => t.date > since && t.date <= day), out = inside.filter((t) => t.amount < 0), cats = {};
    for (const t of out) for (const p of root.BG.partsOf(t, o.learned)) cats[p.cat] = (cats[p.cat] || 0) + p.amount;
    // What was regular by then, going only by payments up to that day. Each shows once, and somewhere you went every few days was never due.
    const then = real.filter((t) => t.date <= day && t.amount < 0), listed = P.listedIn(o), until = addDays(day, 30), slots = {}, seen = {}, busy = {};
    for (const x of root.BG.findRecurring(then, o.transfers, day, o.learned)) slots[x.key] = (slots[x.key] || 0) + 1;
    for (const t of then) { const k = root.BG.merchant(t.desc); (seen[k] ||= new Set()).add(P.monthOf(t.date)); if (listed(t)) slots[k] ||= 1; if (t.date > addDays(day, -60)) busy[k] = (busy[k] || 0) + 1; }
    const next = real.filter((t) => t.amount < 0 && t.date > day && t.date <= until && t.date <= now).sort((a, b) => (a.date < b.date ? -1 : 1)).filter((t) => { const k = root.BG.merchant(t.desc); return seen[k]?.size >= 2 && busy[k] <= slots[k] * 2 + 1 && slots[k]-- > 0; }).slice(0, 14);
    return { day, list, total: sum(list, (x) => x.balance), sure: list.every((x) => x.sure), read: !!span && addDays(since, 1) >= span.from && day <= (span.to > now ? now : span.to), spent: sum(out, (t) => -t.amount), came: sum(inside.filter((t) => t.amount > 0), (t) => t.amount), cats: Object.entries(cats).sort((a, b) => b[1] - a[1]), big: out.reduce((a, t) => (!a || t.amount < a.amount ? t : a), null), next };
  }

  // ---- racing an earlier month ----
  // What's been spent by the end of each day of a month. Bills are left out unless they're asked for.
  function spending(o, bills) {
    const real = realOf(o), counts = bills ? (t) => t.amount < 0 : F.choice(o), by = {}, span = F.readDays(o.accounts, real);
    for (const t of real) if (counts(t)) by[t.date] = (by[t.date] || 0) - t.amount;
    const upTo = (m, to) => { let n = 0; return Array.from({ length: to }, (_, i) => (n += by[`${m}-${String(i + 1).padStart(2, '0')}`] || 0)); };
    return { span, upTo, whole: (m) => !!span && `${m}-01` >= span.from && lastDay(m) <= span.to };
  }
  function race(o, { against = 'last', bills = false, month = null } = {}, now = today()) {
    const m = month || P.monthOf(now), s = spending(o, bills), days = daysIn(m), whole = Array.from({ length: 6 }, (_, i) => P.shiftMonth(m, -i - 1)).filter(s.whole);
    const months = against === 'average' ? whole : [P.shiftMonth(m, against === 'year' ? -12 : -1)], to = !s.span ? '' : [s.span.to, now, lastDay(m)].sort()[0], done = m < P.monthOf(now) && s.whole(m);
    if (!s.span || to < `${m}-01` || (m === P.monthOf(o.tx.length ? s.span.from : now) && s.span.from > `${m}-01`)) return { ready: false, why: 'mine', months, days };
    if (!months.length || !months.every(s.whole)) return { ready: false, why: 'rival', months, days };
    // A month with nothing bought at all was most likely not read. A shorter month stays where it finished.
    const each = months.map((x) => s.upTo(x, daysIn(x))).filter((l) => l.at(-1) > 0); if (!each.length) return { ready: false, why: 'rival', months, days };
    const rival = Array.from({ length: days }, (_, i) => Math.round(sum(each, (l) => l[Math.min(i, l.length - 1)]) / each.length)), mine = s.upTo(m, +to.slice(8));
    return { ready: true, month: m, months, days, mine, rival, done, upTo: to, ahead: (done ? rival.at(-1) : rival[mine.length - 1]) - mine.at(-1) };
  }
  // Every whole month against the one before it, newest first.
  function races(o, { bills = false } = {}, now = today()) {
    const s = spending(o, bills), out = []; if (!s.span) return out;
    for (let m = P.shiftMonth(P.monthOf(now), -1), i = 0; i < 12; m = P.shiftMonth(m, -1), i++) { const before = P.shiftMonth(m, -1); if (!s.whole(m) || !s.whole(before)) continue; const total = s.upTo(m, daysIn(m)).at(-1), by = s.upTo(before, daysIn(before)).at(-1) - total; if (total > 0 && total + by > 0) out.push({ month: m, total, by, won: by > 0 }); }
    return out;
  }
  const wins = (o, now) => races(o, {}, now).filter((x) => x.won).length;

  // ---- a year on one page ----
  // Anyone who might be a person is left out unless you ask for them, or say it's a shop. `left` is who would have been in the top five.
  function poster(o, s, year, { names = false, shops = [] } = {}, now = today()) {
    const w = F.wrapped(o, year, now); if (!w) return null;
    const who = new Set(names ? [] : F.people(o).filter((x) => x.maybe).map((x) => x.key)), chose = F.choice(o), by = {};
    for (const t of realOf(o)) if (t.date.startsWith(`${year}-`) && chose(t) && categorise(t, o.learned) !== 'Gifts') { const x = (by[F.shopKey(o, t.desc)] ||= { key: F.shopKey(o, t.desc), desc: t.desc, times: 0, spent: 0, person: who.has(F.personKey(o, t.desc)) }); x.times++; x.spent -= t.amount; }
    const town = root.BGDays.town(o, s, now), busiest = F.calendar(o, year, now).map((d) => ({ date: d.date, bought: d.bought, times: d.list.filter(chose).length })).reduce((a, d) => (d.times > (a?.times || 0) || (a && d.times === a.times && d.bought > a.bought) ? d : a), null);
    const all = Object.values(by).sort((a, b) => b.times - a.times || b.spent - a.spent), hide = (x) => x.person && !shops.includes(x.key);
    return { year, places: all.filter((x) => !hide(x)).slice(0, 5), left: all.slice(0, 5).filter(hide), day: busiest, streak: w.streak?.days || null, payments: w.payments, out: w.out, months: w.months.length, whole: w.whole, town: [...town.built, ...town.fresh].filter((b) => b.on?.startsWith(`${year}-`)) };
  }

  root.BGPast = { firstDay, asAt, race, races, wins, poster };
  if (typeof module !== 'undefined') module.exports = root.BGPast;
})(globalThis);
