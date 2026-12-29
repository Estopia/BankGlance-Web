<script>
  import { data, payee } from './store.svelte.js';
  import { fmt, niceDate } from './format.js';
  import Badge from './Badge.svelte';
  import Icon from './Icon.svelte';
  let { count = 14 } = $props();
  const accounts = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a])));
  const list = $derived([...data.S.tx].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, count));
</script>

<section class="card spread">
  <h2 class="split">Latest payments <a href="#transactions">See all</a></h2>
  {#if list.length}
    <ul class="rows">{#each list as t (t.id)}{const a = $derived(accounts[t.acc])}<li><Badge bank={a?.bank} /><Icon t={t} /><span class="grow">{payee(t)}<span class="sub">{niceDate(t.date)}, {a?.name}</span></span><span class={['num', t.amount > 0 && 'good']}>{fmt(t.amount, { plus: true })}</span></li>{/each}</ul>
  {:else}<p class="muted">None read yet. Open an account in your bank and its payments will show up here.</p>{/if}
</section>

<style> a { font-size: 13px; font-weight: 500; color: var(--soft); text-underline-offset: 3px; } a:hover { color: var(--ink); } </style>
