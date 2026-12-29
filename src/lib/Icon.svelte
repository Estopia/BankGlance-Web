<script>
  // The picture beside a payment (`t`), a name (`desc`, with `plus` for money in) or a category (`cat`). Only for looks, so it's hidden from screen readers.
  import { data, iconFor } from './store.svelte.js';
  let { t = null, desc = null, cat = null, plus = false, small = false, style: given = null } = $props();
  // Whoever this is about, for the small card when you rest on the name beside it.
  const about = $derived(given ? null : cat ? `c|${cat}` : t ? (data.transfers.has(t.id) || !t.desc ? null : `${t.amount > 0 ? 'i' : 'o'}|${t.desc}`) : desc ? `${plus ? 'i' : 'o'}|${desc}` : null);
  const style = $derived(given || data.S.look?.icons || 'emoji'), x = $derived(style === 'off' ? null : iconFor({ t, desc, cat, plus }));
</script>

{#if x}{#if style === 'emoji' || (style === 'tiles' && x.mine)}<span class={['icon', style, small && 'small']} style:--hue={x.hue} aria-hidden="true" data-e={x.emoji} data-peek={about}></span>
{:else}<span class={['icon', style, small && 'small']} style:--hue={x.hue} aria-hidden="true" data-peek={about}><svg viewBox="0 0 24 24"><path d={x.path} /></svg></span>{/if}{:else if about}<span hidden data-peek={about}></span>{/if}

<style>
  .icon { display: inline-grid; place-items: center; flex: none; width: 28px; height: 28px; font-size: 20px; line-height: 1; border-radius: calc(var(--round) * 8px); }
  .icon::before { content: attr(data-e); } .icon:has(svg)::before { content: none; }
  svg { width: 20px; height: 20px; fill: none; stroke: var(--soft); stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
  .tiles { background: var(--hue); font-size: 16px; } .tiles svg { width: 17px; height: 17px; stroke: #fff; }
  .small { width: 20px; height: 20px; font-size: 15px; margin-right: 7px; vertical-align: -4px; border-radius: calc(var(--round) * 6px); } .small svg { width: 16px; height: 16px; } .small.tiles { font-size: 12px; } .small.tiles svg { width: 13px; height: 13px; }
</style>
