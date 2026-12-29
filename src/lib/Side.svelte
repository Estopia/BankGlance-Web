<script>
  // Two or three pages next to each other. Each is this same site in a frame, so it lays itself out for the width it has.
  import { beside } from './store.svelte.js';
  import { MODULES } from '../modules.js';
  let { panes, active, pick, moved, close } = $props();
  let list = $state([]);
  const from = (e) => list.findIndex((f) => f && f.contentWindow === e.source);
  function heard(e) {
    if (e.origin !== location.origin || e.data?.from !== 'bankglance-site') return;
    const i = from(e); if (i < 0) return;
    if (e.data.type === 'front') pick(i); else if (e.data.type === 'here' && Object.hasOwn(MODULES, e.data.id)) moved(i, e.data.id);
  }
  // Something picked from the menu or Search opens in the page you're using.
  $effect(() => { beside.visit = (to, what) => list[active]?.contentWindow.postMessage({ from: 'bankglance-extension', type: 'visit', to, pick: what }, location.origin); return () => (beside.visit = null); });
</script>

<svelte:window onmessage={heard} />
<div class="panes" style:--n={panes.length}>{#each panes as p, i (p.k)}<section aria-label={MODULES[p.id].name}><p class={{ on: i === active }}><button class="link" aria-pressed={i === active} title="Menu and Search open pages here" onclick={() => pick(i)}>{MODULES[p.id].name}</button><button class="shut" aria-label="Close {MODULES[p.id].name}" title="Close" onclick={() => close(i)}>×</button></p>
  <iframe class="pane" title={MODULES[p.id].name} src="/app?pane={p.k}#{p.id}" bind:this={list[i]}></iframe></section>{/each}</div>

<style>
  /* The frames zoom themselves, so this undoes the zoom around them. */
  .panes { flex: 1; display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 1px; background: var(--line); min-height: 0; } section { display: flex; flex-direction: column; min-height: 0; background: var(--page); }
  p { display: flex; align-items: center; justify-content: space-between; margin: 0; padding: 5px 10px 5px 24px; background: var(--card); border-bottom: 2px solid var(--line); } .on { border-color: var(--mark-line); } p .link { color: var(--soft); text-decoration: none; font-weight: 500; font-size: 14px; padding: 2px 0; } .on .link { color: var(--ink); font-weight: 600; } .shut { min-height: 0; border: 0; background: none; padding: 0 9px; font-size: 20px; line-height: 1.4; color: var(--soft); } .shut:hover { color: var(--ink); background: var(--press); }
  iframe { flex: 1; width: 100%; zoom: calc(1 / var(--zoom)); border: 0; min-height: 0; }
</style>
