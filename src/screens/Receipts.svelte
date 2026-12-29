<script>
  // Receipts and warranties, with a warning before you can't take something back.
  import { BG, BGExtra, BGFun } from '../lib/bg.js';
  import { data, go, make, say, payee, arrive } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, plural, pence, pounds, values } from '../lib/format.js';
  import { view } from '../lib/look.svelte.js';
  import { shrink, savePhoto, getPhoto } from '../lib/photo.js';
  import Facts from '../lib/Facts.svelte';
  import Icon from '../lib/Icon.svelte';
  const S = $derived(data.S), all = $derived(BGExtra.receiptList(S.receipts, S.tx)), start = arrive('receipts').tx || null;
  let find = $state(''), only = $state(''), picked = $state(start), editing = $state(null), open = $state(null), busy = $state(false), added = $state(0), photos = $state({});
  const list = $derived(all.filter((r) => !only || `${r.name} ${r.t ? payee(r.t) : ''}`.toLowerCase().includes(only.trim().toLowerCase())));
  const buys = $derived([...S.tx].filter((t) => t.amount < 0 && !data.transfers.has(t.id)).sort((a, b) => (a.date < b.date ? 1 : -1))), t = $derived(picked && S.tx.find((x) => x.id === picked));
  const near = $derived.by(() => { const q = find.trim().toLowerCase(); return q ? buys.filter((x) => `${payee(x)} ${x.desc} ${BG.fmt(-x.amount)} ${niceDate(x.date)}`.toLowerCase().includes(q)).slice(0, 5) : []; });
  // Bigger things bought in the last month with no receipt yet. Bills and subscriptions are left out.
  const missing = $derived.by(() => { const chose = BGFun.choice(data.input), has = new Set(all.map((r) => r.tx)), since = BG.addDays(today(), -30); return buys.filter((x) => x.amount <= -3000 && x.date >= since && !has.has(x.id) && chose(x) && BG.partsOf(x, S.learned).some((p) => !['Groceries', 'Eating out', 'Cash', 'Transport'].includes(p.cat))).sort((a, b) => a.amount - b.amount).slice(0, 6); });
  const covered = $derived(all.filter((r) => r.coverIn >= 0 && r.coverIn != null)), returns = $derived(all.filter((r) => r.backIn >= 0 && r.backIn != null).sort((a, b) => a.backIn - b.backIn));
  $effect(() => { for (const r of all) if (r.photo && photos[r.id] === undefined) { photos[r.id] = null; getPhoto(r.id).then((d) => { photos[r.id] = d || ''; }); } });
  async function save(e, r) {
    e.preventDefault();
    const el = e.target, f = values(el), file = el.elements.photo.files[0], amount = f.amount ? pence(f.amount) : null;
    if (!f.name.trim()) return say('Add what it is.');
    if (f.amount && !(amount > 0)) return say('Check the amount.');
    busy = true;
    try {
      const pic = file ? await shrink(file) : null, tx = r ? r.tx : picked;
      const got = await make('saveReceipt', { id: r?.id, name: f.name, tx, on: f.on, amount, back: f.back || null, cover: f.cover || null, ...((pic || !r) && { photo: !!pic }) });
      if (!got) return;
      if (pic) { if (await savePhoto(got.id, pic)) photos[got.id] = pic; else await make('saveReceipt', { id: got.id, name: f.name, tx, on: f.on, amount, back: f.back || null, cover: f.cover || null, photo: false }); }
      say(r ? 'Saved' : `${f.name.trim()} added`); editing = null;
      if (!r) { picked = null; find = ''; added++; }
    } catch (err) { say(err.message); } finally { busy = false; }
  }
  const plus = (e, name, n, unit) => { const f = e.target.closest('form').elements, on = f.on.value || today(); f[name].value = unit === 'year' ? BG.addDays(`${+on.slice(0, 4) + n}${on.slice(4) === '-02-29' ? '-03-01' : on.slice(4)}`, -1) : BG.addDays(on, n); };
  const left = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 60 ? `in ${n} days` : `in ${Math.round(n / 30.4)} months`);
</script>

{#snippet form(r)}
  {const from = $derived(r ? r.t : t)}
  <form onsubmit={(e) => save(e, r)} novalidate>
    <label class="wide">What it is<input name="name" maxlength="80" autocomplete="off" value={r?.name || (from ? payee(from) : '')} placeholder="Headphones" /></label><label>Cost<input name="amount" inputmode="decimal" autocomplete="off" value={r?.amount ? pounds(r.amount) : from ? pounds(-from.amount) : ''} placeholder="0.00" style="width:110px" /></label><label>Bought on<input name="on" type="date" max={today()} value={r?.on || from?.date || today()} /></label>
    <label>Last day to return it<input name="back" type="date" value={r?.back || ''} /><span class="quick">{#each [14, 28, 30] as n (n)}<button type="button" class="link small" onclick={(e) => plus(e, 'back', n)}>{n} days</button>{/each}</span></label>
    <label>Warranty ends<input name="cover" type="date" value={r?.cover || ''} /><span class="quick">{#each [1, 2, 5] as n (n)}<button type="button" class="link small" onclick={(e) => plus(e, 'cover', n, 'year')}>{plural(n, 'year')}</button>{/each}</span></label>
    <label class="wide">{r?.photo ? 'Change the photo' : 'Photo of the receipt'}<input name="photo" type="file" accept="image/*" /></label>
    <button class="primary" disabled={busy}>{busy ? 'Saving' : r ? 'Save' : 'Add'}</button>{#if r}<button type="button" class="link small" onclick={() => (editing = null)}>Cancel</button><button type="button" class="link small" onclick={() => go('removeReceipt', { id: r.id }, 'Removed')}>Remove</button>{/if}
  </form>
{/snippet}

<section class="hero top"><div><h1 class="title">Receipts</h1><p class="muted">Proof you bought it, and when you can still take it back</p></div>
  {#if all.length}<Facts items={[{ name: 'Kept', value: plural(all.length, 'receipt') }, { name: 'Under warranty', value: String(covered.length), note: fmt(covered.reduce((n, r) => n + (r.amount || 0), 0)) + ' worth' }, { name: 'Next to return by', value: returns[0] ? niceDate(returns[0].back) : 'None', note: returns[0]?.name }]} />{/if}</section>
<div class="cols fill">
  <section class="card"><div class="split head"><h2>Your receipts</h2>{#if all.length > 3}<input type="search" placeholder="Find one" aria-label="Find a receipt" bind:value={only} />{/if}</div>
    {#if list.length}<ul class={['grid', list.length < 3 && 'few']}>{#each list as r (r.id)}<li class={{ big: editing === r.id }}>{#if editing === r.id}{@render form(r)}{:else}
      {#if r.photo}{#if view.hidden}<span class="none">Photo hidden with your amounts</span>{:else if photos[r.id]}<button class="pic" aria-label="Open the photo of {r.name}" onclick={() => (open = r)}><img src={photos[r.id]} alt="Receipt for {r.name}" /></button>{:else}<span class="none">{photos[r.id] === '' ? 'Photo missing' : 'Opening'}</span>{/if}{:else}<span class="none">No photo</span>{/if}
      <div><p class="split"><strong>{r.name}</strong>{#if r.amount}<span class="num">{fmt(r.amount)}</span>{/if}</p><p class="small muted">{r.t ? `${payee(r.t)}, ` : ''}{niceDate(r.on, true)}</p>
        {#if r.back}<p class={['small', r.warn === 'back' && 'bad']}>{r.backIn < 0 ? `Could be returned until ${niceDate(r.back, true)}` : `Return it by ${niceDate(r.back)}, ${left(r.backIn)}`}</p>{/if}{#if r.cover}<p class={['small', r.warn === 'cover' && 'bad']}>{r.coverIn < 0 ? `Warranty ended ${niceDate(r.cover, true)}` : `Warranty ends ${niceDate(r.cover, true)}, ${left(r.coverIn)}`}</p>{/if}
        <button class="link small" aria-label="Change {r.name}" onclick={() => (editing = r.id)}>Change</button></div>{/if}</li>{/each}</ul>
    {:else}<p class="muted">{all.length ? 'Nothing matches that.' : 'None yet. Add one from a payment, or by hand for something bought with cash.'}</p>{/if}
  </section>
  <div class="stack"><section class="card" id="add"><h2>Add a receipt</h2>
    {#if t}<p class="split from"><span>For {payee(t)}, {fmt(-t.amount)} on {niceDate(t.date)}</span><button class="link small" onclick={() => (picked = null)}>Not this one</button></p>{:else}<label class="find">Which payment? Leave empty if it was cash<input type="search" bind:value={find} autocomplete="off" placeholder="Shop or amount" /></label>{#if near.length}<div class="near">{#each near as x (x.id)}<button onclick={() => { picked = x.id; find = ''; }}><Icon t={x} /><span class="grow">{payee(x)}<span class="sub">{niceDate(x.date, true)}</span></span><span class="num">{fmt(-x.amount)}</span></button>{/each}</div>{:else if find.trim()}<p class="small muted">No payment matches that.</p>{/if}{/if}
    {#key `${picked}|${added}`}{@render form(null)}{/key}</section>
    {#if missing.length}<section class="card"><h2>Bought lately, no receipt yet</h2><ul class="rows">{#each missing as x (x.id)}<li><Icon t={x} /><span class="grow">{payee(x)}<span class="sub">{niceDate(x.date)}</span></span><span class="num">{fmt(-x.amount)}</span><button class="small" aria-label="Add a receipt for {payee(x)}" onclick={() => { picked = x.id; find = ''; document.getElementById('add').scrollIntoView({ block: 'nearest' }); }}>Add</button></li>{/each}</ul></section>{/if}
    <section class="card"><h2>How it works</h2><p>You're told 3 days before the last day to return something, and 2 weeks before a warranty ends. Switch the notification on in <a href="#setup">Settings</a>.</p><p class="muted small">Photos stay in this Chrome, made smaller to save space. Locked backups include them.</p></section></div>
</div>
{#if open}<div class="full" role="dialog" aria-label="Photo of {open.name}" aria-modal="true"><button class="primary" onclick={() => (open = null)} {@attach (el) => el.focus()}>Close</button><img src={photos[open.id]} alt="Receipt for {open.name}" /></div>{/if}
<svelte:window onkeydown={(e) => { if (e.key === 'Escape') open = null; }} />

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); } .head { align-items: center; margin-bottom: 14px; } .head h2 { margin: 0; } .grid { list-style: none; margin: 0; padding: 0; display: grid; gap: 22px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)); } .grid li { display: grid; gap: 10px; align-content: start; min-width: 0; } .grid li.big { grid-column: 1 / -1; } .grid p { margin: 0 0 2px; } .grid .link { padding-left: 0; }
  .pic, .none { height: 170px; border-radius: calc(var(--round) * 10px); border: 1px solid var(--line); background: var(--press); overflow: hidden; width: 100%; padding: 0; } .pic img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; } .none { display: grid; place-items: center; color: var(--soft); font-size: 13px; }
  form { align-items: flex-start; } form > button { margin-top: 24px; } .wide { flex: 1 1 200px; } .wide input { width: 100%; } input[type='file'] { height: auto; padding: 7px; color: var(--soft); } input::file-selector-button { font: inherit; color: var(--ink); background: var(--press); border: 1px solid var(--line); border-radius: calc(var(--round) * 7px); padding: 4px 11px; margin-right: 10px; cursor: pointer; } .few { grid-template-columns: repeat(auto-fill, minmax(min(100%, 420px), 1fr)); } .few .pic, .few .none { height: 420px; } .few .none { height: 170px; } .quick { display: flex; gap: 4px; } a { color: inherit; } .find { margin-bottom: 12px; } .near { display: grid; gap: 6px; margin-bottom: 14px; } .near button { display: flex; gap: 12px; align-items: center; text-align: left; } .from { margin-bottom: 12px; align-items: center; }
  .full { position: fixed; inset: 0; z-index: 9; background: #060b17ee; display: grid; grid-template-rows: auto minmax(0, 1fr); justify-items: center; gap: 14px; padding: 18px; } .full img { max-width: 100%; max-height: 100%; object-fit: contain; border-radius: calc(var(--round) * 8px); }
  @media (max-width: 1100px) { .cols { grid-template-columns: minmax(0, 1fr); } }
</style>
