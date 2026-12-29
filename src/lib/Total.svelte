<script>
  import { data } from './store.svelte.js';
  import { fmt, total, KINDS } from './format.js';
  import Bar from './Bar.svelte';
  const all = $derived(total(data.accounts)), kinds = $derived(Object.keys(KINDS).map((k) => ({ k, sum: total(data.accounts.filter((a) => a.kind === k)) })).filter((x) => x.sum));
</script>

<section class="card"><h2 class="split">Everything you have <a href="#everything">See accounts</a></h2>
  <p class="sum">{fmt(all)}</p>
  {#each kinds as x (x.k)}<div class="kind"><p class="split"><span>{KINDS[x.k]}</span><span class="num">{fmt(x.sum)}</span></p><Bar part={all > 0 ? x.sum / all : 0} /></div>{/each}
</section>

<style> .sum { font-size: 34px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.1; margin-bottom: 16px; } .kind + .kind { margin-top: 14px; } .kind p { margin: 0 0 6px; } a { font-size: 13px; font-weight: 500; color: var(--soft); text-underline-offset: 3px; } a:hover { color: var(--ink); } </style>
