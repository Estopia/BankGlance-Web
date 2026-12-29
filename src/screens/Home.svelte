<script>
  import { data, go } from '../lib/store.svelte.js';
  import { today, longDate } from '../lib/format.js';
  import { cardOf, allCards, START } from '../cards.js';
  const named = (id) => cardOf(id, data.S).name;
  const GAP = 18, LEAST = 440;
  let editing = $state(false), width = $state(0), dragging = $state(null), draft = $state.raw(null);
  const saved = $derived((data.S.home || START).filter((c) => cardOf(c.id, data.S))), cards = $derived(draft || saved);
  const spare = $derived(allCards(data.S).filter((id) => !cards.some((c) => c.id === id)));
  const across = $derived(Math.max(1, Math.min(4, Math.floor((width + GAP) / (LEAST + GAP)))));
  // Fills each row to the edge: when the next card won't fit, the ones already there share the room that's left.
  const spans = $derived.by(() => {
    const out = {}; let row = [], used = 0;
    const end = () => { for (let i = row.length - 1; used < across && row.length; i = (i || row.length) - 1) { out[row[i]]++; used++; } row = []; used = 0; };
    for (const c of cards) { const w = Math.min(across, c.wide ? 2 : 1); if (used + w > across) end(); out[c.id] = w; row.push(c.id); used += w; }
    end(); return out;
  });
  async function save(next, said) {
    draft = next;
    const ok = await go('setHome', { cards: next }, said);
    if (!ok) draft = null; else setTimeout(() => { if (draft === next) draft = null; }, 400);
  }
  const moved = (list, id, to) => { const c = list.find((x) => x.id === id), rest = list.filter((x) => x.id !== id); rest.splice(to, 0, c); return rest; };
  const step = (id, by) => { const at = cards.findIndex((c) => c.id === id), to = at + by; if (to >= 0 && to < cards.length) save(moved(cards, id, to), `${named(id)} is now ${to + 1} of ${cards.length}`); };
  function over(e, id) {
    if (!dragging) return;
    e.preventDefault();
    if (id !== dragging) draft = moved(cards, dragging, cards.findIndex((c) => c.id === id));
  }
  function drop(e) { if (!dragging) return; e.preventDefault(); dragging = null; save(cards, 'Saved'); }
</script>

{#if !data.accounts.length}
  <section class="card"><h2>Log in to a bank to get started</h2><p>Open your bank in another tab and log in as normal. Your accounts will show up here to check. Open each account once so its transactions get read too.</p></section>
{:else}
<section class="hero top"><div><h1 class="title">Home</h1><p class="muted">{longDate(today())}</p></div>
  <div class="controls">{#if editing}<button onclick={() => { draft = null; go('resetHome', {}, 'Back to how it started'); }}>Start again</button>{/if}<button class={{ primary: editing }} aria-pressed={editing} onclick={() => (editing = !editing)}>{editing ? 'Done' : 'Change cards'}</button></div></section>
{#if editing}<section class="card"><h2>Add a card</h2>{#if spare.length}<div class="spare">{#each spare as id (id)}<button onclick={() => save([...cards, { id }], `${named(id)} added`)}>{named(id)}</button>{/each}</div>{:else}<p>They're all on Home.</p>{/if}<p class="muted small gap">Drag a card by its title bar to move it, or use its buttons.</p></section>{/if}
{#if !cards.length && !editing}<section class="card"><h2>Nothing here yet</h2><p>Press Change cards to pick what you want to see.</p></section>{/if}
<div class="home fill" role="list" bind:clientWidth={width} style:--n={across}>
  {#each cards as c, i (c.id)}{const { Card, name, props } = $derived(cardOf(c.id, data.S))}
    <div class={['slot', editing && 'editing', dragging === c.id && 'dragging']} role="listitem" data-card={c.id} style:grid-column="span {spans[c.id]}" ondragover={(e) => over(e, c.id)} ondrop={drop}>
      {#if editing}<div class="tools" role="group" aria-label={name} draggable="true" ondragstart={(e) => { dragging = c.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', name); }} ondragend={() => { if (dragging) { dragging = null; draft = null; } }}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01" /></svg><span class="grow">{name}</span>
        <button aria-label="Move {name} up" disabled={!i} onclick={() => step(c.id, -1)}>Up</button><button aria-label="Move {name} down" disabled={i === cards.length - 1} onclick={() => step(c.id, 1)}>Down</button><button aria-label="Make {name} {c.wide ? 'normal' : 'wide'}" aria-pressed={!!c.wide} onclick={() => save(cards.map((x) => (x.id === c.id ? { id: x.id, wide: !x.wide } : x)), c.wide ? 'Normal width' : 'Wide')}>Wide</button><button aria-label="Take {name} off Home" onclick={() => save(cards.filter((x) => x.id !== c.id), `${name} taken off`)}>Remove</button></div>{/if}
      <div class="body" inert={editing}><Card {...props} /></div>
    </div>{/each}
</div>
{/if}

<style>
  .hero .controls { margin-left: auto; } .spare { display: flex; flex-wrap: wrap; gap: 8px; } .gap { margin-top: 14px; }
  .home { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(var(--n), minmax(0, 1fr)); } .slot { display: flex; flex-direction: column; min-width: 0; } .body { flex: 1; display: grid; grid-template-columns: minmax(0, 1fr); }
  .tools { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 8px 10px 8px 14px; background: var(--press); border: 1px solid var(--line); border-radius: calc(var(--round) * 14px) calc(var(--round) * 14px) 0 0; cursor: grab; font-weight: 600; } .tools button { padding: 4px 10px; font-size: 13px; } .tools button:disabled { opacity: 0.4; cursor: default; } .tools [aria-pressed='true'] { background: var(--button); color: var(--on-button); border-color: transparent; }
  .tools svg { fill: none; stroke: var(--soft); stroke-width: 3; stroke-linecap: round; } .editing .body > :global(.card) { border-radius: 0 0 calc(var(--round) * 14px) calc(var(--round) * 14px); } .editing .body { opacity: 0.75; } .dragging { opacity: 0.4; }
</style>
