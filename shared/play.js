// Personal records, money bingo, the pet and the quiz. No page and no saving, so it can all be tested alone.
(function (root) {
  const { partsOf, isInterest, addDays, daysBetween, today } = root.BG, P = root.BGPlans, F = root.BGFun, W = root.BGWatch;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), realOf = (o) => P.realTx(o.tx, o.transfers, o.accounts);
  const lastOf = (m) => addDays(P.shiftMonth(m, 1) + '-01', -1), saturday = (d) => W.monday(d) === addDays(d, -5);
  // The same month always gives the same card, and the same number the same quiz.
  function dice(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0; let t = Math.imul(h ^ (h >>> 13), 3266489909); t ^= t >>> 16; return (t >>> 0) / 4294967296; }; }
  const shuffle = (l, roll) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---- personal records ----
  // Only whole weeks and months where every day was read, so a gap can't look like a record.
  function records(o, days, now = today()) {
    const byWeek = {}, byMonth = {}, out = [];
    for (const d of days) if (d.date < now) { (byWeek[W.monday(d.date)] ||= []).push(d); (byMonth[P.monthOf(d.date)] ||= []).push(d); }
    const whole = (g, n) => Object.entries(g).filter(([k, l]) => l.length === n(k) && l.every((d) => d.read)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, l]) => ({ k, l, from: l[0].date, to: l[l.length - 1].date }));
    const weeks = whole(byWeek, () => 7), months = whole(byMonth, (m) => +lastOf(m).slice(8));
    const add = (key, name, list, least = false) => {
      let best = null, was = null;
      for (const x of list) if (!best || (least ? x.v < best.v : x.v > best.v)) { was = best; best = x; }
      if (best && (best.v || least)) out.push({ key, name, value: best.v, days: !!best.days, from: best.from, to: best.to, was: was?.v ?? null, fresh: !!was && daysBetween(best.to, now) <= 9 });
    };
    if (weeks.length > 3) add('week', 'Cheapest week', weeks.map((x) => ({ ...x, v: sum(x.l, (d) => d.bought) })), true);
    if (months.length > 1) {
      add('month', 'Cheapest month', months.map((x) => ({ ...x, v: sum(x.l, (d) => d.bought) })), true);
      add('saved', 'Most put away in a month', months.map((x) => ({ ...x, v: Math.max(0, -sum(F.putAway(o, x.from, x.to), (t) => t.amount)) })));
      add('kept', 'Most kept in a month', months.map((x) => ({ ...x, v: Math.max(0, P.monthTotals(realOf(o), o.learned, x.k).kept) })));
      add('quiet', 'Most days with nothing bought in a month', months.map((x) => ({ ...x, days: true, v: x.l.filter((d) => !d.bought).length })));
    }
    const runs = []; let run = null;
    for (const d of days) { if (d.date >= now) break; if (d.read && !d.bought) { if (!run) runs.push(run = { from: d.date, v: 0, days: true }); run.v++; run.to = d.date; } else run = null; }
    add('streak', 'Longest run with nothing bought', runs);
    return out;
  }

  // ---- money bingo ----
  // Nine squares from these each month. Each gives the day it was done, or null.
  const SQUARES = [
    ['quiet3', '3 days in a row with nothing bought', (c) => c.run(3, (d) => !d.bought)],
    ['quiet5', '5 days with nothing bought', (c) => c.nth(c.over.filter((d) => !d.bought), 5)],
    ['weekend', 'A whole weekend with nothing bought', (c) => c.over.find((d) => saturday(addDays(d.date, -1)) && !d.bought && c.over.some((x) => x.date === addDays(d.date, -1) && !x.bought))?.date],
    ['friday', 'A Friday with nothing bought', (c) => c.over.find((d) => saturday(addDays(d.date, 1)) && !d.bought)?.date],
    ['takeaway', 'No takeaways or eating out for a week', (c) => c.run(7, (d) => !c.on(d.date, 'Eating out'))],
    ['shopping', 'No shopping for 10 days', (c) => c.run(10, (d) => !c.on(d.date, 'Shopping'))],
    ['save', 'Move money into savings', (c) => c.nth(c.saved, 1)],
    ['save2', 'Move money into savings twice', (c) => c.nth(c.saved, 2)],
    ['interest', 'Earn some interest', (c) => c.nth(c.real.filter(isInterest), 1)],
    ['new', 'Buy from somewhere new', (c) => c.nth(c.bought.filter((t) => c.firsts[F.shopKey(c.o, t.desc)] === t.date), 1), (c) => c.since && c.since <= addDays(c.from, -60)],
    ['food', 'A food shop under £10', (c) => c.nth(c.bought.filter((t) => t.amount > -1000 && c.cats(t).includes('Groceries')), 1)],
    ['pound', 'Pay an exact number of pounds', (c) => c.nth(c.bought.filter((t) => t.amount % 100 === 0), 1)],
    ['99p', 'A price ending in 99p', (c) => c.nth(c.bought.filter((t) => -t.amount % 100 === 99), 1)],
    ['back', "Get money that isn't wages or interest", (c) => c.nth(c.real.filter((t) => t.amount > 0 && !isInterest(t) && !c.cats(t).includes('Income')), 1)],
    ['small', 'Buy something and spend under £5 all day', (c) => c.over.find((d) => d.bought && d.bought < 500)?.date],
    ['usual', 'A week cheaper than your usual', (c) => c.weeks.find((w) => w.whole && !w.going && w.usual != null && w.spent < w.usual)?.end],
  ];
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  function bingo(o, days, month = P.monthOf(today()), now = today()) {
    const from = month + '-01', to = lastOf(month), inside = (x) => x.date >= from && x.date <= to, all = realOf(o), chose = F.choice(o), firsts = {};
    for (const t of all) if (t.amount < 0) { const k = F.shopKey(o, t.desc); if (!firsts[k] || t.date < firsts[k]) firsts[k] = t.date; }
    const real = all.filter(inside).sort((a, b) => (a.date < b.date ? -1 : 1)), over = days.filter((d) => inside(d) && d.read && d.date < now), at = {}, cats = (t) => partsOf(t, o.learned).map((p) => p.cat);
    for (const t of real) if (t.amount < 0) (at[t.date] ||= new Set(cats(t))) && cats(t).forEach((x) => at[t.date].add(x));
    const c = { o, from, real, over, firsts, cats, since: days.find((d) => d.read)?.date, bought: real.filter(chose), saved: F.putAway(o, from, to).filter((t) => t.amount < 0).sort((a, b) => (a.date < b.date ? -1 : 1)), weeks: [],
      on: (d, cat) => !!at[d]?.has(cat), nth: (l, n) => l[n - 1]?.date || null,
      run: (n, ok) => { let k = 0, last = null; for (const d of over) { k = ok(d) ? (last && addDays(last, 1) === d.date ? k + 1 : 1) : 0; last = d.date; if (k >= n) return d.date; } return null; } };
    for (let d = addDays(W.monday(addDays(from, 6)), 0); addDays(d, 6) <= to && addDays(d, 6) < now; d = addDays(d, 7)) c.weeks.push(W.week(o, d, now));
    const squares = shuffle(SQUARES.filter(([, , , fair]) => !fair || fair(c)), dice(month)).slice(0, 9).map(([id, name, done]) => ({ id, name, on: done(c) || null }));
    const lines = LINES.filter((l) => l.every((i) => squares[i].on));
    return { month, squares, lines, done: squares.filter((s) => s.on).length, full: squares.every((s) => s.on), left: month === P.monthOf(now) ? daysBetween(now, to) : 0 };
  }

  // ---- the pet ----
  // How it feels, and why. It can sulk, and it nods off when your banks haven't been read, but nothing worse.
  function pet(o, { budgets = {}, safe = null, run = null, last = null } = {}, now = today()) {
    const why = [], add = (n, text) => { why.push({ good: n > 0, n, text }); }, month = P.monthOf(now), spent = P.monthTotals(realOf(o), o.learned, month).cats;
    const set = Object.entries(budgets).filter(([, n]) => n >= 0), over = set.filter(([cat, n]) => (spent[cat] || 0) > n).map(([cat]) => cat);
    if (over.length) add(-Math.min(30, 14 * over.length), ['Over budget on ', ...over.slice(0, 3).flatMap((cat, i) => (i ? [', ', { cat }] : [{ cat }]))]); else if (set.length) add(20, ['Every budget is on track']);
    if (sum(F.putAway(o, addDays(now, -30), now), (t) => -t.amount) > 0) add(20, ['Money put away in the last month']); else add(-6, ['Nothing put away in the last month']);
    const w = W.week(o, W.monday(now), now); if (w.usual != null) { if (w.spent <= w.usual) add(10, ['A cheaper week than usual']); else if (w.spent > w.usual * 1.25) add(-12, ['A dearer week than usual']); }
    if (run?.days >= 2) add(10, [`${run.days} days in a row with nothing bought`]);
    if (safe != null && safe < 0) add(-22, ['Short before payday']);
    const score = Math.max(0, Math.min(100, 50 + sum(why, (x) => x.n))), asleep = last != null && daysBetween(last, now) > 5;
    return { score, asleep, mood: asleep ? 'asleep' : score >= 80 ? 'delighted' : score >= 55 ? 'happy' : score >= 35 ? 'unsure' : 'sulking', why: why.sort((a, b) => Math.abs(b.n) - Math.abs(a.n)) };
  }

  // ---- the quiz ----
  // Five questions from last month, or the last one with enough in it. Words come as parts: { who } a payment, { cat }, { month } and { money }.
  function quiz(o, seed, now = today()) {
    const real = realOf(o), roll = dice(seed), pick = (l) => l[Math.floor(roll() * l.length)], month = P.shiftMonth(P.monthOf(now), -1), before = P.shiftMonth(month, -1);
    const chose = F.choice(o), list = real.filter((t) => chose(t) && P.monthOf(t.date) === month), by = {};
    for (const t of list) { const x = (by[F.shopKey(o, t.desc)] ||= { desc: t.desc, n: 0, total: 0 }); x.n++; x.total -= t.amount; }
    const shops = Object.values(by), a = P.monthTotals(real, o.learned, month), b = P.monthTotals(real, o.learned, before), cats = Object.entries(a.cats).filter(([c, n]) => n >= 1000 && !['Cash', 'Other'].includes(c)), all = [];
    const ask = (kind, q, right, wrong) => { const options = shuffle([{ ...right, right: true }, ...wrong], roll); all.push({ kind, q, options: options.map(({ parts }) => parts), right: options.findIndex((x) => x.right), note: right.note || null }); };
    for (let i = 0; i < 6 && shops.length > 1; i++) { const [x, y] = shuffle(shops, roll); if (Math.abs(x.total - y.total) < 100) continue; const [hi, lo] = x.total > y.total ? [x, y] : [y, x]; ask('shop', ['Which cost you more in ', { month }, '?'], { parts: [{ who: hi.desc }], note: [{ money: hi.total }, ' against ', { money: lo.total }] }, [{ parts: [{ who: lo.desc }] }]); }
    for (const x of shuffle(shops.filter((s) => s.n > 1), roll).slice(0, 3)) { const wrong = shuffle([x.n - 2, x.n - 1, x.n + 1, x.n + 2, x.n + 4].filter((n) => n > 0), roll).slice(0, 3); ask('times', ['How many times did you pay ', { who: x.desc }, ' in ', { month }, '?'], { parts: [String(x.n)], note: [{ money: x.total }, ' altogether'] }, wrong.map((n) => ({ parts: [String(n)] }))); }
    for (const [cat, n] of shuffle(cats, roll).slice(0, 3)) { const near = [0.45, 0.7, 1.4, 1.8].map((k) => Math.max(100, Math.round((n * k) / 100) * 100)); ask('much', ['About how much went on ', { cat }, ' in ', { month }, '?'], { parts: [{ money: Math.round(n / 100) * 100 }], note: [{ money: n }, ' to be exact'] }, shuffle(near, roll).slice(0, 3).map((money) => ({ parts: [{ money }] }))); }
    for (let i = 0; i < 4 && cats.length > 1; i++) { const [x, y] = shuffle(cats, roll); if (Math.abs(x[1] - y[1]) < 100) continue; const [hi, lo] = x[1] > y[1] ? [x, y] : [y, x]; ask('cat', ['What did you spend more on in ', { month }, '?'], { parts: [{ cat: hi[0] }], note: [{ money: hi[1] }, ' against ', { money: lo[1] }] }, [{ parts: [{ cat: lo[0] }] }]); }
    const big = [...list].sort((x, y) => x.amount - y.amount), others = [...new Map(big.slice(1).filter((t) => F.shopKey(o, t.desc) !== F.shopKey(o, big[0].desc)).map((t) => [F.shopKey(o, t.desc), t])).values()].slice(0, 3);
    if (others.length > 1 && others[0].amount !== big[0].amount) ask('big', ['Who got your biggest payment in ', { month }, ', not counting bills?'], { parts: [{ who: big[0].desc }], note: [{ money: -big[0].amount }, ' on ', { date: big[0].date }] }, others.map((t) => ({ parts: [{ who: t.desc }] })));
    if (a.out && b.out && Math.abs(a.out - b.out) >= 500 && real.some((t) => t.date < before + '-05')) { const [hi, lo] = a.out > b.out ? [month, before] : [before, month]; ask('month', ['Which month cost you more?'], { parts: [{ month: hi }], note: [{ money: Math.abs(a.out - b.out) }, ' more'] }, [{ parts: [{ month: lo }] }]); }
    // At most two of a kind, and never the same question and answers twice.
    const out = [], n = {}, seen = new Set();
    for (const x of shuffle(all, roll)) { const k = JSON.stringify([x.q, [...x.options.map((y) => JSON.stringify(y))].sort()]); if (seen.has(k) || (n[x.kind] || 0) >= 2) continue; seen.add(k); n[x.kind] = (n[x.kind] || 0) + 1; out.push(x); if (out.length === 5) break; }
    return out.length === 5 ? out : [];
  }

  root.BGPlay = { records, bingo, pet, quiz };
  if (typeof module !== 'undefined') module.exports = root.BGPlay;
})(globalThis);
