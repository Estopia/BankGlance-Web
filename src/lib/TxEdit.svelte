<script module>
  // Opens on whatever you used last.
  let last = $state('owe');
</script>
<script>
  // Everything you can add to one payment, one thing at a time.
  import Split from './Split.svelte';
  import SplitUp from './SplitUp.svelte';
  import TagPick from './TagPick.svelte';
  import Refund from './Refund.svelte';
  import WorkCost from './WorkCost.svelte';
  import Note from './Note.svelte';
  import Why from './Why.svelte';
  import { data, visit } from './store.svelte.js';
  let { t, can, people, shares, refund, close } = $props();
  const tabs = $derived([['owe', 'Who owes me'], ['parts', 'Split up'], ['note', 'Note'], ['tag', 'Tag'], ['back', 'Sent back'], ['work', 'Work cost'], ['why', 'Why?']].filter(([id]) => can[id])), tab = $derived(can[last] ? last : tabs[0][0]);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="edit" onkeydown={(e) => e.key === 'Escape' && close()}>
  <div class="tabs">{#each tabs as [id, name] (id)}<button type="button" aria-pressed={tab === id} onclick={() => (last = id)}>{name}</button>{/each}{#if t.amount < 0 && !data.S.off?.receipts}<button type="button" onclick={() => visit('receipts', { tx: t.id })}>Receipt</button>{/if}<button type="button" class="link small" onclick={close}>Close</button></div>
  {#if tab === 'owe'}<Split {t} {people} {shares} {close} />{:else if tab === 'parts'}<SplitUp {t} {close} />{:else if tab === 'note'}<Note {t} {close} />{:else if tab === 'tag'}<TagPick ids={[t.id]} {close} />{:else if tab === 'why'}<Why {t} />{:else if tab === 'work'}<WorkCost {t} {close} />{:else}<Refund {t} {refund} {close} />{/if}
</div>

<style> .edit { display: grid; gap: 14px; padding: 4px 0 12px; } .tabs { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; } .tabs button:not(.link) { padding: 5px 11px; font-size: 13px; } .tabs [aria-pressed='true'] { background: var(--button); color: var(--on-button); border-color: transparent; } </style>
