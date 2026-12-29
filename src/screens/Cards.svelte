<script>
  // Gift cards and points: what's left and when it runs out. Never the number or the PIN.
  import { BGTidy } from '../lib/bg.js';
  import { data, go, say } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, pence, pounds, plural, values } from '../lib/format.js';
  import { view } from '../lib/look.svelte.js';
  import Facts from '../lib/Facts.svelte';
  import Bar from '../lib/Bar.svelte';
  const list = $derived(BGTidy.cards(data.S.cards)), live = $derived(list.filter((c) => ['on', 'soon'].includes(c.state))), old = $derived(list.filter((c) => !['on', 'soon'].includes(c.state))), next = $derived(live.find((c) => c.ends));
  let editing = $state(null), kind = $state('gift');
  // Points aren't money, so they aren't hidden behind a pound sign, but H still covers them.
  const amount = (c, n) => (c.kind === 'gift' ? fmt(n) : view.hidden ? '•••' : `${n.toLocaleString('en-GB')} points`), read = (k, v) => (k === 'gift' ? pence(v) : /^\d[\d,]*$/.test(v.trim()) ? +v.replace(/,/g, '') : null);
  const when = (c) => (!c.ends ? 'No end date' : c.days < 0 ? `Ran out ${niceDate(c.ends, true)}` : c.days === 0 ? 'Runs out today' : `Runs out ${niceDate(c.ends, true)}, in ${plural(c.days, 'day')}`);
  async function save(e, c) {
    e.preventDefault(); const el = e.target, f = values(el), k = c?.kind || kind;
    if (await go('saveCard', { id: c?.id, name: f.name, kind: k, amount: read(k, f.amount), each: f.each?.trim() ? pence(f.each) : null, ends: f.ends || null, remind: parseInt(f.remind, 10) || 30 }, c ? 'Saved' : 'Added')) { editing = null; if (!c) el.reset(); }
  }
  async function use(e, c) { e.preventDefault(); const el = e.target, f = values(el), n = read(c.kind, f.used); if (!(n > 0)) return say('Type how much you used.'); if (await go('useCard', { id: c.id, amount: n, what: f.what, on: f.on }, `${amount(c, c.left - n)} left on ${c.name}`)) el.reset(); }
</script>

{#snippet form(c, k)}<form class="grid" onsubmit={(e) => save(e, c)} novalidate>{#if !c}<label>What it is<select name="kind" bind:value={kind}><option value="gift">Gift card</option><option value="points">Points</option></select></label>{/if}<label>Nickname<input name="name" maxlength="60" autocomplete="off" placeholder={k === 'gift' ? 'Book token from Gran' : 'Coffee points'} value={c?.name || ''} /></label>
  <label>{k === 'gift' ? 'How much was on it' : 'How many points'}<input name="amount" inputmode="decimal" autocomplete="off" value={c ? (k === 'gift' ? pounds(c.amount) : c.amount) : ''} /></label>{#if k === 'points'}<label>What 100 points are worth<input name="each" inputmode="decimal" autocomplete="off" placeholder="If you know" value={pounds(c?.each)} /></label>{/if}<label>Runs out<input name="ends" type="date" value={c?.ends || ''} /></label><label>Remind me, days before<input name="remind" type="number" min="1" max="366" value={c?.remind ?? 30} /></label>
  <div class="all"><button class="primary">{c ? 'Save' : 'Add it'}</button>{#if c}<button type="button" class="link small" onclick={() => (editing = null)}>Cancel</button><button type="button" class="link small" onclick={() => go('removeCard', { id: c.id }, 'Removed')}>Remove</button>{/if}</div></form>{/snippet}

<section class="hero top"><div><h1>Left on your cards</h1><p class="big">{fmt(live.reduce((n, c) => n + (c.value || 0), 0))}</p></div>
  <Facts items={[{ name: 'Still to use', value: plural(live.length, 'card') }, { name: 'Next to run out', value: next ? niceDate(next.ends, true) : 'None', note: next?.name }]} /></section>
<div class="cols">
  <section class="card" id="cards"><h2>Yours</h2>{#if live.length}<ul class="each">{#each live as c (c.id)}<li>{#if editing === c.id}{@render form(c, c.kind)}{:else}<p class="split top"><strong>{c.name}</strong><strong class="num">{amount(c, c.left)}</strong></p><Bar part={c.left / c.amount} label="{amount(c, c.left)} left of {amount(c, c.amount)}" />
      <p class="split small"><span class={c.state === 'soon' ? 'warn' : 'muted'}>{when(c)}</span><span class="muted">of {amount(c, c.amount)}{c.kind === 'points' && c.value != null ? `, about ${fmt(c.value)} left` : ''}</span></p>
      <form class="use" onsubmit={(e) => use(e, c)} novalidate><label>Used<input name="used" inputmode="decimal" autocomplete="off" placeholder={c.kind === 'gift' ? '0.00' : '0'} /></label><label class="grow">On what<input name="what" maxlength="60" autocomplete="off" /></label><label>Day<input name="on" type="date" max={today()} value={today()} /></label><button>Log it</button><button type="button" class="link small" aria-label="Change {c.name}" onclick={() => (editing = c.id)}>Change</button></form>
      {#if c.log.length}<ul class="rows">{#each c.log.slice(0, 5) as l (l.id)}<li><span class="grow">{l.what || 'Used'}<span class="sub">{niceDate(l.on, true)}</span></span><span class="num">{amount(c, l.amount)}</span><button class="link small" aria-label="Remove {l.what || 'this'} on {niceDate(l.on)}" onclick={() => go('unuseCard', { id: c.id, log: l.id }, 'Removed')}>Remove</button></li>{/each}</ul>{/if}{/if}</li>{/each}</ul>{:else}<p class="muted">None added yet.</p>{/if}</section>
  <div class="stack"><section class="card" id="add"><h2>Add one</h2>{@render form(null, kind)}<p class="small muted gap">Don't type the card's number or PIN. BankGlance doesn't need them, and what it saves isn't locked.</p></section>
    <section class="card" id="how"><h2>How it counts</h2><p>Buying a gift card already counted as spending on the day, so using it isn't counted again. One you were given never went through your bank.</p><p class="small muted">Points only have a value if you type one. Turn on the Chrome reminder in <a href="#setup">Settings</a>, under Spending.</p></section></div>
  <section class="card" id="old"><h2>Used up or run out</h2>{#if old.length}<ul class="rows">{#each old as c (c.id)}<li>{#if editing === c.id}{@render form(c, c.kind)}{:else}<span class="grow">{c.name}<span class="sub">{c.state === 'empty' ? 'All used' : `${when(c)}, with ${amount(c, c.left)} left`}</span></span><button class="link small" aria-label="Change {c.name}" onclick={() => (editing = c.id)}>Change</button>{/if}</li>{/each}</ul>{:else}<p class="muted">Nothing here. Good going.</p>{/if}</section>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 440px), 1fr)); align-items: start; } .grid { width: 100%; display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 180px), 1fr)); align-items: end; } .grid input, .grid select { width: 100%; } .all { grid-column: 1 / -1; display: flex; gap: 12px; align-items: center; }
  .each { list-style: none; margin: 0; padding: 0; } .each > li { display: grid; gap: 8px; padding: 18px 0; border-top: 1px solid var(--line); } .each > li:first-child { border: 0; padding-top: 0; } .each p { margin: 0; } .top strong { font-size: 18px; font-weight: 600; } .warn { font-weight: 600; } .use { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; margin-top: 6px; } .use [name='used'] { width: 90px; } .use .grow { flex: 1 1 120px; } .use .grow input { width: 100%; } .gap { margin-top: 16px; } a { color: inherit; }
</style>
