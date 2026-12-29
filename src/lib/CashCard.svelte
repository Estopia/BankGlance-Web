<script>
  import { BG } from './bg.js';
  import { data } from './store.svelte.js';
  import { fmt } from './format.js';
  import CashForm from './CashForm.svelte';
  const pot = $derived(BG.cashPot(data.raw));
</script>

<section class="card"><h2 class="split">Cash <a href="#cash">See it all</a></h2>
  {#if pot}<p class="left">{fmt(pot.left)}</p><p class="muted small">Left in your pot</p><CashForm />{:else}<p>Keep track of the cash in your wallet. Start your pot on <a href="#cash">Cash</a>.</p>{/if}
</section>

<style> h2 a { font-size: 13px; font-weight: 500; color: var(--soft); text-underline-offset: 3px; } a { color: inherit; } .left { font-size: 34px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.1; margin-bottom: 4px; } .small { margin-bottom: 14px; } </style>
