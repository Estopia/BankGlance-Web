<script>
  // Each bank's own app icon, if public/banks has it, so nothing is fetched from anywhere else. Anything without one gets its initial. LOGOS is filled in by vite.config.js.
  const ICONS = { Nationwide: 'nationwide', Santander: 'santander', 'The Co-operative Bank': 'coop', NatWest: 'natwest', 'Bank of Scotland': 'bos', Revolut: 'revolut', 'Trading 212': 't212', 'NS&I': 'nsandi' };
  let { bank, small = false } = $props();
</script>

{#if LOGOS.includes(ICONS[bank])}<img class={['badge', small && 'small']} src="/banks/{ICONS[bank]}.png" alt="" width="36" height="36" />
{:else}<span class={['badge', small && 'small']} aria-hidden="true" data-m={(bank || '£')[0].toUpperCase()}></span>{/if}

<style>
  .badge { width: 36px; height: 36px; border-radius: calc(var(--round) * 9px); flex: none; display: grid; place-items: center; background: var(--track); font-size: 14px; font-weight: 650; box-shadow: 0 0 0 1px var(--line); }
  .badge::before { content: attr(data-m); }
  .small { width: 22px; height: 22px; border-radius: calc(var(--round) * 6px); font-size: 11px; }
</style>
