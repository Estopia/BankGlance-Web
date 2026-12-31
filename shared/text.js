// What reading a bank page needs: dates, money, table headings and which bank is which. No DOM, no storage. Money is always whole pence; dates are 'YYYY-MM-DD'.
// The extension's repo is where this file is edited. The website copies it with `npm run sync`.
(function (root) {
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const DAY = 864e5;

  const BANKS = [
    ['nationwide.co.uk', 'Nationwide'],
    ['santander.co.uk', 'Santander'],
    ['co-operativebank.co.uk', 'The Co-operative Bank'],
    ['natwest.com', 'NatWest'],
    ['nwolb.com', 'NatWest'],
    ['bankofscotland.co.uk', 'Bank of Scotland'],
    ['revolut.com', 'Revolut'],
    ['trading212.com', 'Trading 212'],
    ['nsandi.com', 'NS&I'],
  ];
  const bankFor = (host) => (BANKS.find(([d]) => host === d || host.endsWith('.' + d)) || [])[1] || null;

  // ---- dates ----
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (y, m, d) => {
    const t = new Date(Date.UTC(y, m - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
    return `${y}-${pad(m)}-${pad(d)}`;
  };
  const today = (now = new Date()) => iso(now.getFullYear(), now.getMonth() + 1, now.getDate());
  // The same few hundred days come up again and again, so each is only worked out once.
  const days = new Map(), toMs = (s) => { let ms = days.get(s); if (ms === undefined) { if (days.size > 5000) days.clear(); days.set(s, ms = Date.parse(s + 'T00:00:00Z')); } return ms; };
  const addDays = (s, n) => new Date(toMs(s) + n * DAY).toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((toMs(b) - toMs(a)) / DAY);

  const MON = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const WD = '(?:(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(?:day|nesday|rsday|urday|sday)?,?\\s+)?';
  // Hidden text can run straight on from a date: "December 23available balance".
  const END = '(?:\\b|(?=available|balance))';
  const DATE_RES = [
    [new RegExp(`\\b${WD}(\\d{1,2})(?:st|nd|rd|th)?[\\s-]+(?:of\\s+)?${MON}\\b\\.?(?:,?[\\s-]+(\\d{4}|\\d{2})\\b(?!:))?`, 'i'), (m) => [m[3], m[2], m[1]]],
    [new RegExp(`\\b${WD}${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?${END}(?:,?\\s+(\\d{4})\\b)?`, 'i'), (m) => [m[3], m[1], m[2]]],
    [/\b(\d{4})-(\d{2})-(\d{2})\b/, (m) => [m[1], m[2], m[3]]],
    [/(?<![\d/-])(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})(?![\d/-])/, (m) => [m[3], m[2], m[1]]],
    [/\b(today|yesterday)(?:\b|(?=available|balance))/i, (m) => m[1].toLowerCase()],
  ];

  // Finds the first date in some text. With no year, picks the latest one that isn't in the future.
  function findDate(text, now = today()) {
    for (const [re, get] of DATE_RES) {
      const m = re.exec(text);
      if (!m) continue;
      const g = get(m);
      if (g === 'today') return { date: now, match: m[0] };
      if (g === 'yesterday') return { date: addDays(now, -1), match: m[0] };
      let [y, mo, d] = g;
      mo = /^\d+$/.test(mo) ? +mo : MONTHS.indexOf(mo.slice(0, 3).toLowerCase()) + 1;
      d = +d;
      let date;
      if (y) date = iso(y.length === 2 ? 2000 + +y : +y, mo, d);
      else {
        const thisYear = +now.slice(0, 4);
        date = iso(thisYear, mo, d);
        if (!date || date > addDays(now, 1)) date = iso(thisYear - 1, mo, d);
      }
      if (date) return { date, match: m[0] };
    }
    return null;
  }

  // ---- money ----
  const MONEY = /([-−–+])?\s*£\s*([-−–+])?\s*(\d{1,3}(?:,\d{3})+|\d+)(\s*\.\s*\d{2})?(?![\d.]*\d)\s*(DR|CR)?\b/i;
  const BARE = /^\s*([-−–+])?\s*()(\d{1,3}(?:,\d{3})+|\d+)(\.\d{2})\s*(DR|CR)?\s*$/i;

  // sign: -1, 1, or 0 when the text doesn't say.
  function parseMoney(text, allowBare = false) {
    const m = MONEY.exec(text) || (allowBare ? BARE.exec(text) : null);
    if (!m) return null;
    const pence = +m[3].replace(/,/g, '') * 100 + (m[4] ? +m[4].replace(/\D/g, '') : 0);
    const s = m[1] || m[2];
    const suffix = (m[5] || '').toUpperCase();
    const sign = s ? (s === '+' ? 1 : -1) : suffix === 'DR' ? -1 : suffix === 'CR' ? 1 : 0;
    return { pence, sign, match: m[0] };
  }

  // The interest rate in some text, or null when there's none or more than one it could be. Borrowing rates don't count.
  function findRate(text, labelledOnly = false) {
    const one = (re) => {
      const all = [...text.matchAll(re)].filter((m) => !/overdraft|borrow|\bEAR\b|\bAPR\b/i.test(text.slice(Math.max(0, m.index - 30), m.index + m[0].length + 8))).map((m) => +m[1]);
      const set = [...new Set(all)];
      return set.length === 1 && set[0] > 0 && set[0] < 30 ? set[0] : null;
    };
    return one(/\binterest rate\b[^%£]{0,40}?(\d{1,2}(?:\.\d{1,3})?)\s*%/gi) ?? (labelledOnly ? null : one(/(\d{1,2}(?:\.\d{1,3})?)\s*%\s*AER\b/gi));
  }

  const clean = (s) => s.replace(/\s+/g, ' ').trim();
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  // Where you log in to each bank.
  const LOGIN = {
    Nationwide: 'https://onlinebanking.nationwide.co.uk/AccessManagement/Login', Santander: 'https://retail.santander.co.uk/olb/app/logon/access/',
    'The Co-operative Bank': 'https://bank.co-operativebank.co.uk/r/Login/EnterUsername', NatWest: 'https://www.onlinebanking.natwest.com/Default.aspx',
    'Bank of Scotland': 'https://online.bankofscotland.co.uk/personal/logon/login.jsp', Revolut: 'https://app.revolut.com/', 'Trading 212': 'https://app.trading212.com/', 'NS&I': 'https://www.nsandi.com/Login',
  };

  // ---- tables ----
  const HEAD = {
    date: /^(transaction |started |completed |posting )?date/i,
    desc: /desc|details|narrative|merchant|payee|reference|^name$/i,
    out: /paid out|money out|debit|withdraw|^out( ?\(£\))?$/i,
    in: /paid in|money in|credit|deposit|^in( ?\(£\))?$/i,
    amount: /^(amount|value)\b/i,
    balance: /balance/i,
  };
  function mapHeads(cells) {
    const map = {};
    cells.forEach((c, i) => {
      const k = c && c.length < 40 && Object.keys(HEAD).find((key) => HEAD[key].test(c) && map[key] == null);
      if (k) map[k] = i;
    });
    return map.date != null && (map.amount != null || map.out != null || map.in != null) ? map : null;
  }
  function rowFromCells(cells, map, now) {
    const at = (k) => (map[k] == null ? '' : cells[map[k]] || '');
    const d = findDate(at('date'), now);
    if (!d) return null;
    const num = (s) => parseMoney(s.replace(/�/g, '£'), true);
    let amount = null, guessed = false;
    const o = num(at('out')), i = num(at('in')), a = num(at('amount'));
    if (o && o.pence) amount = -o.pence;
    else if (i && i.pence) amount = i.pence;
    else if (a && a.pence) { amount = a.sign ? a.sign * a.pence : a.pence; guessed = !a.sign; }
    if (amount == null) return null;
    const b = num(at('balance'));
    return { date: d.date, amount, guessed, desc: clean(at('desc')) || 'No description', balance: b ? (b.sign < 0 ? -b.pence : b.pence) : null };
  }

  // What an account is known by at its bank: its last digits, or its name when a page doesn't show them.
  const keyOf = (bank, x) => `${bank}|${x.last4 || norm(x.name || '') || '?'}`;

  root.BGText = { BANKS, bankFor, iso, today, toMs, addDays, daysBetween, findDate, parseMoney, findRate, clean, norm, LOGIN, mapHeads, rowFromCells, keyOf };
  if (typeof module !== 'undefined') module.exports = root.BGText;
})(globalThis);
