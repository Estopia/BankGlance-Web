<script>
  // Everything the pet can wear. What it has earned is kept, so it never has to hand anything back.
  import { BGKeep } from './bg.js';
  import { data, go, op } from './store.svelte.js';
  import Outfit from './Outfit.svelte';
  const r = $derived(BGKeep.outfits(data.input, data.S)), wear = $derived(data.S.pet?.wear || {}), kind = $derived(data.S.pet?.kind || 'cat');
  let tried = '';
  $effect(() => { const ids = r.fresh.join(); if (ids && ids !== tried) { tried = ids; op('ownOutfits', { list: $state.snapshot(r.fresh) }).catch(() => {}); } });
  const WORD = { badges: ['badge', 'badges'], battles: ['won battle', 'won battles'], town: ['building', 'buildings'], quests: ['quest', 'quests'] }, need = (x) => `${x.n} ${WORD[x.by][x.n === 1 ? 0 : 1]}`;
  const BOX = { hat: '28 -4 72 46', eyes: '26 34 68 44', neck: '20 80 80 32' };
</script>

<section class="card" id="outfits"><h2 class="split">Outfits <span class="muted small">{r.list.filter((x) => x.got).length} of {r.list.length}</span></h2>
  <ul>{#each r.list as x (x.id)}<li><button disabled={!x.got} aria-pressed={wear[x.spot] === x.id} onclick={() => go('dressPet', { spot: x.spot, id: wear[x.spot] === x.id ? null : x.id }, wear[x.spot] === x.id ? 'Taken off' : `${x.name} on`)}><svg viewBox={BOX[x.spot]} aria-hidden="true"><Outfit wear={{ [x.spot]: x.id }} /></svg><span>{x.name}<span class="sub">{x.got ? (wear[x.spot] === x.id ? 'Wearing it' : 'Yours') : `${x.have} of ${need(x)}`}</span></span></button></li>{/each}</ul>
  <p class="muted small">Earned with badges, won battles, quests and buildings in your town. One hat, one pair of glasses and one thing round the neck at a time.</p></section>

<style>
  ul { list-style: none; margin: 0 0 14px; padding: 0; display: grid; gap: 8px; grid-template-columns: repeat(4, minmax(0, 1fr)); } @media (min-width: 2200px) { ul { grid-template-columns: repeat(6, minmax(0, 1fr)); } } @media (max-width: 760px) { ul { grid-template-columns: repeat(3, minmax(0, 1fr)); } } button { width: 100%; height: 100%; display: grid; gap: 8px; justify-items: center; padding: 12px 8px; font-weight: 500; font-size: 14px; text-align: center; } svg { width: 84px; height: 56px; padding: 5px; border-radius: calc(var(--round) * 8px); background: #dfe5f2; } [aria-pressed='true'] { border-color: var(--mark-line); box-shadow: inset 0 0 0 1px var(--mark-line); } button:disabled svg { opacity: 0.35; filter: grayscale(1); }
</style>
