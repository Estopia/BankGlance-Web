<script>
  // Rest the mouse on a name, or move to it with the keyboard, and see what you usually do there. `Icon` marks who each name is.
  import { tick } from 'svelte';
  import { BGStory } from './bg.js';
  import { data, called, catName } from './store.svelte.js';
  import { fmt, today, niceDate, shortMonth, plural } from './format.js';
  let at = $state(null), box = $state(), timer, key = '', mouse = [0, 0];
  const x = $derived.by(() => { if (!at) return null; const k = at.key[0], v = at.key.slice(2); return BGStory.peek(data.input, k === 'c' ? { cat: v } : { desc: v, plus: k === 'i' }); });
  const name = $derived(at && (at.key[0] === 'c' ? catName(at.key.slice(2)) : called(at.key.slice(2)))), top = $derived(x && Math.max(1, ...x.months.map((m) => m.amount)));
  const into = $derived(x && (x.kind === 'payer' || x.into)), whole = (n) => fmt(n, { dp: 0 });
  // The words of the name itself, not the empty space after them.
  const words = (el) => { const t = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (t.nextNode()) if (t.currentNode.data.trim()) { const r = document.createRange(); r.selectNodeContents(t.currentNode); return r.getBoundingClientRect(); } return null; };
  const inside = (r, X, Y) => r && X >= r.left - 4 && X <= r.right + 4 && Y >= r.top - 3 && Y <= r.bottom + 3;
  function find(el, X, Y) {
    for (let i = 0; el?.closest && i < 4; i++, el = el.parentElement) {
      if (el.dataset?.peek) return { key: el.dataset.peek, r: el.getBoundingClientRect() };
      const icon = el.previousElementSibling?.dataset?.peek ? el.previousElementSibling : el.matches('span, td') && el.firstElementChild?.dataset?.peek ? el.firstElementChild : null;
      if (icon) { const r = words(el); return inside(r, X, Y) ? { key: icon.dataset.peek, r } : null; }
    }
    return null;
  }
  function want(hit, wait) {
    if (hit?.key === key) return;
    key = hit?.key || ''; clearTimeout(timer); at = null;
    if (hit) timer = setTimeout(async () => { at = hit; await tick(); if (!box) return; const b = box.getBoundingClientRect(), r = hit.r, low = r.bottom + 8 + b.height > innerHeight; box.style.left = `${Math.max(8, Math.min(innerWidth - b.width - 8, r.left))}px`; box.style.top = `${Math.max(8, low ? r.top - b.height - 8 : r.bottom + 8)}px`; box.style.visibility = 'visible'; }, wait);
  }
  const off = () => want(null);
  function move(e) { mouse = [e.clientX, e.clientY]; if (e.pointerType === 'mouse' && !e.buttons) want(find(e.target, ...mouse), 450); }
  function focus(e) { const el = e.target; if (!el.matches?.(':focus-visible') || el.matches('input, select, textarea')) return off(); const icon = el.previousElementSibling?.dataset?.peek ? el.previousElementSibling : el.querySelector(':scope > [data-peek]') || (el.parentElement?.previousElementSibling?.dataset?.peek && el.parentElement.firstElementChild === el ? el.parentElement.previousElementSibling : null); want(icon && { key: icon.dataset.peek, r: el.getBoundingClientRect() }, 450); }
</script>

<svelte:window onpointermove={move} onpointerdown={off} onscrollcapture={off} onfocusin={focus} onfocusout={off} onblur={off} onhashchange={off} onkeydown={(e) => e.key === 'Escape' && off()} />
<svelte:document onpointerleave={off} />

{#if x}<div class="peek" bind:this={box} role="tooltip"><div>
  <p class="who">{name}<span>{x.kind === 'cat' ? 'Category' : x.kind === 'person' ? 'Money both ways' : x.kind === 'payer' ? 'Pays you' : catName(x.cat)}</span></p>
  <dl><div><dt>This month</dt><dd>{fmt(x.month)}</dd></div>{#if x.kind === 'person'}<div><dt>You've sent</dt><dd>{fmt(x.given)}</dd></div><div><dt>They've sent</dt><dd>{fmt(x.got)}</dd></div>{:else}<div><dt>All time</dt><dd>{fmt(x.total)}</dd></div><div><dt>{x.kind === 'cat' ? 'Usual month' : 'Usually'}</dt><dd>{x.usual == null ? 'Too soon' : fmt(x.usual)}</dd></div>{/if}<div><dt>Last</dt><dd>{niceDate(x.last)}</dd></div></dl>
  <div class="bars" class:into>{#each x.months as m (m.month)}<span><b>{m.amount ? whole(m.amount) : ''}</b><i style:height="{Math.max(0, m.amount / top) * 46}px"></i>{shortMonth(m.month)}</span>{/each}</div>
  <p class="times">{plural(x.times, 'payment')} read</p></div></div>{/if}

<style>
  .peek { position: fixed; z-index: 6; visibility: hidden; pointer-events: none; } .peek > div { zoom: var(--zoom); width: 308px; padding: 14px 16px 12px; background: var(--card); color: var(--ink); border: 1px solid var(--line); border-radius: calc(var(--round) * 12px); box-shadow: 0 8px 28px #0000002e; }
  p { margin: 0; } .who { font-weight: 600; font-size: 16px; overflow-wrap: anywhere; } .who span { display: block; font-weight: 400; font-size: 13px; color: var(--soft); } dl { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; margin: 10px 0 12px; } dt { font-size: 12.5px; color: var(--soft); } dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
  .bars { display: flex; gap: 6px; } .bars span { flex: 1; min-width: 0; height: 82px; display: flex; flex-direction: column; justify-content: end; align-items: center; font-size: 11.5px; color: var(--soft); } .bars i { width: 100%; background: var(--second); border-radius: 3px 3px 0 0; border-bottom: 1px solid var(--line); margin-bottom: 3px; } .into i { background: var(--series); } b { font-weight: 500; font-size: 11px; font-variant-numeric: tabular-nums; } .times { margin-top: 8px; font-size: 12.5px; color: var(--soft); }
  @media print { .peek { display: none; } }
</style>
