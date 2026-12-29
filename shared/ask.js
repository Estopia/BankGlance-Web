// Answers questions about your payments with set kinds of question. No AI and nothing sent anywhere: it looks for the words it knows.
(function (root) {
  const { norm, partsOf, addDays, daysBetween, today, nextPayday, categorise } = root.BG, P = root.BGPlans, F = root.BGFun, W = root.BGWatch;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'], MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const NUMBERS = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
  // Other words for the built-in categories. Your own names for them come first.
  const ALSO = { Groceries: ['groceries', 'grocery', 'food shopping', 'food shop', 'supermarkets', 'supermarket', 'food'], 'Eating out': ['eating out', 'takeaways', 'takeaway', 'restaurants', 'restaurant', 'takeout', 'coffee', 'fast food'], Transport: ['transport', 'travel', 'petrol', 'fuel', 'trains', 'buses', 'taxis'], Bills: ['bills'], Subscriptions: ['subscriptions', 'subs'], Shopping: ['shopping', 'clothes'], Fun: ['fun', 'going out', 'games'], Health: ['health'], Gifts: ['gifts', 'presents'], Cash: ['cash'], Interest: ['interest'] };
  const STOP = new Set('a about all altogether am an and any anything are at average been before biggest bought buy by can cost costs costing dearest did do does each earn earned ever expensive far for from gave get give given go gone got had has have how i in income into is it largest last least lot made make many me money month months most much my need of often on or out over overall paid pay paying payment payments per place purchase put receive received save saved saving savings sent shop shops since so spend spending spent store takes than that the there thing things this time times to total typically up us usually visit visited was week weeks went were what whats when where which who with year years you average normally'.split(' '));

  const lastOf = (m) => addDays(P.shiftMonth(m, 1) + '-01', -1), title = (w) => w[0].toUpperCase() + w.slice(1);
  // Finds the dates in a question, and gives back the rest of its words.
  function period(q, now) {
    const month = P.monthOf(now), year = +now.slice(0, 4), cut = (m, from, to, label) => ({ from, to: to > now ? now : to, label, rest: (q.slice(0, m.index) + ' ' + q.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim() });
    let m;
    if ((m = q.match(/\btoday\b/))) return cut(m, now, now, 'today');
    if ((m = q.match(/\byesterday\b/))) return cut(m, addDays(now, -1), addDays(now, -1), 'yesterday');
    if ((m = q.match(/\b(?:in |over |during )?(?:the )?(?:last|past) (\d+|[a-z]+) (day|week|month|year)s?\b/)) && (+m[1] || NUMBERS[m[1]])) {
      const n = Math.min(+m[1] || NUMBERS[m[1]], 1000), from = m[2] === 'day' ? addDays(now, 1 - n) : m[2] === 'week' ? addDays(now, 1 - 7 * n) : (() => { const x = P.shiftMonth(month, -n * (m[2] === 'year' ? 12 : 1)), end = +lastOf(x).slice(8); return addDays(`${x}-${String(Math.min(+now.slice(8), end)).padStart(2, '0')}`, 1); })();
      return cut(m, from, now, `in the last ${n === 1 ? '' : n + ' '}${m[2]}${n === 1 ? '' : 's'}`);
    }
    if ((m = q.match(/\b(?:in |during )?(this|last) (week|month|year)\b(?! (?:i|did|we|was|you)\b)/))) {
      const back = m[1] === 'last' ? 1 : 0, label = `${m[1]} ${m[2]}`;
      if (m[2] === 'week') { const from = addDays(W.monday(now), -7 * back); return cut(m, from, addDays(from, 6), label); }
      if (m[2] === 'month') { const x = P.shiftMonth(month, -back); return cut(m, x + '-01', lastOf(x), label); }
      return cut(m, `${year - back}-01-01`, `${year - back}-12-31`, label);
    }
    // "May" and "Mark" can be other things, so a month on its own needs a word before it or a year after.
    m = q.match(new RegExp(`\\b(in|during|for|since|from|last) ${MONTH}\\b(?: (20\\d\\d)\\b)?`)) || q.match(new RegExp(`\\b()${MONTH} (20\\d\\d)\\b`)) || q.match(/\b()(january|february|september|october|november|december)\b()/);
    if (m) {
      const i = MONTHS.findIndex((x) => x.startsWith(m[2].slice(0, 3))), y = +m[3] || (i + 1 > +now.slice(5, 7) ? year - 1 : year), x = `${y}-${String(i + 1).padStart(2, '0')}`, since = m[1] === 'since';
      return cut(m, x + '-01', since ? now : lastOf(x), `${since ? 'since' : 'in'} ${title(MONTHS[i])} ${y}`);
    }
    if ((m = q.match(/\b(in |during |for |since )?(20\d\d)\b/))) { const since = m[1] === 'since '; return cut(m, `${m[2]}-01-01`, since ? now : `${m[2]}-12-31`, `${since ? 'since' : 'in'} ${m[2]}`); }
    return { from: null, to: now, label: null, rest: q };
  }

  // Null when it isn't a question it knows. `say` and `note` are parts: words, { money }, { date }, { who } a payment and { cat }.
  function ask(text, o, { cats = root.BG.categories(o.cats), names = {}, safe = null, due = [] } = {}, now = today()) {
    let q = String(text || '').toLowerCase().replace(/['’]s\b/g, '').replace(/['’]/g, '');
    q = ` ${norm(q)} `.replace(/ (please|so far|roughly|exactly|do you know|tell me|show me) /g, ' ').trim();
    if (q.split(' ').length < 2 || !/^(how|what|whats|when|whens|where|who|which|did|do|have|am|biggest|largest|average|total|last|can|spent|spending|most)\b/.test(q)) return null;
    const real = P.realTx(o.tx, o.transfers, o.accounts), first = real.reduce((d, t) => (!d || t.date < d ? t.date : d), null), has = (re) => re.test(q), plain = (say, more = {}) => ({ say, list: [], note: null, go: null, ...more });
    // ---- things that aren't about past payments ----
    if (has(/\bpay ?day\b|\bnext (get )?paid\b|\bget paid next\b|\bwhen (do|will|am) i (next )?(get |getting )?paid\b/)) { const d = nextPayday(o.settings.payday, o.settings.weekendsEarly, now), n = daysBetween(now, d); return plain(['Payday is ', { date: d }, n === 1 ? ', tomorrow.' : `, in ${n} days.`], { go: ['income'] }); }
    if (safe && has(/\b(can i|safe to|left to|allowed to|should i) (still )?spend\b|\bhow much .*\b(left|can i)\b.*\bspend\b/)) return plain(safe.left < 0 ? ["You're ", { money: -safe.left }, ' short before payday.'] : [{ money: safe.perDay }, ' a day until ', { date: safe.until }, ', or ', { money: safe.left }, ' altogether.'], { go: ['spend'] });
    if (has(/\b(next bills?|bills? (are |is )?(left|due|coming|next)|whats (due|next|coming)|what is (due|next)|what (do i|have i) (have to|got to|still)? ?pay|going out next)\b/)) { const l = [...due].sort((a, b) => (a.on < b.on ? -1 : 1)); return l.length ? plain([{ who: l[0].name }, ' is next, ', { money: l[0].amount }, ' on ', { date: l[0].on }, '. ', { money: sum(l, (b) => b.amount) }, ` for ${l.length} thing${l.length === 1 ? '' : 's'} before payday.`], { go: ['plan'] }) : plain(['Nothing is due before payday.'], { go: ['plan'] }); }
    if (has(/\b(do i have|have i got|balance|is in|is there in|money in|do i own)\b/) && !has(/\b(spen[dt]|paid|owe)\b/)) {
      const w = q.split(' ').filter((x) => !STOP.has(x) && !['balance', 'account', 'accounts', 'there', 'left', 'own'].includes(x)), kinds = [['savings', /\bsavings?\b/, ['savings', 'regular']], ['everyday accounts', /\b(current|everyday)\b/, ['everyday']], ['investments', /\binvest/, ['investments']], ['Premium Bonds', /\bbonds?\b/, ['bonds']]];
      const known = o.accounts.filter((a) => a.balance != null), hit = w.length ? known.filter((a) => w.every((x) => ` ${norm(`${a.name} ${a.bank || ''}`)}`.includes(` ${x}`))) : [], kind = kinds.find(([, re]) => has(re));
      const own = hit.length ? hit : kind ? known.filter((a) => kind[2].includes(a.kind)) : w.length ? null : known;
      if (own?.length) return plain(own.length === 1 ? [{ money: own[0].balance }, ` in ${own[0].name}${own[0].bank ? ` at ${own[0].bank}` : ''}.`] : [{ money: sum(own, (a) => a.balance) }, hit.length ? ` across ${own.length} accounts.` : kind ? ` in ${kind[0]}, across ${own.length} accounts.` : ' in everything altogether.'], { go: [own.length === 1 ? 'transactions' : 'everything', own.length === 1 ? { acc: own[0].id } : {}] });
      if (w.length && !kind) return null;
    }
    if (!first) return plain(['No payments have been read yet.']);

    // ---- past payments ----
    const p = period(q, now), from = p.from || first, when = p.label ? [` ${p.label}`] : [' since ', { date: first }], early = p.from && p.from < first && p.to >= first ? ['Payments only go back to ', { date: first }, '.'] : null;
    let rest = ` ${p.rest} `, cat = null;
    if (p.from && p.to < first) return plain(['Nothing has been read from then. Payments go back to ', { date: first }, '.']);
    const labels = cats.flatMap((c) => [[norm(c.name), c.id], ...(ALSO[c.id] || []).map((x) => [x, c.id])]).filter(([x]) => x).sort((a, b) => b[0].length - a[0].length);
    const saving = / (saved?|put away|put aside|putting away|saving) /.test(rest), last = / (last time|when (did|was)|when) /.test(` ${q} `);
    const known = labels.find(([x]) => rest.includes(` ${x} `));
    if (known) { cat = known[1]; rest = rest.replace(` ${known[0]} `, ' '); }
    const words = rest.trim().split(' ').filter((x) => x && !STOP.has(x)), named = (t) => names[P.nameKey(t.desc)] || '';
    const about = (t) => { const s = ` ${norm(`${t.desc} ${named(t)}`)}`; return words.every((w) => s.includes(` ${w}`) || (w.length > 3 && w.endsWith('s') && s.includes(` ${w.slice(0, -1)}`))); };
    const inside = (t) => t.date >= from && t.date <= p.to, amountOf = (t) => (cat && t.amount < 0 ? partsOf(t, o.learned).find((x) => x.cat === cat)?.amount || 0 : cat ? (categorise(t, o.learned) === cat ? t.amount : 0) : Math.abs(t.amount));
    const incoming = cat === 'Interest' || cat === 'Income' || / (earn|earned|earning|income|come in|came in|get from|got from|receive|received|paid me|pay me|gave me|give me|given me|sent me|send me|get paid|got paid|make|made) /.test(` ${p.rest} `);
    const found = real.filter((t) => (incoming ? t.amount > 0 : t.amount < 0) && inside(t) && about(t) && amountOf(t) > 0).sort((a, b) => (a.date < b.date ? 1 : -1)), total = sum(found, amountOf);
    const one = found.length && new Set(found.map((t) => F.shopKey(o, t.desc))).size === 1 ? found[0].desc : null, thing = words.length ? (one ? [{ who: one }] : [words.map(title).join(' ')]) : cat ? [{ cat }] : null;
    const place = thing ? [cat && !words.length ? ' on ' : incoming ? ' from ' : ' to ', ...thing] : [], link = ['transactions', { ...(words.length && { search: one || words.join(' ') }), ...(cat && !incoming && { cat }), ...(p.from && { from, to: p.to }) }];
    const list = (l) => l.slice(0, 5).map((t) => ({ id: t.id, desc: t.desc, date: t.date, amount: t.amount < 0 ? -amountOf(t) : t.amount })), done = (say, more = {}) => ({ say, list: list(found), note: early, go: link, ...more });

    if (!cat && !words.length) {
      if (saving) { const net = -sum(F.putAway(o, from, p.to), (t) => t.amount); return plain(net < 0 ? ['You took ', { money: -net }, ' out of savings', ...when, '.'] : ['You put ', { money: net }, ' away', ...when, '.'], { note: early, go: ['savings'] }); }
      if (/ (keep|kept|left over) /.test(rest)) { const net = sum(real.filter(inside), (t) => t.amount); return plain(net < 0 ? ['You spent ', { money: -net }, ' more than came in', ...when, '.'] : ['You kept ', { money: net }, when[0], ...when.slice(1), '.'], { note: early, go: ['months'] }); }
      if (/ (where|which shop|what shop|which place|who) /.test(` ${q} `) && / (most|biggest|lot) /.test(` ${q} `)) {
        const by = {}; for (const t of found) { const x = (by[F.shopKey(o, t.desc)] ||= { desc: t.desc, date: t.date, amount: 0, n: 0 }); x.amount -= Math.abs(t.amount); x.n++; }
        const top = Object.values(by).sort((a, b) => a.amount - b.amount); return top[0] ? plain([{ who: top[0].desc }, incoming ? ' paid you the most' : ' got the most', ...when, ', ', { money: -top[0].amount }, '.'], { list: top.slice(0, 5).map((x) => ({ id: x.desc, desc: x.desc, times: x.n, amount: incoming ? -x.amount : x.amount })), note: early, go: ['shops'] }) : plain(['Nothing went out', ...when, '.']);
      }
    }
    if (words.length && !found.length) {
      const other = real.some((t) => inside(t) && about(t)), ever = real.some(about);
      return plain(other ? [incoming ? 'Nothing came in from ' : 'Nothing went out to ', ...[words.map(title).join(' ')], ...when, '.'] : [`Nothing${ever ? '' : ' has been'} read for "${words.join(' ')}"`, ...(ever ? when : []), '.'], { note: early });
    }
    if (!found.length) return plain([incoming ? 'Nothing came in' : 'Nothing went out', ...place, ...when, '.'], { note: early });
    if (last) return done(['The last time was ', { date: found[0].date }, `, ${daysBetween(found[0].date, now) || 'no'} days ago`.replace('no days ago', 'today').replace(/\b1 days/, '1 day'), ', for ', { money: amountOf(found[0]) }, '.']);
    if (/ (biggest|largest|dearest|most expensive|most) /.test(` ${q} `)) { const l = [...found].sort((a, b) => amountOf(b) - amountOf(a)); return done(['The biggest', ...when, ' was ', { money: amountOf(l[0]) }, incoming ? ' from ' : ' to ', { who: l[0].desc }, ' on ', { date: l[0].date }, '.'], { list: list(l) }); }
    if (/ (how many|how often|number of) /.test(` ${q} `)) return done([`${found.length} time${found.length === 1 ? '' : 's'}`, ...when, ', ', { money: total }, ' altogether.']);
    if (/ (average|usually|typically|normally) /.test(` ${q} `) || / (a|per|each|every) (month|week|visit|time) /.test(` ${q} `)) {
      if (/ (a|per|each|every) (visit|time|shop) /.test(` ${q} `)) return done([{ money: Math.round(total / found.length) }, ' each time', ...place, ...when, ` over ${found.length} payment${found.length === 1 ? '' : 's'}.`]);
      // Whole months or weeks only, so one that's half over can't pull it down.
      const week = / (week|weekly) /.test(` ${q} `), start = week ? (W.monday(from) === from ? from : addDays(W.monday(from), 7)) : from.slice(8) === '01' ? from : P.shiftMonth(P.monthOf(from), 1) + '-01', end = week ? (addDays(W.monday(p.to), 6) <= p.to ? p.to : addDays(W.monday(p.to), -1)) : lastOf(P.monthOf(p.to)) === p.to ? p.to : addDays(P.monthOf(p.to) + '-01', -1);
      const n = end > start ? (week ? Math.round((daysBetween(start, end) + 1) / 7) : (+end.slice(0, 4) - +start.slice(0, 4)) * 12 + +end.slice(5, 7) - +start.slice(5, 7) + 1) : 0;
      if (n > 0) return done([{ money: Math.round(sum(found.filter((t) => t.date >= start && t.date <= end), amountOf) / n) }, ` a ${week ? 'week' : 'month'}`, ...place, `, over ${n} whole ${week ? 'week' : 'month'}${n === 1 ? '' : 's'}.`]);
    }
    if (!/ (how much|total|spen[dt]|spending|cost|what|earn|earned|paid|pay|income|get|got|made) /.test(` ${q} `)) return null;
    return done(incoming ? [{ money: total }, ' came in', ...place, ...when, '.'] : [{ money: total }, ' went out', ...place, ...when, found.length > 1 ? `, over ${found.length} payments.` : '.']);
  }

  root.BGAsk = { ask, period };
  if (typeof module !== 'undefined') module.exports = root.BGAsk;
})(globalThis);
