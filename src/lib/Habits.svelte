<script>
  import { BGWatch } from './bg.js';
  import { data } from './store.svelte.js';
  import { fmt, niceDate, plural } from './format.js';
  import WeekBars from './WeekBars.svelte';
  import Bar from './Bar.svelte';
  const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const h = $derived(BGWatch.habits(data.input)), most = $derived(h.pay ? Math.max(1, h.pay.after, h.pay.usual) : 1);
  const more = $derived(h.pay?.usual ? Math.round((h.pay.after / h.pay.usual - 1) * 100) : null);
</script>

<section class="card tall"><h2>Your spending habits</h2>
  {#if !h.ready}<p>These need 8 whole weeks of payments, and {h.weeks ? `${plural(h.weeks, 'week')} ${h.weeks === 1 ? 'has' : 'have'}` : 'none have'} been read so far. Scrolling back further in your bank fills in the rest.</p>
  {:else}<p class="muted small">From {plural(h.weeks, 'whole week')}, {niceDate(h.from, true)} to {niceDate(h.to, true)}. Bills are left out.</p>
    <div class="three">
      <div class="tall"><h3>{NAMES[h.top]} is your dearest day</h3><p>About {fmt(h.days[h.top])}, against {fmt(h.rest)} on other days.</p><WeekBars days={h.days.map((spent, i) => ({ spent, name: NAMES[i].slice(0, 3), top: i === h.top }))} height={110} /></div>
      <div><h3>The week after payday</h3>{#if h.pay}<p>{more > 5 ? `You spend ${more}% more in the 7 days after payday.` : more < -5 ? `You spend ${-more}% less in the 7 days after payday.` : 'About the same as any other week.'}</p>
          <p class="split line"><span>After payday</span><span class="num">{fmt(h.pay.after)}</span></p><Bar part={h.pay.after / most} /><p class="split line"><span>Any other 7 days</span><span class="num">{fmt(h.pay.usual)}</span></p><Bar part={h.pay.usual / most} />
        {:else}<p class="muted">Needs two paydays and four ordinary weeks.</p>{/if}</div>
      <div><h3>Small buys under £10</h3><p>{h.small.count ? `${plural(h.small.count, 'small buy')} came to ${fmt(h.small.total)}.` : 'None in that time.'}</p>{#if h.small.count}<p class="split line"><span>About a month</span><span class="num">{fmt(h.small.perMonth)}</span></p><Bar part={h.small.part} /><p class="muted small after">{Math.round(h.small.part * 100)}% of what you spent, not counting bills</p>{/if}</div>
    </div>{/if}
</section>

<style> .three { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 26px 48px; margin-top: 18px; flex: 1; } h3 { font-size: 15px; font-weight: 600; margin: 0 0 4px; } .line { margin: 16px 0 6px; } .after { margin-top: 8px; } </style>
