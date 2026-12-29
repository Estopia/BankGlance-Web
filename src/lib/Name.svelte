<script>
  // A payment's name. Press it to see the bank's own wording and type a name you prefer.
  import { tick } from 'svelte';
  import { BGPlans } from './bg.js';
  import { data, go, called } from './store.svelte.js';
  let { desc, interest = false } = $props();
  let open = $state(false), box = $state();
  const key = $derived(BGPlans.nameKey(desc)), mine = $derived(data.S.names?.[key] || '');
  async function show() { open = !open; if (open) { await tick(); box?.focus(); } }
  async function save(e) { e.preventDefault(); const name = box.value.trim(); if (await go('rename', { key, name }, name ? `Now shown as ${name} everywhere` : "Back to the bank's name")) open = false; }
</script>

{#if interest}Interest{:else}<button class="name" aria-expanded={open} title="Rename" onclick={show}>{called(desc)}</button>
  {#if open}<form onsubmit={save} onkeydown={(e) => e.key === 'Escape' && (open = false)}><label>Your name for it<input bind:this={box} name="rename" maxlength="60" value={mine} placeholder={called(desc)} /></label><button>Save</button>{#if mine}<button type="button" class="link small" onclick={() => { box.value = ''; box.form.requestSubmit(); }}>Use the bank's name</button>{/if}<span class="sub">Your bank calls it: {desc}</span></form>{/if}{/if}

<style>
  .name { border: 0; background: none; padding: 0; margin: 0; font-weight: inherit; text-align: left; border-radius: 4px; overflow-wrap: anywhere; } .name:hover { background: none; text-decoration: underline; text-decoration-color: var(--soft); text-underline-offset: 3px; } .name:active { translate: none; }
  form { margin: 8px 0; } label { flex: 1 1 150px; } input { width: 100%; } .sub { flex-basis: 100%; }
</style>
