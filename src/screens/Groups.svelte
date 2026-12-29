<script>
  // Shared costs for a trip, a flat or a night out, and the fewest payments that settle them.
  import { BG, BGDays, BGFun } from '../lib/bg.js';
  import { data, go, make, say, called } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, plural, pence, pounds } from '../lib/format.js';
  import { match } from '../lib/people.js';
  import Facts from '../lib/Facts.svelte';
  const S = $derived(data.S), all = $derived((S.groups || []).map((g) => ({ g, ...BGDays.groupSettle(data.input, g, S.debts) })).reverse()), people = $derived(BGFun.people(data.input).filter((p) => p.maybe));
  const fresh = () => ({ id: null, name: '', people: [{ name: '' }, { name: '' }] });
  let open = $state(null), form = $state(null), cost = $state(null);
  const x = $derived(all.find((y) => y.g.id === open) || all[0]), who = $derived(Object.fromEntries((x?.g.people || []).map((p) => [p.id, p.name]))), mine = $derived(all.map((y) => y.balance.me));
  const stale = $derived(x ? x.links.filter((l) => !l.done && !x.pays.some((p) => p.mine?.person === l.person)) : []);
  $effect(() => { if (!x && !form) form = fresh(); });
  // Your own payments, to save typing.
  const paid = $derived(S.tx.filter((t) => t.amount < 0 && !data.transfers.has(t.id) && S.accounts[t.acc]?.kind === 'everyday').sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 80));
  const blank = (g) => ({ id: null, what: '', amount: '', by: 'me', date: today(), even: true, who: g.people.map((p) => p.id), shares: {}, tx: '' });
  const c = $derived(cost || (x ? blank(x.g) : null)), typed = $derived(c && !c.even ? Object.values(c.shares).reduce((n, v) => n + (pence(v || '') || 0), 0) : 0);
  const edit = (change) => (cost = { ...c, ...change });
  function start(k) { cost = { id: k.id, what: k.what, amount: pounds(k.amount), by: k.by, date: k.date, even: !k.shares, who: [...k.who], shares: Object.fromEntries(Object.entries(k.shares || {}).map(([i, n]) => [i, pounds(n)])), tx: k.tx || '' }; document.querySelector('#cost')?.scrollIntoView({ block: 'nearest' }); }
  function pick(id) { const t = paid.find((y) => y.id === id); edit(t ? { tx: id, what: called(t.desc), amount: pounds(-t.amount), date: t.date, by: 'me' } : { tx: '' }); }
  async function saveCost(e) {
    e.preventDefault(); const amount = pence(c.amount);
    if (!c.what.trim() || !(amount > 0)) return say('Add what it was and how much.');
    const shares = c.even ? null : Object.fromEntries(Object.entries(c.shares).map(([k, v]) => [k, pence(v || '')]).filter(([, n]) => n > 0));
    if (shares && typed !== amount) return say(`Those amounts come to ${fmt(typed)}, not ${fmt(amount)}.`);
    if (await go('saveShared', { group: x.g.id, id: c.id, what: c.what, amount, by: c.by, who: $state.snapshot(c.who), shares, date: c.date, tx: c.tx || null }, 'Saved')) cost = null;
  }
  async function saveGroup(e) {
    e.preventDefault(); const r = await make('saveGroup', { id: form.id, name: form.name, people: $state.snapshot(form.people).filter((p) => p.name.trim()) });
    if (r) { open = r.id; form = null; cost = null; say('Saved'); }
  }
  const owe = (p) => { const name = who[p.mine.person], known = match(data.input, people, name); go('groupOwe', { group: x.g.id, person: p.mine.person, who: known?.descs[0] || name, amount: p.amount, dir: p.mine.dir, replace: p.link?.debt }, 'Added to Who owes who'); };
  const line = (p) => (p.from === 'me' ? `You pay ${who[p.to]}` : p.to === 'me' ? `${who[p.from]} pays you` : `${who[p.from]} pays ${who[p.to]}`);
  // Written from you, and always with real amounts, as it's for them.
  const message = () => [`${x.g.name}: ${BG.fmt(x.total)} altogether`, ...x.pays.map((p) => `${p.from === 'me' ? `I pay ${who[p.to]}` : `${who[p.from]} pays ${p.to === 'me' ? 'me' : who[p.to]}`} ${BG.fmt(p.amount)}`)].join('\n');
  const copy = () => navigator.clipboard.writeText(message()).then(() => say('Copied. Paste it into your chat.'), () => say("Chrome wouldn't copy it."));
  const splits = (k) => (k.back ? `To ${k.who[0] === 'me' ? 'you' : who[k.who[0]]}` : k.shares ? 'Split by amount' : k.who.length === x.g.people.length ? 'Split between everyone' : `Split between ${k.who.map((i) => (i === 'me' ? 'you' : who[i])).join(', ')}`);
</script>

<section class="hero top"><div><h1 class="title">Groups</h1><p class="muted">Split trips, bills and nights out</p></div>
  {#if all.length}<Facts items={[{ name: "You're owed", value: fmt(mine.reduce((n, v) => n + Math.max(0, v), 0)) }, { name: 'You owe', value: fmt(mine.reduce((n, v) => n + Math.max(0, -v), 0)) }, { name: 'Groups', value: String(all.length), note: `${all.filter((y) => !y.pays.length && y.total).length} settled` }]} />{/if}
  <button class="new" onclick={() => (form = fresh())}>New group</button></section>

{#if form}{@const f = form}
  <section class="card" id="group"><h2>{f.id ? 'Change the group' : 'New group'}</h2>
    <form class="stackform" onsubmit={saveGroup} novalidate><label>What's it for<input name="group-name" maxlength="60" autocomplete="off" placeholder="Weekend away" bind:value={form.name} /></label>
      <fieldset><legend class="small muted">Who's in it, apart from you</legend><div class="names">{#each form.people as p, i (i)}<div><input aria-label="Person {i + 1}" name="person" list="people-known" maxlength="60" autocomplete="off" placeholder="Sam Lee" bind:value={p.name} />{#if form.people.length > 1}<button type="button" class="link small" aria-label="Remove person {i + 1}" onclick={() => form.people.splice(i, 1)}>Remove</button>{/if}</div>{/each}</div></fieldset>
      <div class="controls"><button class="primary">Save group</button>{#if form.people.length < 11}<button type="button" onclick={() => form.people.push({ name: '' })}>Add another person</button>{/if}{#if x}<button type="button" class="link small" onclick={() => (form = null)}>Cancel</button>{/if}</div></form>
    <datalist id="people-known">{#each people as p (p.key)}<option value={called(p.descs[0])}></option>{/each}</datalist></section>
{/if}
{#if x}
<div class="cols fill">
  <div class="stack">
    <section class="card" id="settle"><h2 class="split">{x.g.name}<span class="muted small">{fmt(x.total)} altogether</span></h2>
      {#if x.pays.length}<ul class="rows">{#each x.pays as p (p.from + p.to)}<li><span class="grow">{line(p)}{#if p.same}<span class="sub">In <a href="#people">Who owes who</a>. It's ticked off when the money's seen</span>{/if}</span><strong class="num">{fmt(p.amount)}</strong>
          {#if p.mine && !p.same}<button onclick={() => owe(p)}>{p.link ? 'Update Who owes who' : 'Add to Who owes who'}</button>{/if}
          {#if !p.link}<button class="link small" aria-label="{line(p)}, already paid" onclick={() => go('saveShared', { group: x.g.id, amount: p.amount, by: p.from, who: [p.to], back: true }, 'Marked as paid')}>Paid</button>{/if}</li>{/each}</ul>
        <p class="small muted gap">That's the fewest payments that settle everyone up.</p><button onclick={copy}>Copy as a message</button>
      {:else}<p>{x.total ? 'Everyone is settled up.' : 'Add the first cost to see who owes what.'}</p>{/if}
      {#each stale as l (l.debt)}<p class="small note split"><span>Who owes who still has {fmt(l.amount)} for {who[l.person]} from this group, but it isn't needed now.</span><button class="link small" onclick={() => go('removeDebt', { id: l.debt }, 'Removed')}>Remove it</button></p>{/each}</section>
    <section class="card" id="each"><h2>Each person</h2><div class="scroll"><table><tbody><tr><th>Name</th><th class="num">Paid</th><th class="num">Their part</th><th class="num">Now</th></tr>{#each x.g.people as p (p.id)}<tr><td>{p.name}</td><td class="num">{fmt(x.paid[p.id])}</td><td class="num">{fmt(x.share[p.id])}</td><td class={['num', x.balance[p.id] > 0 ? 'good' : x.balance[p.id] < 0 ? 'bad' : 'muted']}>{x.balance[p.id] ? `${x.balance[p.id] > 0 ? 'Is owed' : 'Owes'} ${fmt(Math.abs(x.balance[p.id]))}` : 'Settled'}</td></tr>{/each}</tbody></table></div>
      <p class="gap"><button class="link small" onclick={() => (form = { id: x.g.id, name: x.g.name, people: x.g.people.filter((p) => p.id !== 'me').map((p) => ({ ...p })) })}>Change the group</button><button class="link small" onclick={() => confirm(`Remove ${x.g.name} and its costs? Anything already in Who owes who stays there.`) && go('removeGroup', { id: x.g.id }, 'Removed')}>Remove it</button></p></section>
  </div>
  <section class="card" id="costs"><h2>Costs</h2>
    {#if x.g.costs.length}<ul class="rows">{#each [...x.g.costs].sort((a, b) => (a.date < b.date ? 1 : -1)) as k (k.id)}<li><span class="grow">{k.what}<span class="sub">{k.by === 'me' ? 'You' : who[k.by]} paid, {niceDate(k.date, true)}. {splits(k)}</span></span><span class="num">{fmt(k.amount)}</span>{#if !k.back}<button class="link small" aria-label="Change {k.what}" onclick={() => start(k)}>Change</button>{/if}<button class="link small" aria-label="Remove {k.what}" onclick={() => go('removeShared', { group: x.g.id, id: k.id }, 'Removed')}>Remove</button></li>{/each}</ul>{:else}<p class="muted">None yet.</p>{/if}</section>
  <div class="stack">
    <section class="card" id="cost"><h2>{c.id ? 'Change a cost' : 'Add a cost'}</h2>
      <form onsubmit={saveCost} novalidate><label class="wide">From your payments<select value={c.tx} onchange={(e) => pick(e.target.value)}><option value="">Type it instead</option>{#each paid as t (t.id)}<option value={t.id}>{called(t.desc)}, {fmt(-t.amount)}, {niceDate(t.date)}</option>{/each}</select></label>
        <label class="wide">What was it<input name="what" maxlength="80" autocomplete="off" placeholder="Train tickets" value={c.what} oninput={(e) => edit({ what: e.target.value })} /></label><label>How much<input name="amount" inputmode="decimal" autocomplete="off" placeholder="0.00" value={c.amount} oninput={(e) => edit({ amount: e.target.value })} style="width:120px" /></label>
        <label>Who paid<select name="by" value={c.by} onchange={(e) => edit({ by: e.target.value })}>{#each x.g.people as p (p.id)}<option value={p.id}>{p.name}</option>{/each}</select></label><label>When<input name="date" type="date" max={today()} value={c.date} onchange={(e) => edit({ date: e.target.value })} /></label>
        <label>Split<select name="split" value={c.even ? 'even' : 'by'} onchange={(e) => edit({ even: e.target.value === 'even' })}><option value="even">Equally</option><option value="by">By amount</option></select></label>
        <fieldset><legend class="small muted">{c.even ? 'Who shared it' : 'How much each'}</legend><div class="who">{#each x.g.people as p (p.id)}{#if c.even}<label class="check"><input type="checkbox" name="who" checked={c.who.includes(p.id)} onchange={(e) => edit({ who: e.target.checked ? [...c.who, p.id] : c.who.filter((i) => i !== p.id) })} />{p.name}</label>{:else}<label>{p.name}<input name="share-{p.id}" inputmode="decimal" autocomplete="off" placeholder="0.00" value={c.shares[p.id] || ''} oninput={(e) => edit({ shares: { ...c.shares, [p.id]: e.target.value } })} /></label>{/if}{/each}</div>
          {#if !c.even}<p class="small muted">{fmt(typed)} of {fmt(Math.max(0, pence(c.amount || '') || 0))} shared out</p>{/if}</fieldset>
        <button class="primary">{c.id ? 'Save' : 'Add cost'}</button>{#if c.id}<button type="button" class="link small" onclick={() => (cost = null)}>Cancel</button>{/if}</form></section>
    {#if all.length > 1}<section class="card" id="others"><h2>Your groups</h2><ul class="rows">{#each all as y (y.g.id)}<li><button class="pick" aria-pressed={y.g.id === x.g.id} onclick={() => ((open = y.g.id), (cost = null))}><span class="grow">{y.g.name}<span class="sub">{plural(y.g.people.length, 'person').replace('persons', 'people')}, {fmt(y.total)}</span></span><span class={['num', y.balance.me > 0 ? 'good' : y.balance.me < 0 ? 'bad' : 'muted']}>{y.balance.me > 0 ? `Owed ${fmt(y.balance.me)}` : y.balance.me < 0 ? `You owe ${fmt(-y.balance.me)}` : 'Settled'}</span></button></li>{/each}</ul></section>{/if}
  </div>
</div>
{/if}

<style> .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 440px), 1fr)); } .new { margin-left: auto; } .gap { margin: 14px 0; } fieldset { border: 0; padding: 0; margin: 0; flex-basis: 100%; min-width: 0; } .who, .names { display: grid; gap: 10px 16px; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); margin-top: 8px; } .names { grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); } .names div { display: flex; gap: 8px; align-items: center; } .names input, .who label:not(.check) input { width: 100%; } .stackform { display: grid; gap: calc(var(--space) * 18px); align-items: stretch; } .stackform > label { max-width: 420px; } .wide { flex: 1 1 100%; } .wide select, .wide input { width: 100%; } a { color: inherit; } strong { font-weight: 600; } .note { border-top: 1px solid var(--line); margin-top: 14px; padding-top: 12px; }
  .pick { display: flex; width: 100%; gap: 14px; align-items: center; text-align: left; border-color: transparent; background: none; padding: 9px 10px; font-weight: 500; } .pick:hover, .pick[aria-pressed='true'] { background: var(--press); } @media (min-width: 850px) and (max-width: 1620px) { .cols > :last-child { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 400px), 1fr)); } } @media (max-width: 560px) { #settle li, #costs li { flex-wrap: wrap; } #settle .grow, #costs .grow { flex-basis: 60%; } } </style>
