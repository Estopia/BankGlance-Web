<script>
  // Adds tags to one payment or lots. Pressing a tag again takes it off.
  import { data, go, make } from './store.svelte.js';
  import { plural } from './format.js';
  let { ids, close } = $props();
  let name = $state('');
  const tags = $derived(data.S.tags || []), all = (tag) => ids.length > 0 && ids.every((id) => data.S.tagged?.[id]?.includes(tag));
  const said = $derived(ids.length === 1 ? 'Tagged' : `${plural(ids.length, 'payment')} tagged`);
  const flip = (t) => go('tagTx', { tag: t.id, ids, on: !all(t.id) }, all(t.id) ? `${t.name} taken off` : `${said} ${t.name}`);
  async function add(e) {
    e.preventDefault();
    const label = name.trim(), had = tags.find((t) => t.name.toLowerCase() === label.toLowerCase()) || (await make('saveTag', { name: label }));
    if (had && (await go('tagTx', { tag: had.id, ids, on: true }, `${said} ${label}`))) name = '';
  }
</script>

<form class="pick" onsubmit={add} onkeydown={(e) => e.key === 'Escape' && close()}>
  {#each tags as t (t.id)}<button type="button" class="tag" aria-pressed={all(t.id)} onclick={() => flip(t)}>{t.name}</button>{/each}
  <label>{tags.length ? 'Or a new tag' : 'New tag'}<input name="new-tag" maxlength="40" autocomplete="off" placeholder="Holiday" bind:value={name} /></label><button>Add</button><button type="button" class="link small" onclick={close}>Done</button>
</form>

<style> .pick { padding: 4px 0 8px; } .tag[aria-pressed='true'] { background: var(--button); color: var(--on-button); border-color: transparent; } </style>
