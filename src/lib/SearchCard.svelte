<script>
  // A search you kept, with what it comes to today.
  import { BGKeep } from './bg.js';
  import { data, payee, visit } from './store.svelte.js';
  import { fmt, niceDate, plural } from './format.js';
  import { searchWords } from './pieces.js';
  import Icon from './Icon.svelte';
  let { id, most = 3 } = $props();
  const q = $derived(data.S.searches?.find((x) => x.id === id)), r = $derived(q && BGKeep.searchTotal(data.input, q, data.S));
</script>

{#if q}<section class="card spread"><h2 class="split">{q.name}<button class="link small" onclick={() => visit('transactions', { ...q, search: q.words })}>See them all</button></h2>
  <p class="figure">{fmt(r.out || !r.in ? r.out : r.in)} <span class="muted small">{r.out || !r.in ? 'spent' : 'came in'}, {plural(r.count, 'payment')}</span></p>
  {#if r.out && r.in}<p class="small">{fmt(r.in)} came in as well.</p>{/if}
  <p class="muted small">{searchWords(q)}{r.left ? `. Leaves out ${plural(r.left, 'move')} between your accounts` : ''}</p>
  {#if r.list.length}<ul class="rows">{#each r.list.slice(0, most) as t (t.id)}<li><Icon {t} /><span class="grow">{payee(t)}<span class="sub">{niceDate(t.date)}</span></span><span class={['num', t.amount > 0 && 'good']}>{fmt(t.amount, { plus: true })}</span></li>{/each}</ul>{/if}
</section>{/if}

<style> .figure { font-size: 32px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.1; margin: 0 0 8px; } .figure span { font-weight: 400; letter-spacing: 0; } .rows { margin-top: 10px; } </style>
