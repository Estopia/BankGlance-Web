<script>
  // Money you're waiting for, with something to say about it. Nothing is ever sent from here.
  import { BGTidy } from '../lib/bg.js';
  import { data, go, say, called, visit } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, age, plural, proper } from '../lib/format.js';
  import { view } from '../lib/look.svelte.js';
  import Facts from '../lib/Facts.svelte';
  import Icon from '../lib/Icon.svelte';
  const c = $derived(BGTidy.chase(data.input, data.S)), KIND = { person: 'Owes you', group: 'From a group', invoice: 'Invoice', refund: 'Refund', pay: 'Pay' }, WHERE = { person: 'people', group: 'people/groups', invoice: 'invoices', refund: 'checks', pay: 'income' };
  const who = (x) => (x.desc ? called(x.desc) : x.kind === 'invoice' ? x.name : proper(x.name || 'Someone'));
  let picked = $state(null), firm = $state(false);
  const x = $derived(c.late.find((y) => y.id === picked) || c.late[0] || null), words = $derived(x ? BGTidy.chaseText(x, { firm, name: who(x) }) : '');
  const when = (y) => (y.kind === 'person' ? `Since ${niceDate(y.since, true)}` : y.kind === 'group' ? `${y.about}, since ${niceDate(y.since, true)}` : `${y.about ? `${y.about}, d` : 'D'}ue ${niceDate(y.since, true)}`);
  const pick = (y) => { picked = y.id; firm = (y.chased?.length || 0) > 0; };
  const copy = () => (view.hidden ? say('Amounts are hidden. Press H to show them first.') : navigator.clipboard.writeText(words).then(() => say('Copied. Paste it wherever you talk to them.'), () => say("Chrome wouldn't copy it.")));
  const see = (y) => visit(WHERE[y.kind], y.kind === 'person' ? { key: y.id.split('|')[1] } : {});
</script>

<section class="hero top"><div><h1>Waiting for</h1><p class="big">{fmt(c.total)}</p></div>
  <Facts items={[{ name: 'To chase', value: c.late.length }, c.late[0] && { name: 'Longest wait', value: plural(c.late[0].days, 'day'), note: who(c.late[0]) }, c.soon.length && { name: 'Not late yet', value: fmt(c.soon.reduce((n, y) => n + (y.amount || 0), 0)), note: plural(c.soon.length, 'thing') }]} /></section>
<div class="cols">
  <section class="card" id="late"><h2>Oldest first</h2>
    {#if c.late.length}<ul class="rows">{#each c.late as y (y.id)}<li class={{ on: x === y }}><Icon desc={y.desc || y.name} plus /><button class="link grow" aria-pressed={x === y} onclick={() => pick(y)}>{who(y)}<span class="sub">{KIND[y.kind]}. {when(y)}</span>{#if y.maybe}<span class="sub">It may have been paid. Check that first.</span>{/if}{#if y.kind === 'pay' && !y.read}<span class="sub">Nothing read{y.bank ? ` from ${y.bank}` : ''} since it was due, so it might be there</span>{/if}{#if y.last}<span class="sub good">Chased {age(y.last)}{y.chased.length > 1 ? `, ${y.chased.length} times` : ''}</span>{/if}</button><span class="num">{y.amount ? fmt(y.amount) : ''}<span class="sub">{plural(y.days, 'day')}</span></span></li>{/each}</ul>
    {:else}<p>Nobody owes you anything that's late.</p>{/if}</section>
  <section class="card" id="say"><h2>{x ? `A message for ${who(x)}` : 'A message'}</h2>
    {#if x}<div class="tone"><button aria-pressed={!firm} onclick={() => (firm = false)}>Friendly</button><button aria-pressed={firm} onclick={() => (firm = true)}>Firmer</button></div>
      <p class="words">{view.hidden ? words.replace(/£[\d,.]*\d/g, '£•••') : words}</p>
      <div class="do"><button class="primary" onclick={copy}>Copy it</button><button disabled={x.last === today()} onclick={() => go('chased', { id: x.id }, 'Saved as chased today')}>{x.last === today() ? 'Chased today' : "I've chased this"}</button><button class="link small" onclick={() => see(x)}>See it</button></div>
      {#if x.chased.length}<h3>When you chased</h3><ul class="rows">{#each [...x.chased].reverse() as d (d)}<li><span class="grow">{niceDate(d, true)}</span><button class="link small" aria-label="Remove {niceDate(d)}" onclick={() => go('chased', { id: x.id, on: d, not: true }, 'Removed')}>Remove</button></li>{/each}</ul>{/if}
      <p class="small muted gap">BankGlance never sends anything. Your bank details aren't in the message, so add them yourself if they need them.</p>
    {:else}<p class="muted">Pick something to chase and the words turn up here.</p>{/if}</section>
  <section class="card" id="soon"><h2>Not late yet</h2>{#if c.soon.length}<ul class="rows">{#each c.soon as y (y.id)}<li><Icon desc={y.desc || y.name} plus /><span class="grow">{who(y)}<span class="sub">{KIND[y.kind]}. Expected by {niceDate(y.since, true)}</span></span><span class="num">{fmt(y.amount)}</span></li>{/each}</ul>{:else}<p class="muted">Invoices and refunds show here until the day they're due.</p>{/if}
    <p class="small muted gap">People and groups come from who owes you, invoices from Invoices, refunds from Checks, and pay from Income and Pay tracker. Things leave the list when the money is read.</p></section>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: start; } @media (max-width: 1500px) { .cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } #soon { grid-column: 1 / -1; } } @media (max-width: 820px) { .cols { grid-template-columns: minmax(0, 1fr); } }
  button.link.grow { text-align: left; text-decoration: none; color: inherit; } button.link.grow:hover { text-decoration: underline; } .on button.link.grow { font-weight: 650; } .on .sub { font-weight: 400; } li { align-items: start; }
  .tone { display: flex; gap: 6px; } .tone button { padding: 5px 13px; font-size: 14px; } .tone [aria-pressed='true'] { background: var(--button); color: var(--on-button); border-color: transparent; } .words { white-space: pre-line; border: 1px solid var(--line); border-radius: calc(var(--round) * 10px); padding: 14px 17px; margin: 14px 0; line-height: 1.55; overflow-wrap: anywhere; } .do { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; } h3 { margin-top: 20px; } .gap { margin-top: 16px; } button:disabled { opacity: 0.55; cursor: default; }
</style>
