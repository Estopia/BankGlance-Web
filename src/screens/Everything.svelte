<script>
  import Sticky from '../lib/Sticky.svelte';
  import { BG, BGPlans } from '../lib/bg.js';
  import { data, go, say } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, age, pence, total, KINDS } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Coming from '../lib/Coming.svelte';
  import Latest from '../lib/Latest.svelte';
  import LineChart from '../lib/LineChart.svelte';
  let editing = $state(null);

  const all = $derived(total(data.accounts));
  // Worked out once for all time, then cut to the dates picked.
  let since = $state('all'), table = $state(false);
  const ever = $derived(BGPlans.history(data.accounts, data.S.tx, data.transfers, data.S.snapshots, today(), true));
  const past = $derived.by(() => { if (since === 'all') return ever; const from = BG.addDays(today(), -since); return { points: ever.points.filter((p) => p.date >= from), held: ever.held.filter((x) => x.from > from) }; });
  const changed = $derived(past.points.filter((p, i, l) => !i || i === l.length - 1 || p.total !== l[i - 1].total).reverse());
  const groups = $derived(Object.entries(KINDS).map(([kind, name]) => { const list = data.accounts.filter((a) => a.kind === kind).sort((a, b) => (b.balance || 0) - (a.balance || 0)); return { kind, name, list, sum: total(list) }; }).filter((g) => g.list.length));
  // Two columns of about the same height.
  const columns = $derived.by(() => {
    const cols = [{ size: 0, list: [] }, { size: 0, list: [] }];
    for (const g of [...groups].sort((a, b) => b.list.length - a.list.length)) { const c = cols[0].size <= cols[1].size ? cols[0] : cols[1]; c.list.push(g); c.size += g.list.length + 1.3; }
    return cols.filter((c) => c.list.length);
  });
  const share = $derived(groups.filter((g) => g.sum > 0));
  const whole = $derived(share.reduce((s, g) => s + g.sum, 0));

  async function save(e, a) {
    e.preventDefault();
    const p = pence(new FormData(e.target).get('balance'));
    if (p == null) return say('Type an amount like 250.00');
    if (await go('editAccount', { id: a.id, balance: p }, 'Updated')) editing = null;
  }
</script>

{#if !data.accounts.length}
  <section class="card"><h2>No accounts yet</h2><p>Log in to a bank, or add things like Premium Bonds by hand in Settings.</p></section>
{:else}
  <div class="page fill">
  <div class="left">
  <section class="hero">
    <h1>Everything you have</h1>
    <p class="big">{fmt(all)}</p>
    {#if whole}
      <div class="share" aria-hidden="true">{#each share as g (g.kind)}<i style:flex-grow={g.sum} style:background="var(--{g.kind})" title="{g.name}: {fmt(g.sum)}"></i>{/each}</div>
      <ul class="key">{#each share as g (g.kind)}<li><i style:background="var(--{g.kind})"></i>{g.name} <span class="muted">{Math.round((g.sum / whole) * 100) || 'under 1'}%</span></li>{/each}</ul>
    {/if}
  </section>
  <section class="card tall">
    <div class="split over"><h2>Over time</h2>{#if ever.points.length > 1}<select aria-label="How far back" bind:value={since}><option value="all">All time</option><option value="365">The last 12 months</option><option value="90">The last 3 months</option></select>{/if}</div>
    {#if past.points.length > 1}
      <LineChart points={past.points} />
      {#if since === 'all'}<p class="muted small note">Goes back to {niceDate(past.points[0].date, true)}, the oldest that's been read. To go further, scroll back through more payments in your bank or import a statement in <a href="#setup">Settings</a>.</p>{/if}
      {#if past.held.length}
        <p class="muted small note">The dashed part is an estimate. Older payments have not been read for every account, so those are kept at their oldest known balance.</p>
        <details><summary>Which accounts are estimated</summary><ul class="rows">{#each past.held as x}<li><span class="grow">{x.name}</span><span class="muted small">known from {niceDate(x.from, true)}</span></li>{/each}</ul></details>
      {/if}
      <details bind:open={table}><summary>Show as a table</summary>{#if table}<table><tbody><tr><th>Date</th><th class="num">Total</th></tr>{#each changed as p (p.date)}<tr><td>{niceDate(p.date, true)}</td><td class="num">{p.sure ? '' : 'about '}{fmt(p.total)}</td></tr>{/each}</tbody></table>{/if}</details>
    {:else}<p class="muted">A graph appears here once some payments have been read. Open an account in your bank to read them.</p>{/if}
  </section>
  </div>
  <div class="mid">
  <div class="pair">
    {#each columns as c}<div class="stack">{#each c.list as g (g.kind)}
      <section class="card spread">
        <h2 class="split"><span><i class="dot" style:background="var(--{g.kind})"></i>{g.name}</span><span class="num">{fmt(g.sum)}</span></h2>
        <ul class="rows">
          {#each g.list as a (a.id)}
            <li>
              <Badge bank={a.bank} />
              <span class="grow">{a.name}<span class="sub">{[a.bank, a.balanceAt && age(a.balanceAt) !== 'today' && `updated ${age(a.balanceAt)}`].filter(Boolean).join(', ')}</span><Sticky on="acc" at={a.id} name={a.name} small /></span>
              {#if editing === a.id}
                <form onsubmit={(e) => save(e, a)}><!-- svelte-ignore a11y_autofocus --><input name="balance" aria-label="Balance for {a.name}" inputmode="decimal" autofocus value={a.balance == null ? '' : (a.balance / 100).toFixed(2)} /><button class="primary">Save</button><button type="button" class="link" onclick={() => (editing = null)}>Cancel</button></form>
              {:else}
                <button class="amount num" title="Change this balance" aria-label="{a.balance == null ? 'No balance' : fmt(a.balance)}, edit the balance for {a.name}" onclick={() => (editing = a.id)}>{a.balance == null ? 'No balance' : fmt(a.balance)}</button>
              {/if}
            </li>
          {/each}
        </ul>
      </section>
    {/each}</div>{/each}
  </div>
  <Coming />
  </div>
  <Latest />
  </div>
{/if}

<style>
  .page, .left, .mid { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 1fr); }
  .pair { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr)); } .amount { border-color: transparent; background: none; font-weight: 400; padding: 5px 9px; margin-right: -10px; } .amount:hover { background: var(--press); border-color: transparent; }
  .left { grid-template-rows: auto minmax(0, 1fr); } .mid { align-content: start; }
  @media (min-width: 1500px) { .page { grid-template: 'left mid' 1fr 'latest mid' auto / minmax(0, 1fr) minmax(0, 1fr); } .left { grid-area: left; } .mid { grid-area: mid; } .page > :global(:last-child) { grid-area: latest; } }
  @media (min-width: 2200px) { .page { grid-template: 'left mid latest' 1fr / minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 0.55fr); } .mid { grid-template-rows: auto 1fr; } }
  .share { display: flex; gap: 2px; height: 14px; margin-top: 18px; } .share i { flex: 1 1 0; min-width: 4px; } .share i:first-child { border-radius: calc(var(--round) * 7px) 0 0 calc(var(--round) * 7px); } .share i:last-child { border-radius: 0 calc(var(--round) * 7px) calc(var(--round) * 7px) 0; } .share i:only-child { border-radius: calc(var(--round) * 7px); }
  .key { list-style: none; margin: 10px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 20px; font-size: 14px; } .key i, .dot { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 8px; }
  .note { margin-top: 12px; } .note a { color: inherit; } .over { align-items: center; margin-bottom: 14px; } .over h2 { margin: 0; } details { margin-top: 8px; }
  li form { flex-wrap: nowrap; align-items: center; } li form input { width: 110px; }
</style>
