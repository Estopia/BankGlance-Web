<script>
  // How your last pay is being shared out, ticking itself off as the money moves.
  import { BGExtra } from './bg.js';
  import { data, go, say, called, payee } from './store.svelte.js';
  import { fmt, niceDate, longDate, plural, pence, pounds, values } from './format.js';
  import Bar from './Bar.svelte';
  const S = $derived(data.S), p = $derived(BGExtra.payShare(data.input, S.share, S.ticks)), total = $derived(p.lines.length);
  let editing = $state(null);
  async function save(e, id) {
    e.preventDefault();
    const el = e.target, f = values(el), amount = pence(f.amount);
    if (!f.name.trim() || !(amount > 0)) return say('Add what it is for and an amount.');
    if (await go('saveShare', { id, name: f.name, amount, to: f.to || null }, id ? 'Saved' : `${f.name.trim()} added`)) { editing = null; if (!id) el.reset(); }
  }
  const title = (l) => (l.type === 'bills' ? 'Bills' : l.type === 'saver' ? `Into ${l.a.name}` : l.name);
  const note = (l) => (l.type === 'bills' ? (l.left ? `${l.moved ? `${fmt(l.moved)} paid, ` : ''}${plural(l.left, 'bill')} to go: ${l.list.slice(0, 3).map((b) => called(b.name)).join(', ')}${l.left > 3 ? ' and more' : ''}` : 'All paid')
    : l.type === 'saver' ? (l.done ? `${fmt(l.moved)} has gone in` : `${l.moved ? `${fmt(l.moved)} in so far, next` : 'Goes in'} ${longDate(l.on)}`)
    : l.a ? (l.done ? `${fmt(l.moved)} has gone into ${l.a.name}` : l.moved ? `${fmt(l.moved)} into ${l.a.name} so far` : `Move it to ${l.a.name}, then log in there`) : l.done ? 'Done' : 'Tick it when you have done it');
</script>

{#snippet form(x)}
  <form onsubmit={(e) => save(e, x?.id)} novalidate><label class="name">What it's for<input name="name" maxlength="60" autocomplete="off" value={x?.name || ''} placeholder="Holiday" /></label><label>Amount<input name="amount" inputmode="decimal" autocomplete="off" value={x ? pounds(x.amount) : ''} placeholder="0.00" style="width:110px" /></label>
    <label>Goes to<select name="to" value={x?.to || ''}><option value="">Nowhere, I'll tick it</option>{#each data.accounts.filter((a) => a.kind !== 'everyday') as a (a.id)}<option value={a.id}>{a.name} ({a.bank})</option>{/each}</select></label>
    <button>{x ? 'Save' : 'Add'}</button>{#if x}<button type="button" class="link small" onclick={() => (editing = null)}>Cancel</button><button type="button" class="link small" onclick={() => go('removeShare', { id: x.id }, 'Removed')}>Remove</button>{/if}</form>
{/snippet}

<section class="card" id="payday">
  <div class="top"><div><h2>Payday checklist</h2>{#if p.pay}<p class="muted">{fmt(p.pay.amount)} from {payee(p.pay)} on {longDate(p.pay.date)}{p.others.length ? `, and ${fmt(p.money - p.pay.amount)} from ${plural(p.others.length, 'other income')}${p.due ? `. ${p.due === p.money - p.pay.amount ? 'That' : `${fmt(p.due)} of that`} is still to come` : ''}` : ''}. {total ? `${p.done} of ${total} done.` : ''}</p>{:else}<p class="muted">No pay has been read near your last payday. The list fills in when it lands, and you can add your own lines now.</p>{/if}</div>
    {#if p.pay}<p class="num rest"><strong class={{ bad: p.rest < 0 }}>{fmt(p.rest)}</strong><span class="sub">{p.rest < 0 ? p.others.length ? 'more than your income' : 'more than your pay' : `left to spend, ${fmt(p.perDay)} a day until ${niceDate(p.until)}`}</span></p>{/if}</div>
  {#if p.pay && p.others.length}<details class="from"><summary>What's counted as coming in: {fmt(p.money)}</summary><ul><li><span class="grow">{payee(p.pay)}<span class="sub">Landed {longDate(p.pay.date)}</span></span><span class="num">{fmt(p.pay.amount)}</span></li>{#each p.others as x (x.id)}<li><span class="grow">{called(x.name)}<span class="sub">{x.got && x.due ? `${fmt(x.got)} landed, ${fmt(x.due)} still to come` : x.got ? 'Landed' : 'Still to come'}</span></span><span class="num">{fmt(x.got + x.due)}</span></li>{/each}</ul></details>{/if}
  {#if p.pay && total}<Bar part={p.done / total} label="{p.done} of {total} done" />{/if}
  {#if total}<ul>{#each p.lines as l (l.id)}<li>{#if editing === l.id}{@render form(l.own)}{:else}<label class={['check', { done: l.done }]}><input type="checkbox" checked={l.done} disabled={l.type !== 'own' || (l.auto && l.done && l.moved >= l.amount)} onchange={(e) => go('tick', { key: l.key, on: e.target.checked })} /><span class="grow"><span class="what">{title(l)}</span><span class="sub">{note(l)}</span></span></label><span class="num">{fmt(l.amount)}{#if l.own}<button class="link small" aria-label="Change {l.name}" onclick={() => (editing = l.id)}>Change</button>{/if}</span>{/if}</li>{/each}</ul>
  {:else if S.share?.length}<ul>{#each S.share as x (x.id)}<li>{#if editing === x.id}{@render form(x)}{:else}<span class="grow">{x.name}</span><span class="num">{fmt(x.amount)}<button class="link small" aria-label="Change {x.name}" onclick={() => (editing = x.id)}>Change</button></span>{/if}</li>{/each}</ul>{/if}
  <details><summary>Add a line of your own</summary>{@render form(null)}</details>
</section>

<style>
  .top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 32px; margin-bottom: 14px; } .top h2 { margin-bottom: 4px; } .top > div { flex: 1 1 320px; } .top > .rest { flex: 0 1 auto; margin-left: auto; } .rest strong { font-size: 24px; font-weight: 600; letter-spacing: -0.015em; }
  ul { list-style: none; margin: 16px 0 0; padding: 0; display: grid; gap: 0 40px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); } li { display: flex; gap: 12px; align-items: start; padding: 10px 0; border-top: 1px solid var(--line); min-width: 0; }
  .check { flex: 1; align-items: start; font-size: 15px; color: var(--ink); min-width: 0; } .check input { width: 18px; height: 18px; margin: 2px 4px 0 0; accent-color: var(--series); flex: none; } .done .what { color: var(--soft); text-decoration: line-through; } .num .link { display: block; margin-left: auto; padding-right: 0; }
  details { margin-top: 12px; } .from { margin: 0 0 14px; } .from ul { margin-top: 8px; } .name { flex: 1 1 160px; max-width: 300px; } .name input { width: 100%; }
</style>
