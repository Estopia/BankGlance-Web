<script>
  // Days in a row with nothing bought.
  import { BGMore } from './bg.js';
  import { data, go, say } from './store.svelte.js';
  import { fmt, niceDate, plural, values } from './format.js';
  import Bar from './Bar.svelte';
  const s = $derived(BGMore.streak(data.input)), n = $derived(s.now?.days || 0), goal = $derived(data.S.streakGoal);
  // Fun already says how long the run is, right at the top.
  let { brief = false } = $props();
  let changing = $state(false);
  async function set(e) {
    e.preventDefault();
    const v = values(e.target).goal.trim(), d = v ? +v : 0;
    if (!Number.isInteger(d) || d < 0 || d > 365) return say('Pick a number of days, up to 365.');
    if (await go('setStreak', { goal: d }, d ? 'Goal saved' : 'Goal removed')) changing = false;
  }
  const what = (d) => `${niceDate(d.date)}: ${!d.read ? 'not read' : d.bought ? `${fmt(d.bought)} spent` : 'nothing bought'}`;
</script>

<section class="card"><h2>{brief ? 'The last four weeks' : 'No-spend streak'}</h2>
  {#if !brief}<p class="run">{plural(n, 'day')}</p>
  <p>{s.behind.length ? `Open your payments in ${s.behind.map((a) => a.bank || a.name).filter((b, i, l) => l.indexOf(b) === i).join(' and ')} to bring this up to date.` : s.today ? 'You bought something today, so it starts again tomorrow.' : "Buy nothing today and it goes up tomorrow. Bills don't count."}</p>{/if}
  <div class="days" role="img" aria-label="{s.recent.filter((d) => d.read && !d.bought).length} of the last {s.recent.length} days with nothing bought">{#each s.recent as d (d.date)}<i class={[!d.read ? 'unread' : !d.bought && 'none']} title={what(d)}></i>{/each}</div>
  <p class="small muted key"><i class="none"></i>Nothing bought<i></i>Bought something<i class="unread"></i>Not read</p>
  {#if goal && !changing}<div class="goal"><p class="split"><span>{n >= goal ? 'You reached your goal' : `Goal, ${plural(goal, 'day')}`}</span><button class="link small" onclick={() => (changing = true)}>Change</button></p><Bar part={n / goal} label="{n} of {plural(goal, 'day')}" /></div>
  {:else}<form onsubmit={set} novalidate><label>Goal in days<input name="goal" type="number" min="1" max="365" value={goal || ''} placeholder="7" style="width:110px" /></label><button>Set goal</button></form>{/if}
  {#if s.best}<p class="small muted end">Your best is {plural(s.best.days, 'day')}, {niceDate(s.best.from)} to {niceDate(s.best.to, true)}.</p>{/if}
</section>

<style>
  .run { font-size: 34px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.1; margin-bottom: 4px; } .days { display: grid; grid-template-columns: repeat(14, 1fr); gap: 5px; margin: 14px 0 8px; } i { height: 18px; border-radius: 4px; background: var(--track); } .none { background: var(--series); } .unread { background: none; border: 1px dashed color-mix(in srgb, var(--soft) 45%, transparent); }
  .key { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; } .key i { width: 12px; height: 12px; } .key i + i, .key i:not(:first-child) { margin-left: 8px; } .goal { display: grid; gap: 6px; margin-top: 14px; } .goal p { margin: 0; } form { margin-top: 14px; } .end { margin: 14px 0 0; }
</style>
