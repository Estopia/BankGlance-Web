// For fun: places as cards, a mystery payment, notes to later, and where things stand in the town. No page and no saving, so it can all be tested alone.
(function (root) {
  const { today, addDays, daysBetween, categorise } = root.BG, P = root.BGPlans, F = root.BGFun;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), dice = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // Everything here goes by what Roast me may use, so a person, health, gifts and betting never turn up.
  const places = (o, list = root.BGStory.fair(o)) => { const by = {}; for (const t of list) (by[F.shopKey(o, t.desc)] ||= []).push(t); return Object.entries(by).map(([key, l]) => { l.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)); return { key, list: l, desc: l.at(-1).desc, cat: categorise(l.at(-1), o.learned) }; }); };

  // ---- trading cards ----
  const SETS = ['Groceries', 'Eating out', 'Transport', 'Shopping', 'Fun'], RARITY = ['common', 'uncommon', 'rare', 'legendary'], SHINE = 25;
  // The fewer times you've been, the rarer. The one place you go most in a set is legendary, once you've been ten times.
  function album(o, s) {
    const picked = new Set(s.shiny || []), cards = places(o).map((p) => { const top = p.list.reduce((a, t) => (t.amount < a.amount ? t : a)), times = p.list.length; return { key: p.key, desc: p.desc, cat: p.cat, times, total: sum(p.list, (t) => -t.amount), dearest: { amount: -top.amount, date: top.date }, first: p.list[0].date, last: p.list.at(-1).date, rarity: times >= 5 ? 'common' : times > 1 ? 'uncommon' : 'rare', earned: times >= SHINE, shiny: times >= SHINE || picked.has(p.key) }; });
    const sets = SETS.map((cat) => { const list = cards.filter((c) => c.cat === cat).sort((a, b) => b.times - a.times || b.total - a.total); if (list[0]?.times >= 10) list[0].rarity = 'legendary'; return { cat, list, shiny: list.filter((c) => c.shiny).length, have: RARITY.filter((r) => list.some((c) => c.rarity === r)).length }; }).filter((x) => x.list.length);
    const used = cards.filter((c) => picked.has(c.key) && !c.earned).length, points = root.BGStory.points(s);
    return { cards, sets, shiny: cards.filter((c) => c.shiny).length, used, points, left: Math.max(0, points - used) };
  }

  // ---- money detective ----
  // Five places and one payment. Each clue is true of that payment, and by the last only one place has a payment that fits them all.
  const DAYS = 180, CLUES = 5, weekday = (d) => new Date(`${d}T00:00:00Z`).getUTCDay();
  const suits = (p, clues) => p.list.some((t) => clues.every((c) => c.fits(t, p)));
  function detective(o, seed, now = today()) {
    const roll = dice(seed), all = places(o, root.BGStory.fair(o).filter((t) => t.date > addDays(now, -DAYS) && t.date <= now)); if (all.length < 5) return null;
    for (let go = 0; go < 30; go++) {
      const left = [...all], five = Array.from({ length: 5 }, () => left.splice(Math.floor(roll() * left.length), 1)[0]), right = Math.floor(roll() * 5), p = five[right], m = p.list[Math.floor(roll() * p.list.length)], cost = -m.amount, step = cost < 2000 ? 500 : cost < 10000 ? 2000 : 10000, low = Math.floor(cost / step) * step, end = [0, 6].includes(weekday(m.date));
      const pool = [
        { id: 'week', say: [end ? 'It was at a weekend.' : 'It was on a weekday.'], fits: (t) => [0, 6].includes(weekday(t.date)) === end },
        { id: 'month', say: ['It was in ', { month: P.monthOf(m.date) }, '.'], fits: (t) => P.monthOf(t.date) === P.monthOf(m.date) },
        { id: 'cat', say: ['It counts as ', { cat: categorise(m, o.learned) }, '.'], fits: (t) => categorise(t, o.learned) === categorise(m, o.learned) },
        { id: 'cost', say: low ? ['It cost ', { money: low }, ' or more, but less than ', { money: low + step }, '.'] : ['It cost less than ', { money: step }, '.'], fits: (t) => -t.amount >= low && -t.amount < low + step },
        { id: 'times', say: [p.list.length === 1 ? 'You paid them just once in the last six months.' : `You paid them ${p.list.length} times in the last six months.`], fits: (t, x) => x.list.length === p.list.length },
      ].map((c) => ({ ...c, n: five.filter((x) => suits(x, [c])).length }));
      // The ones that rule out the fewest come first. A clue that rules nobody out only gets in if there's nothing better.
      const clues = [...pool.filter((c) => c.n < 5).sort((a, b) => b.n - a.n), ...pool.filter((c) => c.n === 5)].slice(0, CLUES - 1).sort((a, b) => b.n - a.n);
      clues.push({ id: 'exact', say: ['It was on ', { date: m.date }, ', and came to ', { money: cost }, '.'], fits: (t) => t.date === m.date && t.amount === m.amount });
      if (five.filter((x) => suits(x, clues)).length === 1) return { suspects: five.map((x) => ({ key: x.key, desc: x.desc })), right, clues: clues.map(({ id, say }, i) => ({ id, say, fits: five.map((x) => suits(x, clues.slice(0, i + 1))) })), t: m };
    }
    return null;
  }
  // One clue is worth five points, and all five are worth one. A wrong guess is worth nothing.
  const caseScore = (clues, right) => (right ? CLUES + 1 - Math.min(CLUES, Math.max(1, clues)) : 0);

  // ---- time capsules ----
  const PUT_AWAY = ['savings', 'regular', 'bonds'];
  const saved = (r) => sum(r.list.filter((x) => PUT_AWAY.includes(x.a.kind)), (x) => x.balance);
  // Until its day, all it gives away is when it was made and when it opens.
  function capsule(o, c, now = today()) {
    const days = daysBetween(now, c.opens); if (days > 0) return { id: c.id, made: c.made, opens: c.opens, days, open: false };
    const r = root.BGPast.asAt(o, c.opens, now), top = places(o, root.BGStory.fair(o).filter((t) => t.date >= c.made && t.date <= c.opens)).map((p) => ({ ...p, total: sum(p.list, (t) => -t.amount) })).sort((a, b) => b.total - a.total)[0] || null, g = c.guess;
    const row = (id, guess, real) => ({ id, guess, real, off: guess == null ? null : guess - real });
    return { id: c.id, made: c.made, opens: c.opens, days, open: true, note: c.note, seen: !!c.seen, behind: !r.read, rows: [row('total', g.total, r.total), row('savings', g.savings, saved(r))], shop: { guess: g.shop, real: top && { key: top.key, desc: top.desc, total: top.total }, right: !!g.shop && g.shop.key === top?.key } };
  }

  // ---- the town ----
  const COLS = 12, BITS = ['path', 'tree', 'lamp', 'flowers'], EACH = 3;
  // Three pieces for every badge and every finished quest. Ones already put down always stay.
  function pieces(o, s) {
    const run = root.BGMore.streak(o), got = F.badges({ best: run.best, challenges: (s.challenges || []).map((c) => F.challenge(o, c, run.days)), guesses: F.guessResults(o, s.guesses), races: root.BGPast.wins(o) }).filter((b) => b.got).length, quests = root.BGStory.points(s), used = s.townMap?.bits?.length || 0;
    return { badges: got, quests, earned: (got + quests) * EACH, used, left: Math.max(0, (got + quests) * EACH - used) };
  }
  // Where everything stands. What you haven't moved takes a free space of its own, and nothing ever shares one.
  function townPlan(s, built) {
    const map = s.townMap || {}, at = map.at || {}, all = [...built.map((b) => ({ ...b, name: map.names?.[b.id] || '' })), ...(map.bits || []).map((b) => ({ ...b, bit: true }))], taken = new Set(), spot = {};
    for (const b of all) { const p = at[b.id], k = p && `${p[0]},${p[1]}`; if (p && !taken.has(k)) { taken.add(k); spot[b.id] = p; } }
    const rows = Math.max(4, Math.ceil(all.length / COLS) + 2, ...Object.values(spot).map((p) => p[1] + 1)), cells = []; for (let y = 0; y < rows; y++) for (let x = 0; x < COLS; x++) cells.push([x, y]);
    // Every other space first, so it starts out with room between things.
    const order = [...cells.filter(([x, y]) => (x + y) % 2 && y), ...cells.filter(([x, y]) => !((x + y) % 2 && y))]; let i = 0;
    for (const b of all) if (!spot[b.id]) { while (taken.has(order[i].join())) i++; spot[b.id] = order[i]; taken.add(order[i].join()); }
    return { cols: COLS, rows, items: all.map((b) => ({ ...b, x: spot[b.id][0], y: spot[b.id][1] })).sort((a, b) => a.y - b.y || a.x - b.x) };
  }
  const lightOf = (hour) => (hour < 6 || hour >= 20 ? 'night' : hour < 8 ? 'dawn' : hour >= 18 ? 'dusk' : 'day');

  root.BGAlbum = { album, SETS, RARITY, SHINE, detective, caseScore, CLUES, capsule, pieces, townPlan, lightOf, COLS, BITS };
  if (typeof module !== 'undefined') module.exports = root.BGAlbum;
})(globalThis);
