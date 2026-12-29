<script>
  import { fmt } from './format.js';
  import { wanted, when } from './wishes.js';
  const list = $derived(wanted());
</script>

<section class="card"><h2 class="split">Wish list <a href="#wishes">See it all</a></h2>
  {#if list.length}<ul class="rows">{#each list.slice(0, 4) as x (x.w.id)}<li><span class="grow">{x.w.name}<span class="sub">{fmt(x.w.price)}</span></span><span class={['num', x.answer === 'yes' && 'good']}>{when(x)}</span></li>{/each}</ul>{:else}<p class="muted">Add something you want on <a href="#wishes">Wish list</a> and see when you could buy it.</p>{/if}
</section>

<style> h2 a { font-size: 13px; font-weight: 500; color: var(--soft); text-underline-offset: 3px; } a { color: inherit; } </style>
