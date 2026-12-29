<script>
  // Nine things to do this month, ticked off from your payments.
  import { BGPlans, BGPlay } from './bg.js';
  import { data } from './store.svelte.js';
  import { niceDate, monthName, today, plural } from './format.js';
  let { days } = $props();
  const now = today().slice(0, 7); let back = $state(0);
  const b = $derived(BGPlay.bingo(data.input, days, BGPlans.shiftMonth(now, -back))), inLine = $derived(new Set(b.lines.flat()));
</script>

<section class="card tall"><h2 class="split">Money bingo<span class="muted small">{monthName(b.month)}</span></h2>
  <ul>{#each b.squares as s, i (s.id)}<li class={{ on: s.on, line: inLine.has(i) }}><span>{s.name}</span><span class="when">{s.on ? `Done ${niceDate(s.on)}` : back ? 'Missed' : ''}</span></li>{/each}</ul>
  <p class="split foot"><span>{b.full ? 'Full house!' : `${b.done} of 9 done${b.lines.length ? `, ${plural(b.lines.length, 'line')}` : ''}${back ? '' : `. ${b.left ? `${plural(b.left, 'day')} left` : 'Last day'}`}`}</span><button class="link small" onclick={() => (back = back ? 0 : 1)}>{back ? 'This month' : 'Last month'}</button></p>
</section>

<style>
  ul { list-style: none; margin: 0 0 14px; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-rows: minmax(84px, 1fr); gap: 8px; flex: 1; } li { border: 1px solid var(--line); border-radius: calc(var(--round) * 10px); padding: 10px; display: flex; flex-direction: column; justify-content: space-between; gap: 6px; font-size: 13px; line-height: 1.35; font-weight: 500; } .when { font-weight: 400; color: var(--soft); min-height: 1.2em; }
  .on { background: var(--press); border-color: var(--mark-line); } .line { background: var(--mark); color: #14171f; border-color: var(--mark-line); } .line .when { color: #14171f; } .foot { margin: 0; align-items: center; }
</style>
