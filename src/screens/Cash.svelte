<script>
  import { BG, BGPlans } from '../lib/bg.js';
  import { data, go, say, catName, payee } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, monthName, plural, pence, pounds, values } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Bar from '../lib/Bar.svelte';
  import Facts from '../lib/Facts.svelte';
  import CashForm from '../lib/CashForm.svelte';
  import Icon from '../lib/Icon.svelte';
  const pot = $derived(BG.cashPot(data.raw)), byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a]))), sum = (l) => l.reduce((n, x) => n + x.amount, 0);
  const other = (d) => d.slice(0, 4) !== today().slice(0, 4);
  const spent = $derived(pot ? [...pot.log].reverse() : []), into = $derived(pot ? [...pot.into].reverse() : []);
  const cats = $derived.by(() => { const by = {}; for (const x of spent) by[x.cat] = (by[x.cat] || 0) + x.amount; return Object.entries(by).sort((a, b) => b[1] - a[1]); });
  const months = $derived.by(() => { const by = {}; for (const x of spent) (by[x.date.slice(0, 7)] ||= []).push(x); return Object.entries(by); });
  let changing = $state(false);
  async function start(e) {
    e.preventDefault();
    const f = values(e.target), amount = pence(f.have.trim() || '0');
    if (amount == null || amount < 0) return say('Type how much cash you have, like 20.');
    if (await go('startCash', { amount, from: f.from }, 'Cash pot saved')) changing = false;
  }
  async function given(e) {
    e.preventDefault();
    const el = e.target, f = values(el), amount = pence(f.got);
    if (!(amount > 0)) return say('Type how much you were given.');
    if (await go('getCash', { amount, who: f.who, date: f.date }, `${fmt(amount)} added to your pot`)) el.reset();
  }
</script>

{#snippet begin()}
  <form onsubmit={start} novalidate><label>Cash you had<input name="have" inputmode="decimal" autocomplete="off" placeholder="0.00" value={pot ? (pounds(data.S.cash.start) || '0') : ''} style="width:130px" /></label><label>On<input name="from" type="date" max={today()} value={pot?.from ?? today()} /></label><button class="primary">{pot ? 'Save' : 'Start'}</button>{#if pot}<button type="button" class="link small" onclick={() => (changing = false)}>Cancel</button>{/if}</form>
{/snippet}

{#if !pot}
  <section class="hero top"><div><h1 class="title">Cash</h1><p class="muted">Where your cash goes after the cash machine</p></div></section>
  <section class="card first"><h2>Start your cash pot</h2><p>Count what's in your wallet. Cash machine withdrawals from that day on are added by themselves, then you say what you spent it on.</p>{@render begin()}<p class="muted small note">Pick an earlier day to bring in withdrawals you've already made. Nothing is counted twice: what you log moves from Cash to its own category.</p></section>
{:else}
  <section class="hero top"><div><h1>Cash in your pot</h1><p class="big">{fmt(pot.left)}</p></div>
    <Facts items={[{ name: 'Taken out', value: fmt(sum(pot.into.filter((x) => x.kind === 'drawn'))), note: `Since ${niceDate(pot.from, other(pot.from))}` }, { name: 'Given to you', value: fmt(sum(pot.into.filter((x) => x.kind === 'got'))) }, { name: 'Spent', value: fmt(sum(spent)), note: plural(spent.length, 'thing') }]} /></section>
  <div class="cols">
    <section class="card"><h2>What you spent it on</h2><CashForm />
      {#if pot.missing}<p class="small bad gap">{fmt(pot.missing)} of this is more than your pot had on the day. Add cash you were given, or change what you started with.</p>{/if}
      {#each months as [m, list] (m)}<h3 class="split">{monthName(m)}<span>{fmt(sum(list))}</span></h3><ul class="rows">{#each list as x (x.id)}<li><span class="grow">{x.what || catName(x.cat)}<span class="sub">{niceDate(x.date)}{x.what ? `, ${catName(x.cat)}` : ''}</span></span><span class="num">{fmt(x.amount)}</span><button class="link small" aria-label="Remove {x.what || catName(x.cat)}, {niceDate(x.date)}" onclick={() => go('removeCash', { id: x.id }, 'Removed')}>Remove</button></li>{/each}</ul>
      {:else}<p class="muted gap">Nothing logged yet.</p>{/each}
    </section>
    <section class="card"><h2>What went in</h2>
      <ul class="rows">{#each into as x (x.id)}<li>{#if x.t}<Badge bank={byId[x.t.acc]?.bank} />{/if}<span class="grow">{x.kind === 'start' ? 'What you started with' : x.kind === 'got' ? x.who || 'Given to you' : payee(x.t)}<span class="sub">{niceDate(x.date, other(x.date))}{x.left < x.amount ? (x.left ? `, ${fmt(x.left)} left` : ', all spent') : ''}</span></span><span class="num">{fmt(x.amount)}</span>{#if x.kind === 'got'}<button class="link small" aria-label="Remove {fmt(x.amount)} from {x.who || 'someone'}" onclick={() => go('removeCash', { id: x.id }, 'Removed')}>Remove</button>{/if}</li>{:else}<li>Nothing yet. Your next cash machine withdrawal will show here.</li>{/each}</ul>
      <h3>Someone gave you cash</h3>
      <form onsubmit={given} novalidate><label>Amount<input name="got" inputmode="decimal" autocomplete="off" placeholder="0.00" style="width:100px" /></label><label class="grow">From<input name="who" maxlength="60" autocomplete="off" placeholder="Gran" /></label><label>Day<input name="date" type="date" value={today()} min={pot.from} max={today()} /></label><button>Add</button></form>
    </section>
    <div class="stack rest">
      <section class="card"><h2>By category</h2>{#if cats.length}<div class="cats">{#each cats as [c, n] (c)}<div><p class="split"><span><Icon cat={c} small />{catName(c)}</span><span class="num">{fmt(n)}</span></p><Bar part={n / cats[0][1]} /></div>{/each}</div>{:else}<p class="muted">Fills in as you log things.</p>{/if}</section>
      <section class="card"><h2>How it counts</h2><p>Cash you spend comes out of the oldest money in the pot. When that came from a cash machine, it moves from Cash to its own category, in the month you took it out.</p><p class="muted">Cash you started with or were given never went through your bank, so spending it only shows here.</p>
        {#if changing}{@render begin()}{:else}<div class="do"><button onclick={() => (changing = true)}>Change what you started with</button><button class="link small" onclick={() => confirm('Stop using the cash pot? What you logged is deleted, and withdrawals go back to counting as Cash.') && go('endCash', {}, 'Cash pot stopped')}>Stop using it</button></div>{/if}</section>
    </div>
  </div>
{/if}

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 440px), 1fr)); align-items: start; } .first { max-width: 720px; } .first form { margin-top: 16px; } .note { margin-top: 14px; }
  /* Two columns: these two sit side by side underneath. */
  @media (min-width: 1130px) and (max-width: 1650px) { .rest { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; align-items: start; } }
  h3 { font-size: 14px; font-weight: 600; margin: 22px 0 10px; } .gap { margin-top: 14px; } .cats { display: grid; gap: 16px; } .cats p { margin-bottom: 6px; } .grow input { width: 100%; } form .grow { flex: 1 1 130px; } .do { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-top: 16px; } .card > p + form { margin-top: 16px; }
</style>
