<script>
  // One stretch of time against the one before: what's from going more often, and what's from paying more each time.
  import { BGAhead } from '../lib/bg.js';
  import { data, called, visit } from '../lib/store.svelte.js';
  import { fmt, niceDate, plural } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Icon from '../lib/Icon.svelte';
  let span = $state(91), by = $state('change'), shown = $state(25);
  const r = $derived(BGAhead.priceChange(data.input, span)), list = $derived([...r.list].sort((a, b) => Math.abs(b[by]) - Math.abs(a[by]))), most = $derived(Math.max(1, ...r.list.flatMap((x) => [Math.abs(x.often), Math.abs(x.dearer)])));
  const more = (n) => fmt(n, { plus: true });
</script>

{#snippet bar(n)}<span class="side" aria-hidden="true"><i class={n < 0 ? 'less' : 'more'} style:width="{(Math.abs(n) / most) * 50}%"></i></span>{/snippet}

<section class="hero top">{#if r.list.length}<div><h1>{r.change < 0 ? 'Less' : 'More'} than the {span === 91 ? '3' : '6'} months before</h1><p class="big">{fmt(Math.abs(r.change))}</p></div>
  <Facts items={[{ name: 'Going more or less often', value: more(r.often) }, { name: 'Paying more or less each time', value: more(r.dearer), strong: true }, { name: 'Places compared', value: String(r.list.length), note: `${niceDate(r.mid)} to ${niceDate(r.to)}, against ${niceDate(r.from)} on` }]} />{:else}<div><h1 class="title">Price changes</h1><p class="muted">Are you going more, or paying more?</p></div>{/if}
  <div class="controls"><label>Compare<select value={span} onchange={(e) => (span = +e.target.value)}><option value={91}>3 months with the 3 before</option><option value={182}>6 months with the 6 before</option></select></label>{#if r.list.length}<label>Order by<select bind:value={by}><option value="change">Biggest change</option><option value="dearer">Paying more each time</option><option value="often">Going more often</option></select></label>{/if}</div></section>
{#if r.list.length}<section class="card" id="places"><div class="scroll"><table><tbody><tr><th>Place</th><th class="num">Visits</th><th class="num">Each time</th><th>Going more often</th><th>Paying more each time</th><th class="num">Change</th></tr>
  {#each list.slice(0, shown) as x (x.key)}<tr><td><span class="who"><Icon desc={x.desc} /><button class="link" onclick={() => visit('shops', { key: x.key })}>{called(x.desc)}</button></span></td><td class="num">{x.visits[1]}<span class="sub">was {x.visits[0]}</span></td><td class="num">{fmt(x.each[1])}<span class="sub">was {fmt(x.each[0])}</span></td><td><span class="cell">{@render bar(x.often)}<span class="num">{more(x.often)}</span></span></td><td><span class="cell">{@render bar(x.dearer)}<span class="num">{more(x.dearer)}</span></span></td><td class="num"><strong>{more(x.change)}</strong></td></tr>{/each}</tbody></table></div>
  {#if list.length > shown}<button class="link small" onclick={() => (shown += 40)}>Show more</button>{/if}</section>
{:else}<section class="card" id="places"><h2>Nothing to compare yet</h2><p>{r.used.length ? `Nowhere has at least 4 payments both from ${niceDate(r.from, true)} and from ${niceDate(r.mid, true)}.` : `It needs an everyday account read all the way back to ${niceDate(r.from, true)}. Open older payments in your bank, or import a statement in Settings.`}{span === 182 ? ' Try 3 months.' : ''}</p></section>{/if}
<section class="card" id="how"><h2>How it works</h2><div class="two"><p>Only places you paid at least 4 times in both stretches are here, so one big shop doesn't look like a price rise.{#if r.few}{' '}{plural(r.few, 'other place')} didn't have enough.{/if} Bills, subscriptions and gifts are left out, and refunds aren't taken off.</p><p class="muted">Your bank doesn't show what was in the basket. Paying more each time can mean higher prices, or just buying more.{#if r.out.length}{' '}Not used, as they weren't read for all of it: {r.out.map((a) => a.name).join(', ')}.{/if}</p></div></section>

<style>
  .hero .controls { margin-left: auto; } .who, .cell { display: flex; align-items: center; gap: 10px; } .cell .num { min-width: 78px; } .side { position: relative; flex: 1 1 120px; min-width: 60px; height: 10px; background: linear-gradient(var(--line), var(--line)) center / 1px 100% no-repeat; } .side i { position: absolute; top: 0; bottom: 0; border-radius: 3px; } .more { left: 50%; background: var(--second); } .less { right: 50%; background: var(--series); } th:nth-child(n+4):nth-child(-n+5), td:nth-child(n+4):nth-child(-n+5) { padding-left: 34px; } .two { display: grid; gap: 8px 40px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); } .two p { margin: 0; }
  @media (max-width: 760px) { .side { display: none; } }
</style>
