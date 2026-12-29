<script>
  // What each use of a subscription or big buy has cost.
  import { BG, BGDays, BGPlans } from './bg.js';
  import { data, go, called } from './store.svelte.js';
  import { fmt, age, niceDate, plural } from './format.js';
  import Icon from './Icon.svelte';
  const S = $derived(data.S), subs = $derived(BGPlans.regulars(BG.findRecurring(BGPlans.realTx(S.tx, data.transfers, data.accounts), data.transfers, BG.today(), S.learned), S.regular, S.cancelled).shown), r = $derived(BGDays.perUse(data.input, subs, S.uses, S.usesFrom));
</script>

{#snippet row(x)}
  <li><Icon desc={x.name} /><span class="grow">{called(x.name)}<span class="sub">{x.sub ? `${fmt(x.cost)} a month` : `${fmt(x.cost)} on ${niceDate(x.t.date, true)}`}{x.last ? `. Used ${age(x.last)}` : ''}</span>{#if x.idle}<span class="small bad">Not marked as used for a month</span>{/if}</span>
    <span class="num each">{#if x.each != null}{fmt(x.each)}<span class="sub">each, {plural(x.sub ? x.recent : x.times, 'use')}{x.sub ? ' in 30 days' : ''}</span>{:else}<span class="muted small">No uses{x.sub && x.times ? ' in 30 days' : ' yet'}</span>{/if}</span>
    <button aria-label="Used {called(x.name)}" onclick={() => go('used', { key: x.key }, `${called(x.name)}: one more use`)}>Used it</button><button class="link small" aria-label="Hide {called(x.name)}" onclick={() => go('hideUse', { key: x.key, on: true }, 'Hidden')}>Hide</button></li>
{/snippet}

<section class="card worth" id="worth"><h2>Was it worth it?</h2><p class="small muted">Press Used it each time you use something. BankGlance can't see that by itself.</p>
  <div class="lists"><div><h3>Subscriptions</h3>{#if r.subs.length}<ul class="rows">{#each r.subs as x (x.id)}{@render row(x)}{/each}</ul>{:else}<p class="muted">None found yet.</p>{/if}</div>
    <div><h3>Big buys</h3>{#if r.big.length}<ul class="rows">{#each r.big as x (x.id)}{@render row(x)}{/each}</ul>{:else}<p class="muted">Nothing big bought in the last six months.</p>{/if}</div></div>
  {#if r.hidden.length}<details><summary>Hidden ({r.hidden.length})</summary><ul class="rows">{#each r.hidden as x (x.id)}<li><Icon desc={x.name} /><span class="grow">{called(x.name)}</span><button class="link small" aria-label="Show {called(x.name)}" onclick={() => go('hideUse', { key: x.key, on: false }, 'Back on the list')}>Show</button></li>{/each}</ul></details>{/if}
</section>

<style> .lists { display: grid; gap: 10px 44px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr)); } h3 { font-size: 15px; font-weight: 600; margin: 10px 0 4px; } .grow > .small { display: block; } .each { text-align: right; } details { margin-top: 14px; } @media (max-width: 560px) { .lists li { flex-wrap: wrap; } .lists .grow { flex-basis: 55%; } } </style>
