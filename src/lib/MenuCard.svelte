<script>
  // Drag pages into your own order, or pin the ones you open most. Every drag also has a button.
  import { data, go } from './store.svelte.js';
  import { ordered } from './menu.js';
  let { groups, isOn } = $props();
  const S = $derived(data.S), list = $derived(ordered(groups, S.menu || {}).map((g) => ({ ...g, modules: g.modules.filter((m) => !m.fixed) })).filter((g) => g.name && g.modules.length)), pins = $derived(list.find((g) => g.name === 'Pinned')?.modules.map((m) => m.id) || []);
  let drag = $state(null), over = $state(null);
  const home = (id) => groups.find((g) => g.modules.some((m) => m.id === id))?.name;
  // Everything in the order it's in now, with one thing changed. Pinned pages keep a place in their own group for when they're unpinned.
  const save = (next, order, said) => go('setMenu', { pins: next, order }, said);
  const flat = () => groups.flatMap((g) => { const shown = list.find((x) => x.name === g.name)?.modules.map((m) => m.id) || []; return [...shown, ...g.modules.map((m) => m.id).filter((id) => pins.includes(id))]; });
  const pin = (m, on) => save(on ? [...pins, m.id] : pins.filter((x) => x !== m.id), flat(), on ? `${m.name} is pinned` : `${m.name} is back in ${home(m.id)}`);
  function move(l, id, to) { const next = l.filter((x) => x !== id); next.splice(to, 0, id); return next; }
  // Hidden pages are stepped over, so a press always moves it past something you can see.
  function step(g, m, by) {
    const ids = g.modules.map((x) => x.id), seen = g.modules.filter((x) => isOn(x, S.off)).map((x) => x.id), next = seen[seen.indexOf(m.id) + by]; if (!next) return;
    const l = move(ids, m.id, ids.indexOf(next)); if (g.name === 'Pinned') save(l, flat(), `${m.name} moved`); else save(pins, [...flat().filter((x) => !ids.includes(x)), ...l], `${m.name} moved`);
  }
  function drop(e, g, m) {
    e.preventDefault(); const id = drag; drag = over = null; if (!id || id === m.id) return; const ids = g.modules.map((x) => x.id), name = groups.flatMap((x) => x.modules).find((x) => x.id === id)?.name;
    if (g.name === 'Pinned') return save(move(pins, id, ids.indexOf(m.id)), flat(), `${name} is pinned`);
    if (home(id) !== g.name) return;
    save(pins.filter((x) => x !== id), [...flat().filter((x) => !ids.includes(x) && x !== id), ...move(ids, id, ids.indexOf(m.id))], `${name} moved`);
  }
  const may = (g, id) => id && (g.name === 'Pinned' || home(id) === g.name);
</script>

<section class="card" id="menu"><h2 class="split"><span>Your menu</span>{#if S.menu}<button class="link small" onclick={() => go('resetMenu', {}, 'Back to normal')}>Back to normal</button>{/if}</h2>
  <p class="muted small">Drag a page to move it, or pin the ones you open most to the top.</p>
  <div class="groups">{#each list as g (g.name)}<div role="group" aria-label={g.name}><h3>{g.name}</h3><ul>{#each g.modules.filter((m) => isOn(m, S.off)) as m, i (m.id)}{@const last = g.modules.filter((x) => isOn(x, S.off)).length - 1}
    <li draggable="true" class={{ over: over === m.id && drag !== m.id, lifted: drag === m.id }} ondragstart={(e) => { drag = m.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', m.name); }} ondragend={() => (drag = over = null)} ondragover={(e) => { if (may(g, drag)) { e.preventDefault(); over = m.id; } }} ondragleave={() => { if (over === m.id) over = null; }} ondrop={(e) => drop(e, g, m)}>
      <span class="grip" aria-hidden="true">⠿</span><span class="grow">{m.name}</span><button class="icon" aria-label="Move {m.name} up" disabled={!i} onclick={() => step(g, m, -1)}>↑</button><button class="icon" aria-label="Move {m.name} down" disabled={i === last} onclick={() => step(g, m, 1)}>↓</button><button class="pin" aria-pressed={g.name === 'Pinned'} aria-label={g.name === 'Pinned' ? `Unpin ${m.name}` : `Pin ${m.name}`} onclick={() => pin(m, g.name !== 'Pinned')}>{g.name === 'Pinned' ? 'Unpin' : 'Pin'}</button></li>{/each}</ul></div>{/each}</div>
</section>

<style>
  .groups { columns: 250px; column-gap: 28px; margin-top: 14px; } .groups > div { break-inside: avoid; margin-bottom: 18px; } h3 { margin: 0 0 6px; font-size: 14px; } ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; align-items: center; gap: 6px; padding: 4px 6px; border-top: 2px solid transparent; border-radius: calc(var(--round) * 7px); cursor: grab; } li:hover { background: var(--press); } .grip { color: var(--soft); } .grow { flex: 1; min-width: 0; } .over { border-top-color: var(--mark-line); } .lifted { opacity: 0.4; }
  .icon, .pin { min-height: 28px; padding: 2px 9px; font-size: 13px; } .pin { min-width: 58px; } button:disabled { opacity: 0.3; cursor: default; }
</style>
