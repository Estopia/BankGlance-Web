<script>
  // Spare change from what you buy, to move to savings yourself.
  import { BGMore } from './bg.js';
  import { data, go } from './store.svelte.js';
  import { fmt, niceDate, plural } from './format.js';
  const r = $derived(BGMore.roundUps(data.input, data.S.roundup)), five = $derived(r.to === 500);
  const span = (w) => `${niceDate(w.start)} to ${niceDate(w.end)}`;
  const move = () => go('movedRoundUp', { weeks: Object.fromEntries(r.waiting.map((w) => [w.start, w.due])) }, `${fmt(r.due)} ticked off`);
</script>

<section class="card"><h2>Round-ups</h2>
  {#if !r.on}
    <p>Round everything you buy up to the next £1 or £5, and save the difference. Bills are left out.</p><p class="muted">{r.week.times ? `So far this week that's ${fmt(r.week.total)} from ${plural(r.week.times, 'payment')}.` : 'It starts from this week.'} You move the money yourself.</p>
    <div class="do"><button class="primary" onclick={() => go('setRoundUp', { to: 100 }, 'Round-ups started')}>Start round-ups</button></div>
  {:else}
    {#if r.due}<p class="big-ish">{fmt(r.due)}</p><p>to move from {r.waiting.length === 1 ? span(r.waiting[0]) : plural(r.waiting.length, 'week')}.</p><div class="do"><button class="primary" onclick={move}>Moved it</button></div>
    {:else}<p class="big-ish">{fmt(r.week.total)}</p><p>so far this week, from {plural(r.week.times, 'payment')}. It's ready to move on Monday.</p>{/if}
    <dl>{#if r.due}<div><dt>So far this week</dt><dd class="num">{fmt(r.week.total)}</dd></div>{/if}<div><dt>Moved since you started</dt><dd class="num">{fmt(r.moved)}</dd></div></dl>
    <div class="do"><span class="muted small">Round up to the next</span>{#each [100, 500] as to (to)}<button aria-pressed={r.to === to} onclick={() => go('setRoundUp', { to }, `Rounding up to the next £${to / 100}, from this week`)}>£{to / 100}</button>{/each}<button class="link small" onclick={() => confirm("Stop round-ups? The list of what you've moved is deleted.") && go('endRoundUp', {}, 'Round-ups stopped')}>Stop</button></div>
  {/if}
</section>

<style> .big-ish { font-size: 34px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.1; margin-bottom: 4px; } .do { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 14px; } [aria-pressed] { padding: 5px 12px; } [aria-pressed='true'] { background: var(--button); color: var(--on-button); border-color: transparent; } dl { margin: 16px 0 0; display: grid; gap: 6px; } dl div { display: flex; justify-content: space-between; gap: 12px; } dt { color: var(--soft); } dd { margin: 0; } </style>
