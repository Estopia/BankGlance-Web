<script>
  // One category to beat each month: whatever last month went furthest over your usual.
  import { BGDays } from './bg.js';
  import { data, op, catName } from './store.svelte.js';
  import { fmt, monthName, niceDate, plural } from './format.js';
  import Icon from './Icon.svelte';
  let { full = false } = $props();
  const r = $derived(BGDays.boss(data.input, data.S.bosses)), b = $derived(r.now), mood = $derived(!b ? '' : b.health > 66 ? 'strong' : b.health > 25 ? 'hurt' : 'weak');
  const WORDS = { won: 'Beaten', lost: 'It got away', waiting: 'Waiting for your bank to be read to the end of the month', going: 'Still going' };
  // Kept as soon as it's seen, so payments read later can't swap it for another.
  let met = null;
  $effect(() => { const f = r.found; if (f && met !== f.month) { met = f.month; op('meetBoss', { month: f.month, cat: f.cat, usual: f.usual }).catch(() => {}); } });
</script>

<section class="card" id="boss"><h2 class="split">Boss battle{#if r.won}<span class="muted small">{plural(r.won, 'trophy').replace('trophys', 'trophies')}</span>{/if}</h2>
  {#if b}<div class="fight"><svg viewBox="0 0 120 110" width="126" height="116" class={mood} role="img" aria-label="The boss looks {mood}"><path class="body" d="M22 100V56a38 38 0 0 1 76 0v44l-13-9-12 9-13-9-13 9-12-9z" /><path class="horn" d="M30 34 20 8l24 13zM90 34l10-26-24 13z" /><g class="line">{#if mood === 'strong'}<path d="M38 46l16 7M82 46l-16 7" /><circle cx="47" cy="59" r="4.5" class="dot" /><circle cx="73" cy="59" r="4.5" class="dot" /><path d="M44 77h32l-5 7-5-7-6 7-6-7-5 7z" class="dot" />{:else if mood === 'hurt'}<circle cx="47" cy="57" r="4.5" class="dot" /><circle cx="73" cy="57" r="4.5" class="dot" /><path d="M47 80q6-6 13 0t13 0" />{:else}<path d="M41 52l11 10M52 52 41 62M68 52l11 10M79 52 68 62M50 82q10-9 20 0" />{/if}</g></svg>
    <div class="grow"><p class="name">{catName(b.cat)}</p><p class="small muted">Usually {fmt(b.usual, { dp: 0 })} a month</p><div class="hp" role="img" aria-label="{b.health}% health left"><i style:width="{b.health}%"></i></div><p class="small">{b.health}% health. {b.days === 1 ? 'Last day' : `${plural(b.days, 'day')} left`}</p></div></div>
    <p>{b.left >= 0 ? `Spend no more than ${fmt(b.left)} by the end of the month to win.` : `It's ${fmt(-b.left)} past the point where you'd win, so it has this one unless something's refunded.`}</p>
    <p class="small muted">{fmt(b.spent)} spent, against {fmt(b.pace)} at your usual pace. A trophy needs a tenth under usual, {fmt(b.line)} or less. Bills never count.{b.behind ? ` Only read up to ${niceDate(b.upto)}.` : ''}</p>
  {:else}<p class="muted">The first boss turns up once three whole months of payments have been read, up to the end of last month.</p>{/if}
  {#if full && r.past.length}<h3>Before this</h3><ul class="rows">{#each r.past.slice(0, 6) as p (p.month)}<li><Icon cat={p.cat} /><span class="grow">{catName(p.cat)}<span class="sub">{monthName(p.month)}. {fmt(p.spent)} spent, to beat {fmt(p.line)}</span></span><span class={['small', p.state === 'won' ? 'good' : 'muted']}>{p.state === 'waiting' ? 'Not decided' : WORDS[p.state]}</span></li>{/each}</ul>{/if}
</section>

<style> .fight { display: flex; gap: 20px; align-items: center; margin-bottom: 14px; } svg { flex: none; } .body { fill: var(--second); } .horn { fill: var(--mark); } .line { fill: none; stroke: #1b2031; stroke-width: 3.2; stroke-linecap: round; stroke-linejoin: round; } .dot { fill: #1b2031; stroke: none; } .weak .body { opacity: 0.6; } .name { font-size: 22px; font-weight: 600; letter-spacing: -0.015em; margin: 0; } .fight p { margin: 0; } .hp { height: 12px; border-radius: calc(var(--round) * 6px); background: var(--track); overflow: hidden; margin: 10px 0 6px; } .hp i { display: block; height: 100%; background: var(--second); border-radius: 0 calc(var(--round) * 6px) calc(var(--round) * 6px) 0; } h3 { font-size: 15px; font-weight: 600; margin: 18px 0 4px; } @media (prefers-reduced-motion: no-preference) { .hp i { transition: width 0.3s ease-out; } } </style>
