<script>
  // Walks through one screen, lighting up each part in turn.
  import { onMount, tick } from 'svelte';
  import { GUIDE } from '../guide.js';
  import { tour, spot, nameOf, skipAll, seen } from './tour.svelte.js';
  import { say } from './store.svelte.js';
  let { id, name } = $props();
  // svelte-ignore state_referenced_locally
  const all = GUIDE[id].tour, there = all.filter(spot), missing = all.length - there.length;
  // svelte-ignore state_referenced_locally
  const steps = [{ name, text: GUIDE[id].what, whole: true }, ...there];
  let box = $state(), card = $state(), at = $state(0), hole = $state(null), place = $state({ x: 0, y: 0 });
  const step = $derived(steps[at]), last = $derived(at === steps.length - 1);
  // Beside the part if there's room, then below or above it, and otherwise in the corner of the window.
  function put() {
    if (!card) return;
    const w = innerWidth, h = innerHeight, gap = 16, c = card.getBoundingClientRect(), el = step.whole ? null : spot(step);
    if (!el) { hole = null; place = { x: (w - c.width) / 2, y: Math.max(gap, (h - c.height) / 2.6) }; return; }
    const r = el.getBoundingClientRect(), top = Math.max(4, r.top - 6), left = Math.max(4, r.left - 6), right = Math.min(w - 4, r.right + 6), bottom = Math.min(h - 4, r.bottom + 6);
    hole = { x: left, y: top, w: Math.max(0, right - left), h: Math.max(0, bottom - top) };
    const inX = (x) => Math.min(Math.max(gap, x), w - c.width - gap), inY = (y) => Math.min(Math.max(gap, y), h - c.height - gap);
    if (bottom + gap + c.height <= h - gap) place = { x: inX(left), y: bottom + gap };
    else if (right + gap + c.width <= w - gap) place = { x: right + gap, y: inY(top) };
    else if (left - gap - c.width >= gap) place = { x: left - gap - c.width, y: inY(top) };
    else if (top - gap - c.height >= gap) place = { x: inX(left), y: top - gap - c.height };
    else place = { x: w - c.width - gap, y: h - c.height - gap };
  }
  async function to(n) {
    at = n; await tick();
    const el = step.whole ? null : spot(step);
    // Some tables scroll sideways in a small window.
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    if (el) { const r = el.getBoundingClientRect(), room = innerHeight - card.getBoundingClientRect().height - 60; if (r.top < 12 || r.bottom > innerHeight - 12) scrollBy({ top: r.height > room ? r.top - 20 : r.top - Math.max(20, (room - r.height) / 2), behavior: 'instant' }); }
    put(); card.querySelector('.primary').focus();
  }
  const close = () => (tour.id = '');
  function key(e) {
    if (e.key === 'ArrowRight' && !last) { e.preventDefault(); to(at + 1); }
    else if (e.key === 'ArrowLeft' && at) { e.preventDefault(); to(at - 1); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  }
  onMount(() => { const back = document.activeElement; box.showModal(); to(0); return () => back?.isConnected && back.focus?.(); });
</script>

<svelte:window onresize={put} onscroll={put} />
<dialog bind:this={box} aria-label="Tour of {name}" onclose={close} onkeydown={key} class={{ dim: !hole }}>
  {#if hole}<div class="hole" style="left:{hole.x}px; top:{hole.y}px; width:{hole.w}px; height:{hole.h}px"></div>{/if}
  <div class="at" bind:this={card} style="left:{place.x}px; top:{place.y}px"><div class="guide">
    <div aria-live="polite"><h2>{nameOf(step)}</h2><p>{step.text}</p>{#if last && missing}<p class="soft">{missing === 1 ? 'One more part shows' : `${missing} more parts show`} up here once there's something in {missing === 1 ? 'it' : 'them'}.</p>{/if}</div>
    <div class="row"><span class="soft">{at + 1} of {steps.length}</span><a href="#help" onclick={close}>All help</a>{#if !last}<button onclick={close}>Skip</button>{/if}{#if at}<button onclick={() => to(at - 1)}>Back</button>{/if}<button class="primary" onclick={() => (last ? close() : to(at + 1))}>{last ? 'Done' : at ? 'Next' : 'Show me'}</button></div>
    {#if !at && seen() < Object.keys(GUIDE).length}<p class="soft every"><button class="link small" onclick={() => { skipAll(); say('Tours skipped. Press ? on any page to see one.'); }}>Skip the tours on every page</button></p>{/if}
    {#if !last}<button class="x" aria-label="Close the tour" onclick={close}>×</button>{/if}
  </div></div>
</dialog>

<style>
  dialog { position: fixed; inset: 0; width: 100vw; height: 100vh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: none; overflow: hidden; color: var(--ink); } dialog::backdrop { background: none; } .dim { background: #060b17b8; }
  .hole { position: absolute; border-radius: calc(var(--round) * 16px); outline: 2px solid var(--mark); box-shadow: 0 0 0 200vmax #060b17b8; } .at { position: absolute; }
  .guide { zoom: var(--zoom); position: relative; width: min(370px, calc(100vw - 32px)); background: var(--card); border: 1px solid var(--line); border-radius: calc(var(--round) * 14px); padding: 18px 20px 16px; } h2 { margin: 0 28px 6px 0; } p { margin: 0 0 8px; line-height: 1.5; } .soft { color: var(--soft); font-size: 13px; }
  .every { margin: 10px 0 0; } .every button { padding-left: 0; }
  .row { display: flex; align-items: center; gap: 10px; margin-top: 14px; } .row a { color: var(--soft); font-size: 13px; margin-right: auto; } .x { position: absolute; top: 10px; right: 10px; border: 0; background: none; color: var(--soft); padding: 2px 9px; font-size: 20px; line-height: 1.3; min-height: 0; }
</style>
