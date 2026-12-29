<script>
  // Every account's rate over time, and where spare money would earn the most.
  import { BGEarn } from '../lib/bg.js';
  import { data } from '../lib/store.svelte.js';
  import { fmt, niceDate, pence, plural, rateText, RATE_FROM, today, daysBetween } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Facts from '../lib/Facts.svelte';
  import SaverForm from '../lib/SaverForm.svelte';
  let typed = $state('500');
  const list = $derived(BGEarn.rateList(data.input)), rated = $derived(list.filter((x) => x.rate)), none = $derived(list.filter((x) => !x.rate)), top = $derived(rated[0]);
  const drops = $derived(rated.filter((x) => x.change < 0)), amount = $derived(pence(typed) || 0), s = $derived(BGEarn.spare(data.input, Math.max(0, amount), data.S.loans)), used = $derived(s.list.filter((x) => x.put)), full = $derived(s.list.filter((x) => x.why));
  const WHY = { month: "This month's limit is used up", isa: 'Your ISA allowance is used up', 'isa-unknown': "This year's ISA limit isn't known" };
  // Each rate as a flat line until the next one.
  const path = (p) => { const a = p[0].on, span = Math.max(1, daysBetween(a, today())), hi = Math.max(...p.map((x) => x.rate)), lo = Math.min(...p.map((x) => x.rate)), y = (r) => (hi === lo ? 14 : 25 - ((r - lo) / (hi - lo)) * 22), x = (d) => (daysBetween(a, d) / span) * 118 + 1; return p.map((q, i) => `${i ? 'H' : 'M'}${x(q.on).toFixed(1)}${i ? 'V' : ' '}${y(q.rate).toFixed(1)}`).join('') + 'H119'; };
</script>

<section class="hero top"><div><h1 class="title">Rates</h1><p class="muted">{drops.length ? `${plural(drops.length, 'rate')} went down last time ${drops.length === 1 ? 'it' : 'they'} changed` : 'What each account pays, and where spare money would earn most'}</p></div>
  <Facts items={[top && { name: 'Your best rate', value: `${top.rate}%`, note: `${top.a.name}, ${top.a.bank}` }, { name: 'Rates known', value: `${rated.length} of ${list.length}` }]} /></section>
<div class="cols fill">
  <div class="stack">
    <section class="card" id="spare"><h2>Best place for spare cash</h2>
      <form onsubmit={(e) => e.preventDefault()}><label>Spare money<input inputmode="decimal" autocomplete="off" bind:value={typed} style="width:130px" /></label></form>
      <div aria-live="polite">{#if s.owe.length}<p class="note">{s.owe.map((l) => `${l.name} charges ${l.rate}%`).join(', and ')}, which is more than any of these pay. Paying that off first would usually save you more. Check for a fee first.</p>{/if}
      {#if used.length}<ol class="rows">{#each used as x (x.a.id)}<li><Badge bank={x.a.bank} /><span class="grow">{x.a.name}<span class="sub">{rateText(x.rate, x.from)}{x.ends ? `, ends ${niceDate(x.ends, true)}` : ''}{x.junior ? ', locked until the child is 18' : ''}{x.guess ? '. Limit guessed from your pay-ins' : ''}</span></span><span class="num">{fmt(x.put)}<span class="sub">about {fmt(x.year)} a year</span></span></li>{/each}</ol>
        {#if s.left}<p>{fmt(s.left)} has nowhere to go in accounts with a known rate.</p>{/if}
      {:else}<p class="muted">{amount > 0 ? 'None of your accounts has a known rate and room left.' : 'Type an amount to see where it would earn the most.'}</p>{/if}</div>
      {#if full.length}<p class="small muted gap">Full: {full.map((x) => `${x.a.name} (${WHY[x.why].toLowerCase()})`).join(', ')}.</p>{/if}
      <p class="small muted gap">This only sorts your own accounts by rate, up to each one's limit. It can't tell if you could take the money out early, so check that first. A year's interest assumes the rate stays the same{used.some((x) => x.ends) ? ' and the account lasts that long' : ''}.{s.bonds.length ? ' Premium Bonds pay prizes instead of a rate, so they aren\'t in the order.' : ''} Investments are left out.</p>
    </section>
  </div>
  <section class="card" id="rates"><h2>Your rates</h2>
    {#if rated.length}<ul class="rows">{#each rated as x (x.a.id)}<li><Badge bank={x.a.bank} /><span class="grow">{x.a.name}<span class="sub">{x.points.length > 1 ? x.points.slice(-4).map((p) => `${p.rate}% from ${niceDate(p.on, true)}`).join(', ') : x.from === 'typed' ? 'The rate you typed' : RATE_FROM[x.from]}</span>{#if x.year}<span class={['small', x.change < 0 ? 'bad' : 'good']}>{x.change < 0 ? 'Down' : 'Up'} from {x.was}%, about {fmt(Math.abs(x.year))} {x.change < 0 ? 'less' : 'more'} a year on today's balance</span>{/if}</span>{#if x.points.length > 1}<svg viewBox="0 0 120 28" width="120" height="28" aria-hidden="true"><path d={path(x.points)} /></svg>{/if}<strong class="num">{rateText(x.rate, x.from)}</strong></li>{/each}</ul>{:else}<p class="muted">No rates known yet.</p>{/if}
    <p class="small muted gap">Each new rate is kept from the day BankGlance first sees it. If your bank doesn't show one, it only knows what you type.</p></section>
  {#if none.length}<section class="card" id="unknown"><h2>No rate yet</h2><p class="small muted">Type these in to compare them.</p><ul class="rows">{#each none as x (x.a.id)}<li class="top"><Badge bank={x.a.bank} /><div class="grow">{x.a.name}<span class="sub">{x.a.bank || 'Added by hand'}</span><SaverForm a={x.a} /></div></li>{/each}</ul></section>{/if}
</div>

<style> .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); } .gap { margin-top: 14px; } ol { padding: 0; list-style: none; } .note { background: var(--note); border-radius: calc(var(--round) * 10px); padding: 11px 14px; } .num { text-align: right; } .grow > .small { display: block; } .top { align-items: start; } svg { flex: none; } path { fill: none; stroke: var(--series); stroke-width: 2; } strong { font-weight: 600; } form { margin-bottom: 14px; } @media (max-width: 560px) { svg { display: none; } } </style>
