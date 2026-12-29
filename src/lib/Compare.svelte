<script>
  // Any two months, and which categories and shops made the difference.
  import { BGMore } from './bg.js';
  import { data, called, catName } from './store.svelte.js';
  import { fmt, monthName, plural } from './format.js';
  import Icon from './Icon.svelte';
  let { months } = $props();
  let pickA = $state(null), pickB = $state(null);
  const b = $derived(months.includes(pickB) ? pickB : months[0]), a = $derived(months.includes(pickA) ? pickA : months.find((m) => m < b) || months.find((m) => m !== b)), c = $derived(BGMore.compare(data.input, a, b));
  const diff = $derived(c.b.out - c.a.out), max = $derived(Math.max(1, ...c.cats.map((x) => Math.abs(x.diff))));
  const short = (m) => monthName(m).split(' ')[0].slice(0, 3) + (a.slice(0, 4) === b.slice(0, 4) ? '' : ` ${m.slice(0, 4)}`), signed = (n) => fmt(n, { plus: true });
</script>

<section class="card"><h2>Compare two months</h2>
  <form onsubmit={(e) => e.preventDefault()}><label>This<select name="month-a" bind:value={() => a, (v) => (pickA = v)}>{#each months as m (m)}<option value={m} disabled={m === b}>{monthName(m)}</option>{/each}</select></label><label>Against<select name="month-b" bind:value={() => b, (v) => (pickB = v)}>{#each months as m (m)}<option value={m} disabled={m === a}>{monthName(m)}</option>{/each}</select></label></form>
  <p class="said">{diff ? `You spent ${fmt(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} in ${monthName(b)}` : 'You spent the same in both'}<span class="sub">{fmt(c.a.out)}, then {fmt(c.b.out)}{c.toDay ? `. Both up to day ${c.toDay}, as one isn't over` : ''}</span></p>
  <div class="halves"><div><h3>Categories</h3>
    {#each c.cats.slice(0, 8) as x (x.id)}<div class="line"><p class="split"><span><Icon cat={x.id} small />{catName(x.id)}<span class="sub">{short(a)} {fmt(x.a)}, {short(b)} {fmt(x.b)}</span></span><span class="num">{signed(x.diff)}</span></p><div class="both" aria-hidden="true"><i class={{ up: x.diff > 0 }} style:width="{(Math.abs(x.diff) / max) * 50}%"></i></div></div>{:else}<p class="muted">No difference.</p>{/each}</div>
    <div><h3>Shops and payments</h3><ul class="rows">{#each c.shops.slice(0, 9) as x (x.id)}<li><Icon desc={x.desc} /><span class="grow">{called(x.desc)}<span class="sub">{x.state === 'new' ? `Nothing in ${monthName(a)}` : x.state === 'gone' ? `Nothing in ${monthName(b)}` : `${short(a)} ${fmt(x.a)}, ${short(b)} ${fmt(x.b)}`}</span></span><span class="num">{signed(x.diff)}</span></li>{:else}<li class="muted">No difference.</li>{/each}</ul>{#if c.shops.length > 9}<p class="small muted">And {plural(c.shops.length - 9, 'smaller difference')}.</p>{/if}</div></div>
</section>

<style>
  form { margin: 0 0 18px; } .said { font-size: 20px; font-weight: 600; letter-spacing: -0.01em; } .said .sub { font-weight: 400; letter-spacing: 0; margin-top: 4px; } .halves { display: grid; gap: 24px 40px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); margin-top: 18px; } h3 { font-size: 13px; font-weight: 500; color: var(--soft); margin: 0 0 12px; }
  .line + .line { margin-top: 14px; } .line p { margin: 0 0 6px; } .both { position: relative; height: 8px; border-radius: 4px; background: linear-gradient(90deg, transparent calc(50% - 1px), var(--soft) 0 calc(50% + 1px), transparent 0), var(--track); } .both i { position: absolute; right: 50%; height: 100%; background: var(--series); border-radius: 4px 0 0 4px; } .both .up { right: auto; left: 50%; background: var(--second); border-radius: 0 4px 4px 0; }
</style>
