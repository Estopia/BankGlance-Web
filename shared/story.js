// What your payments say about a place, a person or a day. No page and no saving, so it can all be tested alone.
(function (root) {
  const { today, addDays, categorise, isInterest } = root.BG, P = root.BGPlans, F = root.BGFun;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), latest = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
  const middle = (l) => { const v = [...l].sort((a, b) => a - b), k = v.length >> 1; return !v.length ? null : v.length % 2 ? v[k] : Math.round((v[k - 1] + v[k]) / 2); };

  // ---- a quick look at one name ----
  // `cat` for a category, or `desc` for whoever a payment was with, with `plus` when they pay you. Answers nothing when there's nothing to add up.
  // `usual` is the middle payment, or the middle whole month for a category.
  function peek(o, { cat = null, desc = null, plus = false }, now = today()) {
    const month = P.monthOf(now), months = Array.from({ length: 6 }, (_, i) => P.shiftMonth(month, i - 5));
    const done = (kind, list, f, more = {}) => { const by = {}; for (const t of list) by[P.monthOf(t.date)] = (by[P.monthOf(t.date)] || 0) + f(t); return { kind, month: by[month] || 0, total: sum(list, f), times: list.length, last: [...list].sort(latest)[0].date, usual: middle(list.map(f)), months: months.map((m) => ({ month: m, amount: by[m] || 0 })), ...more, by }; };
    const out = ({ by, ...x }) => x;
    if (cat) {
      const real = P.realTx(o.tx, o.transfers, o.accounts), into = ['Income', 'Interest'].includes(cat), part = (t) => (into ? (t.amount > 0 && categorise(t, o.learned) === cat ? t.amount : 0) : t.amount < 0 ? root.BG.partsOf(t, o.learned).find((p) => p.cat === cat)?.amount || 0 : 0), list = real.filter((t) => part(t) > 0);
      if (!list.length) return null;
      const x = done('cat', list, part), span = F.readDays(o.accounts, real), whole = [];
      for (let k = 1; k <= 6 && span; k++) { const m = P.shiftMonth(month, -k); if (`${m}-01` >= span.from) whole.push(x.by[m] || 0); }
      return { ...out(x), usual: middle(whole), into };
    }
    if (!desc || isInterest({ desc, amount: plus ? 1 : -1 })) return null;
    const who = F.people(o, null, now).find((p) => p.key === F.personKey(o, desc)), shop = plus ? [] : F.shopTx(o, F.shopKey(o, desc));
    if (who?.maybe && who.given && who.got) return { ...out(done('person', who.list, (t) => Math.abs(t.amount))), given: who.given, got: who.got };
    if (plus) { const paid = who?.list.filter((t) => t.amount > 0) || []; return paid.length ? out(done('payer', paid, (t) => t.amount)) : null; }
    // Refunds come off the totals, but don't count as a visit or change what's usual.
    const buys = shop.filter((t) => t.amount < 0); if (!buys.length) return null;
    const x = out(done('shop', shop, (t) => -t.amount)), last = buys.sort(latest)[0];
    return { ...x, times: buys.length, last: last.date, usual: middle(buys.map((t) => -t.amount)), cat: categorise(last, o.learned) };
  }

  // ---- diary ----
  // Every day from the first one read, newest first. `buys` is what you chose to buy, by place, and `bills` is the rest that went out.
  function diary(o, s, now = today()) {
    const real = P.realTx(o.tx, o.transfers, o.accounts), span = F.readDays(o.accounts, real), chose = F.choice(o), into = {}, notes = s.diary || {};
    for (const t of real) if (t.amount > 0) (into[t.date] ||= []).push(t);
    return F.allDays(o, now).filter((d) => d.date <= now && (d.date >= span.from || notes[d.date] || d.list.length || into[d.date])).map((d) => {
      const by = {}; for (const t of d.list.filter(chose)) { const k = F.shopKey(o, t.desc); (by[k] ||= { t, amount: 0 }).amount -= t.amount; }
      const ins = into[d.date] || [];
      return { date: d.date, read: d.read || ins.length > 0, now: d.date === now, spent: d.spent, bought: d.bought, buys: Object.values(by).sort((a, b) => b.amount - a.amount), bills: d.list.filter((t) => !chose(t)), ins, note: notes[d.date] || '' };
    }).reverse();
  }
  // The line for one day. `name` and `money` say how to write a payment's name and an amount. Without a name it says how many instead.
  function line(d, { name, money }) {
    if (!d.read) return 'Not read yet.';
    const names = (l) => { const n = [...new Set(l.map(name))]; return n.length < 3 ? n.join(' and ') : `${n[0]}, ${n[1]} and ${n.length - 2} more`; }, all = (l) => money(sum(l, (t) => Math.abs(t.amount))), k = d.buys.length, hid = !name;
    const out = [!k ? (d.now ? 'Nothing bought so far' : 'Bought nothing') : hid ? `Spent ${money(d.bought)} in ${k} ${k === 1 ? 'place' : 'places'}` : k === 1 ? `Spent ${money(d.bought)} at ${name(d.buys[0].t)}` : `Spent ${money(d.bought)} in ${k} places, ${money(d.buys[0].amount)} of it at ${name(d.buys[0].t)}`];
    if (d.bills.length) out.push(`${all(d.bills)} of bills went out${hid ? '' : `, to ${names(d.bills)}`}`);
    if (d.ins.length) out.push(`${all(d.ins)} came in${hid ? '' : ` from ${names(d.ins)}`}`);
    return out.join('. ') + '.';
  }

  // ---- games ----
  // The same number always gives the same rolls, so a game can be repeated in a test.
  const dice = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // Only things you chose to buy, somewhere that's been sorted. Nothing about health, gifts, debt, gambling or a person is ever used, and neither is anywhere it can't tell.
  const FAIR = ['Groceries', 'Eating out', 'Transport', 'Shopping', 'Fun'], NEVER = /\b(pharmac\w*|chemist|boots|clinic|dental|dentist\w*|doctor\w*|hospital|optician\w*|specsavers|therap\w*|counsell\w*|funeral\w*|charit\w*|donation\w*|church|loan\w*|credit|klarna|clearpay|debt\w*|bet\w*|casino|bingo|lotter\w*|gambl\w*|poker|slots|paddy ?power|william hill|ladbrokes|coral|vape\w*|tobacco\w*|off licence|wine\w*|slimming)\b/i;
  // A two-word name you sorted yourself could be a shop or a friend. It's only used when one of the words says shop.
  const SHOP = /\b(shop|shops|store|stores|cafe|coffee|pizza|pizzeria|kebab|kebabs|bakery|restaurant|bar|pub|inn|hotel|market|supermarket|cinema|theatre|takeaway|chippy|grill|kitchen|deli|burger|burgers|sushi|noodle|noodles|garage|petrol|fuel|station|parking|taxis|games|books|records|outlet|cycles|toys|clothing)\b/i;
  function fair(o) {
    const chose = F.choice(o), names = new Set(F.people(o).filter((p) => p.sure || (p.maybe && !SHOP.test(p.name))).map((p) => p.key)), known = {};
    return P.realTx(o.tx, o.transfers, o.accounts).filter((t) => chose(t) && root.BG.partsOf(t, o.learned).every((p) => FAIR.includes(p.cat)) && !(known[t.desc] ??= NEVER.test(`${t.desc} ${o.names?.[P.nameKey(t.desc)] || ''}`) || names.has(F.personKey(o, t.desc))));
  }
  const byPlace = (o, list) => { const by = {}; for (const t of list) (by[F.shopKey(o, t.desc)] ||= []).push(t); return Object.entries(by).map(([key, l]) => ({ key, list: l.sort(latest), desc: [...l].sort(latest)[0].desc, times: l.length, total: sum(l, (t) => -t.amount) })); };

  // Every line it could say about you, each with the payments that prove it. Words come as parts, the same as the quiz.
  function roasts(o, now = today()) {
    const all = fair(o), from = addDays(now, -89), real = all.filter((t) => t.date >= from && t.date <= now), out = [], add = (id, list, gentle, brutal) => out.push({ id, gentle, brutal, list: [...list].sort(latest) });
    const cat = (t) => categorise(t, o.learned), in90 = 'in the last 90 days', places = byPlace(o, real).sort((a, b) => b.times - a.times || b.total - a.total), money = (l) => ({ money: sum(l, (t) => -t.amount) });
    for (const x of places.filter((y) => y.times >= 5).slice(0, 4)) {
      add(`often|${x.key}`, x.list, [{ who: x.desc }, `: ${x.times} visits ${in90}. They must be pleased to see you.`], [`${x.times} trips to `, { who: x.desc }, ` ${in90}. At this point you should be on the payroll.`]);
      add(`total|${x.key}`, x.list, ['You and ', { who: x.desc }, ' have shared ', { money: x.total }, ` ${in90}. A real friendship.`], [{ who: x.desc }, ' has had ', { money: x.total }, ` off you ${in90}. It has not once said thank you.`]);
    }
    for (const x of places) { const d = {}; for (const t of x.list) (d[t.date] ||= []).push(t); const twice = Object.values(d).filter((l) => l.length > 1).sort((a, b) => b.length - a.length || (a[0].date < b[0].date ? 1 : -1))[0]; if (twice) add(`twice|${x.key}`, twice, [{ who: x.desc }, ` ${twice.length} times in one day, on `, { date: twice[0].date }, '. Forgot something?'], [`${twice.length} separate payments at `, { who: x.desc }, ' on ', { date: twice[0].date }, '. A list costs nothing.']); }
    const days = {}; for (const t of real) (days[t.date] ||= []).push(t); const spree = Object.values(days).sort((a, b) => b.length - a.length)[0];
    if (spree?.length >= 4) add('spree', spree, [`${spree.length} payments on `, { date: spree[0].date }, '. Busy day.'], ['On ', { date: spree[0].date }, ` your card came out ${spree.length} times. It asked to lie down afterwards.`]);
    const out90 = real.filter((t) => cat(t) === 'Eating out'), food = real.filter((t) => cat(t) === 'Groceries');
    if (out90.length > 2 && food.length && money(out90).money > money(food).money) add('kitchen', [...out90, ...food], ['Eating out cost ', money(out90), ' and food shopping ', money(food), ` ${in90}. The kitchen misses you.`], [money(out90), ' eating out, ', money(food), ' on groceries. Your oven thinks you moved.']);
    const week = real.filter((t) => [0, 6].includes(new Date(t.date + 'T00:00:00Z').getUTCDay())), share = real.length ? Math.round((money(week).money / money(real).money) * 100) : 0;
    if (real.length >= 12 && share >= 40) add('weekend', week, [`${share}% of what you chose to spend ${in90} went at weekends. Fair enough.`], [`Two days a week, ${share}% of the spending. Monday to Friday you is being robbed by Saturday you.`]);
    const pence = real.filter((t) => -t.amount % 100 === 99); if (pence.length >= 5) add('99p', pence, [`${pence.length} prices ending in 99p ${in90}. A penny saved each time.`], [`You fell for a price ending in 99p ${pence.length} times ${in90}. They do that for you, specifically.`]);
    const tiny = real.filter((t) => t.amount > -200); if (tiny.length >= 5) add('tiny', tiny, [`${tiny.length} payments under £2 ${in90}, adding up to `, money(tiny), '. Little things.'], [`"It's only a quid", said ${tiny.length} times, is `, money(tiny), '.']);
    const big = [...real].sort((a, b) => a.amount - b.amount)[0]; if (big && real.length >= 5 && -big.amount >= 2000) add('big', [big], ['Your dearest single buy lately was ', { money: -big.amount }, ' at ', { who: big.desc }, '. Hope it was lovely.'], [{ money: -big.amount }, ' in one go at ', { who: big.desc }, ' on ', { date: big.date }, '. Not even a pause at the till.']);
    for (const c of ['Eating out', 'Shopping', 'Fun']) {
      const l = real.filter((t) => cat(t) === c), a = P.shiftMonth(P.monthOf(now), -1), b = P.shiftMonth(a, -1), A = all.filter((t) => cat(t) === c && P.monthOf(t.date) === a), B = all.filter((t) => cat(t) === c && P.monthOf(t.date) === b);
      if (l.length >= 6) add(`cat|${c}`, l, [{ cat: c }, `: ${l.length} payments ${in90}, `, money(l), ' in all. Someone has a hobby.'], [money(l), ' on ', { cat: c }, ` ${in90}. That is a personality now.`]);
      if (B.length && A.length && money(A).money > money(B).money * 1.3 && money(A).money - money(B).money >= 1000) add(`up|${c}`, [...A, ...B], [{ cat: c }, ' went from ', money(B), ' to ', money(A), ' in ', { month: a }, '. Good month?'], [{ cat: c }, ' rose from ', money(B), ' to ', money(A), ' in ', { month: a }, '. Whatever you promised yourself, it did not hear.']);
    }
    for (const x of byPlace(o, all).filter((y) => y.times >= 50).sort((a, b) => b.times - a.times).slice(0, 2)) add(`ever|${x.key}`, x.list, [`${x.times} visits to `, { who: x.desc }, ' since ', { date: x.list.at(-1).date }, '. That is loyalty.'], [{ who: x.desc }, `: ${x.times} visits and `, { money: x.total }, ' since ', { date: x.list.at(-1).date }, '. There are marriages with less in them.']);
    return out;
  }

  // Two places to choose between. They start far apart and get closer as your streak grows. Never a draw.
  const KINDS = { total: (x) => x.total, visits: (x) => x.times, dearest: (x) => Math.max(...x.list.map((t) => -t.amount)) };
  function higher(o, seed, streak = 0) {
    const roll = dice(seed), list = byPlace(o, fair(o)); if (list.length < 4) return null;
    const names = Object.keys(KINDS), start = Math.floor(roll() * 3), [least, most] = streak < 3 ? [2, Infinity] : streak < 6 ? [1.4, 4] : streak < 10 ? [1.15, 2] : [1.03, 1.4];
    for (let k = 0; k < 3; k++) {
      const kind = names[(start + k) % 3], all = list.map((x) => ({ key: x.key, desc: x.desc, value: KINDS[kind](x) })), pairs = [];
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const [a, b] = all[i].value > all[j].value ? [all[i], all[j]] : [all[j], all[i]]; if (a.value > b.value) pairs.push([a, b, a.value / b.value]); }
      if (!pairs.length) continue;
      const right = pairs.filter((p) => p[2] >= least && p[2] <= most), off = (p) => (p[2] < least ? least / p[2] : p[2] / most), from = right.length ? right : [...pairs].sort((a, b) => off(a) - off(b)).slice(0, 5);
      const [a, b] = from[Math.floor(roll() * from.length)], flip = roll() < 0.5; return { kind, options: flip ? [b, a] : [a, b], right: flip ? 1 : 0 };
    }
    return null;
  }

  // ---- seasons ----
  // `birthday` is MM-DD. Someone born on 29 February has it on the 28th in other years.
  function season(now = today(), birthday = null) {
    const d = now.slice(5), m = +d.slice(0, 2), leap = new Date(`${now.slice(0, 4)}-02-29T00:00:00Z`).getUTCMonth() === 1, born = birthday === '02-29' && !leap ? '02-28' : birthday;
    const day = d === born ? 'birthday' : d >= '10-25' && d <= '10-31' ? 'halloween' : d >= '12-01' && d <= '12-26' ? 'christmas' : d >= '12-31' || d <= '01-02' ? 'hogmanay' : null;
    return { id: m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter', day };
  }
  // What the pet puts on for the time of year. Only where you haven't picked something yourself.
  const DRESS = { spring: { hat: 'blossom' }, summer: { eyes: 'sunnies' }, autumn: { hat: 'leaf' }, winter: { neck: 'woolly' }, halloween: { hat: 'witch' }, christmas: { hat: 'santa' }, hogmanay: { hat: 'sparkle' }, birthday: { hat: 'cake' } };
  function dress(wear, s) { const out = { ...(DRESS[s?.day] || DRESS[s?.id]) }; for (const [k, v] of Object.entries(wear || {})) if (v) out[k] = v; return out; }

  // ---- monthly quests ----
  // Three from your own habits in the three whole months before, picked once and then kept. Never about groceries, health or bills.
  const TREATS = ['Eating out', 'Shopping', 'Fun'], endOf = (m) => addDays(P.shiftMonth(m, 1) + '-01', -1);
  const spanOf = (o) => F.readDays(o.accounts, P.realTx(o.tx, o.transfers, o.accounts)), partOf = (o, t, c) => root.BG.partsOf(t, o.learned).filter((p) => p.cat === c).reduce((n, p) => n + p.amount, 0);
  // What's been done of a quest in one month.
  function count(o, q, month) {
    const inside = (t) => P.monthOf(t.date) === month, days = () => F.allDays(o, endOf(month)).filter((d) => inside(d) && d.read), bought = () => { const chose = F.choice(o); return P.realTx(o.tx, o.transfers, o.accounts).filter((t) => inside(t) && chose(t)); };
    if (q.kind === 'visits') return bought().filter((t) => partOf(o, t, q.cat) > 0).length;
    if (q.kind === 'less') return sum(bought(), (t) => partOf(o, t, q.cat));
    if (q.kind === 'quiet') return days().filter((d) => !d.bought).length;
    if (q.kind === 'save') return F.putAway(o, `${month}-01`, endOf(month)).filter((t) => t.amount < 0).length;
    let best = 0, run = 0, last = null; for (const d of days()) { run = d.bought ? 0 : last && addDays(last, 1) === d.date ? run + 1 : 1; last = d.date; best = Math.max(best, run); } return best;
  }
  // Everything that could be asked of you, in this month's order. The first three are picked, and a swap takes the next.
  function questIdeas(o, month) {
    const span = spanOf(o), months = [1, 2, 3].map((k) => P.shiftMonth(month, -k)).filter((m) => span && `${m}-01` >= span.from && endOf(m) <= span.to); if (!months.length) return [];
    const usual = (q) => middle(months.map((m) => count(o, q, m))), out = [], roll = dice(+month.replace('-', '') * 7919), add = (q) => out.push({ id: `${q.kind}|${q.cat || ''}`, cat: null, ...q });
    for (const cat of TREATS) {
      const n = usual({ kind: 'visits', cat }), p = usual({ kind: 'less', cat }), to = Math.floor((p * 0.85) / (p >= 5000 ? 500 : 100)) * (p >= 5000 ? 500 : 100);
      if (n >= 3) add({ kind: 'visits', cat, usual: n, target: n - (n >= 5 ? 2 : 1) }); if (p >= 1500) add({ kind: 'less', cat, usual: p, target: to });
    }
    const q = usual({ kind: 'quiet' }), s = usual({ kind: 'save' }), r = usual({ kind: 'run' }); add({ kind: 'quiet', usual: q, target: Math.min(20, q + 2) }); add({ kind: 'run', usual: r, target: Math.min(10, r + 1) }); if (s >= 1) add({ kind: 'save', usual: s, target: s + 1 });
    const mixed = out.map((x) => [roll(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), one = new Set(), first = [], rest = [];
    // Two about the same category would be one goal twice, so the first three are all different.
    for (const x of mixed) { const about = x.cat || (x.kind === 'run' ? 'quiet' : x.kind); if (one.has(about) || first.length === 3) rest.push(x); else { one.add(about); first.push(x); } }
    return [...first, ...rest];
  }
  // How each is going. Nothing counts as won until the month is over and your bank has been read to the end of it.
  const LEAST = ['quiet', 'run', 'save'];
  function questState(o, q, month, now = today()) {
    const have = count(o, q, month), span = spanOf(o), end = endOf(month), over = now > end, read = !!span && span.to >= end, most = !LEAST.includes(q.kind), ok = most ? have <= q.target : have >= q.target;
    return { ...q, have, most, state: over && read ? (ok ? 'won' : 'lost') : most && !ok ? 'lost' : over ? 'waiting' : !most && ok ? 'reached' : 'going', part: Math.min(1, have / Math.max(1, q.target)) };
  }
  function quests(o, s, now = today()) {
    const month = P.monthOf(now), kept = s.quests || {}, cur = kept[month], ideas = cur ? (cur.swapped ? [] : questIdeas(o, month)) : questIdeas(o, month), list = (cur?.list || ideas.slice(0, 3)).map((q) => questState(o, q, month, now));
    // Months that ended since you last looked, now that they can be settled.
    const settle = Object.entries(kept).filter(([m, x]) => m < month && !x.won).map(([m, x]) => ({ month: m, list: x.list.map((q) => questState(o, q, m, now)) })).filter((x) => x.list.every((q) => ['won', 'lost'].includes(q.state))).map((x) => ({ month: x.month, won: x.list.filter((q) => q.state === 'won').map((q) => q.id) }));
    const waiting = Object.entries(kept).filter(([m, x]) => m < month && !x.won && !settle.some((y) => y.month === m)).map(([m]) => m), past = Object.entries(kept).filter(([, x]) => x.won).map(([m, x]) => ({ month: m, won: x.won.length, of: x.list.length })).sort((a, b) => (a.month < b.month ? 1 : -1));
    return { month, list, fresh: !cur && list.length === 3 ? ideas.slice(0, 3) : null, swap: cur && !cur.swapped ? ideas.filter((q) => !cur.list.some((y) => y.id === q.id) && questState(o, q, month, now).state === 'going') : [], settle, waiting, past, points: points(s) };
  }
  const points = (s) => sum(Object.values(s.quests || {}), (x) => x.won?.length || 0);

  root.BGStory = { peek, diary, line, middle, fair, roasts, higher, season, dress, DRESS, questIdeas, questState, quests, points };
  if (typeof module !== 'undefined') module.exports = root.BGStory;
})(globalThis);
