// Things you keep: searches and charts of your own, and which banks need reading again.
(function (root) {
  const { today, addDays, daysBetween, categorise, partsOf, isInterest, calm, LOGIN } = root.BG, P = root.BGPlans, W = root.BGWatch, F = root.BGFun;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), realOf = (o) => P.realTx(o.tx, o.transfers, o.accounts);

  // ---- banks to read again ----
  // Oldest first, by whichever account at each bank is furthest behind. Banks you never want reminding about are left out.
  function dueBanks(s, now = today()) {
    const by = {};
    for (const a of Object.values(s?.accounts || {})) if (LOGIN[a.bank] && !a.manual && a.balanceAt && a.kind !== 'bonds' && !(by[a.bank] < a.balanceAt)) by[a.bank] = a.balanceAt;
    return Object.entries(by).filter(([bank, at]) => at < now && s.stale?.[bank] !== 0).sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[0] < b[0] ? -1 : 1)).map(([bank, at]) => ({ bank, at }));
  }
  // The accounts a bank has to show before it counts as read.
  const needs = (s, bank) => Object.values(s.accounts).filter((a) => a.bank === bank && !a.manual && a.balanceAt && a.kind !== 'bonds').map((a) => a.id);

  // ---- searches ----
  const RANGES = { all: 'Any time', week: 'This week', month: 'This month', last: 'Last month', d30: 'Last 30 days', d90: 'Last 90 days', year: 'This year', tax: 'This tax year', own: 'Between two dates' };
  // The first and last day of a range, going by today. Either can be empty.
  function rangeOf({ range, from = '', to = '' } = {}, now = today()) {
    const m = P.monthOf(now), y = now.slice(0, 4);
    return { week: [W.monday(now), now], month: [`${m}-01`, now], last: [`${P.shiftMonth(m, -1)}-01`, addDays(`${m}-01`, -1)], d30: [addDays(now, -29), now], d90: [addDays(now, -89), now], year: [`${y}-01-01`, now], tax: [now >= `${y}-04-06` ? `${y}-04-06` : `${y - 1}-04-06`, now], own: [from, to] }[range] || ['', ''];
  }
  const nameOf = (o, t) => (isInterest(t) ? 'Interest' : o.names?.[P.nameKey(t.desc)] || calm(P.payerName(t.desc)));
  // The category shown for a payment in Transactions.
  const catOf = (o, t) => (o.transfers.has(t.id) ? 'Transfer' : t.skip ? 'skip' : categorise(t, o.learned));
  // `s` has the notes and tags. Newest first.
  function findTx(o, { words = '', acc = '', cat = '', tag = '', ...when } = {}, { notes = {}, tagged = {} } = {}, now = today()) {
    const q = words.trim().toLowerCase(), [from, to] = rangeOf(when, now);
    const own = (t) => !o.transfers.has(t.id) && !t.skip && t.parts?.length && partsOf(t, o.learned).some((p) => p.cat === cat);
    return o.tx.filter((t) => (!acc || t.acc === acc) && (!q || `${t.desc} ${nameOf(o, t)} ${notes[t.id] || ''}`.toLowerCase().includes(q)) && (!cat || catOf(o, t) === cat || own(t)) && (!tag || tagged[t.id]?.includes(tag)) && (!from || t.date >= from) && (!to || t.date <= to)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }
  // What a search comes to. Moves between your own accounts, and payments you said never count, are left out. For one category, only its part of a split payment counts.
  function searchTotal(o, q, s, now = today()) {
    const all = findTx(o, q, s, now), list = q.cat === 'Transfer' || q.cat === 'skip' ? all : all.filter((t) => !o.transfers.has(t.id) && !t.skip), worth = (t) => (q.cat && t.amount < 0 && !['Transfer', 'skip'].includes(q.cat) ? sum(partsOf(t, o.learned).filter((p) => p.cat === q.cat), (p) => p.amount) : Math.abs(t.amount));
    return { list, count: list.length, left: all.length - list.length, out: sum(list.filter((t) => t.amount < 0), worth), in: sum(list.filter((t) => t.amount > 0), worth) };
  }

  // ---- your own charts ----
  // { name, of: [{ type: 'cat' | 'shop' | 'tag' | 'acc', key }], span: months back, by: 'week' | 'month', draw: 'bars' | 'line' }
  // Accounts show their balance at the end of each week or month, everything else what you spent. The two are never mixed.
  function chartOf(o, c, { tagged = {} } = {}, now = today()) {
    const start = `${P.shiftMonth(P.monthOf(now), 1 - c.span)}-01`, slots = [];
    for (let d = c.by === 'week' ? W.monday(start) : start; d <= now;) { const next = c.by === 'week' ? addDays(d, 7) : `${P.shiftMonth(P.monthOf(d), 1)}-01`; slots.push({ from: d, to: addDays(next, -1), going: next > now }); d = next; }
    const real = realOf(o), first = real.reduce((d, t) => (!d || t.date < d ? t.date : d), null), at = (d) => slots.findIndex((x) => d >= x.from && d <= x.to), blank = () => slots.map((x) => (first && x.to >= first ? 0 : null));
    const spent = (rows, worth) => { const v = blank(); for (const t of rows) { const i = at(t.date); if (i >= 0 && v[i] != null) v[i] += worth(t); } return v; }, out = real.filter((t) => t.amount < 0);
    const series = c.of.map(({ type, key }) => {
      if (type === 'acc') {
        const a = o.accounts.find((x) => x.id === key), { points } = a ? P.history([a], o.tx, o.transfers, o.snapshots || {}, now) : { points: [] }, v = slots.map(() => null);
        for (const p of points) if (p.sure) { const i = at(p.date); if (i >= 0) v[i] = p.total; }
        return { type, key, values: v };
      }
      if (type === 'cat') return { type, key, values: spent(out, (t) => sum(partsOf(t, o.learned).filter((p) => p.cat === key), (p) => p.amount)) };
      if (type === 'tag') return { type, key, values: spent(out.filter((t) => tagged[t.id]?.includes(key)), (t) => -t.amount) };
      // Refunds come off a shop, as they do on Shops.
      return { type, key, values: spent(F.shopTx(o, key), (t) => -t.amount) };
    });
    return { slots, series, empty: !series.some((x) => x.values.some((v) => v)) };
  }

  // ---- savings challenges ----
  // Squares to tick as you put money away. `done` is each ticked square and the day it was ticked.
  // penny: 1p more each day for 365 days. weeks: £1 more each week for 52. chart: your own total, split evenly.
  const SAVE_UPS = { penny: { name: '1p a day', squares: 365, step: 1, days: 1 }, weeks: { name: '52 weeks', squares: 52, step: 100, days: 7 }, chart: { name: 'Colour it in' } };
  function saveUp(c, accounts = [], now = today()) {
    const k = SAVE_UPS[c.kind], n = k.squares || c.squares, worth = (i) => (c.kind === 'chart' ? Math.floor((c.target * (i + 1)) / n) - Math.floor((c.target * i) / n) : (c.back ? n - i : i + 1) * k.step);
    const squares = Array.from({ length: n }, (_, i) => { const on = k.days ? addDays(c.start, i * k.days) : null; return { i, amount: worth(i), on, done: c.done[i] || null, due: !!on && on <= now }; });
    const amounts = (l) => sum(l, (x) => x.amount), done = squares.filter((x) => x.done), late = squares.filter((x) => x.due && !x.done), acc = c.acc && accounts.find((a) => a.id === c.acc);
    // Only squares ticked before the account was last read can show in its balance, and only since it was linked.
    const asked = acc && c.from ? Math.max(0, amounts(done.filter((x) => x.done < acc.balanceAt)) - c.from.had) : 0, grown = acc && c.from ? (acc.balance || 0) - c.from.balance : 0;
    return { ...c, squares, total: amounts(squares), saved: amounts(done), count: done.length, late, behind: amounts(late), next: squares.find((x) => !x.done) || null, ends: k.days ? squares.at(-1).on : null, finished: done.length === n, check: acc ? { acc, asked, grown, short: Math.max(0, asked - grown) } : null };
  }

  // ---- gifts ----
  // What each event costs. A person's gifts count at their budget until you've spent more than that on them.
  function gifts(list = [], now = today()) {
    return list.map((e) => {
      const people = e.people.map((p) => { const bought = p.items.filter((x) => x.bought), spent = sum(bought, (x) => x.amount || 0); return { ...p, spent, left: Math.max(0, p.budget - spent), over: Math.max(0, spent - p.budget), ready: bought.length > 0, ideas: p.items.length - bought.length }; });
      return { ...e, people, budget: sum(people, (p) => p.budget), spent: sum(people, (p) => p.spent), left: sum(people, (p) => p.left), over: sum(people, (p) => p.over), ready: people.filter((p) => p.ready).length, days: daysBetween(now, e.date) };
    }).sort((a, b) => (a.days < 0) - (b.days < 0) || (a.days < 0 ? b.days - a.days : a.days - b.days));
  }
  // Puts gift events into the big costs. One that's part of a cost already there is never added on top: that cost shows what's still to pay, and at least what the gifts still need.
  function withGifts(costs, list, now = today()) {
    const out = costs.map((c) => ({ ...c }));
    for (const e of gifts(list, now)) {
      if (e.days < 0 || !e.people.length) continue;
      const c = e.cost && out.find((x) => x.id === e.cost && Math.abs(daysBetween(x.on, e.date)) <= 45);
      if (c) { c.planned ??= c.amount; c.amount = Math.max(c.amount - e.spent, e.left, 0); c.gifts = e.id; c.spent = e.spent; }
      else if (e.left) out.push({ id: `gifts:${e.id}`, name: e.name, amount: e.left, date: e.date, on: e.date, gifts: e.id, own: true, spent: e.spent });
    }
    return out;
  }

  // ---- monthly check-in ----
  // Looks back at the month that's just ended. It's due from the 1st until you finish it.
  const checkMonth = (now = today()) => P.shiftMonth(P.monthOf(now), -1);
  const checkDue = (s, now = today()) => { const m = checkMonth(now); return !s.checkins?.[m] && (s.tx || []).some((t) => t.date.startsWith(`${m}-`)); };
  function checkIn(o, s, now = today()) {
    const month = checkMonth(now), real = realOf(o), set = root.BGEarn.budgetsFor(o, s, month), report = root.BGExtra.report(o, month, { budgets: set }, now), usual = F.suggestBudgets(o, {}, {}, now);
    const subs = P.regulars(root.BG.findRecurring(real, o.transfers, now, s.learned), s.regular, s.cancelled).shown, budgets = report.cats.filter((c) => c.budget != null);
    // What went furthest over your usual comes first. One you already have a budget for gets a challenge instead.
    const cats = usual.filter((u) => !['Bills', 'Subscriptions', 'Cash', 'Other'].includes(u.cat)).map((u) => ({ ...u, over: (report.cats.find((c) => c.cat === u.cat)?.spent || 0) - u.usual })).sort((a, b) => b.over - a.over || b.usual - a.usual);
    const picks = [...cats.filter((c) => !s.budgets?.[c.cat]).slice(0, 2).map((c) => ({ type: 'budget', cat: c.cat, amount: c.amount, usual: c.usual })), ...cats.filter((c) => c.usual >= 1000).slice(0, 1).map((c) => ({ type: 'less', cat: c.cat, amount: Math.max(500, Math.floor((c.usual * 0.9) / 100) * 100), usual: c.usual })), { type: 'quiet', amount: 10 }];
    return { month, due: checkDue(s, now), done: s.checkins?.[month] || null, banks: dueBanks(s, now).filter((b) => daysBetween(b.at, now) > 3), report, odd: W.odd(o, s.fine, now), budgets, over: budgets.filter((c) => c.spent > c.budget), subs, subsTotal: sum(subs, (x) => x.amount), jumps: subs.filter((x) => x.jump), picks, past: Object.entries(s.checkins || {}).map(([m, x]) => ({ month: m, ...x })).sort((a, b) => (a.month < b.month ? 1 : -1)) };
  }

  // ---- things for the pet to wear ----
  // Each is earned by a number of badges, won battles, buildings or finished quests.
  const OUTFITS = [['party', 'Party hat', 'hat', 'town', 1], ['beanie', 'Bobble hat', 'hat', 'badges', 1], ['flower', 'Flower', 'hat', 'badges', 3], ['cap', 'Cap', 'hat', 'town', 4], ['top', 'Top hat', 'hat', 'battles', 1], ['crown', 'Crown', 'hat', 'battles', 3], ['round', 'Round glasses', 'eyes', 'badges', 2], ['shades', 'Sunglasses', 'eyes', 'town', 3], ['stars', 'Star glasses', 'eyes', 'battles', 2], ['scarf', 'Scarf', 'neck', 'town', 2], ['bow', 'Bow tie', 'neck', 'badges', 5], ['medal', 'Medal', 'neck', 'battles', 5], ['bandana', 'Bandana', 'neck', 'quests', 1], ['goggles', 'Goggles', 'eyes', 'quests', 3], ['pirate', 'Pirate hat', 'hat', 'quests', 6], ['wizard', 'Wizard hat', 'hat', 'quests', 10]].map(([id, name, spot, by, n]) => ({ id, name, spot, by, n }));
  function outfits(o, s, now = today()) {
    const M = root.BGMore, D = root.BGDays, run = M.streak(o, now), won = (s.challenges || []).map((c) => F.challenge(o, c, run.days, now)), town = D.town(o, s, now);
    const have = { badges: F.badges({ best: run.best, challenges: won, guesses: F.guessResults(o, s.guesses), races: root.BGPast?.wins(o, now) }).filter((b) => b.got).length, battles: D.boss(o, s.bosses, now).won, town: town.built.length + town.fresh.length, quests: sum(Object.values(s.quests || {}), (x) => x.won?.length || 0) }, kept = new Set(s.pet?.owned);
    const list = OUTFITS.map((x) => ({ ...x, have: have[x.by], got: kept.has(x.id) || have[x.by] >= x.n }));
    return { list, fresh: list.filter((x) => x.got && !kept.has(x.id)).map((x) => x.id) };
  }

  root.BGKeep = { dueBanks, needs, RANGES, rangeOf, findTx, searchTotal, chartOf, nameOf, catOf, SAVE_UPS, saveUp, gifts, withGifts, checkMonth, checkDue, checkIn, OUTFITS, outfits };
  if (typeof module !== 'undefined') module.exports = root.BGKeep;
})(globalThis);
