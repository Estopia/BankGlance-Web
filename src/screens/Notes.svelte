<script>
  import { BGFun } from '../lib/bg.js';
  import { data, go, called } from '../lib/store.svelte.js';
  import { MODULES, isOn } from '../modules.js';
  import { today, niceDate, plural, proper } from '../lib/format.js';
  import { whereIs, openNote } from '../lib/stickies.js';
  import { veil } from '../lib/look.svelte.js';
  const KINDS = { page: 'A page', acc: 'An account', shop: 'A shop', person: 'A person' };
  let on = $state('page'), search = $state(''), at = $state(''), editing = $state(null);
  const choices = $derived(on === 'page' ? Object.values(MODULES).filter((m) => isOn(m, data.S.off || {})).map((m) => [m.id, m.up ? `${m.up.name}: ${m.name}` : m.name]) : on === 'acc' ? data.accounts.map((a) => [a.id, `${a.name}${a.bank ? ` (${a.bank})` : ''}`]) : on === 'shop' ? BGFun.shops(data.input).map((s) => [s.desc, called(s.desc)]).sort((a, b) => a[1].localeCompare(b[1])) : BGFun.people(data.input).filter((p) => p.sure).map((p) => [p.descs[0], proper(p.name)]).sort((a, b) => a[1].localeCompare(b[1])));
  const all = $derived(data.S.stickies || []), q = $derived(search.trim().toLowerCase());
  const list = $derived(all.filter((n) => !q || `${n.text} ${whereIs(n)}`.toLowerCase().includes(q)).sort((a, b) => (a.back || '9999').localeCompare(b.back || '9999') || (b.made || '').localeCompare(a.made || '')));
  const due = $derived(list.filter((n) => n.back && n.back <= today())), rest = $derived(list.filter((n) => !due.includes(n)));
  async function add(e) { e.preventDefault(); const el = e.target, f = el.elements, name = choices.find((c) => c[0] === f.key.value)?.[1] || ''; if (await go('saveSticky', { on, key: f.key.value, name, text: f.text.value, back: f.back.value || null }, 'Note added')) { f.text.value = f.back.value = ''; } }
  async function save(e, n) { e.preventDefault(); const f = e.target.elements; if (await go('saveSticky', { id: n.id, text: f.text.value, back: f.back.value || null }, 'Saved')) editing = null; }
</script>

{#snippet rows(l)}<ul class="rows">{#each l as n (n.id)}<li>{#if editing === n.id}<form class="grow" onsubmit={(e) => save(e, n)}><textarea name="text" rows="3" maxlength="500" aria-label="The note">{n.text}</textarea><label>Remind me on<input type="date" name="back" value={n.back || ''} /></label><button class="primary">Save</button><button type="button" class="link" onclick={() => (editing = null)}>Cancel</button></form>{:else}<span class="grow"><span class="words">{veil(n.text)}</span><span class="sub"><button class="link where" onclick={() => openNote(n)}>{whereIs(n)}</button>{n.back ? `. ${n.back <= today() ? 'For' : 'Comes back'} ${niceDate(n.back, true)}` : ''}</span></span>{#if n.back && n.back <= today()}<button onclick={() => go('seenSticky', { id: n.id }, 'Done. The note stays where it is')}>Got it</button>{/if}<button class="link small" onclick={() => (editing = n.id)}>Edit</button><button class="link small" aria-label="Remove the note on {whereIs(n)}" onclick={() => go('removeSticky', { id: n.id }, 'Note removed')}>Remove</button>{/if}</li>{/each}</ul>{/snippet}

<section class="hero top"><div><h1 class="title">Notes</h1><p class="muted">{all.length ? `${plural(all.length, 'note')}, each stuck to something` : 'Stick a note to a page, an account, a shop or a person'}</p></div>{#if all.length > 5}<div class="controls"><label>Search<input type="search" bind:value={search} autocomplete="off" /></label></div>{/if}</section>
<div class="cols">
  <section class="card" id="stick"><h2>New note</h2><form onsubmit={add}>
    <label>Stick it to<select bind:value={on} onchange={() => (at = '')}>{#each Object.entries(KINDS) as [id, name] (id)}<option value={id}>{name}</option>{/each}</select></label>
    <label class="which">Which one<select name="key" bind:value={at} required><option value="" disabled>Pick one</option>{#each choices as [id, name], i (i)}<option value={id}>{name}</option>{/each}</select></label>
    <label class="full">Note<textarea name="text" rows="4" maxlength="500" required></textarea></label>
    <label>Remind me on<input type="date" name="back" min={today()} /></label><button class="primary">Add note</button></form>
    <p class="muted small below">It shows there every time you open it. On the day you pick, it comes up in Waiting for you as well.</p></section>
  <div class="stack">{#if due.length}<section class="card" id="due"><h2>For today</h2>{@render rows(due)}</section>{/if}
    <section class="card" id="all"><h2>{due.length ? 'The rest' : 'Your notes'}</h2>{#if rest.length}{@render rows(rest)}{:else}<p class="muted">{q ? 'No notes match that.' : due.length ? 'Nothing else.' : 'None yet.'}</p>{/if}</section></div>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 420px) minmax(0, 1fr); align-items: start; } .which { flex: 1 1 180px; } .full { flex-basis: 100%; } textarea { font: inherit; color: inherit; background: var(--card); border: 1px solid var(--line); border-radius: calc(var(--round) * 9px); padding: 8px 12px; resize: vertical; width: 100%; } .below { margin-top: 14px; } .words { white-space: pre-line; } .where { padding: 0; font-size: inherit; } .stack > :last-child { flex: none; }
  @media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } }
</style>
