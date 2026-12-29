<script>
  // Alerts you make yourself, with how often each would have gone off.
  import { BGFun, BGPlus } from '../lib/bg.js';
  import { data, go, called, catName, payee } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, pence, pounds, plural, proper } from '../lib/format.js';
  import { veil } from '../lib/look.svelte.js';
  const KINDS = { shop: 'A place', cat: 'A category', acc: 'An account', person: 'A person' }, PER = { one: 'in one payment', week: 'in a week', month: 'in a month' };
  let on = $state('shop'), key = $state(''), flow = $state('out'), way = $state('over'), amount = $state(''), per = $state('one'), editing = $state(null), shown = $state(null);
  const S = $derived(data.S), list = $derived(BGPlus.ownAlerts(data.input, S.mine || [])), fresh = $derived(list.flatMap((x) => x.fresh.map((h) => ({ x, h })))), p = $derived(amount.trim() ? pence(amount) : null);
  const names = (kind) => (kind === 'cat' ? data.cats.filter((c) => c.id !== 'Income').map((c) => [c.id, catName(c.id)]) : kind === 'acc' ? data.accounts.map((a) => [a.id, `${a.name}${a.bank ? ` (${a.bank})` : ''}`]) : kind === 'shop' ? BGFun.shops(data.input).map((s) => [s.desc, called(s.desc)]).sort((a, b) => a[1].localeCompare(b[1])) : BGFun.people(data.input).filter((x) => x.sure).map((x) => [x.descs[0], proper(x.name)]).sort((a, b) => a[1].localeCompare(b[1])));
  const choices = $derived(names(on)), both = $derived(on === 'acc' || on === 'person'), draft = $derived(key && p > 0 ? { on, key, flow: both ? flow : 'out', way, amount: p, per } : null), would = $derived(draft ? BGPlus.hitsOf(data.input, draft).length : null);
  const nameOf = (d) => `${choices.find((c) => c[0] === d.key)?.[1] || 'It'}${d.flow === 'in' ? ' pays in' : ''}, ${d.way} ${pounds(d.amount).replace(/^/, '£').replace(/\.00$/, '')} ${PER[d.per]}`;
  const often = (n) => (n ? `${plural(n, 'time')} in the last three months` : 'Not once in the last three months');
  function clear() { editing = null; key = ''; amount = ''; flow = 'out'; way = 'over'; per = 'one'; }
  function change(x) { editing = x.id; on = x.on; key = x.key; flow = x.flow; way = x.way; amount = pounds(x.amount); per = x.per; document.querySelector('#make').scrollIntoView({ block: 'nearest' }); }
  async function save(e) { e.preventDefault(); const was = editing; if (await go('saveMine', { id: was || undefined, ...(draft || { on, key, way, amount: p, per }), name: draft ? nameOf(draft) : '' }, was ? 'Saved' : 'Alert made, and Chrome notifications turned on for these')) clear(); }
  const line = (h, x) => (h.t ? `${payee(h.t)}, ${fmt(h.amount)} on ${niceDate(h.on)}` : `${fmt(h.amount)} in the ${x.per} from ${niceDate(h.start)}`);
</script>

<section class="hero top"><div><h1 class="title">Your alerts</h1><p class="muted">{fresh.length ? `${plural(fresh.length, 'new one')} to look at` : list.length ? `Watching for ${plural(list.filter((x) => !x.off).length, 'thing')}` : 'Get told when something goes over or under an amount'}</p></div></section>
<div class="cols">
  <section class="card" id="make"><h2>{editing ? 'Change it' : 'Make one'}</h2><form onsubmit={save} novalidate>
    <label>Watch<select bind:value={on} name="on" onchange={() => (key = '')}>{#each Object.entries(KINDS) as [id, name] (id)}<option value={id}>{name}</option>{/each}</select></label>
    <label class="which">Which one<select name="key" bind:value={key}><option value="" disabled>Pick one</option>{#if key && !choices.some((c) => c[0] === key)}<option value={key}>{called(key)}</option>{/if}{#each choices as [id, name] (id)}<option value={id}>{name}</option>{/each}</select></label>
    {#if both}<label>Money<select name="flow" bind:value={flow}><option value="out">{on === 'acc' ? 'going out of it' : 'you send them'}</option><option value="in">{on === 'acc' ? 'coming into it' : 'they send you'}</option></select></label>{/if}
    <label>Tell me when it's<select name="way" bind:value={way}><option value="over">over</option><option value="under">under</option></select></label><label>Amount<input name="amount" inputmode="decimal" autocomplete="off" placeholder="0.00" bind:value={amount} style="width:110px" /></label><label>In<select name="per" bind:value={per}><option value="one">one payment</option><option value="week">a week</option><option value="month">a month</option></select></label>
    <button class="primary">{editing ? 'Save' : 'Make alert'}</button>{#if editing}<button type="button" class="link small" onclick={clear}>Cancel</button>{/if}</form>
    <p class="would" aria-live="polite">{#if would == null}<span class="muted">Fill it in to see how often it would have gone off.</span>{:else}It would have gone off <strong>{often(would).replace(/^Not once/, 'not once')}</strong>.{would > 12 ? ' That could get noisy.' : ''}{/if}</p>
    <p class="small muted">It can only check once a bank has been read, so it isn't instant. {way === 'under' && per !== 'one' ? `Under an amount is checked after the ${per} has finished.` : ''}</p></section>
  <div class="stack">{#if fresh.length}<section class="card" id="new"><h2>New</h2><ul class="rows">{#each fresh as { x, h } (x.id + h.id)}<li><span class="grow">{veil(x.name)}<span class="sub">{line(h, x)}</span></span><button onclick={() => go('seenMine', { id: x.id, hit: h.id }, 'Done')}>Got it</button></li>{/each}</ul></section>{/if}
    <section class="card" id="list"><h2>Yours</h2>{#if list.length}<ul class="rows">{#each list as x (x.id)}<li class="one"><div class="line"><span class={['grow', x.off && 'muted']}>{veil(x.name)}<span class="sub">{x.off ? 'Switched off' : often(x.hits.length)}</span></span>{#if x.hits.length}<button class="link small" aria-expanded={shown === x.id} onclick={() => (shown = shown === x.id ? null : x.id)}>{shown === x.id ? 'Hide' : 'See'}</button>{/if}<button class="link small" aria-label="Change {veil(x.name)}" onclick={() => change(x)}>Change</button><button class="link small" onclick={() => go('saveMine', { id: x.id, off: !x.off }, x.off ? 'Switched on' : 'Switched off')}>{x.off ? 'Switch on' : 'Switch off'}</button><button class="link small" aria-label="Remove {veil(x.name)}" onclick={() => { if (editing === x.id) clear(); go('removeMine', { id: x.id }, 'Removed'); }}>Remove</button></div>
      {#if shown === x.id}<ul class="hits small">{#each x.hits.slice(0, 20) as h (h.id)}<li>{line(h, x)}</li>{/each}</ul>{/if}</li>{/each}</ul>{:else}<p class="muted">None yet. A few ideas: too much eating out in a week, one big payment to a shop, or a person paying you less than usual in a month.</p>{/if}
      {#if list.length && !S.alerts?.own}<p class="small gap">Chrome notifications are off for these. <button class="link small" onclick={() => go('setAlerts', { kind: 'own', on: true }, 'Turned on')}>Turn them on</button></p>{/if}</section></div>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); align-items: start; } @media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } } .which { flex: 1 1 200px; } .which select { width: 100%; } .would { margin: 18px 0 8px; } .rows > .one { display: block; } .line { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; } .line .grow { flex: 1 1 220px; } .hits { margin: 10px 0 0; padding: 0; list-style: none; display: grid; gap: 4px; color: var(--soft); } .gap { margin-top: 14px; } .stack > :last-child { flex: none; }
</style>
