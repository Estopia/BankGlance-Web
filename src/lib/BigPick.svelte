<script>
  // Which cards the big screen goes round, how many at a time and how often.
  import { onMount } from 'svelte';
  import { data, go } from './store.svelte.js';
  import { cardOf, allCards, START } from '../cards.js';
  let { begin, close } = $props();
  const was = data.S.big, all = allCards(data.S);
  let box = $state(), cards = $state((was?.cards || (data.S.home || START).map((c) => c.id)).filter((id) => all.includes(id))), at = $state(was?.at || 1), every = $state(was?.every || 20);
  onMount(() => box.showModal());
  const flip = (id) => (cards = cards.includes(id) ? cards.filter((x) => x !== id) : [...cards, id]);
  async function start(e) { e.preventDefault(); const v = $state.snapshot({ cards, at, every }); begin(v); if (JSON.stringify(v) !== JSON.stringify(data.S.big)) go('saveBig', v); }
</script>

<dialog bind:this={box} aria-labelledby="bigtitle" onclose={close} onclick={(e) => e.target === box && box.close()}><form class="in" onsubmit={start}>
  <h2 id="bigtitle" class="split">Big screen<button type="button" class="link small" onclick={() => box.close()}>Close</button></h2>
  <p class="muted">Fills the screen with these cards, in the order you tick them. Amounts start hidden, and H shows them.</p>
  <div class="list">{#each all as id (id)}<label class="check"><input type="checkbox" checked={cards.includes(id)} onchange={() => flip(id)} />{cardOf(id, data.S).name}{#if cards.includes(id)}<span class="muted small">{cards.indexOf(id) + 1}</span>{/if}</label>{/each}</div>
  <div class="controls"><label>At a time<select bind:value={at}>{#each [1, 2, 3] as n (n)}<option value={n}>{n}</option>{/each}</select></label><label>Change every<select bind:value={every}>{#each [10, 20, 30, 60] as n (n)}<option value={n}>{n} seconds</option>{/each}</select></label><button class="primary" disabled={!cards.length}>Start</button></div>
</form></dialog>

<style>
  dialog { zoom: var(--zoom); width: min(620px, calc(100vw - 32px)); margin: 10vh auto 0; padding: 0; border: 1px solid var(--line); border-radius: calc(var(--round) * 16px); background: var(--card); color: var(--ink); } dialog::backdrop { background: #0009; } .in { display: grid; gap: calc(var(--space) * 18px); padding: 22px 24px; align-items: stretch; } h2, p { margin: 0; } .list { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 9px 16px; max-height: 40vh; overflow-y: auto; } .list label { font-size: 15px; color: var(--ink); } .primary { margin-left: auto; } button:disabled { opacity: 0.45; cursor: default; }
</style>
