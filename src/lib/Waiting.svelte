<script>
  import { waiting } from './waiting.js';
  const list = $derived(waiting());
</script>

<section class="card spread">
  <h2 class="split">Waiting for you {#if list.length}<span class="num muted">{list.length}</span>{/if}</h2>
  {#if list.length}<ul class="rows">{#each list as x (x.id)}<li><a href={x.to} target={x.to[0] === '#' ? null : '_blank'} rel={x.to[0] === '#' ? null : 'noopener noreferrer'}><span class="grow">{x.text}<span class="sub">{x.note}</span></span><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg></a></li>{/each}</ul>
  {:else}<p>Nothing. You're all caught up.</p>{/if}
</section>

<style> a { display: flex; flex: 1; align-items: center; gap: 12px; color: inherit; text-decoration: none; } a:hover .grow { text-decoration: underline; text-decoration-color: var(--soft); text-underline-offset: 3px; } svg { fill: none; stroke: var(--soft); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; flex: none; } </style>
