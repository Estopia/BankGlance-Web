<script>
  import { BGLock } from './bg.js';
  import { data, go, say } from './store.svelte.js';
  import { getPhoto, savePhoto } from './photo.js';
  import { today, niceDate, age, plural, values } from './format.js';
  // `only` leaves out restoring.
  let { only = false } = $props();
  let busy = $state(false), file = $state(), locked = $state.raw(null), found = $state.raw(null);
  const info = $derived(found && BGLock.about(found));

  async function save(e) {
    e.preventDefault();
    const el = e.target, f = values(el);
    if (f.one.length < 8) return say('Use at least 8 characters.');
    if (f.one !== f.two) return say("The two passwords don't match.");
    busy = true;
    try {
      const photos = {}; for (const r of data.raw.receipts || []) if (r.photo) { const p = await getPhoto(r.id); if (p) photos[r.id] = p; }
      const url = URL.createObjectURL(new Blob([JSON.stringify(await BGLock.lock({ ...data.raw, backupAt: today(), ...(Object.keys(photos).length && { photos }) }, f.one))], { type: 'application/json' })), a = document.createElement('a');
      a.href = url; a.download = `bankglance-${today()}-locked.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      el.reset(); await go('backedUp', {}, 'Locked backup saved to your downloads');
    } catch (err) { say(err.message); } finally { busy = false; }
  }
  async function choose(e) {
    const el = e.target, t = await el.files[0]?.text();
    el.value = ''; locked = found = null;
    if (t == null) return;
    try { const d = JSON.parse(t); if (BGLock.isLocked(d)) locked = d; else { BGLock.about(d); found = d; } } catch { say('That file is not a BankGlance backup.'); }
  }
  // Photos are kept apart, so they go back one at a time after everything else.
  async function restore() {
    const { photos = {}, ...rest } = found;
    if (!(await go('restore', { data: rest }, 'Restored'))) return;
    found = null;
    for (const r of rest.receipts || []) if (typeof photos?.[r.id] === 'string') await savePhoto(r.id, photos[r.id]);
  }
  async function open(e) {
    e.preventDefault(); busy = true;
    try { const d = await BGLock.unlock(locked, values(e.target).password); BGLock.about(d); found = d; locked = null; } catch (err) { say(err.message); } finally { busy = false; }
  }
</script>

<form onsubmit={save} novalidate>
  <label>Password for the backup<input name="one" type="password" autocomplete="new-password" /></label><label>Same again<input name="two" type="password" autocomplete="new-password" /></label>
  <button class="primary" disabled={busy}>Save a locked backup</button>
</form>
<p class="muted small gap">{data.S.backupAt ? `Last backup ${age(data.S.backupAt)}.` : 'No locked backup yet.'} BankGlance never keeps the password. If you forget it, nobody can open that backup.</p>
{#if !only}<div class="gap"><button onclick={() => file.click()}>Restore a backup</button><input bind:this={file} type="file" accept=".json" hidden onchange={choose} /></div>
{#if locked}<form class="gap" onsubmit={open} novalidate><label>Password it was locked with<input name="password" type="password" autocomplete="off" /></label><button disabled={busy}>Open it</button><button type="button" class="link small" onclick={() => (locked = null)}>Cancel</button></form>{/if}
{#if found}<div class="gap found"><p>This backup has {plural(info.accounts, 'account')} and {plural(info.payments, 'payment')}{info.from ? `, from ${niceDate(info.from, true)} to ${niceDate(info.to, true)}` : ''}. {info.saved ? `Saved ${niceDate(info.saved, true)}.` : ''} You have {plural(data.accounts.length, 'account')} and {plural(data.S.tx.length, 'payment')} now.</p>
  <button class="bad" onclick={restore}>Replace everything with this backup</button> <button class="link small" onclick={() => (found = null)}>Cancel</button></div>{/if}{/if}

<style> .gap { margin-top: 14px; } label { flex: 1 1 170px; } input { width: 100%; } .found { border: 1px solid var(--line); border-radius: calc(var(--round) * 10px); padding: 14px; } </style>
