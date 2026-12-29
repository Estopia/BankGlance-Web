<script>
  // Pick a page to put next to this one, or a set you saved.
  import { onMount } from 'svelte';
  import { data, go } from './store.svelte.js';
  import { MODULES, isOn } from '../modules.js';
  let { groups, panes, here, room, open, close } = $props();
  let box = $state(), page = $state(''), name = $state('');
  const now = $derived(panes.length ? panes.map((p) => p.id) : [here]), sets = $derived(data.S.sets || []), names = (l) => l.map((id) => MODULES[id]?.name || id).join(', '), fits = (x) => x.pages.length <= room && x.pages.every((id) => MODULES[id] && isOn(MODULES[id], data.S.off || {}));
  // Pinned pages are listed under Pinned only.
  onMount(() => box.showModal());
  const add = (e) => { e.preventDefault(); if (page) open([...now, page]); };
  async function save(e) { e.preventDefault(); if (await go('saveSet', { name, pages: $state.snapshot(now) }, `${name.trim()} saved`)) name = ''; }
</script>

<dialog bind:this={box} aria-labelledby="beside" onclose={close} onclick={(e) => e.target === box && box.close()}><div class="in">
  <h2 id="beside" class="split">Pages side by side<button class="link small" onclick={() => box.close()}>Close</button></h2>
  {#if now.length < room}<form onsubmit={add}><label class="grow">Open beside {names(now)}<select bind:value={page}><option value="">Pick a page</option>{#each groups as g (g.name)}<optgroup label={g.name || 'More'}>{#each g.modules as m (m.id)}<option value={m.id}>{m.name}</option>{#each m.tabs || [] as t (t.id)}<option value={t.id}>{m.name}: {t.name}</option>{/each}{/each}</optgroup>{/each}</select></label><button class="primary" disabled={!page}>Open</button></form>{:else}<p class="muted">That's as many as fit in this window.</p>{/if}
  {#if panes.length > 1}<form onsubmit={save}><label class="grow">Save {names(now)} as a set<input bind:value={name} maxlength="40" autocomplete="off" placeholder="Payday" /></label><button>Save</button></form><button onclick={() => open([panes[0].id])}>Back to one page</button>{/if}
  {#if sets.length}<h3>Your sets</h3><ul class="rows">{#each sets as x (x.id)}<li><span class="grow">{x.name}<span class="sub">{names(x.pages)}{fits(x) ? '' : x.pages.length > room ? '. Too many for this window' : '. One of these is switched off'}</span></span><button disabled={!fits(x)} onclick={() => open([...x.pages])}>Open</button><button class="link small" aria-label="Remove {x.name}" onclick={() => go('removeSet', { id: x.id }, `${x.name} removed`)}>Remove</button></li>{/each}</ul>{/if}
</div></dialog>

<style>
  dialog { zoom: var(--zoom); width: min(560px, calc(100vw - 32px)); margin: 12vh auto 0; padding: 0; border: 1px solid var(--line); border-radius: calc(var(--round) * 16px); background: var(--card); color: var(--ink); } dialog::backdrop { background: #0009; } .in { display: grid; gap: calc(var(--space) * 18px); padding: 22px 24px; } h2, h3, p { margin: 0; } form { display: flex; gap: 10px; align-items: end; } .grow { flex: 1; min-width: 0; } select, form input { width: 100%; } .in > button { justify-self: start; } button:disabled { opacity: 0.45; cursor: default; }
</style>
