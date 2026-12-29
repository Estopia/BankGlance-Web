<script>
  // How much of this tax year's ISA allowance is used. `edit` adds each account's type and anything that wasn't read.
  import { BGMore, BGPlans } from './bg.js';
  import { data, go, say } from './store.svelte.js';
  import { fmt, niceDate, plural, pence, pounds, values } from './format.js';
  import Badge from './Badge.svelte';
  import Bar from './Bar.svelte';
  let { edit = false } = $props();
  const TYPES = { cash: 'Cash ISA', stocks: 'Stocks and shares ISA', lifetime: 'Lifetime ISA', junior: 'Junior ISA' };
  const y = $derived(BGMore.isaYear(data.input)), gaps = $derived(y.list.filter((x) => x.partial)), could = $derived(data.accounts.filter((a) => ['savings', 'regular', 'investments'].includes(a.kind)));
  const one = $derived(Object.fromEntries(y.list.map((x) => [x.a.id, x]))), years = $derived(`${y.year} to ${y.year + 1}`);
  async function typed(e, a) {
    e.preventDefault();
    const v = values(e.target).extra.trim(), p = v ? pence(v) : null;
    if (v && !(p >= 0)) return say('Type the amount you paid in, or 0.');
    await go('setIsa', { id: a.id, extra: p, year: y.year }, 'Saved');
  }
</script>

{#snippet line(name, g, note)}
  <div class="line"><p class="split"><span>{name}<span class="sub">{note}</span></span><span class="num"><strong>{g.left == null ? fmt(g.used) : `${fmt(g.left)} left`}</strong><span class="sub">{g.left == null ? 'paid in' : `${fmt(g.used)} of ${fmt(g.limit, { dp: 0 })} used`}</span></span></p>
    {#if g.limit}<Bar part={g.used / g.limit} over={!!g.over} label="{fmt(g.used)} of {fmt(g.limit)} used" />{/if}
    {#if g.over}<p class="small bad">That's {fmt(g.over)} over. Check with your bank before paying in any more.</p>{/if}</div>
{/snippet}

<section class="card"><h2 class="split">ISA allowance <span class="muted small">{years}</span></h2>
  {#if y.list.length}
    {#if y.all.count}{@render line('Your ISAs', y.all, `${plural(y.days, 'day')} left, until ${niceDate(y.to)}`)}{/if}
    {#if y.lifetime.count}{@render line('Lifetime ISA', y.lifetime, 'Part of the total above')}{/if}
    {#if y.junior.count}{@render line('Junior ISA', y.junior, 'Separate from your own ISAs')}{/if}
    {#if !y.limits}<p class="small muted">The limit for {years} hasn't been added yet, so only what you've paid in shows.</p>{/if}
    {#if gaps.length}<p class="small">Payments since {niceDate(y.from)} haven't all been read for {gaps.map((x) => x.a.name).join(', ')}, so you may have used more. {#if edit}Type the missing amount below.{:else}<a href="#interest">Add what's missing</a>{/if}</p>{/if}
  {:else}<p class="muted">None of your accounts is marked as an ISA. {#if edit}Pick its type below if one is.{:else}<a href="#interest">Mark one</a>{/if}</p>{/if}
  {#if edit}
    <details open={!!gaps.length}><summary>Your ISAs and their types</summary>
      <ul class="rows">{#each could as a (a.id)}{const x = $derived(one[a.id])}<li><Badge bank={a.bank} small /><div class="grow"><p class="split"><span>{a.name}{#if x}<span class="sub">{fmt(x.used)} paid in{x.taken ? `, ${fmt(x.taken)} taken out` : ''}</span>{/if}</span><select aria-label="ISA type for {a.name}, {a.bank}" value={x?.type || ''} onchange={(e) => go('setIsa', { id: a.id, type: e.target.value || null }, 'Saved')}><option value="">Not an ISA</option>{#each Object.entries(TYPES) as [id, name] (id)}<option value={id}>{name}</option>{/each}</select></p>
        {#if x}{#key x.typed}<form onsubmit={(e) => typed(e, a)} novalidate><label>Paid in since {niceDate(y.from)}, but not read<input name="extra" inputmode="decimal" autocomplete="off" value={x.typed ? pounds(x.typed) : x.typed === 0 ? '0' : ''} placeholder="0.00" /></label><button>Save</button><label class="check"><input type="checkbox" checked={x.flex} onchange={(e) => go('setIsa', { id: a.id, flex: e.target.checked }, 'Saved')} />Flexible</label></form>{/key}{/if}</div></li>{/each}</ul>
    </details>
    <p class="small muted">A guide only. Interest, bonuses and moves between your own ISAs aren't counted. With a flexible ISA you can put back what you took out in the same year. Your provider can tell you if yours is one. Limits are from gov.uk.</p>
  {/if}
</section>

<style> .line { display: grid; gap: 8px; margin-bottom: 18px; } .line p { margin: 0; } .num { text-align: right; } strong { font-weight: 600; } details { margin: 4px 0 14px; } details ul { margin-top: 10px; } li { align-items: start; } .grow { display: grid; gap: 8px; } .grow p { margin: 0; } form { margin: 0; } a { color: inherit; } h2 span { font-weight: 500; } </style>
