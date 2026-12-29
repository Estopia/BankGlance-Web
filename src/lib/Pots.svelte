<script>
  // One savings account split into named pots. Only BankGlance knows about them, so nothing moves at the bank.
  import { BGExtra } from './bg.js';
  import { data, go, say } from './store.svelte.js';
  import { fmt, plural, pence, pounds, values } from './format.js';
  import Bar from './Bar.svelte';
  import Badge from './Badge.svelte';
  const S = $derived(data.S), list = $derived(BGExtra.potList(S.pots, data.accounts)), can = $derived(data.accounts.filter((a) => a.kind === 'savings' || a.kind === 'everyday' || a.kind === 'regular').sort((a, b) => (a.kind === 'savings' ? 0 : 1) - (b.kind === 'savings' ? 0 : 1)));
  let editing = $state(null);
  async function save(e, p) {
    e.preventDefault();
    const el = e.target, f = values(el), amount = pence(f.amount || '0'), target = f.target ? pence(f.target) : null;
    if (!f.name.trim() || amount == null || amount < 0) return say('Add a name and an amount.');
    if (f.target && !(target > 0)) return say('Check the amount you want in it.');
    if (await go('savePot', { id: p?.id, acc: p?.acc || f.acc, name: f.name, amount, target }, p ? 'Saved' : `${f.name.trim()} pot added`)) { editing = null; if (!p) el.reset(); }
  }
  // Moves some in or out of a pot, from what isn't in one.
  function shift(e, p, way) {
    const box = e.target.closest('li').querySelector('input[name=by]'), by = pence(box.value);
    if (!(by > 0)) return say('Type how much.');
    if (way < 0 && by > p.amount) return say(`There is only ${fmt(p.amount)} in ${p.name}.`);
    go('savePot', { id: p.id, name: p.name, amount: p.amount + way * by, target: p.target }, `${fmt(by)} ${way > 0 ? 'put in' : 'taken out of'} ${p.name}`).then((ok) => { if (ok) box.value = ''; });
  }
</script>

{#snippet form(p)}
  <form onsubmit={(e) => save(e, p)} novalidate><label class="name">Pot<input name="name" maxlength="40" autocomplete="off" value={p?.name || ''} placeholder="Holiday" /></label>{#if !p}<label>In<select name="acc">{#each can as a (a.id)}<option value={a.id}>{a.name} ({a.bank})</option>{/each}</select></label>{/if}
    <label>Amount<input name="amount" inputmode="decimal" autocomplete="off" value={p ? pounds(p.amount) : ''} placeholder="0.00" style="width:105px" /></label><label>Aiming for<input name="target" inputmode="decimal" autocomplete="off" value={p?.target ? pounds(p.target) : ''} placeholder="Optional" style="width:105px" /></label>
    <button>{p ? 'Save' : 'Add pot'}</button>{#if p}<button type="button" class="link small" onclick={() => (editing = null)}>Cancel</button><button type="button" class="link small" onclick={() => go('removePot', { id: p.id }, 'Pot removed. The money is still in your account.')}>Remove</button>{/if}</form>
{/snippet}

<section class="card" id="pots"><h2>Pots</h2>
  {#each list as x (x.a.id)}<div class="acc"><p class="split"><span class="who"><Badge bank={x.a.bank} small /><strong>{x.a.name}</strong></span><span class="num">{fmt(x.a.balance || 0)}</span></p>
    {#if x.short}<p class="small bad">The pots add up to {fmt(x.short)} more than the account has. Take some out of one.</p>{/if}
    <ul class="rows">{#each x.pots as p (p.id)}<li>{#if editing === p.id}{@render form(p)}{:else}<p class="split"><span>{p.name}</span><span class="num">{fmt(p.amount)}{#if p.target}{' '}<span class="muted">of {fmt(p.target)}</span>{/if}</span></p>{#if p.target}<Bar part={p.amount / p.target} label="{Math.min(100, Math.floor((p.amount / p.target) * 100))}% of the way" />{/if}
      <div class="do"><input name="by" inputmode="decimal" autocomplete="off" placeholder="0.00" aria-label="Amount to move for {p.name}" /><button class="small" aria-label="Put in {p.name}" onclick={(e) => shift(e, p, 1)}>Put in</button><button class="small" aria-label="Take out of {p.name}" onclick={(e) => shift(e, p, -1)}>Take out</button><button class="link small" aria-label="Change {p.name}" onclick={() => (editing = p.id)}>Change</button></div>{/if}</li>{/each}</ul>
    {#if !x.short}<p class="split muted small"><span>Not in a pot</span><span class="num">{fmt(x.free)}</span></p>{/if}</div>{:else}<p class="muted">Split one account into named pots, like Holiday and Laptop. The money stays where it is at the bank.</p>{/each}
  <details open={!list.length}><summary>{list.length ? 'Add another pot' : 'Add a pot'}</summary>{@render form(null)}</details>
</section>

<style>
  .acc { margin-bottom: 20px; } .rows > li { display: grid; gap: 8px; } .rows .split { margin: 0; } .who { display: flex; gap: 10px; align-items: center; } .do { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; } .do input { width: 90px; height: 32px; } .do button:not(.link) { padding: 4px 11px; } .rows + .split { border-top: 1px solid var(--line); padding-top: 11px; } .name { flex: 1 1 130px; } .name input { width: 100%; }
</style>
