<script>
  // Change which key opens each page.
  import { data, go, say } from './store.svelte.js';
  import { MODULES, isOn } from '../modules.js';
  import { keysOf } from './keys.js';
  let tabs = $state(false);
  const keys = $derived(keysOf(data.S)), all = $derived(Object.values(MODULES).filter((m) => isOn(m, data.S.off || {}))), list = $derived(all.filter((m) => !m.up || tabs || keys[m.id]));
  async function save(e, m) {
    const v = e.target.value.trim().toLowerCase(), was = Object.keys(keys).find((id) => id !== m.id && keys[id] === v && v);
    if (v === keys[m.id]) return;
    if (v && !/^[a-z0-9]$/.test(v)) { e.target.value = keys[m.id].toUpperCase(); return say('Use one letter or number.'); }
    if (!(await go('setShortcut', { id: m.id, key: v }, v ? `G then ${v.toUpperCase()} opens ${m.name}${was ? `. ${MODULES[was].name} has no key now` : ''}` : `${m.name} has no key now`))) e.target.value = keys[m.id].toUpperCase();
  }
</script>

<label class="check"><input type="checkbox" checked={!data.S.keysOff} onchange={(e) => go('setKeys', { on: e.target.checked }, 'Saved')} /><span>Press G, then a key, to open a page<span class="sub">Wait a moment after G and a list of them comes up. Never while you're typing.</span></span></label>
{#if !data.S.keysOff}<ul>{#each list as m (m.id)}<li><label><span>{m.up ? `${m.up.name}: ${m.name}` : m.name}</span><input value={keys[m.id].toUpperCase()} maxlength="1" autocomplete="off" aria-label="Key for {m.name}" onfocus={(e) => e.target.select()} onchange={(e) => save(e, m)} /></label></li>{/each}</ul>
<p class="end">{#if !tabs}<button class="link" onclick={() => (tabs = true)}>Give a tab a key too</button>{/if}{#if data.S.shortcuts}<button class="link" onclick={() => go('resetShortcuts', {}, 'Shortcuts are back to how they started')}>Start again</button>{/if}</p>{/if}

<style>
  ul { list-style: none; margin: 16px 0 0; padding: 0; columns: 170px; column-gap: 26px; } li { break-inside: avoid; } li label { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 3px 0; } li span { font-size: 14px; } input:not([type]) { width: 42px; height: 32px; padding: 0; text-align: center; font-weight: 600; } .end { margin: 12px 0 0; display: flex; gap: 14px; }
</style>
