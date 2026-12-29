<script>
  import { BG, BGFun, BGPlans } from '../lib/bg.js';
  import { data, called, catName, arrive, work, visit } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, age, plural } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Name from '../lib/Name.svelte';
  import Merge from '../lib/Merge.svelte';
  import Same from '../lib/Same.svelte';
  import Facts from '../lib/Facts.svelte';
  import InOut from '../lib/InOut.svelte';
  import Icon from '../lib/Icon.svelte';
  import Sticky from '../lib/Sticky.svelte';
  import IconPick from '../lib/IconPick.svelte';
  // Nobody visits their phone company.
  const trip = (s) => (['Bills', 'Subscriptions', 'Other', 'Gifts'].includes(s.cat) ? 'payment' : 'visit');
  const at = arrive('shops');
  let search = $state(''), since = $state(at.key ? 'all' : '12'), by = $state('total'), key = $state(at.key || null), shown = $state(40);
  const from = $derived(since === 'all' ? null : since === 'year' ? `${today().slice(0, 4)}-01-01` : BGPlans.shiftMonth(today().slice(0, 7), -11) + '-01');
  const all = $derived(BGFun.shops(data.input, from)), q = $derived(search.trim().toLowerCase());
  const list = $derived(all.filter((x) => !q || `${called(x.desc)} ${x.desc} ${catName(x.cat)}`.toLowerCase().includes(q)).sort((a, b) => b[by] - a[by]));
  const x = $derived(list.find((s) => s.key === key) || list[0]), byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a])));
  const recent = $derived(x ? data.S.tx.filter((t) => t.amount < 0 && !data.transfers.has(t.id) && BGFun.shopKey(data.input, t.desc) === x.key).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8) : []);
  // Someone you search for here might pay you instead.
  const payers = $derived(q ? BGFun.payers(data.input).filter((p) => `${called(p.paid[0].desc)} ${p.name} ${p.descs.join(' ')}`.toLowerCase().includes(q)).slice(0, 6) : []);
  // Whatever dates are picked, all of a place's payments move.
  const whole = $derived(x && from ? BGFun.shops(data.input).find((s) => s.key === x.key) || x : x);
</script>

<section class="hero top"><div><h1 class="title">Shops</h1><p class="muted">{plural(list.length, 'place')} you've paid</p></div>
  <div class="controls"><label class="search">Search<input type="search" bind:value={search} oninput={() => (shown = 40)} /></label>
    <label>From<select bind:value={since}><option value="12">The last 12 months</option><option value="year">This year</option><option value="all">All of it</option></select></label>
    <label>Order by<select bind:value={by}><option value="total">Most spent</option><option value="times">Most often</option><option value="average">Dearest each time</option></select></label></div>
</section>
{#if payers.length}<section class="card" id="payers"><h2>Paid you</h2><ul class="rows">{#each payers as p (p.key)}<li><Icon desc={p.paid[0].desc} plus /><span class="grow"><button class="link who" onclick={() => (data.S.off?.people ? visit('transactions', { search: p.name }) : visit('people', { key: p.key }))}>{called(p.paid[0].desc)}</button><span class="sub">{plural(p.paid.length, 'payment')} since {niceDate(p.paid.at(-1).date, true)}, last one {niceDate(p.paid[0].date, true)}</span></span><span class="num good">{fmt(p.total)}</span></li>{/each}</ul></section>{/if}
{#if !q}<Same only="place" done={(into) => (key = `yours: ${into.toLowerCase()}`)} />{/if}
{#if !x}<section class="card"><p class="muted">{q ? (payers.length ? "You haven't paid anywhere with that name." : 'Nothing matches that.') : 'No payments read yet. Open an account in your bank and they will show up here.'}</p></section>{:else}
<div class="cols fill">
  <section class="card">
    <ul class="shops">{#each list.slice(0, shown) as s (s.key)}<li><button aria-pressed={s.key === x.key} onclick={() => (key = s.key)}><Icon desc={s.desc} /><span class="grow">{called(s.desc)}<span class="sub">{catName(s.cat)}, {plural(s.times, trip(s))}, about {fmt(s.average)} a time</span></span><span class="num">{fmt(s.total)}{#if work(s.total)}<span class="sub">{work(s.total).replace(' of work', '')}</span>{/if}</span></button></li>{/each}</ul>
    {#if list.length > shown}<button class="more" onclick={() => (shown += 80)}>Show more ({list.length - shown} left)</button>{/if}
  </section>
  <section class="card tall one">
    <div class="name"><IconPick shop={x.desc} name={called(x.desc)} /><Name desc={x.desc} /></div>
    <Facts items={[{ name: 'Spent', value: fmt(x.total), note: [x.back ? `After ${fmt(x.back)} back` : catName(x.cat), work(x.total)].filter(Boolean).join(', ') }, { name: trip(x) === 'visit' ? 'Visits' : 'Payments', value: String(x.times), note: `Last one ${age(x.last)}` }, { name: 'Each time', value: fmt(x.average), note: work(x.average) || `Since ${niceDate(x.first, true)}` }]} />
    <Merge shops was={x.key} keys={whole.keys} name={called(x.desc)} done={(into) => { search = ''; key = `yours: ${into.toLowerCase()}`; }} />
    {#key x.key}<div class="notes"><Sticky on="shop" at={x.desc} name={called(x.desc)} button /></div>{/key}
    <InOut list={x.months.map((m) => ({ month: m.month, in: Math.max(0, m.spent), out: 0 }))} only />
    <h2>Latest</h2>
    <ul class="rows">{#each recent as t (t.id)}<li><Badge bank={byId[t.acc]?.bank} small /><span class="grow">{niceDate(t.date, true)}</span><span class="num">{fmt(-t.amount)}</span></li>{/each}</ul>
  </section>
</div>{/if}

<style>
  .notes { margin-top: 12px; } .who { padding: 0; font-size: inherit; color: var(--ink); }
  .hero .controls { flex: 1 1 520px; } .search { flex: 1 1 200px; max-width: 420px; }
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); align-items: start; }
  .shops { list-style: none; margin: -8px; padding: 0; columns: 2 380px; column-gap: 18px; } .shops li { break-inside: avoid; } .shops button { display: flex; width: 100%; gap: 14px; align-items: center; text-align: left; border-color: transparent; background: none; padding: 9px 10px; font-weight: 500; } .shops button:hover { background: var(--press); } .shops [aria-pressed='true'] { background: var(--press); border-color: var(--line); }
  .name { display: flex; align-items: center; gap: 12px; } .more { margin-top: 18px; } .one { position: sticky; top: 24px; } .name { font-size: 26px; font-weight: 600; letter-spacing: -0.02em; margin-bottom: 16px; } .one h2 { margin-top: 20px; } .one :global(.graph) { margin-top: 22px; } .one :global(dl) { flex: none; margin-left: -22px; } .one :global(dl > :first-child) { border: 0; } .rows > li { padding: 8px 0; }
  @media (max-width: 1100px) { .cols { grid-template-columns: minmax(0, 1fr); } .one { position: static; order: -1; } }
  @media (max-width: 760px) { .one :global(dl) { margin-left: -14px; } }
</style>
