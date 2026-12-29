<script>
  // Changes the emoji for a category (`cat`) or a shop (`shop`, a payment's name).
  import { data, go } from './store.svelte.js';
  import { BGPlans } from './bg.js';
  import { PICKS } from './icons.js';
  import Icon from './Icon.svelte';
  let { cat = null, shop = null, name } = $props();
  let open = $state(false), box = $state();
  const mine = $derived(cat ? data.S.icons?.cats?.[cat] : data.S.icons?.shops?.[BGPlans.nameKey(shop)]), on = $derived(['emoji', 'tiles'].includes(data.S.look?.icons || 'emoji'));
  async function pick(icon) { if (await go('setIcon', cat ? { cat, icon } : { shop: BGPlans.nameKey(shop), icon }, icon ? `${name} is now ${icon}` : 'Back to its own icon')) open = false; }
  const away = (e) => { if (open && !box.contains(e.target)) open = false; };
</script>

<svelte:window onpointerdown={away} />
{#if on}<div class="wrap" bind:this={box}><button class="now" aria-expanded={open} aria-label="Change the icon for {name}" title="Change the icon" onclick={() => (open = !open)}><Icon {cat} desc={shop} /></button>
  {#if open}<div class="pick" role="dialog" aria-label="Icon for {name}" tabindex="-1" onkeydown={(e) => e.key === 'Escape' && (open = false)}>
    <div class="all">{#each PICKS as p (p)}<button aria-label={p} aria-pressed={mine === p} onclick={() => pick(p)}>{p}</button>{/each}</div>
    <form onsubmit={(e) => { e.preventDefault(); pick(e.target.elements.icon.value.trim()); }} novalidate><label>Or any emoji<input name="icon" maxlength="16" autocomplete="off" /></label><button>Use</button>{#if mine}<button type="button" class="link small" onclick={() => pick('')}>Back to normal</button>{/if}</form>
  </div>{/if}</div>{:else}<Icon {cat} desc={shop} />{/if}

<style>
  .wrap { position: relative; flex: none; } .now { border: 0; background: none; padding: 4px; margin: -4px; border-radius: calc(var(--round) * 10px); line-height: 0; min-height: 0; } .now:hover { background: var(--press); }
  .pick { position: absolute; z-index: 4; top: calc(100% + 6px); left: -4px; width: 372px; max-width: 80vw; padding: 14px; background: var(--card); border: 1px solid var(--line); border-radius: calc(var(--round) * 12px); box-shadow: 0 10px 30px #00000040; }
  .all { display: grid; grid-template-columns: repeat(auto-fill, minmax(36px, 1fr)); gap: 2px; } .all button { border: 1px solid transparent; background: none; padding: 0; height: 36px; font-size: 20px; line-height: 1; } .all button:hover { background: var(--press); } .all [aria-pressed='true'] { border-color: var(--ink); }
  form { margin-top: 12px; } input { width: 90px; }
</style>
