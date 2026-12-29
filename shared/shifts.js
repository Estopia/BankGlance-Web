// Shifts, holiday pay, payments you expect every week, and comparing two jobs.
(function (root) {
  const { today, addDays, daysBetween } = root.BG, P = root.BGPlans, W = root.BGWork;
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), pad = (n) => String(n).padStart(2, '0');
  const monday = (d) => addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7));
  const lastDay = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate(), dayIn = (m, day) => `${m}-${pad(Math.min(day, lastDay(m)))}`;

  // Pence an hour from each 1 April, read on gov.uk on 29 Dec 2026. Add each new year's.
  //   gov.uk/national-minimum-wage-rates
  const MINIMUM = [{ from: '2026-04-01', 21: 1271, 18: 1085, under: 800, app: 800 }, { from: '2027-04-01', 21: 1321, 18: 1127, under: 831, app: 831 }];
  const AGES = { 21: '21 or over', 18: '18 to 20', under: 'Under 18', app: 'Apprentice, under 19 or in the first year' };
  // Holiday, read on gov.uk on 29 Dec 2026: gov.uk/holiday-entitlement-rights
  // 5.6 weeks a year, never more than 28 days by law. With hours that change it builds up at 12.07% of the hours worked in each pay period,
  // to the nearest hour, with half an hour rounded up. A week's holiday pay is the average of up to 52 paid weeks, looking back no more than 104.
  const HOLIDAY = { weeks: 5.6, days: 28, share: 0.1207, average: 52, back: 104 };
  const EVERY = { week: { name: 'Every week', days: 7, freq: 'week' }, '2weeks': { name: 'Every 2 weeks', days: 14, freq: 'two' }, '4weeks': { name: 'Every 4 weeks', days: 28, freq: 'four' }, month: { name: 'Every month', freq: 'month' } };

  // ---- what a shift pays ----
  // Clocks go forward and back at 1am GMT on the last Sundays of March and October, so a night shift can be an hour shorter or longer.
  const turn = (y, m) => { const d = new Date(Date.UTC(y, m - 1, 31, 1)); d.setUTCDate(31 - d.getUTCDay()); return +d; };
  const summer = (ms) => { const y = new Date(ms).getUTCFullYear(); return ms >= turn(y, 3) && ms < turn(y, 10); };
  const moment = (on, time) => { const ms = Date.parse(`${on}T${time}:00Z`); return summer(ms - 36e5) ? ms - 36e5 : ms; };
  const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
  const rateOn = (job, on) => { const l = [...job.rates].sort((a, b) => (a.from < b.from ? -1 : 1)); return l.filter((r) => r.from <= on).at(-1) || l[0]; };
  // Every shift of a job with its paid minutes and pay, oldest first. Unpaid breaks are taken halfway through.
  // When two rates fit the same minute, such as a night that's also overtime, the higher one counts. Overtime starts after so many paid hours, Monday to Sunday.
  function work(job, shifts) {
    const used = {}, night = job.night && [mins(job.night.from), mins(job.night.to)], inNight = (m) => (night[0] <= night[1] ? m >= night[0] && m < night[1] : m >= night[0] || m < night[1]);
    return (shifts || []).filter((s) => s.job === job.id).sort((a, b) => (a.on + a.start < b.on + b.start ? -1 : 1)).map((s) => {
      const r = rateOn(job, s.on), from = moment(s.on, s.start), to = moment(s.end <= s.start ? addDays(s.on, 1) : s.on, s.end), all = Math.max(0, Math.round((to - from) / 6e4)), off = Math.min(s.break || 0, all), paid = all - off, wk = monday(s.on), by = {};
      const extra = (r.night && night) || r.sunday || (r.over && job.overAfter);
      if (!extra) by.hour = paid;
      else {
        const rest = Math.floor(paid / 2);
        for (let m = 0; m < all; m++) {
          if (m >= rest && m < rest + off) continue;
          const at = from + m * 6e4, d = new Date(at + (summer(at) ? 36e5 : 0)), fits = [['hour', r.hour]];
          if (r.night && night && inNight(d.getUTCHours() * 60 + d.getUTCMinutes())) fits.push(['night', r.night]);
          if (r.sunday && d.getUTCDay() === 0) fits.push(['sunday', r.sunday]);
          if (r.over && job.overAfter && (used[wk] || 0) >= job.overAfter * 60) fits.push(['over', r.over]);
          const [kind] = fits.reduce((a, b) => (b[1] > a[1] ? b : a)); by[kind] = (by[kind] || 0) + 1; used[wk] = (used[wk] || 0) + 1;
        }
      }
      return { ...s, mins: paid, away: all, by, rate: r, pay: sum(Object.entries(by), ([k, n]) => Math.round((n * r[k]) / 60)) };
    });
  }
  // What the law says is the least an hour can pay, or nothing for a year that hasn't been added.
  const least = (age, on) => { const y = MINIMUM.filter((m) => m.from <= on).at(-1); return y && on < `${+y.from.slice(0, 4) + 1}-04-01` ? y[age] : null; };
  // Holiday pay that's already inside the hourly rate can't count towards the minimum wage.
  function wageCheck(job, now = today()) {
    const real = (on) => { const h = rateOn(job, on).hour; return job.holiday === 'in' ? Math.floor(h / (1 + HOLIDAY.share) + 1e-9) : h; }, need = least(job.age, now), next = MINIMUM.find((m) => m.from > now);
    return { hour: real(now), need, low: need != null && real(now) < need, next: next && daysBetween(now, next.from) <= 120 && real(next.from) < next[job.age] ? { from: next.from, need: next[job.age] } : null };
  }

  // ---- pay periods ----
  // The one a day falls in, and when it's paid, worked out from one period's last day and its payday.
  function periodOf(job, on) {
    const step = EVERY[job.every].days, late = daysBetween(job.end, job.paid);
    if (step) { const to = addDays(job.end, Math.ceil(daysBetween(job.end, on) / step) * step); return { from: addDays(to, 1 - step), to, pay: addDays(to, late) }; }
    const day = +job.end.slice(8), last = day === lastDay(job.end.slice(0, 7)), end = (m) => (last ? dayIn(m, 31) : dayIn(m, day)), month = (d) => d.slice(0, 7);
    let m = month(on); if (on > end(m)) m = P.shiftMonth(m, 1);
    const gap = (+job.paid.slice(0, 4) - +job.end.slice(0, 4)) * 12 + (+job.paid.slice(5, 7) - +job.end.slice(5, 7)), payDay = +job.paid.slice(8), payLast = payDay === lastDay(month(job.paid)) && payDay > 28;
    return { from: addDays(end(P.shiftMonth(m, -1)), 1), to: end(m), pay: dayIn(P.shiftMonth(m, gap), payLast ? 31 : payDay) };
  }
  // The usual pay for an hour and a week, from up to 52 weeks that were paid. This week isn't over, so it's left out.
  function average(works, on = today()) {
    const stop = monday(on), start = addDays(stop, -7 * HOLIDAY.back), by = {};
    for (const s of works) { const w = monday(s.on); if (w >= start && w < stop && s.pay > 0) { const x = (by[w] ||= { w, pay: 0, mins: 0, shifts: 0 }); x.pay += s.pay; x.mins += s.mins; x.shifts++; } }
    const l = Object.values(by).sort((a, b) => (a.w < b.w ? 1 : -1)).slice(0, HOLIDAY.average), pay = sum(l, (x) => x.pay), m = sum(l, (x) => x.mins);
    return l.length ? { weeks: l.length, week: pay / l.length, hour: (pay * 60) / m, shift: m / sum(l, (x) => x.shifts) } : null;
  }
  // Days off are kept in the unit you typed, and turned into hours at the length of your usual shift.
  const leaveHours = (x, avg) => (x.unit === 'd' ? (x.n * (avg?.shift ?? 480)) / 60 : x.n);
  // Each pay period with what it should pay, before and after tax, and what arrived. Newest first.
  function payPeriods(o, s, job, now = today()) {
    const works = work(job, s.shifts), off = (s.leave || []).filter((x) => x.job === job.id), dates = [...works.map((x) => x.on), ...off.map((x) => x.on)].sort(), here = periodOf(job, now), out = [];
    let at = periodOf(job, [dates.at(-1) || now, now].sort().at(-1)); const first = periodOf(job, dates[0] || now).from;
    for (let i = 0; i < 40 && at.to >= first; i++) { out.push(at); at = periodOf(job, addDays(at.from, -1)); }
    // Payments from whoever it is, each put with the nearest payday.
    const real = P.realTx(o.tx, o.transfers, o.accounts), from = job.payer ? P.payFrom(P.paidBy([job.payer], real, o.names)) : () => false, paid = real.filter((t) => t.amount > 0 && from(t)), near = EVERY[job.every].days ? Math.min(6, Math.floor((EVERY[job.every].days - 1) / 2)) : 8;
    const got = new Map(); for (const t of paid) { const p = out.reduce((a, b) => (Math.abs(daysBetween(b.pay, t.date)) < Math.abs(daysBetween(a.pay, t.date)) ? b : a)); if (Math.abs(daysBetween(p.pay, t.date)) <= near) got.set(p, [...(got.get(p) || []), t]); }
    const acc = paid.reduce((a, t) => (!a || t.date > a.date ? t : a), null)?.acc, read = o.accounts.find((a) => a.id === acc)?.txAt || null, slip = s.payslip && job.payer && s.payslip.payer === job.payer && (s.payslip.freq || 'month') === EVERY[job.every].freq ? s.payslip : null;
    return out.map((p) => {
      const mine = works.filter((x) => x.on >= p.from && x.on <= p.to), days = off.filter((x) => x.on >= p.from && x.on <= p.to), base = sum(mine, (x) => x.pay);
      // Paid as you go, there's nothing more to pay on the day off itself.
      const leave = job.holiday === 'no' ? Math.round(sum(days, (x) => { const avg = average(works, x.on); return avg ? leaveHours(x, avg) * avg.hour : 0; })) : 0, top = job.holiday === 'top' ? Math.round(base * HOLIDAY.share) : 0, gross = base + leave + top;
      const r = slip && gross > 0 ? W.payday({ ...slip, paid: [...W.without(slip, p.pay).paid, { on: p.pay, gross }] }, p.pay) : null, list = got.get(p) || [], came = sum(list, (t) => t.amount);
      const state = list.length ? 'paid' : !gross ? 'none' : p.pay > now ? 'due' : !job.payer ? 'untold' : daysBetween(p.pay, now) <= 3 ? 'waiting' : !read || read < addDays(p.pay, 3) ? 'unread' : 'missing';
      return { ...p, shifts: mine, days, mins: sum(mine, (x) => x.mins), base, leave, top, gross, net: r?.net ?? null, got: list, came, off: list.length && r ? came - r.net : null, state, now: p.to === here.to };
    }).filter((p) => p.now || p.shifts.length || p.days.length);
  }

  // ---- holiday ----
  const leaveYear = (from, now) => { const y = +now.slice(0, 4), at = (n) => dayIn(`${n}-${from.slice(0, 2)}`, +from.slice(3)); const start = at(y) <= now ? at(y) : at(y - 1); return { from: start, to: addDays(at(+start.slice(0, 4) + 1), -1) }; };
  const toHour = (h) => Math.floor(h + 0.5 + 1e-9);
  function holiday(s, job, now = today()) {
    const year = leaveYear(job.leaveFrom || '01-01', now), works = work(job, s.shifts), avg = average(works, now), taken = (s.leave || []).filter((x) => x.job === job.id && x.on >= year.from && x.on <= year.to), rolled = job.holiday !== 'no';
    if (job.hours === 'fixed') {
      const total = Math.min(HOLIDAY.days, HOLIDAY.weeks * job.days), used = sum(taken, (x) => (x.unit === 'd' ? x.n : x.n / ((avg?.shift ?? 480) / 60))), left = total - used;
      return { year, unit: 'd', total, used, left, avg, rolled, taken, worth: avg ? Math.round((Math.max(0, left) * avg.week) / job.days) : null };
    }
    const by = {}; let growing = 0;
    for (const x of works) if (x.on >= year.from && x.on <= now) { const p = periodOf(job, x.on); if (p.to <= now) by[p.to] = (by[p.to] || 0) + x.mins; else growing += x.mins; }
    const total = sum(Object.values(by), (m) => toHour((m / 60) * HOLIDAY.share)), used = sum(taken, (x) => leaveHours(x, avg)), left = total - used;
    return { year, unit: 'h', total, used, left, growing: (growing / 60) * HOLIDAY.share, avg, rolled, taken, worth: avg ? Math.round(Math.max(0, left) * avg.hour) : null };
  }

  // ---- a payment you expect again and again ----
  // One square for each date it's due. It only ever says nothing arrived, never that someone got it wrong.
  function tracker(o, t, now = today()) {
    const step = EVERY[t.every].days, grace = t.every === 'week' ? 3 : 5, half = step ? Math.floor(step / 2) : 14, slots = [], stop = t.until || addDays(now, step || 31);
    for (let i = 0; i < 400; i++) { const due = step ? addDays(t.first, step * i) : dayIn(P.shiftMonth(t.first.slice(0, 7), i), +t.first.slice(8)); if (due > stop) break; slots.push({ due, off: (t.off || []).find((x) => due >= x.from && due <= x.to) || null, got: [] }); }
    const real = P.realTx(o.tx, o.transfers, o.accounts), from = P.payFrom(P.paidBy([t.key], real, o.names, [t.name])), all = real.filter((x) => x.amount > 0 && from(x) && x.date >= addDays(t.first, -half) && x.date <= addDays(stop, half)).sort((a, b) => (a.date < b.date ? -1 : 1)), far = (s, x) => Math.abs(daysBetween(s.due, x.date));
    for (const x of all) { const near = (l) => l.reduce((a, b) => (!a || far(b, x) < far(a, x) ? b : a), null), on = near(slots.filter((s) => !s.off)), any = near(slots); const at = on && far(on, x) <= half ? on : any; if (at) at.got.push(x); }
    // Two together with an empty one before them: the first was only late, if it came before this one was due or it's two of the same.
    for (let i = slots.length - 1; i > 0; i--) if (slots[i].got.length > 1 && !slots[i - 1].got.length && !slots[i - 1].off && slots[i].got[0].date >= slots[i - 1].due && (slots[i].got[0].date < slots[i].due || slots[i].got[0].amount === slots[i].got[1].amount)) slots[i - 1].got.push(slots[i].got.shift());
    const last = all.at(-1), read = last ? o.accounts.find((a) => a.id === last.acc)?.txAt || null : o.accounts.filter((a) => a.kind === 'everyday').map((a) => a.txAt).filter(Boolean).sort().at(-1) || null;
    const list = slots.map((s) => ({ ...s, amount: sum(s.got, (x) => x.amount), state: s.got.length ? (daysBetween(s.due, s.got[0].date) > grace ? 'late' : 'paid') : s.off ? 'off' : s.due > now ? 'next' : daysBetween(s.due, now) <= grace ? 'waiting' : !read || read < addDays(s.due, grace) ? 'unread' : 'missed' }));
    const sizes = list.filter((s) => s.got.length).map((s) => s.amount).sort((a, b) => a - b), usual = t.amount || sizes[sizes.length >> 1] || null, of = (...k) => list.filter((s) => k.includes(s.state));
    return { t, list, usual, total: sum(all, (x) => x.amount), paid: of('paid', 'late').length, late: of('late').length, missed: of('missed'), waiting: of('waiting', 'unread').length, left: of('next').length, toCome: usual == null ? null : usual * of('next', 'waiting').length, next: of('next', 'waiting')[0] || null, others: all.length - of('paid', 'late').length };
  }
  // How often someone pays you, and when they first did, to start a tracker from.
  function trackerFrom(o, key, now = today()) {
    const real = P.realTx(o.tx, o.transfers, o.accounts), from = P.payFrom(P.paidBy([key], real, o.names)), list = real.filter((t) => t.amount > 0 && from(t)).sort((a, b) => (a.date < b.date ? -1 : 1)); if (!list.length) return null;
    const p = P.incomePattern(list, now), every = EVERY[p?.every] ? p.every : 'week', step = EVERY[every].days;
    // Lined up with the latest one, as the first can be out of step.
    const last = list.at(-1).date, recent = list.filter((t) => t.date >= addDays(now, -120))[0]?.date || last, first = step ? addDays(last, -step * Math.round(daysBetween(recent, last) / step)) : recent;
    return { every, first, count: list.length };
  }

  // ---- two jobs side by side ----
  // Each as if it were your only job. Holiday is paid but not travelled to, so travel and hours are counted for the other 46.4 weeks.
  function compareJobs(jobs, slip = {}, year = P.taxYear(today())) {
    const weeks = 52 - HOLIDAY.weeks;
    return jobs.map((j) => {
      const yearly = j.kind === 'hour' ? Math.round((j.pay * j.hours * 52)) : j.pay, r = yearly > 0 ? W.payslip({ salary: yearly, code: slip.code || '1257L', freq: 'month', pension: j.pension ? { percent: j.pension, how: 'net' } : null, loans: slip.loans || [], letter: slip.letter || 'A' }, year) : null; if (!r || !(j.hours > 0)) return null;
      const travel = Math.round(j.cost * j.days * weeks), away = (j.hours + ((j.break + j.travel) * j.days) / 60) * weeks, keep = r.net * 12 - travel;
      return { ...j, yearly, hourly: yearly / (j.hours * 52), month: { gross: r.gross, off: r.tax + r.ni + r.loan + r.post, pension: r.pension, net: r.net, travel: Math.round(travel / 12), keep: Math.round(keep / 12) }, keep, away: away / weeks, hour: keep / away };
    });
  }

  root.BGShift = { MINIMUM, AGES, HOLIDAY, EVERY, work, rateOn, least, wageCheck, periodOf, average, payPeriods, holiday, tracker, trackerFrom, compareJobs };
  if (typeof module !== 'undefined') module.exports = root.BGShift;
})(globalThis);
