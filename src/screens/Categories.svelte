<script>
  import { BG, BGFun, BGEarn } from '../lib/bg.js';
  import { data, go, say, called, catName } from '../lib/store.svelte.js';
  import { fmt, pence, pounds, plural, values } from '../lib/format.js';
  import Icon from '../lib/Icon.svelte';
  import IconPick from '../lib/IconPick.svelte';
  const S = $derived(data.S), list = $derived(data.cats.filter((c) => !c.hidden)), hidden = $derived(data.cats.filter((c) => c.hidden));
  const ideas = $derived(BGFun.suggestBudgets(data.input, S.budgets, S.budgetNo));
  const roll = $derived(BGEarn.rolled(data.input, S));
  let typed = $state({}), text = $state(''), to = $state('Eating out'), editing = $state(null);

  async function useBudget(x) { const p = typed[x.cat] == null ? x.amount : pence(typed[x.cat]); if (!(p > 0)) return say('Type an amount like 200'); if (await go('setBudget', { cat: x.cat, amount: p }, `${catName(x.cat)} budget saved`)) { delete typed[x.cat]; if (p !== x.amount) await go('skipBudget', { cat: x.cat, amount: x.amount }); } }
  async function useAll() { for (const x of [...ideas]) await useBudget(x); }
  function budget(c, e) {
    const v = e.target.value.trim(), p = v ? pence(v) : 0;
    p == null || p < 0 ? say('Type an amount like 200') : go('setBudget', { cat: c.id, amount: p }, 'Saved');
  }
  async function add(e) { e.preventDefault(); const el = e.target; if (await go('addCat', { name: values(el).name }, 'Category added')) el.reset(); }
  async function rename(e, c) { e.preventDefault(); if (await go('renameCat', { id: c.id, name: values(e.target).name }, 'Renamed')) editing = null; }

  // What a rule would catch, before it's saved.
  const names = (l) => [...new Set(l.map((t) => called(t.desc)))], some = (l) => (l.length > 4 ? `${l.slice(0, 4).join(', ')} and ${l.length - 4} more` : l.join(', '));
  const caught = (words) => data.raw.tx.filter((t) => BG.fits(words, t.desc, S.names));
  const hits = $derived(text.trim().length > 1 ? caught(text) : []), changed = $derived(names(hits.filter((t) => S.learned[BG.merchant(t.desc)])));
  const counts = $derived(Object.fromEntries((S.rules || []).map((r) => [r.id, caught(r.text).length])));
  async function addRule(e) {
    e.preventDefault();
    if (await go('addRule', { text, ...(to === 'skip' ? { skip: true } : { cat: to }) }, hits.length ? `${plural(hits.length, 'payment')} updated` : 'Rule added')) text = '';
  }
</script>

<section class="hero top"><div><h1 class="title">Categories</h1><p class="muted">How your payments are sorted, and a budget for each</p></div></section>
<div class="cols fill">
  <section class="card"><h2>Your categories</h2>
    <ul class="rows">{#each list as c (c.id)}<li>
      {const r = $derived(roll[c.id])}{#if editing === c.id}<form class="grow" onsubmit={(e) => rename(e, c)} onkeydown={(e) => e.key === 'Escape' && (editing = null)}><!-- svelte-ignore a11y_autofocus --><input name="name" aria-label="New name for {c.name}" maxlength="30" value={c.name} autofocus /><button>Save</button>{#if !c.own && c.name !== c.id}<button type="button" class="link small" onclick={() => go('renameCat', { id: c.id, name: '' }, 'Renamed').then(() => (editing = null))}>Back to {c.id}</button>{/if}</form>
      {:else}<IconPick cat={c.id} name={c.name} /><span class="grow">{c.name}{#if c.own}<span class="sub">Added by you</span>{:else if c.name !== c.id}<span class="sub">Was {c.id}</span>{/if}{#if r?.rolls && r.carry}<span class="sub">{r.carry > 0 ? `${fmt(r.carry)} left over` : `${fmt(-r.carry)} overspent`}, so {fmt(Math.max(0, r.amount))} this month. <button class="link small" aria-label="Start {c.name} again" onclick={() => go('rollBudget', { cat: c.id, again: true }, 'Started again from this month')}>Start again</button></span>{/if}</span>
        <button class="link small" aria-label="Rename {c.name}" onclick={() => (editing = c.id)}>Rename</button>
        {#if c.own}<button class="link small" aria-label="Remove {c.name}" onclick={() => confirm(`Remove ${c.name}? Its payments go back to being sorted automatically, and its budget, rules and challenges go.`) && go('removeCat', { id: c.id }, 'Removed')}>Remove</button>
        {:else if !c.fixed}<button class="link small" aria-label="Hide {c.name}" onclick={() => go('hideCat', { id: c.id, on: true }, `${c.name} hidden. Payments already in it stay there`)}>Hide</button>{/if}{/if}
      {#if r}<label class="check small" title="Carries what's left, or overspent, into next month"><input type="checkbox" aria-label="Roll over {c.name}" checked={r.rolls} onchange={(e) => go('rollBudget', { cat: c.id, on: e.target.checked }, e.target.checked ? 'Rolls over from this month' : 'No longer rolls over')} />Roll over</label>{/if}
      {#if !['Income', 'Interest'].includes(c.id)}<input class="budget" aria-label="{c.name} budget" inputmode="decimal" placeholder="No budget" value={pounds(S.budgets[c.id])} onchange={(e) => budget(c, e)} />{:else}<span class="budget"></span>{/if}
    </li>{/each}</ul>
    <form onsubmit={add} novalidate><label>Add your own<input name="name" maxlength="30" autocomplete="off" placeholder="Gaming" /></label><button>Add</button></form>
    {#if hidden.length}<p class="small muted gap">Hidden: {#each hidden as c, i (c.id)}{i ? ', ' : ''}{c.name} <button class="link small" aria-label="Show {c.name}" onclick={() => go('hideCat', { id: c.id, on: false }, `${c.name} is back`)}>Show</button>{/each}</p>{/if}
  </section>
  <div class="stack">
  <section class="card" id="rules"><h2>Your rules</h2>
    <p class="muted small">A rule sorts every payment with certain words in its name, old ones and new ones. Changing one name's category in Transactions still wins over a rule.</p>
    <form class="rule" onsubmit={addRule} novalidate><label>Name has these words<input name="words" maxlength="60" autocomplete="off" placeholder="Greggs" bind:value={text} /></label><label>Then it<select name="to" bind:value={to}><option value="skip">Never counts</option>{#each list as c (c.id)}<option value={c.id}>Is always {c.name}</option>{/each}</select></label><button class="primary">Add</button></form>
    {#if text.trim().length > 1}<p class="small gap" aria-live="polite">{hits.length ? `Fits ${plural(hits.length, 'payment')}: ${some(names(hits))}.` : 'Fits nothing read so far. It will still work on new payments.'}{#if changed.length}{' '}This replaces the category you picked for {some(changed)}.{/if}</p>{/if}
    {#if to === 'skip'}<p class="small muted gap">Never counts leaves it out of spending, income and budgets. It stays in Transactions, and your balances don't change.</p>{/if}
    {#if S.rules?.length}<ul class="rows gap">{#each [...S.rules].reverse() as r (r.id)}<li><span class="grow">{r.text}<span class="sub">{r.skip ? 'Never counts' : `Always ${catName(r.cat)}`}, fits {plural(counts[r.id], 'payment')}</span></span><button class="link small" aria-label="Remove the rule for {r.text}" onclick={() => go('removeRule', { id: r.id }, 'Removed')}>Remove</button></li>{/each}</ul>
      {#if S.rules.length > 1}<p class="muted small">If two rules fit the same payment, the one nearer the top wins.</p>{/if}{/if}
  </section>
  {#if ideas.length}<section class="card ideas" id="ideas"><h2>Suggested budgets</h2>
    <p class="muted small">From what you spend in a normal month, over the last {ideas[0].months} whole months. Change any amount before you use it.</p>
    <ul class="rows">{#each ideas as x (x.cat)}<li><Icon cat={x.cat} /><span class="grow">{catName(x.cat)}<span class="sub">Usually {fmt(x.usual, { dp: 0 })} a month{x.low === x.high ? '' : `, from ${fmt(x.low, { dp: 0 })} to ${fmt(x.high, { dp: 0 })}`}{x.now ? `. Your budget is ${fmt(x.now, { dp: 0 })}` : ''}</span></span><input aria-label="Budget for {catName(x.cat)}" inputmode="decimal" value={typed[x.cat] ?? pounds(x.amount)} oninput={(e) => (typed[x.cat] = e.target.value)} /><button onclick={() => useBudget(x)}>Use</button><button class="link small" aria-label="No budget for {catName(x.cat)}" onclick={() => go('skipBudget', { cat: x.cat, amount: x.amount }, 'Not suggested again unless your spending changes')}>No thanks</button></li>{/each}</ul>
    {#if ideas.length > 1}<button class="primary" onclick={useAll}>Use all {ideas.length}</button>{/if}
  </section>{/if}
  </div>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 440px), 1fr)); }
  .gap { margin-top: 14px; } .budget { width: 118px; text-align: right; } .rows > li { padding: 8px 0; } .rows form { align-items: center; } .rows + form { margin-top: 18px; }
  .rule label:first-child { flex: 1 1 180px; } .rule input { width: 100%; } .rule { margin-top: 14px; }
  .ideas input { width: 96px; text-align: right; } .ideas .rows { margin-top: 14px; } @media (max-width: 560px) { .rows > li { flex-wrap: wrap; } .rows .grow { flex-basis: 100%; } span.budget { display: none; } }
</style>
