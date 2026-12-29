<script>
  // What each key opens, while it waits for the second one.
  import { data } from './store.svelte.js';
  import { MODULES, isOn } from '../modules.js';
  import { keysOf } from './keys.js';
  let { close } = $props();
  const list = $derived(Object.entries(keysOf(data.S)).filter(([id, k]) => k && isOn(MODULES[id], data.S.off || {})).map(([id, k]) => ({ id, k, name: MODULES[id].name })));
</script>

<div class="hint" role="dialog" aria-label="Go to a page"><h2>Go to<span>Press a key, or Esc to stop</span></h2>
  <ul>{#each list as x (x.id)}<li><a href="#{x.id}" onclick={close}><kbd>{x.k.toUpperCase()}</kbd>{x.name}</a></li>{/each}</ul></div>

<style>
  .hint { zoom: var(--zoom); position: fixed; z-index: 6; left: 50%; bottom: 24px; translate: -50% 0; width: min(760px, calc(100vw / var(--zoom) - 32px)); max-height: calc(80vh / var(--zoom)); overflow: auto; background: var(--card); color: var(--ink); border: 1px solid var(--line); border-radius: calc(var(--round) * 14px); padding: 16px 20px; box-shadow: 0 12px 40px #0006; }
  h2 { display: flex; justify-content: space-between; margin: 0 0 10px; font-size: 15px; } h2 span { font-weight: 400; font-size: 13px; color: var(--soft); } ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 2px 12px; } a { display: flex; gap: 10px; align-items: center; color: inherit; text-decoration: none; padding: 4px; border-radius: calc(var(--round) * 6px); } a:hover { background: var(--press); } kbd { font: inherit; font-size: 13px; font-weight: 600; min-width: 26px; text-align: center; border: 1px solid var(--line); border-radius: calc(var(--round) * 6px); padding: 1px 6px; }
</style>
