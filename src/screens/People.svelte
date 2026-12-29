<script>
  import { BGFun, BGPlans } from '../lib/bg.js';
  import { data, go, say, called, arrive } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, age, plural, pence, pounds, proper } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Facts from '../lib/Facts.svelte';
  import OweForm from '../lib/OweForm.svelte';
  import Sticky from '../lib/Sticky.svelte';
  import InOut from '../lib/InOut.svelte';
  import Merge from '../lib/Merge.svelte';
  import Same from '../lib/Same.svelte';
  const order = { total: (a, b) => b.given + b.got - a.given - a.got, given: (a, b) => b.given - a.given, got: (a, b) => b.got - a.got, last: (a, b) => (b.last || '').localeCompare(a.last || ''), owed: (a, b) => Math.abs(debt[b.key]?.left || 0) - Math.abs(debt[a.key]?.left || 0) };
  const at = arrive('people');
  let search = $state(''), since = $state('all'), by = $state('total'), key = $state(at.key || null), more = $state(!!at.key), count = $state(30);
  const from = $derived(since === 'all' ? null : since === 'year' ? `${today().slice(0, 4)}-01-01` : BGPlans.shiftMonth(today().slice(0, 7), -11) + '-01');
  // Debts always look at everything, whatever dates are picked for the totals.
  const debt = $derived(Object.fromEntries(BGFun.owed(data.input, data.S.debts).map((d) => [d.key, d])));
  const toMe = $derived(Object.values(debt).filter((d) => d.left > 0)), byMe = $derived(Object.values(debt).filter((d) => d.left < 0));
  const all = $derived.by(() => {
    const read = BGFun.people(data.input, from), seen = new Set(read.map((p) => p.key));
    // Someone added by hand might have no bank payments at all.
    return [...read, ...Object.values(debt).filter((d) => !seen.has(d.key)).map((d) => ({ key: d.key, name: d.name, given: 0, got: 0, left: 0, list: [], aside: [], descs: [d.who], months: [], maybe: true, sure: true, last: null }))];
  });
  const q = $derived(search.trim().toLowerCase());
  // Searching looks through every name, so nobody is out of reach.
  const list = $derived(all.filter((x) => (q ? `${x.name} ${x.list.map((t) => t.desc).join(' ')}`.toLowerCase().includes(q) : x.key === key || (more ? x.maybe || debt[x.key] : x.sure || debt[x.key]))).sort(order[by]));
  const extra = $derived(all.filter((x) => x.maybe && !x.sure && !debt[x.key]).length);
  const x = $derived(list.find((p) => p.key === key) || list[0]), same = $derived(x ? BGFun.sameAs(x, all) : []);
  const byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a]))), start = $derived(data.S.tx.reduce((m, t) => (m && m < t.date ? m : t.date), null));
  const d = $derived(x ? debt[x.key] : null), mark = $derived(Object.fromEntries((data.S.debts || []).filter((m) => m.tx && !m.who).map((m) => [m.tx, m]))), auto = $derived(Object.fromEntries((d?.events || []).filter((e) => e.kind === 'auto').map((e) => [e.tx.id, Math.abs(e.change)])));
  // Everything that isn't one of their own payments: shares, things added by hand, and settling up.
  const extras = $derived((d?.events || []).filter((e) => ['share', 'hand', 'settled'].includes(e.kind)));
  const said = (e) => (e.kind === 'share' ? `Their share of ${called(e.tx.desc)}, ${fmt(-e.tx.amount)}` : e.kind === 'settled' ? 'Settled up' : e.note || (e.change > 0 ? 'They owe you' : 'You owe them'));
  const owes = (n, p) => (n > 0 ? `Owes you ${fmt(n)}` : n < 0 ? `You owe ${p ? 'them ' : ''}${fmt(-n)}` : 'All settled');
  function setMark(t, type) { go('markDebt', { tx: t.id, type: type || null, ...(type === 'split' && { amount: Math.ceil(Math.abs(t.amount) / 2) }) }, type === 'split' ? 'Set to half. Change it if that is wrong' : 'Saved'); }
  function setShare(t, e) { const amount = pence(e.target.value); amount > 0 ? go('markDebt', { tx: t.id, type: 'split', amount }, 'Saved') : say('Type an amount like 20'); }
  const settle = () => confirm(`Mark everything with ${name(x)} as settled?`) && go('addDebt', { who: x.descs[0] || d.who, type: 'settled', amount: Math.abs(d.left), date: today() }, 'Settled');
  let adding = $state(false);
  const name = (p) => proper(p.name), sum = (l) => l.reduce((n, t) => n + Math.abs(t.amount), 0);
  const verdict = (p) => (p.left > 0 ? `You've given ${fmt(p.left)} more` : p.left < 0 ? `They've given ${fmt(-p.left)} more` : 'Even');
  // Someone who only ever pays you, such as an employer or a council, gets totals like a shop's.
  const payer = $derived(!!x && x.got > 0 && !x.given), taxFrom = `${BGPlans.taxYear(today())}-04-06`;
  // Someone spelt another way. Whatever dates are picked, all their payments move.
  const everyone = $derived(from ? BGFun.people(data.input) : all), whole = $derived(x && (everyone.find((p) => p.key === x.key) || x));
  const keysOf = (p) => p.descs.map((d) => BGPlans.nameKey(d));
  async function join(p) { const into = name(x); if (await go('merge', { keys: [...keysOf(whole), ...keysOf(everyone.find((o) => o.key === p.key) || p)], name: into }, `Added to ${into}`)) merged(into); }
  function merged(into) { key = BGFun.personKey({ names: { [BGPlans.nameKey(into)]: into } }, into); }
</script>

<section class="hero top"><div><h1 class="title">People</h1><p class="muted">{start ? `From payments read since ${niceDate(start, true)}` : 'No payments read yet'}</p></div>
  {#if toMe.length || byMe.length}<Facts items={[{ name: "You're owed", value: fmt(toMe.reduce((n, p) => n + p.left, 0)), note: plural(toMe.length, 'person').replace('persons', 'people') }, { name: 'You owe', value: fmt(-byMe.reduce((n, p) => n + p.left, 0)), note: plural(byMe.length, 'person').replace('persons', 'people') }]} />{/if}
  <div class="controls"><label class="search">Search any name<input type="search" bind:value={search} oninput={() => ((count = 30), (key = null))} /></label>
    <label>From<select bind:value={since}><option value="all">All of it</option><option value="12">The last 12 months</option><option value="year">This year</option></select></label>
    <label>Order by<select bind:value={by}><option value="total">Most money</option><option value="given">Most given</option><option value="got">Most received</option><option value="last">Latest</option><option value="owed">Most owed</option></select></label></div>
</section>
{#if !q}<Same only="person" done={merged} />{/if}
{#if !x}<section class="card"><p class="muted">{q ? 'No payments with that name have been read. Try just the surname, or scroll further back in your bank.' : 'Nobody yet. Payments to and from people show up here.'}</p>{#if !q && extra && !more}<button class="more" onclick={() => (more = true)}>Show {plural(extra, 'name')} that might be people</button>{/if}<details class="note"><summary>Add someone yourself</summary><OweForm done={() => (search = '')} /></details></section>{:else}
<div class="cols fill">
  <section class="card tall one">
    <h2 class="name">{name(x)}</h2>
    {#if d}<div class="debt"><p><strong class={d.left > 0 ? 'good' : d.left < 0 ? 'bad' : 'muted'}>{owes(d.left, true)}</strong>{#if d.left}<span class="sub">Since {niceDate(d.since, true)}. {d.left > 0 ? 'Anything they send you' : 'Anything you send them'} takes it down by itself.</span>{/if}</p>{#if d.left}<button onclick={settle}>Mark as settled</button>{/if}</div>{/if}
    {#key x.key}<Sticky on="person" at={x.descs[0]} name={name(x)} button />{/key}
    <Facts items={payer ? [{ name: "They've paid you", value: fmt(x.got), note: `${plural(x.list.length, 'payment')} since ${niceDate(x.first, true)}` }, { name: 'Each time', value: fmt(Math.round(x.got / x.list.length)), note: 'on average' }, { name: 'This tax year', value: fmt(whole.list.filter((t) => t.date >= taxFrom).reduce((n, t) => n + t.amount, 0)), note: `since ${niceDate(taxFrom, true)}` }, { name: 'Latest', value: fmt(x.list[0].amount), note: niceDate(x.last, true) }] : [{ name: "You've given", value: fmt(x.given), note: plural(x.list.filter((t) => t.amount < 0).length, 'payment') }, { name: "They've given you", value: fmt(x.got), note: plural(x.list.filter((t) => t.amount > 0).length, 'payment') }, { name: 'Difference', value: fmt(Math.abs(x.left)), note: verdict(x) }]} />
    {#if x.aside.length}<p class="small note">{plural(x.aside.length, 'payment')} with this name, {fmt(sum(x.aside))} in all, {x.aside.length === 1 ? 'is' : 'are'} left out as moves between your own accounts. If that's wrong, change it in <a href="#transactions">Transactions</a>.</p>{/if}
    {#each same as p (p.key)}<div class="note split"><span class="small">Is {name(p)} the same person? {fmt(p.given)} given, {fmt(p.got)} received.</span><button onclick={() => join(p)}>Yes, add them together</button></div>{/each}
    <details class="note" bind:open={adding}><summary>{d ? 'Add something else owed' : 'Add something owed'}</summary><OweForm who={x.descs[0] || x.name} name={name(x)} done={() => (adding = false)} /></details>
    {#if extras.length}<h3>Shares and other amounts</h3><ul class="rows">{#each extras as e (e.id)}<li><span class="grow">{said(e)}<span class="sub">{niceDate(e.date, true)}</span></span><span class={['num', e.change > 0 && 'good']}>{fmt(e.change, { plus: true })}</span><button class="link small" aria-label="Remove {said(e)}" onclick={() => go('removeDebt', { id: e.id }, 'Removed')}>Remove</button></li>{/each}</ul>{/if}
    {#if x.list.length}<InOut list={x.months} only={payer} words={['They gave you', 'You gave them']} />
      <h3>Every payment</h3>
      <ul class="rows">{#each x.list.slice(0, count) as t (t.id)}<li><Badge bank={byId[t.acc]?.bank} small /><span class="grow">{niceDate(t.date, true)}<span class="sub">{t.desc}</span>{#if auto[t.id]}<span class="sub">{fmt(auto[t.id])} of this counted as {t.amount > 0 ? 'paying you back' : 'paying them back'}</span>{/if}</span>{#if mark[t.id]?.type === 'split'}<label class="share">{t.amount < 0 ? 'They owe' : 'You owe'}<input inputmode="decimal" value={pounds(mark[t.id].amount)} onchange={(e) => setShare(t, e)} /></label>{/if}<select class="mark" aria-label="What the {fmt(Math.abs(t.amount))} on {niceDate(t.date)} was" value={mark[t.id]?.type || ''} onchange={(e) => setMark(t, e.target.value)}><option value="">Not marked</option><option value="loan">{t.amount < 0 ? 'I lent it' : 'I borrowed it'}</option><option value="split">{t.amount < 0 ? 'They owe part' : 'I owe part'}</option><option value="gift">Gift</option><option value="none">Not a debt</option></select><span class={['num', { good: t.amount > 0 }]}>{fmt(t.amount, { plus: true })}</span></li>{/each}</ul>
      {#if x.list.length > count}<button class="more" onclick={() => (count += 60)}>Show more ({x.list.length - count} left)</button>{/if}{/if}
    <Merge keys={keysOf(whole)} name={name(x)} done={merged} />
  </section>
  <section class="card">
    <ul class="people">{#each list.slice(0, 200) as p (p.key)}<li><button aria-pressed={p.key === x.key} onclick={() => ((key = p.key), (count = 30))}><span class="grow">{name(p)}<span class="sub">Gave {fmt(p.given)}, got {fmt(p.got)}{p.last ? `, last ${age(p.last)}` : ''}</span>{#if debt[p.key]?.left}<span class={['sub', debt[p.key].left > 0 ? 'good' : 'bad']}>{owes(debt[p.key].left)}</span>{/if}</span><span class={['num', { good: p.left < 0 }]}>{fmt(-p.left, { plus: true })}</span></button></li>{/each}</ul>
    {#if !q && extra}<button class="more" onclick={() => (more = !more)}>{more ? 'Show only people' : `Show ${plural(extra, 'more name')} that might be people`}</button>{/if}
    <details class="note"><summary>Add someone who isn't here</summary><OweForm done={(who) => { search = ''; key = BGFun.personKey(data.input, who); }} /></details>
  </section>
</div>{/if}

<style>
  .hero .controls { flex: 1 1 520px; } .search { flex: 1 1 200px; max-width: 420px; }
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); align-items: start; }
  .people { list-style: none; margin: -8px; padding: 0; columns: 2 380px; column-gap: 18px; } .people li { break-inside: avoid; } .people button { display: flex; width: 100%; gap: 14px; align-items: center; text-align: left; border-color: transparent; background: none; padding: 9px 10px; font-weight: 500; } .people button:hover { background: var(--press); } .people [aria-pressed='true'] { background: var(--press); border-color: var(--line); }
  .debt { display: flex; flex-wrap: wrap; gap: 10px 18px; justify-content: space-between; align-items: center; margin-bottom: 18px; } .debt strong { font-size: 20px; font-weight: 600; letter-spacing: -0.01em; } .mark { width: 150px; min-height: 34px; padding-block: 4px; font-size: 14px; } .share input { width: 90px; min-height: 34px; padding-block: 4px; } .sub.good { color: var(--good); } .sub.bad { color: var(--bad); }
  .more { margin-top: 18px; } .name { font-size: 26px; letter-spacing: -0.02em; margin-bottom: 16px; overflow-wrap: anywhere; } h3 { font-size: 15px; font-weight: 600; margin: 22px 0 6px; } a { color: inherit; } .note { margin-top: 16px; border-top: 1px solid var(--line); padding-top: 14px; } .note.split { align-items: center; flex-wrap: wrap; gap: 10px; }
  .one :global(.key) { margin: 22px 0 10px; } .one :global(dl) { flex: none; margin-left: -22px; } .one :global(dl > :first-child) { border: 0; } .rows > li { padding: 8px 0; } .rows .sub { overflow-wrap: anywhere; }
  @media (max-width: 1100px) { .cols { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 760px) { .one .rows > li:has(.mark) { flex-wrap: wrap; } .one .rows > li:has(.mark) .grow { flex-basis: calc(100% - 60px); } .mark { margin-left: 36px; } .one .rows > li:has(.mark) .num { margin-left: auto; } .one :global(dl) { margin-left: -14px; } }
</style>
