<script>
  // A few cards at a time, as large as they'll go. For looking at, so nothing on a card can be pressed.
  import { onMount } from 'svelte';
  import { data } from './store.svelte.js';
  import { cardOf } from '../cards.js';
  import { view, hide } from './look.svelte.js';
  let { cards, at, every, close } = $props();
  let box = $state(), width = $state(innerWidth), i = $state(0), stopped = $state(false), clock = $state(new Date()), busy = $state(true), rest;
  const list = $derived(cards.filter((id) => cardOf(id, data.S))), n = $derived(Math.max(1, Math.min(at, Math.floor(width / 480)))), pages = $derived(Math.max(1, Math.ceil(list.length / n))), page = $derived(i % pages), now = $derived(list.slice(page * n, page * n + n));
  const step = (by) => (i = (page + by + pages) % pages);
  onMount(() => {
    const was = view.hidden; hide(true); box.focus(); let full = false;
    document.documentElement.requestFullscreen?.().then(() => (full = true), () => { /* It still fills the window. */ });
    // Leaving full screen, such as with Esc, leaves this too.
    const left = () => { if (full && !document.fullscreenElement) close(); }; document.addEventListener('fullscreenchange', left);
    const t = setInterval(() => (clock = new Date()), 1000); awake();
    return () => { document.removeEventListener('fullscreenchange', left); clearInterval(t); clearTimeout(rest); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); hide(was); };
  });
  $effect(() => { void page; if (stopped || pages < 2) return; const t = setTimeout(() => step(1), every * 1000); return () => clearTimeout(t); });
  function awake() { busy = true; clearTimeout(rest); rest = setTimeout(() => (busy = false), 3500); }
  function key(e) { awake(); const act = { Escape: close, ArrowRight: () => step(1), ArrowLeft: () => step(-1), ' ': () => (stopped = !stopped) }[e.key]; if (act && !(e.key === ' ' && e.target.tagName === 'BUTTON')) { e.preventDefault(); act(); } }
  // The largest a card can be drawn and still fit. Checked again whenever the card itself changes size.
  function fit(el) {
    const room = el.parentElement; let last = '';
    const go = () => { const now = `${room.clientWidth} ${room.clientHeight} ${el.scrollHeight}`; if (now === last) return; for (let z = 2.8; ; z -= 0.1) { el.style.zoom = z.toFixed(1); if (z <= 0.7 || (el.getBoundingClientRect().height <= room.clientHeight && el.scrollWidth <= el.clientWidth + 1)) break; } last = `${room.clientWidth} ${room.clientHeight} ${el.scrollHeight}`; };
    const watch = new ResizeObserver(go); watch.observe(room); watch.observe(el); go(); return () => watch.disconnect();
  }
</script>

<svelte:window bind:innerWidth={width} onpointermove={awake} />
<div class={['showing', !busy && 'still']} role="dialog" aria-label="Big screen" tabindex="-1" bind:this={box} onkeydown={key}>
  <header><strong>{clock.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</strong><span>{clock.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span></header>
  <div class="page" style:--n={now.length}>{#each now as id (id)}{const { Card, props } = $derived(cardOf(id, data.S))}<div class="room"><div class="fit" inert {@attach fit}><Card {...props} /></div></div>{/each}</div>
  <footer><span class="dots" aria-label="{page + 1} of {pages}">{#if pages > 1}{#each { length: pages } as _, k (k)}<i class={{ on: k === page }}></i>{/each}{/if}</span>
    <span class="keys">{#if pages > 1}<button aria-label="Back" onclick={() => step(-1)}>Back</button><button onclick={() => (stopped = !stopped)}>{stopped ? 'Carry on' : 'Pause'}</button><button onclick={() => step(1)}>Next</button>{/if}<button aria-pressed={!view.hidden} onclick={() => hide()}>{view.hidden ? 'Show amounts' : 'Hide amounts'}</button><button onclick={close}>Leave</button></span></footer>
</div>

<style>
  .showing { position: fixed; inset: 0; z-index: 7; background: var(--page); color: var(--ink); display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: 2vh; padding: 3vh 3vw; outline: none; } .still { cursor: none; }
  header { display: flex; align-items: baseline; gap: calc(var(--space) * 18px); font-size: clamp(16px, 2.2vh, 30px); color: var(--soft); } strong { font-size: 1.8em; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
  .page { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 2vw; min-height: 0; } .room { min-width: 0; min-height: 0; overflow: hidden; display: grid; align-content: center; grid-template-columns: minmax(0, 1fr); }
  footer { display: flex; justify-content: space-between; align-items: center; min-height: 42px; } .dots { display: flex; gap: 8px; } .dots i { width: 9px; height: 9px; border-radius: 50%; background: var(--line); } .dots .on { background: var(--mark-line); } .keys { display: flex; flex-wrap: wrap; gap: 8px; } .still .keys:not(:focus-within) { opacity: 0; }
  @media (prefers-reduced-motion: no-preference) { .keys { transition: opacity 0.3s; } .room { animation: in 0.5s; } @keyframes in { from { opacity: 0; } } }
</style>
