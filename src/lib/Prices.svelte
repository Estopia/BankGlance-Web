<script>
  // What your regular payments used to cost, and what the rises have added up to.
  import { BGMore } from './bg.js';
  import { data, called } from './store.svelte.js';
  import { fmt, niceDate, plural } from './format.js';
  import Icon from './Icon.svelte';
  const p = $derived(BGMore.prices(data.input, data.S.regular, data.S.cancelled)), moved = $derived(p.list.filter((x) => x.steps.length > 1)), same = $derived(p.list.filter((x) => x.steps.length === 1));
</script>

<section class="card"><h2>Price rises</h2>
  {#if p.list.length}<p class="said">{p.cost ? `${fmt(p.cost)} extra so far` : 'No rises seen yet'}<span class="sub">{p.cost ? `What rises have cost you since the first price read.${p.yearly ? ` That's ${fmt(p.yearly)} a year from now on.` : ''}` : 'Going by every regular payment that has been read.'}</span></p>
    {#each moved as x (x.id)}<div class="one"><p class="split"><span>{called(x.name)}<span class="sub">{x.cost ? `${fmt(x.cost)} extra since ${niceDate(x.steps[1].from, true)}` : `Changed ${niceDate(x.steps.at(-1).from, true)}`}</span></span><span class={['num', x.change > 0 ? 'bad' : x.change < 0 && 'good']}>{x.change ? `${fmt(x.change, { plus: true })} a month` : 'Back to the first price'}</span></p>
      <ol>{#each x.steps as s (s.from)}<li><strong>{fmt(s.amount)}</strong><span>from {niceDate(s.from, true)}</span></li>{/each}</ol></div>{/each}
    {#if same.length}<h3>Same price since they were first read</h3><ul class="rows">{#each same as x (x.id)}<li><Icon desc={x.name} /><span class="grow">{called(x.name)}<span class="sub">Since {niceDate(x.steps[0].from, true)}, {plural(x.steps[0].times, 'payment')}</span></span><span class="num">{fmt(x.current)}</span></li>{/each}</ul>{/if}
  {:else}<p class="muted">Prices show here once a regular payment has been charged at least twice.</p>{/if}
  <p class="small muted end">A new price counts once it's charged twice, or you say it's right.{p.varies.length ? ` Left out because they change every time: ${p.varies.map((x) => called(x.name)).join(', ')}.` : ''}</p>
</section>

<style> .said { font-size: 20px; font-weight: 600; letter-spacing: -0.01em; } .said .sub { font-weight: 400; letter-spacing: 0; margin-top: 4px; } .one { padding: 14px 0; border-top: 1px solid var(--line); } .one p { margin: 0 0 10px; } ol { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; } ol li { background: var(--press); border-radius: calc(var(--round) * 9px); padding: 7px 11px; display: grid; font-size: 13px; color: var(--soft); } ol strong { font-size: 15px; font-weight: 600; color: var(--ink); } h3 { font-size: 13px; font-weight: 500; color: var(--soft); margin: 18px 0 4px; } .end { margin: 14px 0 0; } </style>
