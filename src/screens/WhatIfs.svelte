<script>
  // Plans you're thinking about, kept, and set beside how things are now. The real forecast never changes.
  import { BGAhead } from '../lib/bg.js';
  import { data, go, make, called } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, pence, pounds, plural } from '../lib/format.js';
  import Lines from '../lib/Lines.svelte';
  const S = $derived(data.S), plans = $derived(S.whatifs || []), { STARTERS } = BGAhead, near = (v) => fmt(Math.round(v / 100) * 100, { dp: 0 });
  let span = $state(365), off = $state.raw({}), open = $state(null), draft = $state(null);
  const has = $derived(data.accounts.some((a) => a.kind === 'everyday' && a.balance != null)), opts = $derived({ days: span, daily: S.daily ?? null });
  const real = (d) => ({ ...d, items: d.items.filter((x) => x.name.trim()).map((x) => ({ ...x, amount: String(x.amount).trim() ? pence(x.amount) : null, until: x.every === 'once' ? null : x.until || null })), stops: d.stops.filter((x) => x.from) });
  // The one you're changing shows on the chart as you type.
  const now = $derived(plans.map((p) => (draft && p.id === draft.id ? { ...real($state.snapshot(draft)), id: p.id } : p))), base = $derived(has ? BGAhead.whatIf(data.input, { items: [] }, opts) : null);
  const chosen = $derived(now.filter((p) => !off[p.id]).slice(0, 3)), shown = $derived(has ? chosen.map((p) => BGAhead.whatIf(data.input, p, opts)) : []), incomes = $derived((base?.f.income || []).filter((x) => x.count !== 'none' && !x.stopped));
  const edit = (p) => { open = p.id; draft = { id: p.id, name: p.name, items: p.items.map((x) => ({ ...x, amount: pounds(x.amount), until: x.until || '' })), stops: p.stops.map((x) => ({ ...x })) }; };
  async function start(id) { const r = await make('saveWhatIf', BGAhead.starter(id, today())); if (r) { draft = null; open = r.id; } }
  $effect(() => { if (open && !draft) { const p = plans.find((x) => x.id === open); if (p) edit(p); } });
  const close = () => { open = null; draft = null; };
  async function save(e) { e.preventDefault(); if (await go('saveWhatIf', real($state.snapshot(draft)), 'Saved')) close(); }
  const more = () => draft.items.push({ name: '', amount: '', way: 'out', every: 'month', date: today(), until: '' });
  const stop = (id) => draft.stops.find((x) => x.id === id)?.from || '', setStop = (id, from) => { draft.stops = [...draft.stops.filter((x) => x.id !== id), ...(from ? [{ id, from }] : [])]; };
  const flip = (id) => { off = { ...off, [id]: !off[id] }; };
</script>

{#snippet starters()}<div class="picks">{#each Object.entries(STARTERS) as [id, s] (id)}<button onclick={() => start(id)}>{id === 'own' ? 'Start with nothing' : s.name}</button>{/each}</div>{/snippet}

{#if !has}<section class="card"><h2>No everyday accounts yet</h2><p>Log in to the bank you spend from first. What-ifs start from what's in it.</p></section>
{:else if !plans.length}<section class="hero top"><div><h1 class="title">What if?</h1><p class="muted">Try out a big change and see what it does to your money over a year</p></div></section>
  <section class="card" id="new"><h2>What are you thinking about?</h2>{@render starters()}<p class="small muted gap">Each one starts with the usual things to think about, and no prices. Fill in the ones you know. Your real forecast stays as it is.</p></section>
{:else}
<section class="hero top"><div><h1 class="title">What if?</h1><p class="muted">Your real forecast stays as it is</p></div><div class="controls" id="new"><label>Add another<select value="" onchange={(e) => { start(e.target.value); e.target.value = ''; }}><option value="" disabled>Pick one</option>{#each Object.entries(STARTERS) as [id, s] (id)}<option value={id}>{id === 'own' ? 'Start with nothing' : s.name}</option>{/each}</select></label></div></section>
<div class="cols">
  <section class="card chart-card" id="chart"><div class="split"><h2>Your everyday money</h2><div class="spans" role="group" aria-label="How far ahead">{#each [[91, '3 months'], [182, '6 months'], [365, '12 months']] as [n, name] (n)}<button aria-pressed={span === n} onclick={() => (span = n)}>{name}</button>{/each}</div></div>
    <Lines series={[{ name: 'As things are', points: base.f.points }, ...shown.map((x) => ({ name: x.plan.name, points: x.f.points }))]} label="Everyday money over the next {span} days, as things are and with each plan. The figures are in the table." /></section>
  <section class="card" id="compare"><h2>Side by side</h2><div class="scroll"><table><tbody><tr><th>Plan</th><th class="num">Lowest</th><th class="num">Left at the end</th><th class="num">Each month</th><th class="num">One-off</th><th></th></tr>
    <tr><td>As things are</td><td class={['num', base.f.lowest.total < 0 && 'bad']}>{near(base.f.lowest.total)}<span class="sub">{niceDate(base.f.lowest.date)}</span></td><td class="num">{near(base.f.end.total)}</td><td></td><td></td><td></td></tr>
    {#each now as p (p.id)}{@const x = shown.find((y) => y.plan.id === p.id)}<tr><td><label class="check"><input type="checkbox" checked={!!x} disabled={!x && shown.length >= 3} onchange={() => flip(p.id)} />{p.name}</label>{#if x?.blank}<span class="sub">{plural(x.blank, 'price')} to fill in</span>{/if}</td>{#if x}<td class={['num', x.f.lowest.total < 0 && 'bad']}>{near(x.f.lowest.total)}<span class="sub">{x.f.below ? `Below zero from ${niceDate(x.f.below.date)}` : niceDate(x.f.lowest.date)}</span></td><td class="num">{near(x.f.end.total)}<span class="sub">{near(Math.abs(x.f.end.total - base.f.end.total))} {x.f.end.total < base.f.end.total ? 'less' : 'more'}</span></td><td class="num">{x.monthly ? fmt(x.monthly, { plus: true }) : ''}</td><td class="num">{x.once ? fmt(x.once, { plus: true }) : ''}</td>{:else}<td colspan="4" class="muted small">Tick it to compare. Up to three at once.</td>{/if}
      <td class="num"><button class="link small" aria-label="Change {p.name}" onclick={() => (open === p.id ? close() : edit(p))}>{open === p.id ? 'Close' : 'Change'}</button></td></tr>{/each}</tbody></table></div>
    <p class="small muted gap">A guess that gets rougher the further it goes. After about 6 months, treat it as a direction and not a figure.</p></section>
</div>
{#if draft}<section class="card" id="edit"><form onsubmit={save} novalidate><h2 class="split"><span>Change {draft.name || 'this plan'}</span></h2>
  <label class="who">Name<input maxlength="40" autocomplete="off" bind:value={draft.name} /></label>
  <ul class="items">{#each draft.items as x, i (i)}<li><label>What<input name="what" maxlength="40" autocomplete="off" bind:value={x.name} /></label><label>Amount<input name="amount" class="money" inputmode="decimal" autocomplete="off" bind:value={x.amount} /></label><label>Way<select bind:value={x.way}><option value="out">Going out</option><option value="in">Coming in</option></select></label><label>How often<select bind:value={x.every}><option value="once">Once</option><option value="week">Every week</option><option value="month">Every month</option></select></label><label>{x.every === 'once' ? 'On' : 'From'}<input type="date" bind:value={x.date} /></label>{#if x.every !== 'once'}<label>Until (optional)<input type="date" bind:value={x.until} /></label>{/if}<button type="button" class="link small" aria-label="Remove {x.name || 'this one'}" onclick={() => draft.items.splice(i, 1)}>Remove</button></li>{/each}</ul>
  <button type="button" onclick={more}>Add something</button>
  {#if incomes.length}<fieldset><legend>Does any pay stop? Put the first day without it.</legend><div class="stops">{#each incomes as x (x.id)}<label>{called(x.name)}<input type="date" value={stop(x.id)} onchange={(e) => setStop(x.id, e.target.value)} /></label>{/each}</div></fieldset>{/if}
  <div><button class="primary">Save</button><button type="button" class="link small" onclick={close}>Cancel</button><button type="button" class="link small" onclick={async () => { const id = draft.id; close(); await go('removeWhatIf', { id }, 'Removed'); }}>Remove the plan</button></div></form></section>{/if}{/if}

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); } .chart-card { min-height: clamp(440px, 52vh, 760px); display: flex; flex-direction: column; } .chart-card :global(.plot) { flex: 1; } .picks { display: flex; flex-wrap: wrap; gap: 8px; } .gap { margin-top: 14px; } .hero .controls { margin-left: auto; }
  .split > h2 { margin-bottom: 14px; } .spans { display: flex; gap: 6px; } .spans button { padding: 5px 11px; font-size: 13px; } .spans [aria-pressed='true'] { background: var(--button); color: var(--on-button); border-color: transparent; } td { vertical-align: top; } td .sub { white-space: nowrap; }
  #edit form { display: grid; gap: 16px; justify-items: start; } #edit h2 { margin: 0; } .who input { width: 260px; } .items { list-style: none; margin: 0; padding: 0; width: 100%; display: grid; gap: 12px 40px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 860px), 1fr)); } .items li { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; border-bottom: 1px solid var(--line); padding-bottom: 12px; } .items label:first-child { flex: 1 1 170px; } .items label:first-child input { width: 100%; }
  fieldset { border: 0; margin: 0; padding: 0; } legend { font-size: 13px; color: var(--soft); padding: 0 0 8px; } .stops { display: flex; flex-wrap: wrap; gap: 14px; }
  @media (max-width: 1300px) { .cols { grid-template-columns: minmax(0, 1fr); } } @media (max-width: 560px) { .split { flex-wrap: wrap; } }
</style>
