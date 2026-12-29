<script>
  // The notes stuck to one page, account, shop or person, and a way to add one. `at` is a page or account id, or the bank's own words for a name, so a new name doesn't lose it.
  import { data, go } from './store.svelte.js';
  import { notesOn } from './stickies.js';
  import { veil, view } from './look.svelte.js';
  import { today, niceDate } from './format.js';
  let { on, at, name = '', adding = $bindable(false), button = false, small = false } = $props();
  let editing = $state(null);
  const list = $derived(notesOn(on, at));
  $effect(() => { if (adding) editing = 'new'; });
  const shut = () => { editing = null; adding = false; };
  async function save(e, id) { e.preventDefault(); const f = e.target.elements; if (await go('saveSticky', { id, on, key: at, name, text: f.text.value, back: f.back.value || null }, id ? 'Saved' : 'Note added')) shut(); }
</script>

{#snippet form(n)}<form onsubmit={(e) => save(e, n?.id)} onkeydown={(e) => e.key === 'Escape' && shut()}><!-- svelte-ignore a11y_autofocus --><textarea name="text" rows="2" maxlength="500" autofocus class={{ dots: view.hidden }} aria-label="Note about {name}" placeholder="Note about {name}">{n?.text || ''}</textarea><label>Remind me on<input type="date" name="back" min={today()} value={n?.back || ''} /></label><button class="primary">Save</button><button type="button" class="link" onclick={shut}>Cancel</button></form>{/snippet}

{#if list.length || editing || button}<div class={['stickies', small && 'small']}>
  {#each list as n (n.id)}<div class="sticky">{#if editing === n.id}{@render form(n)}{:else}<p>{veil(n.text)}</p><span class="end">{#if n.back}<span class="when">{n.back <= today() ? 'For today' : `Comes back ${niceDate(n.back, true)}`}</span>{/if}<button class="link small" onclick={() => (editing = n.id)}>Edit</button><button class="link small" onclick={() => go('removeSticky', { id: n.id }, 'Note removed')}>Remove</button></span>{/if}</div>{/each}
  {#if editing === 'new'}<div class="sticky">{@render form(null)}</div>{:else if button}<button class="link small add" onclick={() => (editing = 'new')}>Add a note</button>{/if}
</div>{/if}

<style>
  .stickies { display: grid; gap: 8px; justify-items: start; } .sticky { width: 100%; background: var(--note); color: var(--ink); border-left: 3px solid var(--mark-line); border-radius: 0 calc(var(--round) * 8px) calc(var(--round) * 8px) 0; padding: 10px 14px; display: flex; flex-wrap: wrap; gap: 4px 16px; align-items: baseline; } .sticky p { flex: 1 1 260px; margin: 0; white-space: pre-line; overflow-wrap: anywhere; } .end { display: flex; gap: 10px; align-items: baseline; margin-left: auto; } .when { font-size: 13px; color: var(--soft); }
  form { flex: 1; } textarea { flex: 1 1 280px; font: inherit; color: inherit; background: var(--card); border: 1px solid var(--line); border-radius: calc(var(--round) * 9px); padding: 8px 12px; resize: vertical; min-height: 40px; } .dots { -webkit-text-security: disc; } .add { padding: 2px 0; } .small .sticky { padding: 6px 10px; font-size: 13px; }
</style>
