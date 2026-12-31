const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['text', 'core', 'plans', 'fun', 'watch', 'more', 'extra', 'play', 'days', 'earn', 'keep', 'work', 'why']) require(`../../shared/${f}.js`);
const B = require('../../shared/core.js'), P = require('../../shared/plans.js'), { ops, empty } = require('../../shared/ops.js'), S = require('../../shared/shifts.js'), now = '2026-12-29';
const acc = (id, kind = 'everyday', more = {}) => ({ id, name: id, bank: 'Santander', kind, balance: 10000, balanceAt: now, txAt: now, ...more });
const make = (rows = []) => { const s = empty(); s.accounts.c = acc('c'); s.tx = rows.map(([date, amount, desc], i) => ({ id: 't' + i, acc: 'c', date, amount, desc })); return s; };
const I = (s) => { const accounts = Object.values(s.accounts), tx = B.settle(s); return { ...s, accounts, tx, transfers: B.markTransfers(tx, accounts), bills: P.billsOf(s) }; };
const JOB = { name: 'Cafe', payer: null, age: '21', every: 'week', end: '2026-12-06', paid: '2026-12-11', hours: 'vary', holiday: 'no', leaveFrom: '04-01', rate: { from: '2026-01-01', hour: 1300 } };
const job = (s, more = {}) => { const { id } = ops.saveJob(s, { ...JOB, ...more }); return s.jobs.find((j) => j.id === id); };
const shift = (s, j, on, start, end, brk = 0) => ops.saveShift(s, { job: j.id, on, start, end, break: brk });

test('shifts: breaks, midnight and the clocks changing', () => {
  const s = make(), j = job(s); shift(s, j, '2026-12-01', '09:00', '17:00', 30); shift(s, j, '2026-12-02', '22:00', '06:00'); shift(s, j, '2026-03-28', '22:00', '06:00'); shift(s, j, '2026-10-24', '22:00', '06:00');
  const w = Object.fromEntries(S.work(j, s.shifts).map((x) => [x.on, x])); assert.deepEqual([w['2026-12-01'].mins, w['2026-12-01'].pay], [450, 9750]); assert.equal(w['2026-12-02'].mins, 480);
  assert.equal(w['2026-03-28'].mins, 420, 'an hour is lost in March'); assert.equal(w['2026-10-24'].mins, 540, 'and gained in October');
  assert.throws(() => shift(s, j, '2026-12-01', '09:00', '12:00'), /already there/); assert.throws(() => shift(s, j, '2026-12-05', '09:00', '09:30', 30), /longer than/); assert.throws(() => shift(s, j, '2026-12-05', '09:00', '09:00'), /Check/);
});
test('shifts: a new rate only counts from its day', () => {
  const s = make(), j = job(s, { every: 'month', end: '2026-11-30', paid: '2026-12-10' }); shift(s, j, '2026-12-01', '10:00', '12:00'); shift(s, j, '2026-12-20', '10:00', '12:00');
  ops.saveJob(s, { ...JOB, every: 'month', end: '2026-11-30', paid: '2026-12-10', id: j.id, rate: { from: '2026-12-15', hour: 1400 } }); assert.deepEqual(S.work(s.jobs[0], s.shifts).map((x) => x.pay), [2600, 2800]);
  const p = S.payPeriods(I(s), s, s.jobs[0], now)[0]; assert.deepEqual([p.from, p.to, p.pay, p.gross], ['2026-12-01', '2026-12-31', '2027-01-10', 5400]);
  ops.removeRate(s, { id: j.id, from: '2026-12-15' }); assert.throws(() => ops.removeRate(s, { id: j.id, from: '2026-01-01' }), /at least one/);
});
test('shifts: night, Sunday and overtime, with the higher one counting', () => {
  const s = make(), j = job(s, { night: { from: '22:00', to: '06:00' }, overAfter: 10, rate: { from: '2026-01-01', hour: 1000, night: 1200, sunday: 1500, over: 1400 } });
  shift(s, j, '2026-12-05', '20:00', '02:00'); shift(s, j, '2026-12-08', '09:00', '17:00'); shift(s, j, '2026-12-09', '09:00', '13:00');
  const w = S.work(j, s.shifts); assert.deepEqual(w[0].by, { hour: 120, night: 120, sunday: 120 }); assert.equal(w[0].pay, 2000 + 2400 + 3000); assert.deepEqual(w[2].by, { hour: 120, over: 120 }, 'ten hours are reached halfway through');
});
test('shifts: pay periods and the payday for each', () => {
  const j = { every: 'week', end: '2026-12-06', paid: '2026-12-11' }; assert.deepEqual(S.periodOf(j, '2026-12-07'), { from: '2026-12-07', to: '2026-12-13', pay: '2026-12-18' }); assert.deepEqual(S.periodOf(j, '2026-11-29'), { from: '2026-11-23', to: '2026-11-29', pay: '2026-12-04' }); assert.equal(S.periodOf(j, '2026-12-06').to, '2026-12-06');
  assert.deepEqual(S.periodOf({ every: 'month', end: '2026-11-30', paid: '2026-12-25' }, '2027-02-10'), { from: '2027-02-01', to: '2027-02-28', pay: '2027-03-25' });
  assert.deepEqual(S.periodOf({ every: 'month', end: '2026-11-15', paid: '2026-11-30' }, '2026-12-20'), { from: '2026-12-16', to: '2027-01-15', pay: '2027-01-31' });
});
test('shifts: what arrived is put with its payday, and says when it cannot tell', () => {
  const s = make([['2026-12-11', 10400, 'ACORN CAFE LTD'], ['2026-12-18', 5000, 'ACORN CAFE LTD'], ['2026-12-19', 5400, 'ACORN CAFE LTD'], ['2026-12-12', 700, 'ACORN CAFE REFUND']]), j = job(s, { payer: P.payer('ACORN CAFE LTD') });
  for (const d of ['2026-12-02', '2026-12-09', '2026-12-16', '2026-12-28']) shift(s, j, d, '09:00', '17:00');
  let l = S.payPeriods(I(s), s, j, now); assert.deepEqual(l.map((p) => [p.to, p.came, p.state]), [['2027-01-03', 0, 'due'], ['2026-12-20', 0, 'missing'], ['2026-12-13', 10400, 'paid'], ['2026-12-06', 10400, 'paid']]);
  assert.equal(l[2].net, null, 'no take-home without a payslip'); s.accounts.c.txAt = '2026-12-24'; l = S.payPeriods(I(s), s, j, now); assert.equal(l[1].state, 'unread');
  ops.setPayslip(s, { salary: 540800, code: '1257L', freq: 'week', payer: P.payer('ACORN CAFE LTD') }); l = S.payPeriods(I(s), s, j, now); assert.deepEqual([l[2].net, l[2].off], [10400, 0]);
});
test('holiday: gov.uk’s own example, and only from finished pay periods', () => {
  const s = make(), j = job(s); for (const d of ['07', '08', '09']) shift(s, j, `2026-12-${d}`, '08:00', '18:00'); let h = S.holiday(s, j, now); assert.equal(h.total, 4, '30 hours is 3.621, which rounds to 4'); assert.equal(h.unit, 'h');
  shift(s, j, '2026-12-28', '08:00', '18:00'); h = S.holiday(s, j, now); assert.equal(h.total, 4); assert.ok(Math.abs(h.growing - 1.207) < 1e-9);
  ops.saveLeave(s, { job: j.id, on: '2026-12-15', n: 2, unit: 'h' }); h = S.holiday(s, j, now); assert.deepEqual([h.used, h.left, h.worth], [2, 2, 2600]); assert.equal(S.payPeriods(I(s), s, j, now).find((p) => p.to === '2026-12-20').leave, 2600);
});
test('holiday: the average skips unpaid weeks, stops at 52 and looks back 104', () => {
  const s = make(), j = job(s); const w = (k, h) => shift(s, j, B.addDays('2026-12-21', -7 * k), '08:00', `${String(8 + h).padStart(2, '0')}:00`);
  w(0, 4); w(2, 8); let a = S.average(S.work(j, s.shifts), now); assert.deepEqual([a.weeks, a.week], [2, 7800]); w(103, 4); w(104, 10); a = S.average(S.work(j, s.shifts), now); assert.equal(a.weeks, 3);
  for (let k = 3; k < 60; k++) w(k, 4); a = S.average(S.work(j, s.shifts), now); assert.equal(a.weeks, 52);
});
test('holiday: fixed days are 5.6 weeks up to 28, and holiday paid as you go is not counted twice', () => {
  const s = make(), five = job(s, { hours: 'fixed', days: 5 }), six = job(s, { hours: 'fixed', days: 6 }), three = job(s, { hours: 'fixed', days: 3 }); assert.deepEqual([five, six, three].map((j) => Math.round(S.holiday(s, j, now).total * 10) / 10), [28, 28, 16.8]);
  const top = job(s, { holiday: 'top', every: 'week' }), inn = job(s, { holiday: 'in' }); for (const j of [top, inn]) { shift(s, j, '2026-12-08', '10:00', '20:00'); ops.saveLeave(s, { job: j.id, on: '2026-12-09', n: 2, unit: 'h' }); }
  const p = (j) => S.payPeriods(I(s), s, j, now).find((x) => x.to === '2026-12-13'); assert.deepEqual([p(top).gross, p(top).leave], [14569, 0]); assert.equal(p(inn).gross, 13000);
});
test('minimum wage: by age and year, without holiday pay that is inside the rate', () => {
  const j = (hour, more = {}) => ({ age: '21', holiday: 'no', rates: [{ from: '2026-01-01', hour }], ...more }); assert.equal(S.wageCheck(j(1270), now).low, true); assert.equal(S.wageCheck(j(1271), now).low, false); assert.equal(S.wageCheck(j(1271, { holiday: 'in' }), now).low, true); assert.equal(S.wageCheck(j(1000, { age: 'app' }), now).low, false);
  assert.deepEqual(S.wageCheck(j(1271), now).next, { from: '2027-04-01', need: 1321 }); assert.equal(S.wageCheck(j(1271), '2026-10-01').next, null, 'not months early'); assert.equal(S.least('21', '2028-05-01'), null, 'a year not added yet says nothing');
});
test('tracker: late, missed, off and not read are told apart, and the total is everything that came', () => {
  const s = make([['2026-11-02', 3000, 'ACORN COUNCIL'], ['2026-11-14', 3000, 'ACORN COUNCIL'], ['2026-11-16', 3000, 'ACORN COUNCIL'], ['2026-12-07', 3000, 'ACORN COUNCIL'], ['2026-12-08', 500, 'ACORN COUNCIL']]);
  const { id } = ops.saveTracker(s, { name: 'Council', key: P.payer('ACORN COUNCIL'), every: 'week', first: '2026-11-02', until: '2027-01-11' }); ops.trackerOff(s, { id, from: '2026-12-21', to: '2027-01-03', name: 'Christmas' });
  let r = S.tracker(I(s), s.trackers[0], now); assert.deepEqual(r.list.map((x) => x.state), ['paid', 'late', 'paid', 'missed', 'missed', 'paid', 'missed', 'off', 'off', 'next', 'next']); assert.equal(r.total, 12500); assert.equal(r.usual, 3000); assert.equal(r.toCome, 6000);
  s.accounts.c.txAt = '2026-12-10'; r = S.tracker(I(s), s.trackers[0], now); assert.equal(r.list[6].state, 'unread'); ops.trackerOn(s, { id, from: '2026-12-21', to: '2027-01-03' }); assert.equal(S.tracker(I(s), s.trackers[0], now).list[7].state, 'unread');
  assert.deepEqual(S.trackerFrom(I(s), P.payer('ACORN COUNCIL'), now).every.length > 0, true); assert.throws(() => ops.saveTracker(s, { name: 'x', key: 'x', every: 'week', first: '2027-01-01', until: '2026-01-01' }), /Check/);
  const m = make([['2026-10-31', 100, 'ACORN COUNCIL'], ['2026-11-30', 100, 'ACORN COUNCIL']]); ops.saveTracker(m, { name: 'a', key: 'acorn council', every: 'month', first: '2026-10-31', until: '2027-02-28' }); assert.deepEqual(S.tracker(I(m), m.trackers[0], now).list.map((x) => x.due), ['2026-10-31', '2026-11-30', '2026-12-31', '2027-01-31', '2027-02-28']);
});
test('two jobs: travel, breaks and pension change what an hour is really worth', () => {
  const base = { name: 'A', kind: 'hour', pay: 1300, hours: 20, days: 4, break: 0, cost: 0, travel: 0, pension: 0 }, [a, b] = S.compareJobs([base, { ...base, name: 'B', pay: 1400, cost: 600, travel: 60 }], { code: '1257L' }, 2026);
  assert.equal(a.yearly, 1352000); assert.ok(a.hour > b.hour, 'the higher rate can be worth less'); assert.equal(a.month.travel, 0); assert.equal(b.month.travel, Math.round((600 * 4 * 46.4) / 12)); assert.equal(a.away, 20); assert.equal(b.away, 24);
  assert.equal(S.compareJobs([base], { code: '1257L' }, 2040)[0], null); assert.ok(S.compareJobs([{ ...base, kind: 'year', pay: 1352000 }], {}, 2026)[0].keep === a.keep);
});
test('jobs, shifts and trackers survive a backup, and broken ones are dropped', () => {
  const s = make(), j = job(s); shift(s, j, '2026-12-21', '09:00', '17:00', 30); ops.saveLeave(s, { job: j.id, on: '2026-12-22', n: 1, unit: 'd' }); ops.saveTracker(s, { name: 'C', key: 'c', every: 'week', first: '2026-12-01' });
  ops.setCompare(s, { jobs: ['A', 'B'].map((name) => ({ name, kind: 'hour', pay: 1300, hours: 20, days: 4, break: 0, cost: 0, travel: 0, pension: 0 })) }); assert.equal(ops.repeatWeek(s, { week: '2026-12-28' }).added, 1); assert.throws(() => ops.repeatWeek(s, { week: '2026-12-28' }), /Nothing to copy/);
  const data = JSON.parse(JSON.stringify(s)), r = empty(); ops.restore(r, { data }); for (const k of ['jobs', 'shifts', 'leave', 'trackers', 'compare']) assert.deepEqual(r[k], s[k], k);
  data.shifts.push({ id: 'bad', job: 'gone', on: '2026-12-01', start: '09:00', end: '10:00' }); data.jobs.push({ id: 'x', name: 'no rates' }); data.trackers.push({ id: 'y' }); data.compare = [{}]; ops.restore(r, { data }); assert.equal(r.shifts.length, 2); assert.equal(r.jobs.length, 1); assert.equal(r.trackers.length, 1); assert.equal(r.compare, undefined);
  ops.removeJob(s, { id: j.id }); assert.deepEqual([s.jobs, s.shifts, s.leave], [[], [], []]);
});
