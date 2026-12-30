<script>
  import { BG, BGFun, BGWatch, BGKeep } from '../lib/bg.js';
  import { data, go, say, payee, catName, arrive, work } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, monthName, plural, proper } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import TagPick from '../lib/TagPick.svelte';
  import KeepSearch from '../lib/KeepSearch.svelte';
  import Several from '../lib/Several.svelte';
  import TxEdit from '../lib/TxEdit.svelte';
  import Name from '../lib/Name.svelte';
  import Facts from '../lib/Facts.svelte';
  import Sticky from '../lib/Sticky.svelte';
  import Icon from '../lib/Icon.svelte';
  const at = arrive('transactions');
  let search = $state(at.search || ''), acc = $state(at.acc || ''), cat = $state(at.cat || ''), tag = $state(at.tag || ''), range = $state(at.range || (at.from || at.to ? 'own' : 'all')), from = $state(at.from || ''), to = $state(at.to || ''), shown = $state(150);
  const CATS = $derived([...data.cats.filter((c) => !c.hidden), { id: 'Transfer', name: 'Transfer' }]);
  const catOf = (t) => (data.transfers.has(t.id) ? 'Transfer' : t.skip ? 'skip' : BG.categorise(t, data.S.learned));
  const showCat = (c) => (c === 'skip' ? 'Not counted' : catName(c));
  // One that's hidden, or not counted, still shows on the payments that have it.
  const choices = (c) => (CATS.some((x) => x.id === c) ? CATS : [{ id: c, name: showCat(c) }, ...CATS]);
  const tags = $derived(data.S.tags || []), tagsOf = (t) => tags.filter((x) => data.S.tagged?.[t.id]?.includes(x.id));
  let panel = $state(''), editing = $state(null), ticked = $state.raw(new Set());
  const many = $derived(panel === 'many'), flip = (id) => { const s = new Set(ticked); if (!s.delete(id)) s.add(id); ticked = s; };
  const shut = () => { panel = ''; ticked = new Set(); };
  const q = $derived({ words: search, acc, cat, tag, range, from: range === 'own' ? from : '', to: range === 'own' ? to : '' });
  const narrowed = $derived(!!(search || acc || cat || tag || (range !== 'all' && (range !== 'own' || from || to))));
  function use(x) { ({ words: search, acc, cat, tag, range, from, to } = x); shown = 150; panel = ''; }
  function save() {
    const rows = list.map((t) => [t.date, payee(t), t.desc, t.amount / 100, showCat(catOf(t)), name(t.acc) || '', byId[t.acc]?.bank || '', tagsOf(t).map((x) => x.name).join('; '), data.S.notes?.[t.id] || '', partsOf(t).map((p) => `${catName(p.cat)} ${(p.amount / 100).toFixed(2)}`).join('; ')]);
    const url = URL.createObjectURL(new Blob([BGWatch.csv(['Date', 'Name', 'Bank wording', 'Amount (£)', 'Category', 'Account', 'Bank', 'Tags', 'Note', 'Split up'], rows)], { type: 'text/csv' })), a = document.createElement('a');
    a.href = url; a.download = `bankglance-payments-${today()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    panel = ''; say(`Saved ${plural(rows.length, 'payment')} to your downloads`);
  }
  const byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a])));
  const name = (id) => byId[id]?.name;
  const list = $derived(BGKeep.findTx(data.input, q, data.S));
  // What a search comes to, without moves between your own accounts.
  const sums = $derived(narrowed && list.length ? BGKeep.searchTotal(data.input, q, data.S) : null), got = $derived(sums?.list.filter((t) => t.amount > 0).length), spent = $derived(sums ? sums.count - got : 0);
  const each = (n, times) => (times > 1 ? `${plural(times, 'payment')}, about ${fmt(Math.round(n / times))} each` : plural(times, 'payment'));
  // A card for each month, so a wide window can show several side by side.
  const months = $derived.by(() => {
    const by = new Map(), count = {};
    for (const t of list) count[t.date.slice(0, 7)] = (count[t.date.slice(0, 7)] || 0) + 1;
    for (const t of list.slice(0, shown)) { const m = t.date.slice(0, 7); if (!by.has(m)) by.set(m, { m, count: count[m], rows: [] }); by.get(m).rows.push(t); }
    return [...by.values()];
  });
  // Says how a transfer was spotted, so a wrong one is easy to see.
  function note(t) {
    const x = data.transfers.get(t.id);
    if (!x) return null;
    return name(x.other) ? `Transfer ${t.amount < 0 ? 'to' : 'from'} ${name(x.other)}` : { savings: 'Transfer to or from savings', usual: 'Usually your own money', you: 'Marked as a transfer by you' }[x.why] || 'Transfer';
  }
  // Few places take things back after three months.
  const recent = BG.addDays(today(), -90);
  const refunds = $derived(Object.fromEntries(BGWatch.refunds(data.input, data.S.refunds).map((r) => [r.tx, r])));
  // Who owes you for each payment, and whether they've since paid everything back.
  const people = $derived(BGFun.people(data.input).filter((p) => p.maybe)), owed = $derived(BGFun.owed(data.input, data.S.debts));
  const shares = $derived.by(() => {
    const by = {};
    for (const p of owed) for (const e of p.events) if (e.tx?.amount < 0 && ['share', 'loan', 'split'].includes(e.kind)) (by[e.tx.id] ||= []).push({ id: e.id, name: proper(p.name), amount: e.change, mark: e.kind !== 'share', paid: p.left <= 0 });
    return by;
  });
  const canSplit = (t) => t.amount < 0 && !data.transfers.has(t.id) && byId[t.acc]?.kind === 'everyday';
  const can = (t) => { const own = !data.transfers.has(t.id); return { owe: canSplit(t), parts: own && t.amount < 0, note: true, tag: own, back: canSplit(t) && (!!refunds[t.id] || t.date >= recent), work: own && t.amount < 0, why: true }; };
  // Only worth spelling out when there's more than one part.
  const partsOf = (t) => { const l = t.parts?.length && !t.skip && !data.transfers.has(t.id) ? BG.partsOf(t, data.S.learned) : []; return l.length > 1 || (l[0] && l[0].cat !== catOf(t)) ? l : []; };
  async function setCat(t, c) {
    const same = payee(t);
    if (c === 'Transfer') return go('setTransfer', { id: t.id, on: true }, `"${same}" payments now count as transfers`);
    if (data.transfers.has(t.id)) await go('setTransfer', { id: t.id, on: false });
    go('setCategory', { id: t.id, cat: c }, `All "${same}" payments are now ${catName(c)}`);
  }
</script>

<section class="hero top"><div><h1 class="title">Transactions</h1><p class="muted">{plural(list.length, 'payment')}{narrowed ? ' found' : ' read so far'}</p></div>
<div class="controls">
  <label class="search">Search<input type="search" bind:value={search} oninput={() => (shown = 150)} /></label>
  <label>Account<select bind:value={acc} onchange={() => (shown = 150)}><option value="">All</option>{#each data.accounts as a}<option value={a.id}>{a.name}{a.bank ? ` (${a.bank})` : ''}</option>{/each}</select></label>
  <label>Category<select bind:value={cat} onchange={() => (shown = 150)}><option value="">All</option>{#each CATS as c (c.id)}<option value={c.id}>{c.name}</option>{/each}{#if data.S.rules?.some((r) => r.skip)}<option value="skip">Not counted</option>{/if}</select></label>
  {#if tags.length}<label>Tag<select bind:value={tag}><option value="">All</option>{#each tags as t (t.id)}<option value={t.id}>{t.name}</option>{/each}</select></label>{/if}
  <label>When<select name="when" bind:value={range} onchange={() => (shown = 150)}>{#each Object.entries(BGKeep.RANGES) as [id, label] (id)}<option value={id}>{label}</option>{/each}</select></label>{#if range === 'own'}<label>From<input type="date" bind:value={from} /></label><label>To<input type="date" bind:value={to} /></label>{/if}
  <button aria-expanded={panel === 'keep'} onclick={() => (panel = panel === 'keep' ? '' : 'keep')}>{narrowed ? 'Keep this search' : 'Kept searches'}</button>
  {#if list.length}<button aria-expanded={panel === 'tag'} onclick={() => (panel = panel === 'tag' ? '' : 'tag')}>Tag {narrowed ? `these ${list.length}` : 'them all'}</button><button aria-expanded={panel === 'export'} onclick={() => (panel = panel === 'export' ? '' : 'export')}>Export</button><button aria-expanded={many} onclick={() => (many ? shut() : ((panel = 'many'), (editing = null)))}>Change several</button>{/if}
</div></section>
{#if acc && data.S.accounts[acc]}{#key acc}<Sticky on="acc" at={acc} name={data.S.accounts[acc].name} button />{/key}{/if}
{#if many}<Several ids={ticked} found={list} cats={CATS} pick={(l) => (ticked = new Set(l))} close={shut} />
{:else if panel === 'keep'}<KeepSearch {q} {narrowed} {use} close={() => (panel = '')} />
{:else if panel === 'tag' && list.length}<section class="card"><h2>Tag {plural(list.length, 'payment')}</h2><TagPick ids={list.map((t) => t.id)} close={() => (panel = '')} /></section>
{:else if panel === 'export' && list.length}<section class="card"><h2>Export to a spreadsheet</h2><p>{narrowed ? `Saves the ${plural(list.length, 'payment')} you've searched for.` : `Saves all ${plural(list.length, 'payment')}. Search or pick dates first to save fewer.`} It opens in Excel, Numbers and Google Sheets.</p><p class="muted">The file isn't locked. Anyone who opens it can read your payments, so delete it when you're done.</p><button class="primary" onclick={save}>Save the file</button></section>{/if}
{#if sums?.count}<section class="card" id="sums"><Facts items={[got && { name: 'Paid to you', value: fmt(sums.in), note: each(sums.in, got) }, spent && { name: 'You paid', value: fmt(sums.out), note: each(sums.out, spent) }, got && spent && { name: 'Difference', value: fmt(sums.in - sums.out, { plus: true }), note: sums.in >= sums.out ? 'more came in' : 'more went out' }, { name: 'Latest', value: niceDate(sums.list[0].date, true), note: `${fmt(Math.abs(sums.list[0].amount))} ${sums.list[0].amount > 0 ? 'in' : 'out'}` }, { name: 'First', value: niceDate(sums.list.at(-1).date, true), note: 'the oldest that matches' }]} />{#if sums.left}<p class="muted small left-out">Leaves out {plural(sums.left, 'move')} between your accounts or not counted.</p>{/if}</section>{/if}
{#if !list.length}<section class="card"><p class="muted">Nothing to show. Open an account in your bank and its transactions will be read.</p></section>{/if}
<datalist id="people-known">{#each people as p (p.key)}<option value={proper(p.name)}></option>{/each}</datalist>
<div class="months">
{#each months as { m, count, rows } (m)}
  <section class="card scroll">
    <h2 class="split">{monthName(m)}<span class="muted small">{plural(count, 'payment')}</span></h2>
    <table class={{ many }}><tbody>
      <tr><th class="c-date">Date</th><th>What</th><th class="c-acc">Account</th><th class="c-cat">Category</th><th class="num c-num">Amount</th></tr>
      {#each rows as t (t.id)}
        <tr>
          <td class="date">{#if many}<label class="check"><input type="checkbox" aria-label="Tick {t.desc} on {niceDate(t.date)}" checked={ticked.has(t.id)} onchange={() => flip(t.id)} />{niceDate(t.date)}</label>{:else}{niceDate(t.date)}{/if}</td>
          <td class="what"><Icon {t} small /><Name desc={t.desc} interest={BG.isInterest(t)} /><button class="link small owe" aria-expanded={editing === t.id} aria-label="Edit {t.desc}" onclick={() => (editing = editing === t.id ? null : t.id)}>Edit</button>{#each tagsOf(t) as x (x.id)}<span class="tag">{x.name}</span>{/each}{#if data.S.notes?.[t.id]}<span class="small mine">{data.S.notes[t.id]}</span>{/if}{#if partsOf(t).length}<span class="sub">{partsOf(t).map((p) => `${fmt(p.amount)} ${catName(p.cat)}`).join(', ')}</span>{/if}{#if note(t)}<span class="sub">{note(t)}</span>{/if}{#if refunds[t.id]}<span class={['sub', refunds[t.id].state !== 'back' && 'due']}>{refunds[t.id].state === 'back' ? `Refunded ${niceDate(refunds[t.id].got.date)}` : `${fmt(refunds[t.id].amount)} should come back by ${niceDate(refunds[t.id].by)}`}</span>{/if}{#each shares[t.id] || [] as s (s.id)}<span class={['sub', !s.paid && 'due']}>{s.name}'s share is {fmt(s.amount)}{s.paid ? ', paid back' : ''}</span>{/each}</td>
          <td class="muted small"><span class="acc"><Badge bank={byId[t.acc]?.bank} small />{name(t.acc)}</span></td>
          <td><select aria-label="Category for {t.desc}" value={catOf(t)} onchange={(e) => setCat(t, e.target.value)}>{#each choices(catOf(t)) as c (c.id)}<option value={c.id} disabled={c.id === 'skip'}>{c.name}</option>{/each}</select></td>
          <td class={['num', t.amount > 0 && 'good']}>{fmt(t.amount, { plus: true })}<button class="link delete" title="Delete" aria-label="Delete {t.desc}" onclick={() => confirm(`Delete "${t.desc}" ${fmt(t.amount)}?`) && go('deleteTx', { id: t.id }, 'Deleted')}>×</button>{#if t.amount < 0 && !t.skip && !data.transfers.has(t.id) && work(-t.amount)}<span class="sub hours">{work(-t.amount).replace(' of work', '')}</span>{/if}</td>
        </tr>
        {#if editing === t.id}<tr class="open"><td colspan="5"><TxEdit {t} can={can(t)} {people} shares={shares[t.id] || []} refund={refunds[t.id]?.state === 'back' ? null : refunds[t.id]} close={() => (editing = null)} /></td></tr>{/if}
      {/each}
    </tbody></table>
  </section>
{/each}
</div>
{#if list.length > shown}<button onclick={() => (shown += 200)}>Show more ({list.length - shown} left)</button>{/if}

<style>
  #sums :global(dl > :first-child) { border: 0; padding-left: 0; } .left-out { margin: 14px 0 0; }
  .months { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 680px), 1fr)); align-items: start; } .months > section { min-width: 0; }
  .hero .controls { flex: 1 1 520px; max-width: 1250px; } .search { flex: 1 1 200px; max-width: 480px; }
  table { table-layout: fixed; min-width: 600px; } .c-date { width: 72px; } .c-acc { width: 27%; } .c-cat { width: 148px; } .c-num { width: 104px; } .acc { display: flex; align-items: center; gap: 8px; line-height: 1.3; }
  td.num { position: relative; } .delete { position: absolute; right: -21px; top: 50%; translate: 0 -50%; text-decoration: none; font-size: 17px; line-height: 1; padding: 6px 4px; }
  .many .c-date { width: 100px; } .date .check { color: inherit; font-size: inherit; }
  .date { white-space: nowrap; color: var(--soft); } .what { overflow-wrap: anywhere; min-width: 150px; }
  td select { border-color: transparent; padding: 3px 26px 3px 0; min-height: 0; font-size: 14px; background-position: right 6px center; width: 100%; background-color: transparent; } tr:hover td select { border-color: var(--line); }
  .num { font-weight: 600; } th.num { font-weight: 500; }
  .tag { display: inline-block; margin-left: 6px; padding: 1px 8px; border-radius: calc(var(--round) * 7px); background: var(--press); border: 1px solid var(--line); font-size: 12.5px; }
  .mine { display: block; } .owe { margin-left: 4px; padding: 0 4px; } .due { color: var(--good); } .open td { border-top: 0; padding-top: 0; }
  /* Too narrow for five columns: the account and category go underneath, so the amount always fits. */
  .months > section { container-type: inline-size; }
  @container (max-width: 640px) {
    table { display: block; min-width: 0; } tbody { display: block; } tr:has(> th) { display: none; }
    tr:not(.open, :has(> th)) { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; gap: 2px 12px; padding: 10px 22px 10px 0; border-top: 1px solid var(--line); }
    tr:not(.open) > td { border: 0; padding: 0; min-width: 0; } .date { grid-area: 1 / 1 / 2 / 3; font-size: 13px; } .what { grid-area: 2 / 1 / 3 / 3; } td.num { grid-area: 1 / 3 / 3 / 4; align-self: center; }
    td:nth-child(3) { grid-area: 3 / 1 / 4 / 2; align-self: center; } td:nth-child(4) { grid-area: 3 / 2 / 4 / 4; width: 150px; max-width: 100%; justify-self: end; } tr.open, .open td { display: block; }
  }
  @media (hover: hover) { td .delete { opacity: 0; } tr:hover .delete, td .delete:focus-visible { opacity: 1; } }
</style>
