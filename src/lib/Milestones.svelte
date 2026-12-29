<script>
  import { BGMore } from './bg.js';
  import { data } from './store.svelte.js';
  import { fmt, niceDate, plural } from './format.js';
  import Bar from './Bar.svelte';
  let { all = false } = $props();
  const m = $derived(BGMore.milestones(data.input)), whole = (n) => fmt(n, { dp: 0 }), shown = $derived(all ? m.passed : m.passed.slice(0, 3));
  const guess = $derived(m.perMonth == null ? `When you might get there shows after 60 days of history${m.days ? `. You have ${plural(m.days, 'day')}` : ''}.` : m.perMonth <= 0 ? "Your savings aren't growing at the moment, so there's no date for it." : m.on ? `Around ${niceDate(m.on, true)}, if they keep growing by about ${fmt(m.perMonth)} a month.` : "More than ten years away at the rate you're saving.");
</script>

<section class="card"><h2>Savings milestones</h2>
  {#if m.next}<div class="next"><p class="split"><span>Next, {whole(m.next)}</span><span class="num">{fmt(m.next - m.have)} to go</span></p><Bar part={(m.have - m.prev) / (m.next - m.prev)} label="{fmt(m.have)} saved, next is {whole(m.next)}" /><p class="small muted">{guess}</p></div>{/if}
  {#if shown.length}<ul class="rows">{#each shown as x (x.amount)}<li><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 13l4 4L19 7" /></svg><span class="grow">{whole(x.amount)}<span class="sub">{x.on ? `${x.sure ? '' : 'About '}${niceDate(x.on, true)}` : m.from ? `Before ${niceDate(m.from, true)}` : ''}</span></span></li>{/each}</ul>{:else}<p class="muted">Your first one is {whole(50000)}.</p>{/if}
</section>

<style> .next { display: grid; gap: 8px; margin-bottom: 14px; } .next p { margin: 0; } svg { fill: none; stroke: var(--good); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; flex: none; } </style>
