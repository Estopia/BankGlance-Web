<script>
  import { BGPlans } from './bg.js';
  import { data } from './store.svelte.js';
  import { fmt, niceDate, plural } from './format.js';
  import Facts from './Facts.svelte';
  import ForecastChart from './ForecastChart.svelte';
  const r = $derived(data.safe);
  // Shown when the card has the room: what's left at the end of each day up to payday.
  const f = $derived(data.accounts.some((a) => a.kind === 'everyday' && a.balance != null) && r.days > 3 ? BGPlans.forecast(data.input, { days: r.days, daily: data.S.daily ?? null }) : null);
</script>

<section class="card safe">
  <h2 class="split">{r.left < 0 ? `Short before payday on ${niceDate(r.until)}` : `Safe to spend each day until ${niceDate(r.until)}`} <a href="#spend">See Spend</a></h2>
  <div class="both"><div class="now">
  <p class={['big', r.left < 0 && 'bad']}>{fmt(r.left < 0 ? -r.left : r.perDay)}</p>
  <Facts items={[{ name: 'In everyday accounts', value: fmt(r.balance) }, { name: 'Bills and saving', value: fmt(-r.dueTotal) }, { name: `Left for ${plural(r.days, 'day')}`, value: fmt(r.left), strong: true }]} />
  </div>{#if f}<div class="soon tall"><h3>Everyday money until payday, about</h3><ForecastChart points={f.points} lowest={f.lowest} /></div>{/if}</div>
</section>

<style> .safe { display: flex; flex-direction: column; container-type: inline-size; } .both { display: grid; flex: 1; gap: 40px; } .now { display: flex; flex-direction: column; min-width: 0; } .soon { display: none; min-width: 0; } h3 { font-size: 13px; font-weight: 500; color: var(--soft); margin: 0 0 10px; } @container (min-width: 760px) { .both { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); } .soon { display: flex; } } .safe :global(dl) { flex: none; margin: auto 0 0 -22px; } .safe :global(dl > :first-child) { border: 0; } .big { margin-bottom: 22px; } a { font-size: 13px; font-weight: 500; color: var(--soft); text-underline-offset: 3px; white-space: nowrap; } a:hover { color: var(--ink); } @media (max-width: 760px) { .safe :global(dl) { margin-left: -14px; } } </style>
