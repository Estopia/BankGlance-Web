<script>
  // Sets a category, tag or note on every payment you've ticked, as one change.
  import { BG } from './bg.js';
  import { data, go, make, catName } from './store.svelte.js';
  import { plural, values } from './format.js';
  let { ids, found, cats, pick, close } = $props();
  let cat = $state(''), busy = $state(false);
  const list = $derived(data.S.tx.filter((t) => ids.has(t.id))), moved = $derived(list.filter((t) => data.transfers.has(t.id)).map((t) => t.id));
  // A category goes by name, so ones you didn't tick can change too.
  const names = $derived(new Set(list.map((t) => BG.merchant(t.desc)))), also = $derived(cat && cat !== 'Transfer' ? data.S.tx.filter((t) => !ids.has(t.id) && !data.transfers.has(t.id) && names.has(BG.merchant(t.desc))).length : 0);
  const all = $derived(found.length > 0 && found.every((t) => ids.has(t.id)));
  async function save(e) {
    e.preventDefault(); const f = values(e.target); if (busy) return;
    if (!f.cat && !f.tag && !f.fresh?.trim() && !f.note.trim()) return;
    busy = true;
    // A new tag is made first, on its own.
    let tag = f.tag || null; const fresh = f.fresh?.trim();
    if (fresh) tag = data.S.tags?.find((t) => t.name.toLowerCase() === fresh.toLowerCase())?.id || (await make('saveTag', { name: fresh }))?.id;
    if (!fresh || tag) { if (await go('editMany', { ids: [...ids], cat: f.cat || null, moved, tag, note: f.note.trim() || null }, `${plural(ids.size + also, 'payment')} changed`)) close(); }
    busy = false;
  }
</script>

<section class="card" id="several"><h2>{ids.size ? `${plural(ids.size, 'payment')} ticked` : 'Tick the payments to change'}</h2>
  <p class="picks"><button onclick={() => pick(all ? [] : found.map((t) => t.id))}>{all ? 'Untick them all' : `Tick all ${found.length}`}</button><button class="link small" onclick={close}>Cancel</button></p>
  {#if ids.size}<form onsubmit={save}><label>Category<select name="cat" bind:value={cat}><option value="">Leave as they are</option>{#each cats as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select></label>
    {#if data.S.tags?.length}<label>Add a tag<select name="tag"><option value="">None</option>{#each data.S.tags as t (t.id)}<option value={t.id}>{t.name}</option>{/each}</select></label>{/if}<label>Or a new tag<input name="fresh" maxlength="40" autocomplete="off" /></label><label class="note">Note<input name="note" maxlength="200" autocomplete="off" placeholder="Replaces any note they have" /></label><button class="primary" disabled={busy}>Save</button></form>
    {#if cat}<p class="muted small gap" aria-live="polite">{cat === 'Transfer' ? `${plural(ids.size, 'payment')} will count as transfers.` : `${plural(ids.size + also, 'payment')} will be ${catName(cat)}${also ? `. That includes ${also} you didn't tick, because a category follows the name` : ''}. New ones with ${names.size === 1 ? 'that name' : 'those names'} will be too.`}</p>{/if}{/if}
</section>

<style> .picks { display: flex; gap: 10px; align-items: center; } form { margin-top: 14px; } .note { flex: 1 1 200px; max-width: 420px; } .note input { width: 100%; } .gap { margin-top: 12px; } #several { position: sticky; top: 12px; z-index: 3; box-shadow: 0 0 0 1px var(--line), 0 10px 24px #060b1733; } </style>
