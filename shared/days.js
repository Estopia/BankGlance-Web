// Checks and looks that go by the day: payments that were never read, and the calendar.
(function (root) {
  const { today, addDays, daysBetween, fmt } = root.BG, P = root.BGPlans, W = root.BGWatch, E = root.BGExtra, F = root.BGFun, M = root.BGMore;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);

  // ---- is anything missing? ----
  // Between two balances, the payments should add up to the difference. A bank can take a payment off before it dates it, or date it
  // before taking it off, so ones close to either reading may fall on either side.
  const close = (d, at) => d >= addDays(at, -1) && d <= addDays(at, 2);
  function explained(own, a, b) {
    const want = b.balance - a.balance - sum(own.filter((t) => t.date > a.on && t.date <= b.on && !close(t.date, a.on) && !close(t.date, b.on)), (t) => t.amount);
    let sums = new Set([0]);
    for (const t of own) if (close(t.date, a.on) || close(t.date, b.on)) {
      sums = new Set([...sums, ...[...sums].map((n) => n + t.amount)]);
      // Too many to say either way, so it isn't called a gap.
      if (sums.size > 60000) return true;
    }
    return sums.has(want);
  }
  function missing({ accounts, tx, snapshots = {} }, fine = {}, now = today()) {
    const since = addDays(now, -180), list = accounts.filter((a) => ['everyday', 'savings', 'regular'].includes(a.kind) && !(a.manual && !a.txAt)).map((a) => {
      const own = tx.filter((t) => t.acc === a.id), first = own.reduce((d, t) => (!d || t.date < d ? t.date : d), null);
      // Payments settle within three days, so a balance is only checked once its payments were read that long after it.
      const settled = a.txAt ? addDays(a.txAt, -3) : null;
      const read = Object.keys(snapshots).filter((d) => d >= since && snapshots[d][a.id] != null && first && d >= first && d <= settled).sort().map((on) => ({ on, balance: snapshots[on][a.id] }));
      const gaps = []; let at = read[0];
      for (let i = 1; i < read.length; i++) {
        const b = read[i];
        if (explained(own, at, b)) { at = b; continue; }
        // One that puts itself right by the next few readings was only slow to show.
        const later = read.slice(i + 1, i + 4).findIndex((c) => explained(own, at, c));
        if (later >= 0) { i += later + 1; at = read[i]; continue; }
        const from = at.on, id = `gap|${a.id}|${from}|${b.on}`;
        gaps.push({ id, a, from, to: b.on, amount: b.balance - at.balance - sum(own.filter((t) => t.date > from && t.date <= b.on), (t) => t.amount), fine: !!fine[id] });
        at = b;
      }
      return { a, first, checks: Math.max(0, read.length - 1), from: read[0]?.on || null, to: read[read.length - 1]?.on || null, gaps: gaps.filter((g) => !g.fine && g.amount).reverse(), ok: gaps.filter((g) => g.fine).length };
    });
    return { list, gaps: list.flatMap((x) => x.gaps).sort((x, y) => (x.to < y.to ? 1 : -1)), unchecked: list.filter((x) => !x.checks) };
  }

  // ---- the calendar ----
  // Everything known about from today until `until`. Each has a kind: in, out, move (between your own accounts) or note (nothing is paid).
  function calendarOf(o, s, until, now = today()) {
    const out = [], add = (kind, id, date, name, more = {}) => { if (date >= now && date < until) out.push({ kind, id, date, name, amount: null, about: '', ...more }); };
    const { events } = P.moneyMoves({ ...o, now }, until), into = (id) => o.accounts.find((a) => a.id === id)?.name;
    for (const e of events) {
      const base = e.id.replace(/\|\d{4}-\d{2}-\d{2}$/, '');
      if (e.into) add('move', base, e.date, e.name, { amount: Math.abs(e.amount), about: `${into(e.acc) || 'Everyday'} to ${into(e.into)}` });
      else add(e.pay ? 'in' : 'out', base, e.date, e.name, { amount: Math.abs(e.amount), about: e.invoice ? 'Invoice due' : '', likely: !!e.pay && !e.invoice });
    }
    for (const c of E.costsAhead(s, o.accounts, now).list) if (!c.bill && c.amount) add('out', c.id, c.on, c.name, { amount: c.amount, about: 'Big cost' });
    for (const x of W.trials(o, s.trials, now)) if (!x.paid) add('note', x.id, x.ends, `${x.name} trial ends`, { amount: x.amount, about: 'Then it charges you' });
    for (const x of P.endings(o, now)) if (!x.over) add('note', `ends-${x.a.id}`, x.ends, `${x.a.name} finishes`, { amount: x.back || null, about: x.back ? 'About what comes back' : '' });
    for (const r of E.receiptList(s.receipts, o.tx, now)) { if (r.back) add('note', `back-${r.id}`, r.back, `Last day to return ${r.name}`); if (r.cover) add('note', `cover-${r.id}`, r.cover, `${r.name} warranty ends`); }
    for (const r of W.refunds(o, s.refunds, now)) if (r.state !== 'back') add('note', `refund-${r.id}`, r.by, 'Refund due by today', { amount: r.amount, desc: r.t.desc });
    for (const c of root.BGAhead?.contractList(o, s.contracts, now) || []) { add('note', `contract-${c.id}`, c.ends, `${c.name} contract ends`, { amount: c.after || null, about: c.after ? 'What it costs after' : '' }); if (c.by) add('note', `notice-${c.id}`, c.by, `Last day to give notice on ${c.name}`); }
    for (const c of root.BGTidy?.cards(s.cards, now) || []) if (c.left && c.ends) add('note', `card-${c.id}`, c.ends, `${c.name} runs out`, { amount: c.value || null, about: c.kind === 'gift' ? 'What is left on it' : 'About what the points are worth' });
    for (const b of root.BGPlus?.tripsDue(o, s, now) || []) add('out', b.id, b.date, b.name, { amount: -b.amount, about: 'Still to pay' });
    for (const d of root.BGPlus?.docDates(s.docs, now) || []) add('note', `doc-${d.id}`, d.ends, `${d.name} runs out`);
    for (const v of s.vehicles || []) for (const [k, n] of [['mot', 'MOT due'], ['tax', 'tax due'], ['insurance', 'insurance ends']]) if (v[k]) add('note', `${k}-${v.id}`, v[k], `${v.name} ${n}`);
    // Only once your own work has passed the tax-free amount. Last year's bill can still be waiting to be paid.
    for (const y of [P.taxYear(now) - 1, P.taxYear(now)]) { const t = root.BGEarn?.taxPot(o, s, y, now); if (!t?.over) continue; if (!t.registered) add('note', `register-${y}`, t.register, 'Last day to register for Self Assessment', { about: `For ${y} to ${y + 1}` }); add('note', `tax-${y}`, t.due, 'Tax return and payment due', { amount: t.bill?.total || null, about: `About, for ${y} to ${y + 1}` }); }
    const order = { in: 0, out: 1, move: 2, note: 3 };
    return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : order[a.kind] - order[b.kind] || (b.amount || 0) - (a.amount || 0)));
  }
  // A calendar file. Each event keeps the same name inside the file every time, so importing it again updates it instead of adding a copy.
  function ics(list, { amounts = false, named = (e) => e.name } = {}, stamp = new Date()) {
    const esc = (t) => String(t).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n'), bare = (d) => d.replace(/-/g, ''), at = stamp.toISOString().replace(/[-:]|\.\d+/g, '');
    // Lines may be 75 bytes at most, and a letter must not be cut in half.
    const fold = (line) => { const out = []; let cur = '', size = 0; for (const c of line) { const n = new TextEncoder().encode(c).length; if (size + n > 74) { out.push(cur); cur = ' '; size = 1; } cur += c; size += n; } return [...out, cur].join('\r\n'); };
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BankGlance//Money calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:BankGlance'];
    for (const e of list) lines.push('BEGIN:VEVENT', `UID:${encodeURIComponent(`${e.kind}-${e.id}-${e.date}`)}@bankglance`, `DTSTAMP:${at}`, `SEQUENCE:${Math.floor(stamp.getTime() / 60000) % 2147483647}`, `DTSTART;VALUE=DATE:${bare(e.date)}`, `DTEND;VALUE=DATE:${bare(addDays(e.date, 1))}`,
      `SUMMARY:${esc(named(e) + (amounts && e.amount ? ` ${e.kind === 'in' ? '+' : ''}${fmt(e.amount)}` : ''))}`, ...(e.about ? [`DESCRIPTION:${esc(e.about)}`] : []), 'TRANSP:TRANSPARENT', 'END:VEVENT');
    return [...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
  }

  // ---- splitting costs in a group ----
  // Everyone's part of one cost. Pennies that don't divide go one each to the first few, so it always adds up.
  function partsOfCost(c) {
    if (c.shares) return { ...c.shares };
    const n = c.who.length, each = Math.floor(c.amount / n), odd = c.amount - each * n;
    return Object.fromEntries(c.who.map((id, i) => [id, each + (i < odd ? 1 : 0)]));
  }
  // The fewest payments that leave everyone even. People who cancel out between themselves are kept apart, since each such set saves a payment.
  function fewest(balances) {
    const list = Object.entries(balances).filter(([, n]) => n), n = list.length, full = (1 << n) - 1, total = new Array(full + 1).fill(0), best = new Array(full + 1).fill(0), from = new Array(full + 1).fill(0);
    for (let mask = 1; mask <= full; mask++) {
      const low = 31 - Math.clz32(mask & -mask); total[mask] = total[mask & (mask - 1)] + list[low][1]; best[mask] = -1;
      for (let i = 0; i < n; i++) if (mask & (1 << i)) { const v = best[mask ^ (1 << i)]; if (v > best[mask]) { best[mask] = v; from[mask] = i; } }
      if (!total[mask]) best[mask]++;
    }
    // Taking people off one at a time in that order, a set closes each time what's left comes to nothing.
    const sets = []; let cur = [];
    for (let mask = full; mask;) { const i = from[mask]; cur.push(list[i]); mask ^= 1 << i; if (!total[mask]) { sets.push(cur); cur = []; } }
    return sets.flatMap((set) => {
      const owe = set.filter(([, v]) => v < 0).map(([id, v]) => [id, -v]).sort((a, b) => b[1] - a[1]), due = set.filter(([, v]) => v > 0).map((x) => [...x]).sort((a, b) => b[1] - a[1]), out = [];
      while (owe.length && due.length) { const amount = Math.min(owe[0][1], due[0][1]); out.push({ from: owe[0][0], to: due[0][0], amount }); owe[0][1] -= amount; due[0][1] -= amount; if (!owe[0][1]) owe.shift(); if (!due[0][1]) due.shift(); }
      return out;
    });
  }
  // You are 'me'. A part you put in Who owes who counts as paid once that money has been seen, or you've marked it settled there.
  function groupSettle(o, g, debts = []) {
    const paid = {}, share = {}, owed = F.owed(o, debts);
    for (const p of g.people) paid[p.id] = share[p.id] = 0;
    for (const c of g.costs) { if (!c.back) paid[c.by] += c.amount; for (const [id, n] of Object.entries(partsOfCost(c))) if (!c.back) share[id] += n; }
    const balance = Object.fromEntries(g.people.map((p) => [p.id, paid[p.id] - share[p.id]]));
    for (const c of g.costs) if (c.back) { balance[c.by] += c.amount; balance[c.who[0]] -= c.amount; }
    const links = (g.links || []).map((l) => {
      const x = owed.find((y) => y.events.some((e) => e.id === l.debt)), at = x ? x.events.findIndex((e) => e.id === l.debt) : -1;
      return { ...l, done: at > 0 && x.events.slice(0, at).some((e) => !e.left || Math.sign(e.left) !== l.dir) };
    });
    for (const l of links) if (l.done) { balance[l.person] += l.dir * l.amount; balance.me -= l.dir * l.amount; }
    const pays = fewest(balance).map((p) => { const mine = p.to === 'me' ? { person: p.from, dir: 1 } : p.from === 'me' ? { person: p.to, dir: -1 } : null, link = mine && links.find((l) => !l.done && l.person === mine.person); return { ...p, mine, link: link || null, same: !!link && link.amount === p.amount && link.dir === mine.dir }; });
    return { total: sum(g.costs.filter((c) => !c.back), (c) => c.amount), paid, share, balance, links, pays };
  }

  // ---- was it worth it? ----
  // Every time you said you used something, against what it costs. `subs` are your subscriptions, by key.
  function perUse(o, subs, uses = {}, since = null, now = today()) {
    const month = addDays(now, -30), monthly = subs.map((x) => {
      const on = uses[x.key]?.on || [], last = on.at(-1) || null, recent = on.filter((d) => d > month).length, from = on[0] || since;
      return { key: x.key, id: x.id || x.key, name: x.name, sub: true, cost: x.amount, times: on.length, recent, last, each: recent ? Math.round(x.amount / recent) : null, idle: !recent && !!from && from <= month, hide: !!uses[x.key]?.hide };
    });
    const chose = F.choice(o), listed = new Set(subs.map((x) => x.key));
    const big = P.realTx(o.tx, o.transfers, o.accounts).filter((t) => t.amount <= -5000 && (uses[`tx:${t.id}`]?.on?.length || (t.date >= addDays(now, -180) && chose(t) && !listed.has(root.BG.merchant(t.desc)))) && !['Groceries', 'Transport', 'Health', 'Gifts', 'Cash'].includes(root.BG.categorise(t, o.learned))).sort((a, b) => a.amount - b.amount)
      .map((t) => { const u = uses[`tx:${t.id}`], on = u?.on || []; return { key: `tx:${t.id}`, id: `tx:${t.id}`, name: t.desc, t, cost: -t.amount, times: on.length, last: on.at(-1) || null, each: on.length ? Math.round(-t.amount / on.length) : null, hide: !!u?.hide }; });
    const all = [...monthly, ...big];
    return { subs: monthly.filter((x) => !x.hide).sort((a, b) => b.idle - a.idle || b.cost - a.cost), big: big.filter((x) => !x.hide).sort((a, b) => !!b.times - !!a.times || b.cost - a.cost).slice(0, 8), hidden: all.filter((x) => x.hide) };
  }

  // ---- on this day ----
  function onThisDay(o, now = today()) {
    const back = (months) => { const m = P.shiftMonth(P.monthOf(now), -months), last = addDays(`${P.shiftMonth(m, 1)}-01`, -1), d = `${m}${now.slice(7)}`; return d > last ? last : d; };
    const all = F.allDays(o, now), chose = F.choice(o), { points } = P.history(o.accounts, o.tx, o.transfers, o.snapshots || {}, now);
    return [['A month ago', back(1)], ['A year ago', back(12)]].map(([when, date]) => { const d = all.find((x) => x.date === date), p = points.find((x) => x.date === date); return { when, date, read: !!d?.read, list: d ? d.list.filter(chose) : [], spent: d?.bought || 0, total: p?.sure ? p.total : null }; });
  }

  // ---- boss battles ----
  const middle = (l) => { const v = [...l].sort((a, b) => a - b), n = v.length >> 1; return v.length % 2 ? v[n] : Math.round((v[n - 1] + v[n]) / 2); };
  const wholeMonths = (span, month) => { const out = []; if (span) for (let m = +span.from.slice(8) <= 3 ? P.monthOf(span.from) : P.shiftMonth(P.monthOf(span.from), 1); m < month; m = P.shiftMonth(m, 1)) if (addDays(`${P.shiftMonth(m, 1)}-01`, -1) <= span.to) out.push(m); return out; };
  // Whatever last month went furthest above your usual on. Bills, subscriptions and anything small are never picked.
  function findBoss(o, month = P.monthOf(today())) {
    const real = P.realTx(o.tx, o.transfers, o.accounts), months = wholeMonths(F.readDays(o.accounts, real), month).slice(-7), last = P.shiftMonth(month, -1);
    if (months.length < 3 || months.at(-1) !== last) return null;
    const chose = F.choice(o), only = real.filter(chose), by = months.map((m) => P.monthTotals(only, o.learned, m).cats), cats = [...new Set(by.flatMap((c) => Object.keys(c)))].filter((c) => !['Bills', 'Subscriptions', 'Cash', 'Other', 'Income', 'Interest'].includes(c));
    const list = cats.map((cat) => ({ cat, usual: middle(by.slice(0, -1).map((c) => c[cat] || 0)), was: by.at(-1)[cat] || 0 })).filter((x) => x.usual >= 1000).sort((a, b) => b.was - b.usual - (a.was - a.usual) || b.usual - a.usual || (a.cat < b.cat ? -1 : 1));
    return list[0] ? { month, ...list[0] } : null;
  }
  // Being a tenth under the usual pace wears it down as the month goes on, so it only reaches nothing on the last day.
  function fight(o, b, now = today()) {
    const real = P.realTx(o.tx, o.transfers, o.accounts), span = F.readDays(o.accounts, real), start = `${b.month}-01`, end = addDays(`${P.shiftMonth(b.month, 1)}-01`, -1), long = +end.slice(8), upto = [now, end, span?.to || start].sort()[0];
    const spent = P.monthTotals(real.filter(F.choice(o)), o.learned, b.month).cats[b.cat] || 0, over = now > end, read = !!span && span.to >= end, line = Math.floor(b.usual * 0.9), day = upto < start ? 0 : +upto.slice(8), pace = Math.round((b.usual * day) / long);
    const state = !over ? 'going' : !read ? 'waiting' : spent <= line ? 'won' : 'lost';
    const hit = pace ? Math.max(0, Math.min(1, (pace - spent) / (pace * 0.1))) : 0, health = state === 'won' ? 0 : state === 'lost' ? 100 : Math.max(spent > line ? 100 : 0, Math.round(100 - (hit * day * 100) / long));
    return { ...b, state, spent, pace, line, left: line - spent, health, days: over ? 0 : daysBetween(now, end) + 1, upto, behind: !over && upto < addDays(now, -1) };
  }
  function boss(o, list = [], now = today()) {
    const month = P.monthOf(now), all = [...list].sort((a, b) => (a.month < b.month ? 1 : -1)).map((b) => fight(o, b, now)), kept = all.find((b) => b.month === month), found = kept ? null : findBoss(o, month);
    return { now: kept || (found && fight(o, found, now)), found, past: all.filter((b) => b.month !== month), won: all.filter((b) => b.state === 'won').length };
  }

  // ---- money town ----
  const KINDS = ['milestone', 'goal', 'saver', 'budget', 'quiet', 'battle', 'fountain'];
  // What you've earned so far. Built ones are kept in the saved data, so a bad month never knocks one down.
  function town(o, s, now = today()) {
    const out = [], add = (kind, id, on, about) => out.push({ kind, id: `${kind}|${id}`, on, about });
    for (const m of M.milestones(o, now).passed) add('milestone', m.amount, m.on, m.amount);
    for (const g of s.goals || []) if (P.goalPlan(g, o.accounts, now).done && g.target > 0) add('goal', g.id, null, g.name);
    for (const a of o.accounts) if (a.kind === 'regular' && a.ends && a.ends <= now) add('saver', a.id, a.ends, a.name);
    const span = F.readDays(o.accounts, P.realTx(o.tx, o.transfers, o.accounts)), last = wholeMonths(span, P.monthOf(now)).at(-1);
    // Budgets of older months aren't kept, so only the month that's just ended can count.
    if (last && last === P.shiftMonth(P.monthOf(now), -1) && Object.keys(s.budgets || {}).length) { const set = root.BGEarn.budgetsFor(o, s, last), cats = P.monthTotals(P.realTx(o.tx, o.transfers, o.accounts), o.learned, last).cats; if (Object.entries(set).every(([c, n]) => (cats[c] || 0) <= n)) add('budget', last, null, last); }
    let run = null; const { days, to } = M.streak(o, now);
    for (const d of days) { if (to && d.date > to) break; if (d.read && !d.bought && d.date < now) { run ||= { from: d.date, n: 0 }; run.n++; if (run.n === 7) add('quiet', run.from, d.date, run.from); } else run = null; }
    for (const b of boss(o, s.bosses, now).past) if (b.state === 'won') add('battle', b.month, null, b.month);
    for (const [m, x] of Object.entries(s.quests || {})) if (x.won?.length === 3) add('fountain', m, addDays(P.shiftMonth(m, 1) + '-01', -1), m);
    const kept = new Set((s.town || []).map((b) => b.id));
    return { built: s.town || [], fresh: out.filter((b) => !kept.has(b.id)).map((b) => ({ ...b, on: b.on || now })).sort((a, b) => (a.on < b.on ? -1 : 1)) };
  }

  root.BGDays = { missing, calendarOf, ics, partsOfCost, fewest, groupSettle, perUse, onThisDay, findBoss, boss, town, KINDS };
  if (typeof module !== 'undefined') module.exports = root.BGDays;
})(globalThis);
