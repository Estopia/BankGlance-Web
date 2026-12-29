<script>
  import { BG, BGPlans } from '../lib/bg.js';
  import { data, go, payee, called, catName } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, monthName, plural } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Facts from '../lib/Facts.svelte';
  import InOut from '../lib/InOut.svelte';
  import Bar from '../lib/Bar.svelte';
  import Compare from '../lib/Compare.svelte';
  import Report from '../lib/Report.svelte';
  import Worth from '../lib/Worth.svelte';
  import Prices from '../lib/Prices.svelte';
  import Icon from '../lib/Icon.svelte';
  const { monthTotals, monthOf, shiftMonth } = BGPlans;
  const now = monthOf(today());
  let month = $state(now), report = $state(false);

  const S = $derived(data.S);
  const real = $derived(BGPlans.realTx(S.tx, data.transfers, data.accounts));
  const months = $derived([...new Set([now, ...real.map((t) => monthOf(t.date))])].sort().reverse());
  const m = $derived(months.includes(month) ? month : now), prev = $derived(shiftMonth(m, -1));
  // Part of a month is only fair against the same part of the last one.
  const toDay = $derived(m === now ? +today().slice(8) : 31);
  const a = $derived(monthTotals(real, S.learned, m)), b = $derived(monthTotals(real, S.learned, prev, toDay));
  const hasPrev = $derived(!!(b.in || b.out));
  const against = $derived(m === now ? `the first ${plural(toDay, 'day')} of ${monthName(prev)}` : monthName(prev));
  const change = (v, w) => (v === w ? 'Same as before' : `${fmt(Math.abs(v - w))} ${v > w ? 'more' : 'less'}`);
  const cats = $derived([...new Set([...Object.keys(a.cats), ...Object.keys(b.cats)])].sort((x, y) => (a.cats[y] || 0) - (a.cats[x] || 0)));
  const max = $derived(Math.max(1, ...cats.map((c) => a.cats[c] || 0)));
  const byId = $derived(Object.fromEntries(data.accounts.map((x) => [x.id, x])));
  const biggest = $derived(real.filter((t) => t.amount < 0 && monthOf(t.date) === m).sort((x, y) => x.amount - y.amount).slice(0, 5));
  const list = $derived(months.slice(0, 12).map((x) => ({ x, ...monthTotals(real, S.learned, x) })));
  const graph = $derived(list.slice(0, 6).reverse());
  const gaps = $derived.by(() => {
    const first = {}, from = (hasPrev ? prev : m) + '-07';
    for (const t of S.tx) if (!first[t.acc] || t.date < first[t.acc]) first[t.acc] = t.date;
    return data.accounts.filter((x) => x.kind === 'everyday' && x.balance && (!first[x.id] || first[x.id] > from)).map((x) => (first[x.id] ? `${called(x.name)} only goes back to ${niceDate(first[x.id], true)}` : `${called(x.name)} has no transactions read`));
  });
  const regular = $derived(BGPlans.regulars(BG.findRecurring(real, data.transfers, today(), S.learned), S.regular, S.cancelled)), subs = $derived(regular.shown), billed = $derived(new Set(S.bills.flatMap((b) => [b.key, BG.merchant(b.name)])));
</script>

{#if !real.length}
  <section class="card"><h2>No transactions yet</h2><p>Open an account in your bank so its transactions get read.</p></section>
{:else if report}<Report month={m} close={() => (report = false)} />
{:else}
  <section class="hero top">
    <div>
      <h1>{a.kept < 0 ? 'Spent more than came in' : 'Kept'} in {monthName(m)}{m === now ? ' so far' : ''}</h1>
      <p class={['big', a.kept < 0 && 'bad']}>{fmt(Math.abs(a.kept))}</p>
    </div>
    <Facts items={[{ name: 'Came in', value: fmt(a.in), note: hasPrev && change(a.in, b.in) }, { name: 'Went out', value: fmt(a.out), note: hasPrev && change(a.out, b.out) }, a.in > 0 && { name: 'Share kept', value: `${Math.max(0, Math.round((a.kept / a.in) * 100))}%` }]} />
    <label>Month<select bind:value={() => m, (v) => (month = v)}>{#each months as x}<option value={x}>{monthName(x)}</option>{/each}</select></label><button class="make" onclick={() => (report = true)}>Report to print</button>
  </section>
  <p class="muted small under">{hasPrev ? `Compared with ${against}.` : `Nothing read for ${against} to compare with.`} Money moved between your own accounts is left out.{#if gaps.length}{' '}<span class="bad">Some payments may be missing. {gaps.join('; ')}.</span>{/if}</p>
  <div class="two fill">
    <div class="stack"><section class="card">
      <h2>Where it went</h2>
      {#each cats as c (c)}
        {const v = $derived(a.cats[c] || 0)}{const w = $derived(b.cats[c] || 0)}
        <div class="cat"><p class="split"><span><Icon cat={c} small />{catName(c)}</span><span class="num">{#if hasPrev}<span class="muted small">{v === w ? 'same as before' : `${fmt(Math.abs(v - w))} ${v > w ? 'more' : 'less'}`}</span>{/if} {fmt(v)}</span></p><Bar part={v / max} /></div>
      {:else}<p class="muted">No spending read.</p>{/each}
    </section>
    {#if biggest.length}<section class="card spread"><h2>Biggest payments</h2><ul class="rows">{#each biggest as t (t.id)}<li><Badge bank={byId[t.acc]?.bank} /><Icon t={t} /><span class="grow">{payee(t)}<span class="sub">{niceDate(t.date)}, {catName(BG.categorise(t, S.learned))}</span></span><span class="num">{fmt(-t.amount)}</span></li>{/each}</ul></section>{/if}</div>
    <section class="card tall months">
      <h2>Month by month</h2>
      {#if graph.length > 1}
        <InOut list={graph} />
      {:else}<p class="muted">A graph appears here once two months have been read.</p>{/if}
    </section>
  <div class="stack subs"><section class="card">
    <h2>Subscriptions and monthly payments</h2>
    {#if subs.length}
      <p class="cost">{fmt(subs.reduce((s, x) => s + x.amount, 0))} a month, or {fmt(subs.reduce((s, x) => s + x.yearly, 0))} a year.</p>
      <ul class="rows">{#each subs as x (x.id)}<li><Icon desc={x.name} /><span class="grow">{called(x.name)}<span class="sub">Around day {x.day}, {fmt(x.yearly)} a year{x.times === 1 ? '. Seen once so far, so this is a guess' : ''}</span>{#if x.jump}<span class={['small', 'note', x.jump > x.amount && 'bad']}>Last payment was {fmt(x.jump)} on {niceDate(x.jumpOn)}, usually {fmt(x.amount)}</span><span class="choose"><button class="link small" onclick={() => go('setRegular', { key: x.key, price: x.jump, was: x.amount }, `${called(x.name)} is now ${fmt(x.jump)} a month`)}>That's the new price</button><button class="link small" onclick={() => go('setRegular', { key: x.key, once: x.jumpOn }, `Keeping ${called(x.name)} at ${fmt(x.amount)}`)}>Just a one-off</button></span>{:else if x.was}<span class={['small', x.amount > x.was && 'bad']}>{x.amount > x.was ? 'Up' : 'Down'} from {fmt(x.was)} on {niceDate(x.since)}</span>{/if}</span><span class="num">{fmt(x.amount)}</span>{#if billed.has(x.key)}<span class="muted small">In bills</span>{:else}<button onclick={() => go('addBill', { name: x.name, amount: x.amount, day: x.day, key: x.key }, 'Added to bills')}>Add to bills</button>{/if}<button class="link small" aria-label="You cancelled {called(x.name)}" onclick={() => confirm(`Have you cancelled ${called(x.name)} with the company? BankGlance can't do it for you, but it will tell you if it charges again.`) && go('cancelSub', { key: x.key, name: x.name, amount: x.amount }, `You'll see it in Checks if ${called(x.name)} charges you again`)}>Cancelled</button><button class="link small" aria-label="Remove {called(x.name)} from this list" onclick={() => go('setRegular', { key: x.key, name: x.name, hide: true }, billed.has(x.key) ? `${called(x.name)} removed. It's still in your bills, which you can change in Settings` : `${called(x.name)} removed`)}>Remove</button></li>{/each}</ul>
    {:else}<p class="muted">Payments that repeat each month show up here once two months of transactions have been read.</p>{/if}
    {#if regular.hidden.length}<details><summary>Removed ({regular.hidden.length})</summary><ul class="rows">{#each regular.hidden as x (x.key)}<li><Icon desc={x.name} /><span class="grow">{called(x.name)}</span><button class="link small" aria-label="Put {called(x.name)} back" onclick={() => go('setRegular', { key: x.key, hide: false }, `${called(x.name)} is back on the list`)}>Put back</button></li>{/each}</ul></details>{/if}
  </section>
  <Prices />
  <section class="card"><h2>In, out and kept</h2>
      <div class="scroll"><table><tbody><tr><th>Month</th><th class="num">In</th><th class="num">Out</th><th class="num">Kept</th></tr>{#each list as t (t.x)}<tr><td>{monthName(t.x)}</td><td class="num">{fmt(t.in)}</td><td class="num">{fmt(t.out)}</td><td class={['num', t.kept < 0 && 'bad']}>{fmt(t.kept)}</td></tr>{/each}</tbody></table></div>
  </section></div>
  </div>
  <Worth />
  {#if months.length > 1}<div class="pair"><Compare {months} /></div>{/if}
{/if}

<style>
  .top label { margin-left: auto; } .under { margin: -10px 4px 0; } .two { align-items: stretch; }
  .cat + .cat { margin-top: 16px; } .cat p { margin: 0 0 6px; } .cat .small { margin-right: 8px; }
  @media (max-width: 1520px) { .subs { grid-column: 1 / -1; } }
  .note { display: block; } .choose { display: flex; flex-wrap: wrap; gap: 0 12px; margin-left: -4px; } .subs details { margin-top: 14px; }
  @media (max-width: 560px) { .subs .rows > li { flex-wrap: wrap; } .subs .rows .grow { flex-basis: 60%; } }
  .cost { margin-bottom: 14px; }
</style>
