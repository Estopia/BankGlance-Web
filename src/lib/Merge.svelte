<script>
  // Merges any names in your payments, however different: shops, people or whoever pays you. One Undo takes it back.
  import { BGFun } from './bg.js';
  import { data, go, called } from './store.svelte.js';
  import { fmt, plural } from './format.js';
  // `keys` are the names already under this one. `was` is how charts know a shop.
  let { keys, name, shops = false, was = null, done } = $props();
  let open = $state(false), search = $state(''), picked = $state([]), typed = $state(null), shown = $state(12);
  const all = $derived(open ? BGFun.mergeable(data.input, shops).filter((x) => !x.keys.every((k) => keys.includes(k))) : []), q = $derived(search.trim().toLowerCase());
  const has = (x) => `${called(x.desc)} ${x.name || ''} ${x.desc}`.toLowerCase(), plain = (s) => s.replace(/[^\p{L}\p{N}]+/gu, '');
  // B&M, B & M and B and M are all found by typing any of them.
  const list = $derived(all.filter((x) => picked.includes(x.id) || !q || has(x).includes(q) || (plain(q) && plain(has(x)).includes(plain(q)))).sort((a, b) => picked.includes(b.id) - picked.includes(a.id) || b.times - a.times));
  const own = $derived(keys.filter((k) => data.S.names?.[k])), into = $derived((typed ?? name).trim());
  // Moving to another name starts again.
  let last = null;
  $effect.pre(() => { const now = keys.join('|'); if (last !== null && now !== last) { open = false; search = ''; picked = []; typed = null; shown = 12; } last = now; });
  async function save(e) {
    e.preventDefault(); const more = all.filter((x) => picked.includes(x.id)); if (!more.length || !into) return;
    const to = into; if (await go('merge', { keys: [...keys, ...more.flatMap((x) => x.keys)], was: [was, ...more.map((x) => x.id)].filter(Boolean), name: to }, `${plural(more.length + 1, 'name')} now count as ${to}`)) done?.(to);
  }
</script>

<div class="merge"><details bind:open><summary>Merge with another name</summary>
  {#if open}<form onsubmit={save}>
    <label>Find any name<input type="search" name="find" bind:value={search} autocomplete="off" oninput={() => (shown = 12)} /></label>
    {#if list.length}<ul class="rows">{#each list.slice(0, Math.max(shown, picked.length)) as x (x.id)}<li><label class="check grow"><input type="checkbox" value={x.id} checked={picked.includes(x.id)} onchange={(e) => (picked = e.target.checked ? [...picked, x.id] : picked.filter((id) => id !== x.id))} /><span class="grow">{called(x.desc)}<span class="sub">{plural(x.times, 'payment')}{x.out > 0 ? `, ${fmt(x.out)} out` : ''}{x.in > 0 ? `, ${fmt(x.in)} in` : ''}</span></span></label></li>{/each}</ul>
      {#if list.length > shown}<button type="button" class="link small" onclick={() => (shown += 40)}>Show more ({list.length - shown} left)</button>{/if}{:else}<p class="muted">No payments with that name.</p>{/if}
    <div class="end"><label>Call them all<input name="into" maxlength="60" value={typed ?? name} oninput={(e) => (typed = e.target.value)} /></label><button class="primary" disabled={!picked.length || !into}>{picked.length ? `Merge ${picked.length + 1} names` : 'Tick what to merge'}</button></div>
  </form>{/if}
</details>
  {#if own.length}<button class="link small" onclick={() => go('merge', { keys: own, was: [was].filter(Boolean), name: '' }, "Back to the bank's names")}>Undo merges and go back to the bank's names</button>{/if}
</div>

<style>
  .merge { margin-top: 16px; border-top: 1px solid var(--line); padding-top: 14px; } summary { cursor: pointer; } form { margin-top: 12px; display: grid; gap: 10px; } input[type='search'], .end input { width: 100%; } .rows { max-height: 330px; overflow-y: auto; margin: 0; } .rows > li { padding: 4px 0; } .check { display: flex; align-items: center; gap: 10px; }
  .end { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; } .end label { flex: 1 1 200px; } form > button { justify-self: start; } .merge > button { margin-top: 10px; }
</style>
