// What the setup guide switches on. A new screen or tab that isn't named here only comes with Everything.
export const WANTS = {
  budget: { name: 'Spend less', about: 'Budgets, a weekly limit and where it all goes', core: ['week', 'shops'], more: ['spend/cut', 'spend/list', 'costs/car', 'checks/mine', 'week/diary', 'flow', 'months/checkin', 'months/charts', 'week/race', 'shops/prices', 'receipts'] },
  save: { name: 'Save more', about: 'Goals, regular savers, interest and what it could grow to', core: ['savings', 'interest', 'costs'], more: ['savings/planner', 'savings/cushion', 'future', 'interest/rates', 'savings/offers', 'savings/challenges', 'savings/home', 'wishes'] },
  debt: { name: 'Pay off what I owe', about: 'Klarna, loans, and the day you will be clear', core: ['debts', 'forecast'], more: ['debts/student', 'costs', 'plan/calendar'] },
  work: { name: 'Track my own work', about: 'Invoices, mileage and what to put aside for tax', core: ['invoices', 'invoices/make', 'invoices/tax'], more: ['checks/chase', 'invoices/travel', 'income/payslip', 'income/shifts', 'receipts'] },
  shifts: { name: 'Track pay from a job', about: 'Shifts, holiday, payslips and money due each week', core: ['income/shifts', 'income/payslip'], more: ['income/tracker', 'income/jobs'] },
  split: { name: 'Share costs', about: 'Who owes who, and splitting trips and bills', core: ['people', 'people/groups'], more: ['checks/chase', 'tags', 'tags/trips'] },
  fun: { name: 'Have some fun', about: 'A money pet, a town, bingo and boss battles', core: ['fun'], more: ['fun/games', 'fun/album', 'fun/capsule', 'year', 'savings/challenges', 'wishes', 'week/race', 'everything/time'] },
};
const BASE = ['home', 'home/notes', 'plan', 'income', 'transactions', 'everything', 'savings', 'months'], MIDDLE = ['plan/calendar', 'forecast', 'week', 'costs', 'costs/gifts', 'cash', 'cash/cards', 'costs/things', 'interest', 'shops', 'forecast/plans', 'transactions/tidy', 'checks', 'checks/chase', 'checks/contracts', 'checks/missing', 'checks/history', 'checks/mine', 'checks/dates', 'spend/list', 'costs/car', 'tags/trips', 'plan/meters', 'income/payslip'];
export const LEVELS = { simple: { name: 'Simple', about: 'Just the basics, and what you picked' }, middle: { name: 'Middle', about: 'The basics, checks and more of what you picked' }, all: { name: 'Everything', about: 'Every page and tab' } };
// The switches for a level and what you want, as `{ id: true }` for each one that's off.
export function offFor(level, wants, pages) {
  if (level === 'all') return {};
  const on = new Set([...BASE, ...(level === 'middle' ? MIDDLE : []), ...wants.flatMap((w) => [...WANTS[w].core, ...(level === 'middle' ? WANTS[w].more : [])])]);
  for (const id of [...on]) if (id.includes('/')) on.add(id.split('/')[0]);
  return Object.fromEntries(pages.filter((m) => !m.fixed && !on.has(m.id)).map((m) => [m.id, true]));
}
const CARDS = { budget: ['limit', 'spent'], save: ['goals', 'milestones'], debt: ['fortnight'], work: [], shifts: [], split: ['owed'], fun: ['pet', 'boss'] };
export const homeFor = (start, wants) => [...new Set([...start.map((c) => c.id), ...wants.flatMap((w) => CARDS[w])])].map((id) => start.find((c) => c.id === id) || { id });
