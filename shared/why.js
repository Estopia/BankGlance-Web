// Why a payment does or doesn't count, names that look the same, and how far back each account goes.
(function (root) {
  const { today, addDays, daysBetween, norm, merchant, oldMerchant, categorise, fits, notMine, isInterest, findRecurring } = root.BG, P = root.BGPlans, F = root.BGFun;

  // ---- why it counts ----
  // What chose a payment's category: 'you', a rule of yours, or a guess from its name.
  function chosenBy(t, { learned = {}, rules = [], names = {} }) {
    const old = oldMerchant(t.desc);
    if (learned[merchant(t.desc)] || (old !== 'standing order' && learned[old])) return { by: 'you' };
    const rule = [...rules].reverse().find((r) => fits(r.text, t.desc, names));
    if (rule && (rule.skip ? t.skip : t.cat === rule.cat)) return { by: 'rule', rule };
    return { by: t.cat ? 'you' : 'guess' };
  }
  // Every answer comes from the sums the pages use, so it can't say one thing while a page does another.
  // `why` is a word for the reason, and `fix` one for what would change it. The page turns both into sentences.
  function why(o, s, id, now = today()) {
    const t = o.tx.find((x) => x.id === id); if (!t) return null;
    const acc = o.accounts.find((a) => a.id === t.acc) || null, move = o.transfers.get(id) || null, real = P.realTx(o.tx, o.transfers, o.accounts), counts = real.some((x) => x.id === id);
    const cat = categorise(t, o.learned), out = { t, acc, cat, ...chosenBy(t, { learned: o.learned, rules: s.rules, names: o.names }), move, skip: !!t.skip, answers: [] };
    const left = !acc ? 'gone' : t.skip ? 'skip' : move ? 'move' : 'kind', add = (q, yes, reason, more = {}) => out.answers.push({ q, yes, why: reason, fix: null, ...more });
    add(t.amount < 0 ? 'out' : 'in', counts, counts ? 'counts' : left, counts ? {} : { fix: { skip: 'rule', move: 'notMove' }[left] || null });
    if (t.amount > 0) {
      const ready = P.readyIncomes(o.incomes, real, o.accounts, o.learned, now, o.names), mine = ready.find((x) => x.paid.some((p) => p.id === id));
      if (mine) add('income', true, mine.stopped ? 'stopped' : 'income', { name: mine.name });
      else if (!counts) add('income', false, left, { fix: { skip: 'rule', move: 'notMove' }[left] || null });
      else if (acc.kind !== 'everyday') add('income', false, 'kind');
      else if (isInterest(t)) add('income', false, 'interest');
      else if (/\b(refund(ed)?|cashback|reversal|returned|reward|prize)\b/i.test(t.desc)) add('income', false, 'refund');
      else {
        const key = P.payer(t.desc), accept = { key, name: P.payerName(t.desc), acc: t.acc }, no = P.paidBy(Object.keys(o.incomeNo || {}), real, o.names, Object.values(o.incomeNo || {}));
        const from = P.paidBy([key], real, o.names, [t.desc]), times = real.filter((x) => x.amount > 0 && from(x.desc)).length;
        const asked = P.incomeGuesses(o.incomes, real, o.accounts, o.learned, o.incomeNo, now, o.names, s.payslip?.payer).some((x) => x.paid.some((p) => p.id === id));
        add('income', false, no(t.desc) ? 'refused' : asked ? 'asked' : cat !== 'Income' ? 'category' : times < 3 ? 'few' : 'pattern', { fix: 'accept', accept, times });
      }
    } else if (counts) {
      const listed = P.listedIn({ ...o, now })(t); add('bill', listed, listed ? 'listed' : 'unlisted', listed ? {} : { fix: 'plan' });
      const choice = s.regular || {}, key = merchant(t.desc), found = P.regulars(findRecurring(real, o.transfers, now, o.learned), choice, s.cancelled).shown.find((x) => x.key === key);
      add('regular', !!found, found ? 'regular' : key in (choice.hide || {}) ? 'hidden' : key in (s.cancelled || {}) ? 'cancelled' : 'noPattern', found ? {} : { fix: key in (choice.hide || {}) ? 'unhide' : null, key });
    }
    return out;
  }

  // ---- names that look the same ----
  // Words that say nothing about which place it is.
  const DULL = new Set('the a and of at in on to ltd limited plc llp uk gb co com www http https net org inc group retail store stores shop shops superstore supermarket express extra local metro bargains online payment payments pay card services service sumup zettle izettle sq paypal pp direct debit standing order visa contactless'.split(' '));
  // Many different places start with these, so sharing one means nothing.
  const COMMON = new Set('royal first great national british scottish scotland north south east west city bank post home house super green young world little golden happy fresh local union central station street coffee pizza pharmacy garage hotel church school college university council taxi transfer cafe kitchen house corner village market bakery barber beauty travel'.split(' '));
  const wordsOf = (desc) => norm(P.payerName(desc)).split(' ').filter((w) => w && !/\d/.test(w) && !DULL.has(w));
  // The bare name. Initials such as "B & M" and "BM" come out the same.
  function look(desc) {
    const w = wordsOf(desc), initials = w.length > 1 && w[0].length === 1 && w[1].length === 1;
    return { w, core: initials ? w.filter((x, i) => x.length === 1 && w.slice(0, i).every((y) => y.length === 1)).join('') : w.join(''), initials };
  }
  function alike(a, b) {
    if (!a.core || !b.core) return false;
    if (a.core === b.core) return a.core.length >= 3 || (a.initials && b.initials);
    const first = a.w[0];
    return a.cat === b.cat && a.cat !== 'Other' && first === b.w[0] && first.length >= 5 && !COMMON.has(first);
  }
  // Groups of names that might be one place, or one person. Only ever suggested: `no` holds the ones you've said aren't.
  function mergeIdeas(o, no = {}) {
    const all = F.people(o), someone = new Set(all.filter((p) => p.maybe).flatMap((p) => p.descs.map(P.nameKey))), given = (k) => o.names?.[k];
    const list = F.mergeable(o, true).filter((x) => !x.keys.some((k) => someone.has(k))).map((x) => ({ ...x, own: x.keys.map(given).find(Boolean) || null, ...look(x.desc), cat: categorise({ amount: -1, desc: x.desc }) }));
    const groups = [], used = new Set();
    for (const x of [...list].sort((a, b) => b.times - a.times)) {
      if (used.has(x)) continue;
      // Two names you typed yourself are different on purpose.
      const same = list.filter((y) => y !== x && !used.has(y) && alike(x, y) && !(x.own && y.own));
      if (same.length) { const g = [x, ...same.filter((y, i) => !y.own || same.findIndex((z) => z.own) === i)]; g.forEach((y) => used.add(y)); groups.push({ kind: 'place', of: g }); }
    }
    const people = all.filter((p) => p.maybe && p.list.length), seen = new Set();
    for (const p of people) {
      if (seen.has(p.key)) continue;
      const same = F.sameAs(p, people).filter((y) => !seen.has(y.key) && !(given(P.nameKey(p.descs[0])) && given(P.nameKey(y.descs[0]))));
      // An initial that fits several people is no use as a suggestion.
      if (same.length !== 1 || F.sameAs(same[0], people).length > 1) continue;
      seen.add(p.key); seen.add(same[0].key);
      groups.push({ kind: 'person', of: [p, same[0]].map((y) => ({ id: `name:${y.key}`, desc: y.descs[0], name: y.name, keys: y.descs.map(P.nameKey), times: y.list.length, out: y.given, in: y.got, own: given(P.nameKey(y.descs[0])) || null })) });
    }
    return groups.map((g) => { const keys = [...new Set(g.of.flatMap((x) => x.keys))].sort(), best = g.of.find((x) => x.own) || (g.kind === 'person' ? [...g.of].sort((a, b) => b.name.length - a.name.length)[0] : g.of[0]); return { ...g, id: keys.join('|'), keys, was: g.of.map((x) => x.id), best: best.desc, own: best.own, pays: g.of.some((x) => x.in > 0) }; }).filter((g) => !no[g.id]);
  }

  // ---- how far back ----
  // For each account, the months payments were read for. An empty month might only be a quiet one, so it's never called missing.
  function coverage(o, now = today()) {
    const list = o.accounts.filter((a) => ['everyday', 'savings', 'regular'].includes(a.kind)).map((a) => {
      const own = o.tx.filter((t) => t.acc === a.id), by = {}; for (const t of own) by[P.monthOf(t.date)] = (by[P.monthOf(t.date)] || 0) + 1;
      const dates = own.map((t) => t.date).sort(), first = dates[0] || null, upTo = [a.txAt, dates.at(-1)].filter(Boolean).sort().at(-1) || null;
      return { a, count: own.length, first, last: dates.at(-1) || null, upTo, by };
    });
    const start = list.map((x) => x.first).filter(Boolean).sort()[0]; if (!start) return { start: null, months: [], list: list.map((x) => ({ ...x, months: [], quiet: [] })) };
    const months = []; for (let m = P.monthOf(start); m <= P.monthOf(now); m = P.shiftMonth(m, 1)) months.push(m);
    return { start, months, list: list.map(({ by, ...x }) => {
      const mine = months.map((m) => ({ month: m, count: by[m] || 0, state: by[m] ? 'read' : !x.first || m < P.monthOf(x.first) ? 'before' : m > P.monthOf(x.upTo) ? 'after' : 'none' }));
      // Only an account that's normally busy has gaps worth pointing out.
      const busy = mine.filter((m) => m.state === 'read'), often = busy.length >= 2 && x.count / busy.length >= 4, quiet = [];
      // A month that's only just started isn't a gap: it takes two weeks with nothing since the last payment.
      const early = (m) => m === P.monthOf(x.upTo) && daysBetween(x.last, x.upTo) <= 14;
      if (often) for (const m of mine) if (m.state === 'none' && !early(m.month)) { const at = quiet.at(-1); if (at && P.shiftMonth(at.to, 1) === m.month) at.to = m.month; else quiet.push({ from: m.month, to: m.month }); }
      return { ...x, months: mine, quiet, behind: x.upTo ? Math.max(0, daysBetween(x.upTo, now)) : null };
    }).sort((p, q) => (p.first || '9') < (q.first || '9') ? -1 : 1) };
  }

  root.BGWhy = { why, chosenBy, mergeIdeas, coverage };
  if (typeof module !== 'undefined') module.exports = root.BGWhy;
})(globalThis);
