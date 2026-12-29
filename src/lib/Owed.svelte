<script>
  import { BGFun } from './bg.js';
  import { data, visit } from './store.svelte.js';
  import { fmt, proper } from './format.js';
  const list = $derived(BGFun.owed(data.input, data.S.debts).filter((p) => p.left).sort((a, b) => b.left - a.left));
</script>

<section class="card spread"><h2>Who owes who</h2>
  {#if list.length}<ul class="rows">{#each list as p (p.key)}<li><button class="who grow" onclick={() => visit('people', { key: p.key })}>{proper(p.name)}<span class="sub">{p.left > 0 ? 'Owes you' : 'You owe them'}</span></button><span class={['num', p.left > 0 && 'good']}>{fmt(Math.abs(p.left))}</span></li>{/each}</ul>
  {:else}<p>Nobody owes anybody.</p>{/if}
</section>

<style> .who { border: 0; background: none; padding: 0; text-align: left; font-weight: inherit; } .who:hover { background: none; text-decoration: underline; text-decoration-color: var(--soft); text-underline-offset: 3px; } </style>
