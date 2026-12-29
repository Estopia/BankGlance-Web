<script>
  // One square a day, darker for more spent. Arrow keys move between days.
  import { data, payee } from './store.svelte.js';
  import { fmt, today, longDate, shortMonth, plural } from './format.js';
  import Badge from './Badge.svelte';
  import Icon from './Icon.svelte';
  let { days } = $props();
  let picked = $state(null), box = $state();
  const now = today(), byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a])));
  const months = $derived.by(() => { const m = {}; for (const d of days) (m[d.date.slice(0, 7)] ||= []).push(d); return Object.entries(m); });
  const skip = (d) => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const at = $derived(days.find((d) => d.date === picked) || null), first = $derived(picked && at ? picked : days.find((d) => d.read)?.date || days[0].date);
  const says = (d) => `${longDate(d.date)}: ${d.date > now ? 'still to come' : !d.read ? 'not read' : d.spent ? `${fmt(d.spent)} spent` : 'nothing spent'}`;
  function key(e) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], i = days.findIndex((d) => d.date === e.target.dataset.day);
    if (!step || i < 0) return;
    e.preventDefault(); const to = days[Math.max(0, Math.min(days.length - 1, i + step))].date; picked = to; box.querySelector(`[data-day="${to}"]`)?.focus();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="year" bind:this={box} onkeydown={key}>{#each months as [m, list] (m)}<div><h3>{shortMonth(m)}</h3><div class="grid">{#each list as d, i (d.date)}<button data-day={d.date} class={['day', `l${d.level}`, !d.read && 'unread', d.date > now && 'ahead']} style:grid-column-start={i ? null : skip(d.date) + 1} aria-label={says(d)} title={says(d)} aria-pressed={picked === d.date} tabindex={d.date === first ? 0 : -1} onclick={() => (picked = picked === d.date ? null : d.date)}></button>{/each}</div></div>{/each}</div>
<p class="key small muted"><span>Less{#each [0, 1, 2, 3, 4] as l}<i class="day l{l}"></i>{/each}More spent</span><span><i class="day unread"></i>Not read</span></p>
{#if at}<div class="about" aria-live="polite"><h3>{says(at)}</h3>{#if at.list.length}<ul class="rows">{#each at.list as t (t.id)}<li><Badge bank={byId[t.acc]?.bank} small /><Icon t={t} /><span class="grow">{payee(t)}</span><span class="num">{fmt(-t.amount)}</span></li>{/each}</ul>{/if}</div>{:else}<p class="muted small">{plural(days.filter((d) => d.read && !d.bought && d.date < now).length, 'day')} with nothing but bills. Press a day to see what you bought.</p>{/if}

<style>
  .year { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 20px 26px; } h3 { font-size: 13px; font-weight: 500; color: var(--soft); margin: 0 0 6px; }
  .grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 3px; }
  .day { padding: 0; min-height: 0; border: 1px solid transparent; border-radius: 4px; aspect-ratio: 1; background: var(--track); } button.day:hover { border-color: var(--ink); }
  .l1 { background: color-mix(in srgb, var(--series) 28%, var(--track)); } .l2 { background: color-mix(in srgb, var(--series) 52%, var(--track)); } .l3 { background: color-mix(in srgb, var(--series) 76%, var(--track)); } .l4 { background: var(--series); }
  .unread { background: none; border: 1px dashed color-mix(in srgb, var(--soft) 45%, transparent); } .ahead { opacity: 0.45; } [aria-pressed='true'] { outline: 2px solid var(--mark-line); outline-offset: 1px; }
  @media (max-width: 2300px) { .year { grid-template-columns: repeat(6, minmax(0, 1fr)); } } @media (max-width: 760px) { .year { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; } .grid { gap: 2px; } }
  .key { display: flex; flex-wrap: wrap; gap: 6px 22px; margin: 16px 0 8px; } .key span { display: flex; align-items: center; gap: 5px; } .key i { width: 13px; }
  .about { border-top: 1px solid var(--line); padding-top: 14px; } .about h3 { color: var(--ink); font-weight: 600; font-size: 15px; margin-bottom: 10px; } .about .rows { columns: 2 340px; column-gap: 40px; } .about li { break-inside: avoid; }
</style>
