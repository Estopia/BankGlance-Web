<script>
  let { part, label = null, over = false } = $props();
  const width = $derived(Math.max(0, Math.min(100, part * 100)).toFixed(1) + '%');
</script>

<div class="bar" role={label ? 'img' : null} aria-label={label} aria-hidden={label ? null : 'true'}><i class={{ over }} style:width></i></div>

<style>
  .bar { height: 8px; border-radius: 4px; background: var(--track); overflow: hidden; }
  i { display: block; height: 100%; border-radius: 0 4px 4px 0; background: var(--series); }
  @media (prefers-reduced-motion: no-preference) { i { transition: width 0.3s ease-out; } }
  .over { background: var(--bad); }
</style>
