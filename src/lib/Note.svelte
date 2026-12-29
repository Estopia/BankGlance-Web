<script>
  // A few words of your own about one payment.
  import { data, go } from './store.svelte.js';
  let { t, close } = $props();
  const had = $derived(data.S.notes?.[t.id] || '');
  let text = $state((() => data.S.notes?.[t.id] || '')());
  const put = async (v, said) => { if (await go('setNote', { id: t.id, text: v }, said)) close(); };
</script>

<form onsubmit={(e) => { e.preventDefault(); put(text, text.trim() ? 'Note saved' : 'Note removed'); }}>
  <!-- svelte-ignore a11y_autofocus -->
  <label class="grow">Note<input name="note" maxlength="200" autocomplete="off" placeholder="Mum's birthday present" autofocus bind:value={text} /></label><button class="primary">Save</button>{#if had}<button type="button" class="link small" onclick={() => put('', 'Note removed')}>Remove</button>{/if}
</form>

<style> form { max-width: 560px; } input { width: 100%; } </style>
