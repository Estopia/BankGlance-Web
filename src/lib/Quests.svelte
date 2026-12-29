<script>
  // Three small goals a month, from your own habits. Kept from the first time they're seen, so they can't change under you.
  import { BGStory } from './bg.js';
  import { data, go, op, catName } from './store.svelte.js';
  import { fmt, monthName, plural, today } from './format.js';
  import Bar from './Bar.svelte';
  const r = $derived(BGStory.quests(data.input, data.S)), end = $derived(new Date(Date.UTC(+r.month.slice(0, 4), +r.month.slice(5), 0)).getUTCDate() - +today().slice(8));
  let started = '', ended = '';
  $effect(() => { const f = r.fresh; if (f && started !== r.month) { started = r.month; op('startQuests', { month: r.month, list: $state.snapshot(f) }).catch(() => {}); } });
  $effect(() => { const s = r.settle, k = s.map((x) => x.month).join(); if (k && ended !== k) { ended = k; for (const x of s) op('endQuests', { month: x.month, won: [...x.won] }).catch(() => {}); } });
  const title = (q) => (q.kind === 'visits' ? `${catName(q.cat)}: no more than ${plural(q.target, 'time')}` : q.kind === 'less' ? `${catName(q.cat)}: no more than ${fmt(q.target, { dp: 0 })}` : q.kind === 'quiet' ? `${plural(q.target, 'day')} with nothing bought` : q.kind === 'run' ? `${plural(q.target, 'day')} in a row with nothing bought` : `Move money into savings ${plural(q.target, 'time')}`);
  const usual = (q) => (q.kind === 'less' ? fmt(q.usual, { dp: 0 }) : ['visits', 'save'].includes(q.kind) ? plural(q.usual, 'time') : plural(q.usual, 'day')), have = (q) => (q.kind === 'less' ? fmt(q.have, { dp: 0 }) : String(q.have));
  const SAYS = { won: 'Done', lost: 'Not this month', waiting: 'Not decided yet', reached: 'Reached', going: 'Going' };
</script>

<section class="card" id="quests"><h2 class="split">Quests for {monthName(r.month)}<span class="muted small">{end ? `${plural(end, 'day')} left` : 'Last day'}</span></h2>
  {#if !r.list.length}<p class="muted">The first three turn up once a whole month of payments has been read, up to the end of last month.</p>
  {:else}<ul class="rows">{#each r.list as q (q.id)}{@const id = q.id}<li><span class="grow"><span class="split"><strong>{title(q)}</strong><span class={['small', ['won', 'reached'].includes(q.state) ? 'good' : 'muted']}>{SAYS[q.state]}</span></span><Bar part={q.part} over={q.state === 'lost'} label={title(q)} /><span class="split small"><span class="muted">{q.kind === 'run' ? `Longest so far: ${plural(q.have, 'day')}. Your usual best is ${q.usual}` : `${have(q)} so far. Usually ${usual(q)} a month`}</span>{#if r.swap.length && q.state === 'going'}<button class="link small" aria-label="Swap {title(q)}" onclick={() => go('swapQuest', { id, to: $state.snapshot(r.swap[0]) }, 'Swapped')}>Swap</button>{/if}</span></span></li>{/each}</ul>{/if}
  {#if r.waiting.length}<p class="small muted gap">{r.waiting.map((m) => monthName(m)).join(' and ')} gets decided once your bank has been read to the end of the month.</p>{/if}
  {#if r.past.length}<p class="small gap">{r.past.slice(0, 3).map((x) => `${monthName(x.month)}: ${x.won} of ${x.of}`).join('. ')}.</p>{/if}
  <p class="small muted gap">{plural(r.points, 'quest')} finished so far. They earn four outfits, and all three in one month adds a fountain to your town. You can swap one each month. They count once the month is over and read.</p>
</section>

<style> strong { font-weight: 600; } li .grow { display: grid; gap: 8px; } .gap { margin: 14px 0 0; } </style>
