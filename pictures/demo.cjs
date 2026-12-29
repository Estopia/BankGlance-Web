// A made-up person's year of money, for the landing page's and the Chrome Web Store's pictures. Everything here is invented.
// `make` runs inside the extension's own page, so it's turned into text and must not use anything outside itself.
exports.make = async () => {
  const s = { ...BGOps.empty(), started: true }, o = BGOps.ops, T = BG.today(), add = BG.addDays; let n = 0, r = 7;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, pick = (l) => l[Math.floor(rnd() * l.length)], day = (k, d) => `${BGPlans.shiftMonth(T.slice(0, 7), -k)}-${String(d).padStart(2, '0')}`;
  const acc = (name, bank, kind, balance) => o.addAccount(s, { name, bank, kind, balance }).id;
  const cur = acc('Everyday', 'Elm Bank', 'everyday', 118462), bills = acc('Bills', 'Harbour', 'everyday', 96240), card = acc('Spending', 'Kite', 'everyday', 8675);
  const reg = acc('Regular Saver', 'Elm Bank', 'regular', 160000), reg2 = acc('Digital Saver', 'Northside', 'regular', 105000), pot = acc('Rainy day', 'Tern Savings', 'savings', 325000);
  acc('Stocks and Shares ISA', 'Larch Invest', 'investments', 214380); acc('Premium Bonds', 'Premium Bonds', 'bonds', 50000);
  const tx = (a, date, amount, desc) => { if (date <= T) s.tx.push({ id: `d${n++}`, acc: a, date, amount, desc }); };
  const pair = (from, to, date, amount, desc) => { tx(from, date, -amount, desc); tx(to, date, amount, desc); };
  for (let k = 12; k >= 0; k--) {
    tx(cur, day(k, 28), 198500 + (k < 5 ? 6500 : 0), 'HARBOUR DESIGN');
    tx(bills, day(k, 1), -65000, 'RENT'); tx(bills, day(k, 3), k > 4 ? -8200 : -9150, 'NORTHLIGHT ENERGY'); tx(bills, day(k, 5), -2900, 'QUICKLINE BROADBAND');
    tx(cur, day(k, 7), k > 2 ? -1099 : -1299, 'TUNEBOX MUSIC'); tx(cur, day(k, 12), -899, 'FILMHOUSE PLUS'); tx(cur, day(k, 15), -2450, 'ROCKFACE CLIMBING GYM');
    pair(cur, bills, day(k, 28), 78000, 'TO BILLS'); if (k < 8) pair(cur, reg, day(k, 2), 20000, 'REGULAR SAVER'); if (k < 7) pair(cur, reg2, day(k, 2), 15000, 'DIGITAL SAVER');
    pair(cur, card, day(k, 4), 7000, 'TOP UP');
  }
  for (let d = 365; d >= 0; d--) {
    const on = add(T, -d);
    if (d % 6 === 1) tx(cur, on, -Math.round(2100 + rnd() * 2900), pick(['MARLOW FOODS', 'MARLOW FOODS', 'GREEN BASKET']));
    if (rnd() < 0.24) tx(card, on, -Math.round(280 + rnd() * 900), pick(['PEBBLE COFFEE', 'PEBBLE COFFEE', 'THE CORNER BAKERY', 'NOODLE STOP']));
    if (rnd() < 0.09) tx(cur, on, -Math.round(300 + rnd() * 1600), pick(['CITYLINK BUS', 'COASTWAY TRAINS']));
    if (rnd() < 0.035) tx(cur, on, -Math.round(1800 + rnd() * 4200), pick(['FOLD CLOTHING', 'PAGE TURNER BOOKS', 'HOME AND HEARTH']));
    if (rnd() < 0.03) tx(card, on, -Math.round(900 + rnd() * 1800), pick(['ODDFELLOWS CINEMA', 'PINBALL ARCADE']));
  }
  const set = { Groceries: ['MARLOW FOODS', 'GREEN BASKET'], 'Eating out': ['PEBBLE COFFEE', 'THE CORNER BAKERY', 'NOODLE STOP'], Transport: ['CITYLINK BUS', 'COASTWAY TRAINS'], Shopping: ['FOLD CLOTHING', 'PAGE TURNER BOOKS', 'HOME AND HEARTH'], Fun: ['ODDFELLOWS CINEMA', 'PINBALL ARCADE', 'ROCKFACE CLIMBING GYM'], Bills: ['RENT', 'NORTHLIGHT ENERGY', 'QUICKLINE BROADBAND'], Subscriptions: ['TUNEBOX MUSIC', 'FILMHOUSE PLUS'] };
  s.rules = Object.entries(set).flatMap(([cat, l]) => l.map((text) => ({ id: `r${n++}`, cat, text: text.toLowerCase() })));
  s.settings = { payday: 28, weekendsEarly: true, buffer: 5000, setUp: true };
  o.acceptIncome(s, { key: 'harbour design', name: 'Harbour Design', acc: cur });
  for (const [name, amount, d, text] of [['Rent', 65000, 1, 'RENT'], ['Energy', 9150, 3, 'NORTHLIGHT ENERGY'], ['Broadband', 2900, 5, 'QUICKLINE BROADBAND'], ['Music', 1299, 7, 'TUNEBOX MUSIC'], ['Films', 899, 12, 'FILMHOUSE PLUS'], ['Climbing', 2450, 15, 'ROCKFACE CLIMBING GYM']]) o.addBill(s, { name, amount, day: d, key: BG.merchant(text) });
  for (const [cat, amount] of [['Groceries', 22000], ['Eating out', 6000], ['Shopping', 8000], ['Fun', 7000]]) o.setBudget(s, { cat, amount });
  o.saveGoal(s, { name: 'Lisbon in June', target: 180000, by: add(T, 170), accs: [reg2] }); o.setPet(s, { name: 'Biscuit', kind: 'cat' });
  // What everything was worth each week, worked back from now.
  for (let d = 364; d >= 0; d -= 7) { const on = add(T, -d); s.snapshots[on] = Object.fromEntries(Object.values(s.accounts).map((a) => [a.id, Math.max(0, a.balance - s.tx.filter((t) => t.acc === a.id && t.date > on).reduce((x, t) => x + t.amount, 0))])); }
  await chrome.storage.local.set({ state: s, site: true });
};
