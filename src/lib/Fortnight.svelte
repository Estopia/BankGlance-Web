<script>
  // The next two weeks, for Home.
  import { fmt, today, longDate } from './format.js';
  import { coming, dayAfter } from './month.js';
  const list = $derived(coming(dayAfter(today(), 14))), by = $derived([...new Set(list.map((e) => e.date))].map((d) => ({ d, list: list.filter((e) => e.date === d) })));
</script>

<section class="card spread"><h2 class="split">Next two weeks <a class="small" href="#plan/calendar">Calendar</a></h2>
  {#if by.length}<ul class="rows">{#each by as x (x.d)}<li><span class="small when">{longDate(x.d)}</span><span class="grow">{#each x.list as e (e.kind + e.id)}<span class="line"><span>{e.name}</span>{#if e.amount}<span class={['num', e.kind === 'in' && 'good', e.kind === 'move' && 'muted']}>{fmt(e.amount, { plus: e.kind === 'in' })}</span>{/if}</span>{/each}</span></li>{/each}</ul>{:else}<p class="muted">Nothing known in the next two weeks.</p>{/if}</section>

<style> a { color: inherit; font-weight: 400; } .when { min-width: 80px; color: var(--soft); align-self: flex-start; padding-top: 1px; } .line { display: flex; justify-content: space-between; gap: 12px; } .line + .line { margin-top: 4px; } .spread > .rows > li { max-height: none; } </style>
