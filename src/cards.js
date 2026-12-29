// Every card Home can show. To add one, write it in lib/ as a <section class="card"> with no props it can't do without, and give it a line here.
import Safe from './lib/Safe.svelte';
import Moves from './lib/Moves.svelte';
import Coming from './lib/Coming.svelte';
import Waiting from './lib/Waiting.svelte';
import Latest from './lib/Latest.svelte';
import Budgets from './lib/Budgets.svelte';
import Pace from './lib/Pace.svelte';
import Afford from './lib/Afford.svelte';
import WeekCard from './lib/WeekCard.svelte';
import Total from './lib/Total.svelte';
import Goals from './lib/Goals.svelte';
import Net from './lib/Net.svelte';
import Owed from './lib/Owed.svelte';
import Habits from './lib/Habits.svelte';
import CashCard from './lib/CashCard.svelte';
import Streak from './lib/Streak.svelte';
import IsaCard from './lib/IsaCard.svelte';
import Milestones from './lib/Milestones.svelte';
import RoundUps from './lib/RoundUps.svelte';
import Pet from './lib/Pet.svelte';
import Fortnight from './lib/Fortnight.svelte';
import Limit from './lib/Limit.svelte';
import OnThisDay from './lib/OnThisDay.svelte';
import Boss from './lib/Boss.svelte';
import SearchCard from './lib/SearchCard.svelte';
import ChartCard from './lib/ChartCard.svelte';
import WishCard from './lib/WishCard.svelte';

export const CARDS = {
  safe: { name: 'Safe to spend', Card: Safe }, moves: { name: 'Money to move', Card: Moves }, coming: { name: 'Coming up', Card: Coming }, fortnight: { name: 'Next two weeks', Card: Fortnight }, waiting: { name: 'Waiting for you', Card: Waiting }, latest: { name: 'Latest payments', Card: Latest, props: { count: 8 } },
  limit: { name: 'Weekly limit', Card: Limit }, spent: { name: 'Spent this month', Card: Budgets }, pace: { name: 'Spending so far', Card: Pace }, week: { name: 'This week', Card: WeekCard }, afford: { name: 'Can I afford it?', Card: Afford }, total: { name: 'Everything you have', Card: Total },
  goals: { name: 'Goals', Card: Goals }, net: { name: 'Safety net', Card: Net }, owed: { name: 'Who owes who', Card: Owed }, habits: { name: 'Spending habits', Card: Habits }, cash: { name: 'Cash', Card: CashCard },
  onday: { name: 'On this day', Card: OnThisDay }, boss: { name: 'Boss battle', Card: Boss },
  wishes: { name: 'Wish list', Card: WishCard }, roundups: { name: 'Round-ups', Card: RoundUps }, milestones: { name: 'Savings milestones', Card: Milestones }, isa: { name: 'ISA allowance', Card: IsaCard }, streak: { name: 'No-spend streak', Card: Streak }, pet: { name: 'Money pet', Card: Pet },
};
// One card by its id. Searches and charts you kept each have their own, such as `search:` and its id.
export function cardOf(id, S) {
  if (CARDS[id]) return CARDS[id];
  const [kind, key] = id.split(/:(.*)/), x = { search: S.searches, chart: S.charts }[kind]?.find((y) => y.id === key);
  return x ? { name: x.name, Card: kind === 'search' ? SearchCard : ChartCard, props: { id: key } } : null;
}
export const allCards = (S) => [...Object.keys(CARDS), ...(S.searches || []).map((x) => `search:${x.id}`), ...(S.charts || []).map((x) => `chart:${x.id}`)];
export const START = [{ id: 'safe', wide: true }, { id: 'moves' }, { id: 'waiting' }, { id: 'coming' }, { id: 'latest' }];
