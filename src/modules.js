// Every screen is a module. To add one, write it in screens/ and give it a line here: the menu, its address and its switch in Settings all come from this list.
// `fixed` ones can't be switched off. `tabs` are more pages of the same screen, shown along its top instead of in the menu.
import Home from './screens/Home.svelte';
import Spend from './screens/Spend.svelte';
import Plan from './screens/Plan.svelte';
import Income from './screens/Income.svelte';
import Invoices from './screens/Invoices.svelte';
import Forecast from './screens/Forecast.svelte';
import Transactions from './screens/Transactions.svelte';
import Cash from './screens/Cash.svelte';
import Flow from './screens/Flow.svelte';
import Future from './screens/Future.svelte';
import Wishes from './screens/Wishes.svelte';
import Debts from './screens/Debts.svelte';
import Costs from './screens/Costs.svelte';
import Everything from './screens/Everything.svelte';
import Savings from './screens/Savings.svelte';
import Interest from './screens/Interest.svelte';
import Week from './screens/Week.svelte';
import Months from './screens/Months.svelte';
import Year from './screens/Year.svelte';
import Shops from './screens/Shops.svelte';
import Tags from './screens/Tags.svelte';
import Receipts from './screens/Receipts.svelte';
import Checks from './screens/Checks.svelte';
import People from './screens/People.svelte';
import Fun from './screens/Fun.svelte';
import Categories from './screens/Categories.svelte';
import Setup from './screens/Setup.svelte';
import Groups from './screens/Groups.svelte';
import Tax from './screens/Tax.svelte';
import Rates from './screens/Rates.svelte';
import Offers from './screens/Offers.svelte';
import Make from './screens/Make.svelte';
import Payslip from './screens/Payslip.svelte';
import Travel from './screens/Travel.svelte';
import Meters from './screens/Meters.svelte';
import CheckIn from './screens/CheckIn.svelte';
import SaveUps from './screens/SaveUps.svelte';
import Gifts from './screens/Gifts.svelte';
import Charts from './screens/Charts.svelte';
import Month from './screens/Month.svelte';
import Missing from './screens/Missing.svelte';
import History from './screens/History.svelte';
import Shifts from './screens/Shifts.svelte';
import Tracker from './screens/Tracker.svelte';
import Jobs from './screens/Jobs.svelte';
import WhatIfs from './screens/WhatIfs.svelte';
import FirstHome from './screens/FirstHome.svelte';
import Contracts from './screens/Contracts.svelte';
import Tidy from './screens/Tidy.svelte';
import Diary from './screens/Diary.svelte';
import Games from './screens/Games.svelte';
import Cushion from './screens/Cushion.svelte';
import CutBack from './screens/CutBack.svelte';
import TrueCost from './screens/TrueCost.svelte';
import Cards from './screens/Cards.svelte';
import Chase from './screens/Chase.svelte';
import Dearer from './screens/Dearer.svelte';
import Race from './screens/Race.svelte';
import TimeMachine from './screens/TimeMachine.svelte';
import Help from './screens/Help.svelte';
import Notes from './screens/Notes.svelte';
import Planner from './screens/Planner.svelte';
import Student from './screens/Student.svelte';
import Mine from './screens/Mine.svelte';
import Album from './screens/Album.svelte';
import Capsule from './screens/Capsule.svelte';
import Shopping from './screens/Shopping.svelte';
import Trips from './screens/Trips.svelte';
import Car from './screens/Car.svelte';
import Dates from './screens/Dates.svelte';

// Menu icons are from Lucide.
export const GROUPS = [
  { name: 'Day to day', modules: [
    { id: 'home', name: 'Home', Screen: Home, about: 'The cards you pick, in your order', icon: 'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', tabs: [
      { id: 'home/notes', name: 'Notes', Screen: Notes, about: 'Every note you have stuck to something' }] },
    { id: 'spend', name: 'Spend', Screen: Spend, about: "What's safe to spend until payday", fixed: true, icon: 'M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4', tabs: [
      { id: 'spend/cut', name: 'Cut back', Screen: CutBack, about: 'What spending less would leave you with' },
      { id: 'spend/list', name: 'Shopping list', Screen: Shopping, about: 'What a shop should come to, against your food budget' }] },
    { id: 'plan', name: 'Plan', Screen: Plan, about: 'Payday checklist, bills and money to move', icon: 'm3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8', tabs: [
      { id: 'plan/calendar', name: 'Calendar', Screen: Month, about: 'What is due on each day, for six months' },
      { id: 'plan/meters', name: 'Meters', Screen: Meters, about: 'Gas and electricity readings, and what they cost' }] },
    { id: 'income', name: 'Income', Screen: Income, about: 'Who pays you, how much and when', icon: 'M12 17V3m-6 8 6 6 6-6M19 21H5', tabs: [
      { id: 'income/payslip', name: 'Payslip', Screen: Payslip, about: 'What you should take home, against what arrived' },
      { id: 'income/shifts', name: 'Shifts', Screen: Shifts, about: 'Your hours, what they should pay, and holiday' },
      { id: 'income/tracker', name: 'Tracker', Screen: Tracker, about: 'A payment ticked off each week, with any missed' },
      { id: 'income/jobs', name: 'Compare jobs', Screen: Jobs, about: 'Two jobs, and what each really leaves you with' }] },
    { id: 'invoices', name: 'Invoices', Screen: Invoices, about: "What you've billed, and what's been paid", icon: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8l6 6v12a2 2 0 0 1-2 2zM14 2v6h6M8 13h8M8 17h5', tabs: [
      { id: 'invoices/make', name: 'Make one', Screen: Make, about: 'Write an invoice and save it as a PDF' },
      { id: 'invoices/travel', name: 'Travel', Screen: Travel, about: 'Miles for work, and what they are worth' },
      { id: 'invoices/tax', name: 'Tax', Screen: Tax, about: 'What to put aside from your own work' }] },
    { id: 'forecast', name: 'Forecast', Screen: Forecast, about: 'Your balance over the next three months', icon: 'M22 17l-8.5-8.5-5 5L2 7M16 17h6v-6', tabs: [
      { id: 'forecast/plans', name: 'What-ifs', Screen: WhatIfs, about: 'Moving out, a car or losing a job, tried out over a year' }] },
    { id: 'transactions', name: 'Transactions', Screen: Transactions, about: 'Every payment, with search, notes and splits', icon: 'M3 5h.01M3 12h.01M3 19h.01M8 5h13M8 12h13M8 19h13', tabs: [
      { id: 'transactions/tidy', name: 'Tidy up', Screen: Tidy, about: 'Check the categories that were only guessed' }] },
    { id: 'cash', name: 'Cash', Screen: Cash, about: 'Your wallet, and what the cash went on', icon: 'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M6 12h.01M18 12h.01', tabs: [
      { id: 'cash/cards', name: 'Gift cards', Screen: Cards, about: 'Gift cards and points, and when they run out' }] },
  ] },
  { name: 'Your money', modules: [
    { id: 'everything', name: 'Everything', Screen: Everything, about: 'All your accounts and your total over time', icon: 'M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83zM2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17', tabs: [
      { id: 'everything/time', name: 'Time machine', Screen: TimeMachine, about: 'What you had on any day, and what was due next' }] },
    { id: 'savings', name: 'Savings', Screen: Savings, about: 'Regular savers, goals, pots and end dates', icon: 'M11 17h3v2a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3a3.16 3.16 0 0 0 2-2h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1a5 5 0 0 0-2-4V3a4 4 0 0 0-3.2 1.6l-.3.4H11a6 6 0 0 0-6 6v1a5 5 0 0 0 2 4v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1zm5-7h.01M2 8v1a2 2 0 0 0 2 2h1', tabs: [
      { id: 'savings/planner', name: 'Planner', Screen: Planner, about: 'Regular savers month by month, and trying another' },
      { id: 'savings/cushion', name: 'Cushion', Screen: Cushion, about: 'How long your money lasts with nothing coming in' },
      { id: 'savings/challenges', name: 'Challenges', Screen: SaveUps, about: 'The 1p and 52 week challenges, and one to colour in' },
      { id: 'savings/offers', name: 'Switch offers', Screen: Offers, about: 'Bank switch bonuses and their deadlines' },
      { id: 'savings/home', name: 'First home', Screen: FirstHome, about: 'A deposit, the other costs, and a Lifetime ISA' }] },
    { id: 'interest', name: 'Interest', Screen: Interest, about: 'What your money has earned', icon: 'M19 5 5 19M9 6.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M20 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0', tabs: [
      { id: 'interest/rates', name: 'Rates', Screen: Rates, about: 'Rate changes, and the best place for spare cash' }] },
    { id: 'future', name: 'Future', Screen: Future, about: 'What your savings could grow to, and milestones', icon: 'M3 21h18M5 17c5 0 5-10 10-10h5M16 3l4 4-4 4' },
    { id: 'debts', name: 'You owe', Screen: Debts, about: 'Klarna, loans and when you will be clear', icon: 'M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 10h20M6 15h4', tabs: [
      { id: 'debts/student', name: 'Student loan', Screen: Student, about: 'What you will repay, and when it is written off' }] },
    { id: 'costs', name: 'Big costs', Screen: Costs, about: 'Birthdays, Christmas and trips, and what to put aside', icon: 'M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z', tabs: [
      { id: 'costs/gifts', name: 'Gifts', Screen: Gifts, about: 'Who you are buying for, and what is bought' },
      { id: 'costs/things', name: 'True cost', Screen: TrueCost, about: 'What something costs once it is all added up' },
      { id: 'costs/car', name: 'Car or bike', Screen: Car, about: 'Fuel, MPG, and what each mile costs' }] },
    { id: 'wishes', name: 'Wish list', Screen: Wishes, about: 'What you want, and when you could buy it', icon: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z' },
  ] },
  { name: 'Looking back', modules: [
    { id: 'week', name: 'This week', Screen: Week, about: 'Each week against your usual', icon: 'M8 2v4m8-4v4M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M3 10h18M9 16l2 2 4-4', tabs: [
      { id: 'week/race', name: 'Race', Screen: Race, about: 'This month against an earlier you' },
      { id: 'week/diary', name: 'Diary', Screen: Diary, about: 'A line for each day, with room for your own' }] },
    { id: 'months', name: 'Months', Screen: Months, about: 'Money in and out, and subscriptions', icon: 'M8 2v4m8-4v4M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01', tabs: [
      { id: 'months/checkin', name: 'Check-in', Screen: CheckIn, about: 'Six short steps, once a month' },
      { id: 'months/charts', name: 'Your charts', Screen: Charts, about: 'Charts you make yourself' }] },
    { id: 'flow', name: 'Money map', Screen: Flow, about: 'Where it came from and where it went', icon: 'M3 5c8 0 8 7 18 7M3 19c8 0 8-7 18-7M3 12h18' },
    { id: 'year', name: 'Year', Screen: Year, about: 'Your year, the calendar, Wrapped and tax', icon: 'M3 3v16a2 2 0 0 0 2 2h16M19 9l-5 5-4-4-3 3' },
    { id: 'shops', name: 'Shops', Screen: Shops, about: 'What each place has cost you', icon: 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0', tabs: [
      { id: 'shops/prices', name: 'Price changes', Screen: Dearer, about: 'Going more often, or paying more each time' }] },
  ] },
  { name: 'Extras', modules: [
    { id: 'checks', name: 'Checks', Screen: Checks, about: 'Odd payments, refunds, trials and yearly bills', icon: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1zM9 12l2 2 4-4', tabs: [
      { id: 'checks/mine', name: 'Your alerts', Screen: Mine, about: 'Get told when something goes over or under an amount' },
      { id: 'checks/dates', name: 'Important dates', Screen: Dates, about: 'Passports, licences and cards, before they run out' },
      { id: 'checks/chase', name: 'Chase list', Screen: Chase, about: 'Money you are waiting for, and what to say' },
      { id: 'checks/contracts', name: 'Contracts', Screen: Contracts, about: 'When each one ends, and what it costs after' },
      { id: 'checks/missing', name: 'Missing payments', Screen: Missing, about: 'How far back each account goes, and any gaps' },
      { id: 'checks/history', name: 'History', Screen: History, about: 'What you have changed, and putting it back' }] },
    { id: 'receipts', name: 'Receipts', Screen: Receipts, about: 'Receipt photos, return dates and warranties', icon: 'M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1zM8 8h8M8 12h8M8 16h5' },
    { id: 'tags', name: 'Tags', Screen: Tags, about: 'What a trip or event cost, and trip budgets', icon: 'M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42zM7.5 7.5h.01', tabs: [
      { id: 'tags/trips', name: 'Trips', Screen: Trips, about: 'Bookings, what is still to pay, and money for each day' }] },
    { id: 'people', name: 'People', Screen: People, about: "What you've given and been given, and who owes who", icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8', tabs: [
      { id: 'people/groups', name: 'Groups', Screen: Groups, about: 'Split costs with a group and settle up' }] },
    { id: 'fun', name: 'Fun', Screen: Fun, about: 'Your town, pet, quests, boss battles and badges', icon: 'M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.7V17c0 .6-.5 1-1 1.2C7.9 18.8 7 20.2 7 22M14 14.7V17c0 .6.5 1 1 1.2 1.1.6 2 2 2 3.8M18 2H6v7a6 6 0 0 0 12 0z', tabs: [
      { id: 'fun/games', name: 'Games', Screen: Games, about: 'Money detective, roasts, higher or lower, a quiz, guessing and bingo' },
      { id: 'fun/album', name: 'Album', Screen: Album, about: 'Trading cards of the places you go' },
      { id: 'fun/capsule', name: 'Time capsule', Screen: Capsule, about: 'A note and some guesses for later' }] },
  ] },
  { name: '', modules: [
    { id: 'categories', name: 'Categories', Screen: Categories, about: 'Your categories, budgets and rules', fixed: true, icon: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z' },
    { id: 'setup', name: 'Settings', Screen: Setup, about: 'Payday, accounts, modules and backups', fixed: true, icon: 'M14 17H5M19 7h-9M20 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0M10 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0' },
  ] },
];
// Help isn't in the menu: the ? button and search open it.
export const HELP = { id: 'help', name: 'Help', Screen: Help, about: 'What everything does', fixed: true };
// A screen and its tabs, which borrow its icon.
export const pagesOf = (m) => [m, ...(m.tabs || []).map((t) => ({ ...t, up: m, icon: m.icon }))];
// Whether a screen or tab is switched on, going by what's off in Settings.
export const isOn = (m, off = {}) => m.fixed || (!off[m.id] && (!m.up || isOn(m.up, off)));
export const MODULES = Object.fromEntries([...GROUPS.flatMap((g) => g.modules), HELP].flatMap(pagesOf).map((m) => [m.id, m]));
