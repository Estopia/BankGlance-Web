<script>
  // One month on a page, to print or save as a PDF.
  import { BGExtra, BGEarn } from './bg.js';
  import { data, called, catName, payee } from './store.svelte.js';
  import { fmt, niceDate, monthName, today, plural } from './format.js';
  import Bar from './Bar.svelte';
  import Icon from './Icon.svelte';
  let { month, close } = $props();
  const r = $derived(BGExtra.report(data.input, month, { budgets: BGEarn.budgetsFor(data.input, data.S, month) })), max = $derived(Math.max(1, ...r.cats.map((c) => c.spent)));
  const change = (v, w) => (!r.hasWas ? '' : v === w ? 'Same as before' : `${fmt(Math.abs(v - w))} ${v > w ? 'more' : 'less'}`), grew = $derived(r.start != null && r.finish != null ? r.finish - r.start : null);
</script>

<div class="tools"><button class="primary" onclick={() => print()}>Print or save as PDF</button><button onclick={close}>Back to Months</button><span class="small muted">In the print window, choose Save as PDF next to Destination.</span></div>
<article class="paper">
  <header><h1 class="title">{monthName(month)}</h1><p class="muted">{r.going ? `So far, up to ${niceDate(r.to, true)}. ` : ''}Made by BankGlance on {niceDate(today(), true)}</p></header>
  <dl><div><dt>Came in</dt><dd>{fmt(r.in)}</dd><dd class="note">{change(r.in, r.inWas)}</dd></div><div><dt>Went out</dt><dd>{fmt(r.out)}</dd><dd class="note">{change(r.out, r.outWas)}</dd></div><div><dt>{r.kept < 0 ? 'Spent more than came in' : 'Kept'}</dt><dd>{fmt(Math.abs(r.kept))}</dd><dd class="note">{r.in > 0 && r.kept > 0 ? `${Math.round((r.kept / r.in) * 100)}% of what came in` : ''}</dd></div><div><dt>{r.saved < 0 ? 'Taken out of savings' : 'Put into savings'}</dt><dd>{fmt(Math.abs(r.saved))}</dd></div>{#if grew != null}<div><dt>Everything you have</dt><dd>{fmt(r.finish)}</dd><dd class="note">{fmt(Math.abs(grew))} {grew < 0 ? 'less' : 'more'} than at the start</dd></div>{/if}</dl>
  <div class="parts">
    <section><h2>Where it went</h2>{#each r.cats as c (c.cat)}<div class="cat"><p class="split"><span><Icon cat={c.cat} small />{catName(c.cat)}{#if c.budget != null}<span class={['small', c.spent > c.budget ? 'bad' : 'muted']}>{' '}{c.spent > c.budget ? `${fmt(c.spent - c.budget)} over its budget` : `of ${fmt(c.budget)}`}</span>{/if}</span><span class="num">{fmt(c.spent)}</span></p><Bar part={c.spent / max} over={c.budget != null && c.spent > c.budget} /></div>{:else}<p class="muted">No spending read.</p>{/each}</section>
    <section><h2>Where you spent the most</h2><table><tbody>{#each r.shops as x (x.desc)}<tr><td>{called(x.desc)}</td><td class="muted">{plural(x.times, 'payment')}</td><td class="num">{fmt(x.amount)}</td></tr>{/each}</tbody></table>
      <h2 class="next">Who paid you</h2>{#if r.incomes.length}<table><tbody>{#each r.incomes as x (x.desc)}<tr><td>{called(x.desc)}</td><td class="muted">{plural(x.times, 'payment')}</td><td class="num">{fmt(x.amount)}</td></tr>{/each}</tbody></table>{:else}<p class="muted">Nothing came in.</p>{/if}</section>
    <section><h2>Biggest payments</h2><table><tbody>{#each r.big as t (t.id)}<tr><td>{payee(t)}</td><td class="muted">{niceDate(t.date)}</td><td class="num">{fmt(-t.amount)}</td></tr>{/each}</tbody></table></section>
  </div>
  <p class="small muted">Money moved between your own accounts is left out.{r.hasWas ? ` Compared with ${r.going ? `the same days of ${monthName(r.was)}` : monthName(r.was)}.` : ''}</p>
</article>

<style>
  .tools { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; } .paper { background: var(--card); border-radius: calc(var(--round) * 14px); padding: 34px 38px; } header p { margin: 4px 0 0; }
  dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: calc(var(--space) * 18px) 0; margin: 26px 0 30px; } dl div { border-left: 1px solid var(--line); padding: 2px 20px; } dl div:first-child { border: 0; padding-left: 0; } dt, .note { font-size: 13px; color: var(--soft); } dd { margin: 2px 0 0; font-size: 21px; font-weight: 600; font-variant-numeric: tabular-nums; } .note { font-weight: 400; }
  .parts { display: grid; gap: 30px 44px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); margin-bottom: 24px; } .cat + .cat { margin-top: 13px; } .cat p { margin: 0 0 5px; } .next { margin-top: 28px; } tr:first-child td { border-top: 0; padding-top: 0; }
  @media print { .tools { display: none; } .paper { padding: 0; border-radius: 0; } .parts { display: block; columns: 2; column-gap: 34px; } .parts section { break-inside: avoid; margin-bottom: 24px; } dl { grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); } dl div { padding: 2px 12px; } dd:not(.note) { font-size: 18px; } }
</style>
