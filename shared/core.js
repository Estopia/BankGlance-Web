// Pure logic: no DOM, no storage. Money is always whole pence; dates are 'YYYY-MM-DD'.
(function (root) {
  const { BANKS, bankFor, iso, today, toMs, addDays, daysBetween, findDate, parseMoney, findRate, clean, norm, LOGIN, mapHeads, rowFromCells } = root.BGText || require('./text.js');
  const fmt = (pence, { dp = 2, plus = false } = {}) => {
    const v = Math.abs(pence) / 100;
    const s = '£' + v.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
    return (pence < 0 ? '−' : plus && pence > 0 ? '+' : '') + s;
  };

  // ---- descriptions and categories ----
  const NOISE = /\b(card|payment|purchase|contactless|visa|debit|direct|to|from|by|on|ref|gb|gbr|ltd|limited|uk|co|com|www|the|transaction|faster|online)\b/g;
  const HOW_PAID = /\b(standing order|direct debit)\b/g;
  // Words with numbers in are usually references, apart from a few names.
  const squash = (d) => d.replace(/\b(?!(?:h3g|o2)\b)\w*\d\w*\b/g, ' ').replace(NOISE, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');
  const merchant = (desc) => squash(norm(desc).replace(HOW_PAID, ' ')) || norm(desc);
  // How versions before 0.6.1 named standing orders, so categories chosen back then still count.
  const oldMerchant = (desc) => squash(norm(desc));
  // The payment's name without "Direct Debit / Standing order" in front.
  const label = (desc) => clean(desc.replace(/^\s*((direct debit|standing order)\b[\s\/:,-]*)+/i, '')) || clean(desc);
  // "Wednesday, December 23 available balance" is a heading, not a payment.
  const isBalanceLine = (d) => /(available|closing|opening|current|cleared|daily) balance\b|\bbalance (brought|carried) forward\b/i.test(d);
  const similar = (a, b) => {
    a = norm(a); b = norm(b);
    if (a === b) return true;
    const ma = merchant(a), mb = merchant(b);
    if (ma.length < 3 || mb.length < 3) return false;
    return ma === mb || ma.startsWith(mb) || mb.startsWith(ma);
  };

  const CATEGORIES = ['Groceries', 'Eating out', 'Transport', 'Bills', 'Subscriptions', 'Shopping', 'Fun', 'Health', 'Gifts', 'Cash', 'Income', 'Interest', 'Other'];
  // NatWest shortens interest to "INTER". An "inter-account" transfer is something else.
  const isInterest = (t) => t.amount > 0 && /\b(interest|inter(?![ -]?(account|acc|a\/c|bank)\b))\b/i.test(t.desc);
  // Gift cards are shopping, and "xmas savings" is your own money.
  const GIFT = /\b(gifts?(?! ?card)|birthday|bday|xmas|christmas)\b(?!.*\bsav)/;
  // Paying back a loan isn't a present, even when the reference mentions a birthday.
  const LOAN = /\bloans? (re)?payments?\b|\brepayments?\b/;
  const RULES = [
    ['Gifts', GIFT],
    ['Groceries', /tesco(?! mobile)|sainsbury|\basda\b|\baldi\b|\blidl\b|morrison|waitrose|co ?op\b|iceland|ocado|\bspar\b|m&s food|farmfoods/],
    ['Eating out', /mcdonald|greggs|\bkfc\b|burger|subway|nando|domino|pizza|costa|starbucks|caffe|cafe|coffee|deliveroo|just ?eat|uber ?eats|restaurant|\bpub\b|wetherspoon|chippy|bakery|pret/],
    ['Transport', /scotrail|trainline|lner|\btrain\b|\bbus\b|stagecoach|lothian|citymapper|\buber\b|\bbolt\b|taxi|\bshell\b|\bbp\b|esso|texaco|petrol|parking|ringgo|\btfl\b|dvla/],
    ['Subscriptions', /netflix|spotify|disney|prime video|amazon prime|apple com bill|itunes|google (one|storage|play)|youtube|icloud|xbox|playstation|nintendo|openai|chatgpt|anthropic|claude|github|patreon|audible|now tv/],
    ['Bills', /council|energy|electric|octopus|british gas|scottish ?power|\bedf\b|\beon\b|e on next|\bwater\b|broadband|virgin media|\bbt\b|\bsky\b|vodafone|\bh3g\b|three (mobile|co uk)|tesco mobile|\bee\b|\bo2\b|giffgaff|voxi|smarty|insurance|\brent\b|mortgage|tv licen/],
    ['Health', /pharmacy|\bboots\b|superdrug|dentist|optician|specsavers|\bgym\b|puregym|leisure/],
    ['Fun', /cinema|\bodeon\b|\bvue\b|cineworld|steam ?(games|purchase)|ticket|bowling|theatre|museum/],
    ['Cash', /\batm\b|cash ?machine|cashpoint|cash withdrawal|notemachine/],
    ['Shopping', /amazon|\bamzn\b|ebay|argos|primark|\bnext\b|\basos\b|vinted|\btemu\b|shein|ikea|b&m|home bargains|john lewis|currys|\bh&m\b|etsy|jd sports|tk ?maxx/],
  ];
  // The category you've picked for this name, if any.
  const picked = (desc, learned) => { const old = oldMerchant(desc); return learned[merchant(desc)] || (old !== 'standing order' && learned[old]) || null; };
  function categorise(tx, learned = {}) {
    if (tx.cat) return tx.cat;
    const l = picked(tx.desc, learned);
    if (l) return l;
    const d = tx.desc.toLowerCase().replace(/[^a-z0-9&]+/g, ' ');
    if (isInterest(tx)) return 'Interest';
    if (LOAN.test(d)) return tx.amount > 0 ? 'Income' : 'Bills';
    if (tx.amount > 0) return GIFT.test(d) ? 'Gifts' : 'Income';
    return (RULES.find(([, re]) => re.test(d)) || ['Other'])[0];
  }

  // The kinds of notification. `amounts` is whether they can show names and amounts.
  // Banks write names in capitals. "TESCO STORES" reads better as "Tesco Stores"; short ones like BP and H3G are left alone.
  const LITTLE = new Set(['THE', 'AND', 'FOR', 'LTD']), OWN = { HMRC: 'HMRC', DVLA: 'DVLA', IKEA: 'IKEA', ASOS: 'ASOS', FLEXONE: 'FlexOne', NATWEST: 'NatWest', PAYPAL: 'PayPal', YOUTUBE: 'YouTube' };
  const calm = (s = '') => (/[a-z]/.test(s) ? s : s.replace(/(?<!\d)[A-Z][A-Z']*(?!\d)/g, (w) => OWN[w] || (w.length > 3 || LITTLE.has(w) ? w[0] + w.slice(1).toLowerCase() : w)));

  // Where each bank's login page is, for opening it. You always log in yourself.
  const ALERTS = ['checkin', 'meter', 'gap', 'limit', 'offer', 'rate', 'tax', 'move', 'late', 'price', 'stale', 'backup', 'owed', 'ends', 'odd', 'refund', 'trial', 'cancelled', 'yearly', 'week', 'roundup', 'milestone', 'invoice', 'low', 'receipt', 'record', 'shift', 'contract', 'card', 'note', 'own', 'doc', 'vehicle', 'capsule'];

  // ---- your own categories and rules ----
  // A category's key never changes, only the name shown, so renaming one can't lose its budget or rules.
  // cats: { own: [{ id, name }], names: { key: name }, hide: { key: true } }
  const FIXED = ['Income', 'Interest', 'Other'];
  function categories(cats = {}) {
    const at = CATEGORIES.length - FIXED.length, own = (cats.own || []).map((c) => ({ id: c.id, name: c.name, own: true }));
    const mine = CATEGORIES.map((id) => ({ id, name: cats.names?.[id] || id, fixed: FIXED.includes(id) }));
    return [...mine.slice(0, at), ...own, ...mine.slice(at)].map((c) => ({ ...c, hidden: !!cats.hide?.[c.id] }));
  }
  // A rule fits when its words are in the bank's wording or in your own name for it, starting at the start of a word.
  function fits(text, desc, names = {}) {
    const w = norm(text), own = names[root.BGPlans?.nameKey(desc)];
    return !!w && [desc, own].some((d) => d && ` ${norm(d)}`.includes(` ${w}`));
  }
  // What a payment was for, as [{ cat, amount }] in positive pence. It always adds up to the whole payment:
  // whatever isn't in one of its parts stays in the payment's own category. Totals by category must use this.
  function partsOf(t, learned = {}) {
    const own = categorise(t, learned), by = new Map();
    let left = Math.abs(t.amount);
    if (t.amount < 0) for (const p of t.parts || []) { const n = Math.min(left, p.amount); if (n > 0) { by.set(p.cat, (by.get(p.cat) || 0) + n); left -= n; } }
    if (left || !by.size) by.set(own, (by.get(own) || 0) + left);
    return [...by].map(([cat, amount]) => ({ cat, amount }));
  }

  // ---- cash ----
  // cash: { from, start, log: [{ id, date, amount, cat, what }], got: [{ id, date, amount, who }] }
  // Cash you spend comes out of the oldest money that was in the pot by that day: what you started with, cash you were given, then
  // each withdrawal. The part that came from a withdrawal changes that payment's category, so nothing is ever counted twice.
  function cashPot(state) {
    const { cash, learned = {} } = state;
    if (!cash) return null;
    const drawn = sorted(state).filter((t) => t.amount < 0 && !t.skip && t.transfer !== true && t.date >= cash.from).map((t) => ({ kind: 'drawn', id: t.id, t, date: t.date, amount: partsOf(t, learned).find((p) => p.cat === 'Cash')?.amount || 0 })).filter((x) => x.amount);
    const into = [{ kind: 'start', id: 'start', date: cash.from, amount: cash.start || 0 }, ...(cash.got || []).map((g) => ({ ...g, kind: 'got' })), ...drawn].filter((x) => x.amount > 0).map((x) => ({ ...x, left: x.amount })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const parts = {}, by = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    const log = [...(cash.log || [])].sort(by).map((x) => {
      let need = x.amount;
      for (const s of into) {
        if (!need || s.date > x.date) break;
        const n = Math.min(need, s.left);
        if (!n) continue;
        s.left -= n; need -= n;
        if (s.kind === 'drawn') (parts[s.id] ||= []).push({ cat: x.cat, amount: n });
      }
      return { ...x, missing: need };
    });
    return { from: cash.from, into, log, parts, left: into.reduce((n, s) => n + s.left, 0), missing: log.reduce((n, x) => n + x.missing, 0) };
  }
  // The payments as they should count: your rules, then what you split up, then what your cash went on.
  function settle(state) {
    const tx = sorted(state), spent = cashPot(state)?.parts || {};
    return Object.keys(spent).length ? tx.map((t) => (spent[t.id] ? { ...t, parts: [...(t.parts || []), ...spent[t.id]] } : t)) : tx;
  }
  // `cat` is a rule's category, `skip` one that never counts, and `parts` what you split up.
  // What you picked for a name comes first, then the newest rule. The saved payments aren't touched.
  function sorted({ tx, rules = [], learned = {}, names = {}, split = {} }) {
    if (Object.keys(split).length) tx = tx.map((t) => (split[t.id] ? { ...t, parts: split[t.id] } : t));
    if (!rules.length) return tx;
    const newest = [...rules].reverse(), seen = {};
    return tx.map((t) => {
      if (t.cat) return t;
      const r = (seen[t.desc] ||= [picked(t.desc, learned) ? null : newest.find((x) => fits(x.text, t.desc, names)) || null])[0];
      return !r ? t : r.skip ? { ...t, skip: true } : { ...t, cat: r.cat };
    });
  }

  // ---- merging ----
  // The same page can be read many times. Each incoming row uses up at most one matching stored row,
  // so two identical coffees on one day stay as two, and re-reading the page adds nothing.
  function mergeTx(existing, incoming, acc, newId = () => root.crypto.randomUUID()) {
    const pool = existing.filter((t) => t.acc === acc);
    const added = [];
    const rest = [];
    const take = (row, test) => {
      const i = pool.findIndex((t) => t.date === row.date && t.amount === row.amount && test(t));
      if (i < 0) return false;
      pool.splice(i, 1);
      return true;
    };
    for (const r of incoming) if (!take(r, (t) => norm(t.desc) === norm(r.desc))) rest.push(r);
    for (const r of rest) if (!take(r, (t) => similar(t.desc, r.desc))) added.push({ id: newId(), acc, date: r.date, amount: r.amount, desc: r.desc });
    return { tx: added.length ? existing.concat(added) : existing, added };
  }

  // ---- transfers: money moving between your own accounts isn't spending or income ----
  const SAVING_WORDS = /\b(savers?|savings|premium bonds?|isa)\b/i;
  const NOT_MINE = /\b(salary|wages?|payroll|dwp|hmrc|benefit|refund|cashback|prize|dividend)\b/i;
  // Banks whose name in a payment means your account there. Others also run cash machines and hold other people's accounts.
  const NAMED_BANKS = [['Trading 212', /\btrading ?212\b/i], ['Revolut', /\brevolut\b/i], ['NS&I', /\bns ?& ?i\b|\bpremium bonds?\b/i]];
  const DULL_NAME = /^(my )?(current|savings?|bank|everyday)?( account)?$/;
  const notMine = (t) => t.amount > 0 && (NOT_MINE.test(t.desc) || isInterest(t));
  const isShop = (d) => { const c = d.toLowerCase().replace(/[^a-z0-9&]+/g, ' '); return RULES.some(([, re]) => re.test(c)); };

  // Returns a Map of transaction id -> { other, why }. `other` is the account at the other end, when it's known.
  // Worked out fresh each time, so adding an account or reading older payments improves it straight away.
  function markTransfers(tx, accounts = []) {
    const out = new Map();
    const names = accounts.flatMap((a) => [...new Set([a.name, a.seenAs].filter(Boolean).map((n) => norm(n).replace(/( \d+)+$/, '')))].filter((n) => n.length >= 6 && !DULL_NAME.test(n)).map((n) => ({ id: a.id, n })))
      .sort((a, b) => b.n.length - a.n.length);
    // The account of yours that a payment names, by number, name or bank.
    const named = (t) => {
      const m = /\b(?:\d{6} |saving x)\d{4}(\d{4})\b/i.exec(t.desc);
      const not = accounts.filter((a) => a.id !== t.acc);
      const byNumber = m && not.filter((a) => a.last4 === m[1]);
      if (byNumber?.length === 1) return byNumber[0].id;
      const d = ` ${norm(t.desc)} `;
      const hit = names.find((x) => d.includes(` ${x.n} `));
      const same = hit && new Set(names.filter((x) => x.n === hit.n).map((x) => x.id));
      if (hit && same.size === 1 && hit.id !== t.acc) return hit.id;
      for (const [bank, re] of NAMED_BANKS) if (re.test(t.desc)) { const at = not.filter((a) => a.bank === bank); if (at.length === 1) return at[0].id; }
      return null;
    };
    const info = new Map(tx.map((t) => [t.id, { to: named(t), odd: isShop(t.desc) || notMine(t) }]));
    const open = tx.filter((t) => t.transfer !== false);

    // Pairs: the same amount leaving one account and reaching another within three days. Best evidence first.
    const ins = {};
    for (const t of open) if (t.amount > 0) (ins[t.amount] ||= []).push(t);
    const pairs = [];
    for (const o of open) for (const i of (o.amount < 0 && ins[-o.amount]) || []) {
      const gap = Math.abs(daysBetween(o.date, i.date));
      if (i.acc === o.acc || gap > 3) continue;
      const a = info.get(o.id), b = info.get(i.id);
      // It names a different account of yours, so this isn't its other half.
      if ((a.to && a.to !== i.acc) || (b.to && b.to !== o.acc)) continue;
      const score = (a.to ? 4 : 0) + (b.to ? 4 : 0) + (o.transfer ? 4 : 0) + (i.transfer ? 4 : 0) + (/\btransfer\b/i.test(o.desc + ' ' + i.desc) || SAVING_WORDS.test(o.desc + ' ' + i.desc) ? 1 : 0);
      // A shop or wages with a matching amount is a coincidence.
      if (score < 4 && (a.odd || b.odd)) continue;
      pairs.push({ o, i, gap, score });
    }
    pairs.sort((a, b) => b.score - a.score || a.gap - b.gap);
    const seen = {};
    for (const { o, i } of pairs) {
      if (out.has(o.id) || out.has(i.id)) continue;
      out.set(o.id, { other: i.acc, why: 'pair' }); out.set(i.id, { other: o.acc, why: 'pair' });
      for (const t of [o, i]) (seen[merchant(t.desc)] ||= { n: 0 }).n++;
    }

    // Your own name on payments: something that keeps turning up in pairs, or that you marked yourself.
    const total = {}, vetoed = new Set(), taught = new Set();
    for (const t of tx) {
      const k = merchant(t.desc);
      total[k] = (total[k] || 0) + 1;
      if (t.transfer === false) vetoed.add(k);
      if (t.transfer === true) taught.add(k);
    }
    for (const t of open) {
      if (out.has(t.id)) continue;
      const k = merchant(t.desc), { to, odd } = info.get(t.id);
      if (t.transfer === true) out.set(t.id, { other: to, why: 'you' });
      else if (to && !notMine(t)) out.set(t.id, { other: to, why: 'named' });
      else if (odd || vetoed.has(k)) continue;
      else if (SAVING_WORDS.test(t.desc)) out.set(t.id, { other: null, why: 'savings' });
      else if (taught.has(k) || (seen[k]?.n >= 2 && seen[k].n * 2 >= total[k])) out.set(t.id, { other: null, why: 'usual' });
    }
    return out;
  }

  // Payments of about the same size to the same place, about a month apart. A lone monthly payment can also change price.
  // These are regular by nature, so they need less proof: one payment is enough, and the amount can change by any amount.
  const ALWAYS = /\b(direct debit|standing order|h3g|three mobile|vodafone|o2|giffgaff|voxi|smarty|tesco mobile|netflix|spotify|disney ?(plus|\+)|now tv|audible)(?!\w)/i;
  const NOT_REGULAR = ['Groceries', 'Eating out', 'Cash'];
  function findRecurring(tx, transfers = new Set(), now = today(), learned = {}) {
    const by = {};
    for (const t of tx) if (t.amount < 0 && !t.skip && !transfers.has(t.id) && (ALWAYS.test(t.desc) || !NOT_REGULAR.includes(categorise(t, learned)))) (by[merchant(t.desc)] ||= []).push(t);
    const found = [];
    for (const [key, list] of Object.entries(by)) {
      let rest = list.sort((a, b) => (a.date < b.date ? -1 : 1));
      const add = (run) => {
        // One payment far from the rest might be a one-off, so the usual amount stands until a second one backs it up.
        const jump = run.length > 2 && Math.max(run[0].amount / run[1].amount, run[1].amount / run[0].amount) > 1.6 ? -run[0].amount : null;
        const own = jump ? run.slice(1) : run, amount = -own[0].amount, k = own.findIndex((t) => t.amount !== own[0].amount);
        found.push({ key, name: label(run[0].desc), amount, day: +run[0].date.slice(8), times: run.length, yearly: amount * 12, was: k > 0 ? -own[k].amount : null, since: k > 0 ? own[k - 1].date : null, jump, jumpOn: jump ? run[0].date : null });
      };
      // At most one a month, going back until there's a gap of more than two months.
      if (list.every((t, i) => ALWAYS.test(t.desc) && (!i || daysBetween(rest[i - 1].date, t.date) >= 20))) {
        if (daysBetween(rest[rest.length - 1].date, now) > 40) continue;
        let from = rest.length - 1;
        while (from > 0 && daysBetween(rest[from - 1].date, rest[from].date) <= 66) from--;
        add(rest.slice(from).reverse());
        continue;
      }
      while (rest.length >= 2) {
        const last = rest[rest.length - 1];
        if (daysBetween(last.date, now) > 40) break;
        const run = [last];
        for (;;) {
          const cur = run[run.length - 1];
          // They're in date order, so only the ones just before it are looked at.
          const oldest = addDays(cur.date, -35), latest = addDays(cur.date, -26); let to = rest.length; { let lo = 0; while (lo < to) { const mid = (lo + to) >> 1; if (rest[mid].date < cur.date) lo = mid + 1; else to = mid; } }
          let from = to; while (from > 0 && rest[from - 1].date >= oldest) from--;
          const near = rest.slice(from, to), window = near.filter((t) => t.date <= latest);
          const off = (t) => Math.abs(t.amount - cur.amount) / Math.abs(cur.amount);
          const next = window.filter((t) => off(t) <= 0.15).sort((a, b) => off(a) - off(b))[0]
            || (near.length === 1 && window.length === 1 && Math.max(window[0].amount / cur.amount, cur.amount / window[0].amount) <= 1.6 ? window[0] : null);
          if (!next) break;
          run.push(next);
        }
        const from = run[run.length - 1].date;
        // Somewhere you pay all the time will match itself by chance.
        if (run.length >= 2 && rest.filter((t) => t.date >= from).length <= run.length * 3) {
          add(run);
        }
        rest = rest.filter((t) => !(run.length >= 2 ? run : [last]).includes(t));
      }
    }
    return found.sort((a, b) => b.amount - a.amount);
  }

  // ---- safe to spend ----
  const clampDay = (y, m, d) => iso(y, m, Math.min(d, new Date(Date.UTC(y, m, 0)).getUTCDate()));
  const nextMonth = (y, m) => (m === 12 ? [y + 1, 1] : [y, m + 1]);
  function paydayIn(y, m, day, weekendsEarly) {
    let p = clampDay(y, m, day);
    if (weekendsEarly) {
      const wd = new Date(toMs(p)).getUTCDay();
      if (wd === 6) p = addDays(p, -1);
      if (wd === 0) p = addDays(p, -2);
    }
    return p;
  }
  function nextPayday(day, weekendsEarly = true, now = today()) {
    let [y, m] = [+now.slice(0, 4), +now.slice(5, 7)];
    for (;;) {
      const p = paydayIn(y, m, day, weekendsEarly);
      if (p > now) return p;
      [y, m] = nextMonth(y, m);
    }
  }
  function nextDue(day, now = today()) {
    const [y, m] = [+now.slice(0, 4), +now.slice(5, 7)];
    const d = clampDay(y, m, day);
    return d >= now ? d : clampDay(...nextMonth(y, m), day);
  }
  function safeToSpend({ accounts, bills, payday, weekendsEarly, buffer = 0, now = today() }) {
    const until = nextPayday(payday, weekendsEarly, now);
    const everyday = accounts.filter((a) => a.kind === 'everyday' && a.balance != null);
    const balance = everyday.reduce((s, a) => s + a.balance, 0);
    const due = bills.map((b) => ({ ...b, due: b.on || nextDue(b.day, now) })).filter((b) => b.due < until).sort((a, b) => (a.due < b.due ? -1 : 1));
    const dueTotal = due.reduce((s, b) => s + b.amount, 0);
    const left = balance - dueTotal - buffer;
    const days = daysBetween(now, until);
    return { balance, due, dueTotal, buffer, left, until, days, perDay: Math.floor(left / days) };
  }

  // ---- totals over time: each account carries its last known balance forward ----
  function totalSeries(snapshots, ids) {
    const last = {};
    return Object.keys(snapshots).sort().map((date) => {
      Object.assign(last, snapshots[date]);
      return { date, total: ids.reduce((s, id) => s + (last[id] || 0), 0) };
    });
  }

  // ---- CSV ----
  function parseCsv(text) {
    const rows = [];
    let row = [], cell = '', q = false;
    text = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = ''; rows.push(row); row = [];
      } else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
  }
  function csvToRows(text, now = today()) {
    const rows = parseCsv(text);
    const h = rows.findIndex((r) => mapHeads(r));
    if (h < 0) return null;
    const map = mapHeads(rows[h]);
    const out = rows.slice(h + 1).map((r) => rowFromCells(r, map, now)).filter(Boolean);
    return out;
  }

  const api = { BANKS, bankFor, iso, today, addDays, daysBetween, findDate, parseMoney, findRate, fmt, clean, norm, merchant, label, similar, isBalanceLine, ALERTS, LOGIN, calm, CATEGORIES, categories, fits, settle, partsOf, cashPot, oldMerchant, categorise, mergeTx, markTransfers, isInterest, notMine, findRecurring, nextPayday, nextDue, safeToSpend, totalSeries, parseCsv, mapHeads, rowFromCells, csvToRows };
  root.BG = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
