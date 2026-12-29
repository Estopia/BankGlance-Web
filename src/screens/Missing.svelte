<script>
  import { BGDays, BGWhy } from '../lib/bg.js';
  import { data, go } from '../lib/store.svelte.js';
  import { fmt, niceDate, plural, LOGIN, age, monthName, shortMonth } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Facts from '../lib/Facts.svelte';
  const found = $derived(BGDays.missing(data.input, data.S.fine)), checked = $derived(found.list.filter((x) => x.checks)), state = $derived(Object.fromEntries(found.list.map((x) => [x.a.id, x])));
  const cover = $derived(BGWhy.coverage(data.input)), kept = $derived(cover.months.slice(-24));
  const span = (g) => (g.from === g.to ? monthName(g.from) : `${monthName(g.from)} to ${monthName(g.to)}`), SAY = { none: 'nothing read', before: 'before the first payment read', after: 'not read since' };
  const why = (x) => (!x.a.txAt ? 'Open its payments at the bank, so there is something to check.' : !x.first ? 'No payments read yet.' : 'Needs its balance and payments read on two days, then again three days later.');
</script>

<section class="hero top"><div><h1 class="title">Missing payments</h1><p class="muted">{found.gaps.length ? `${plural(found.gaps.length, 'gap')} to look at` : checked.length ? "Everything checked adds up" : 'Nothing to compare yet'}</p></div>
  <Facts items={[{ name: 'Accounts checked', value: `${checked.length} of ${found.list.length}` }, { name: 'Balances compared', value: checked.reduce((n, x) => n + x.checks, 0) }]} /></section>
{#if cover.list.length}<section class="card" id="far"><h2>How far back</h2>
  <ul class="far">{#each cover.list as x (x.a.id)}<li><Badge bank={x.a.bank} /><div class="grow"><p class="line"><strong>{x.a.name}</strong><span class="muted small">{x.first ? `${plural(x.count, 'payment')} since ${niceDate(x.first, true)}` : 'No payments read yet'}{x.behind > 7 ? `. Last read ${age(x.upTo)}` : ''}</span></p>
    {#if x.months.length}<div class="strip" role="img" aria-label="{x.a.name}: {x.months.filter((m) => m.count).length} of {plural(cover.months.length, 'month')} with payments">{#each x.months.slice(-24) as m (m.month)}<i class={m.state} title="{monthName(m.month)}: {m.count ? plural(m.count, 'payment') : SAY[m.state]}"></i>{/each}</div>{/if}
    {#if x.quiet.length}<p class="small">Nothing read for {x.quiet.slice(0, 3).map(span).join(', ')}{x.quiet.length > 3 ? ` and ${x.quiet.length - 3} more` : ''}. It could be a quiet spell, or not read yet.</p>{/if}
      {const s = $derived(state[x.a.id])}{#if s}<p class="small muted">{#if s.checks}<span class={s.gaps.length ? 'bad' : 'good'}>{s.gaps.length ? plural(s.gaps.length, 'gap') : 'Adds up'}</span>, {plural(s.checks, 'balance')} compared from {niceDate(s.from)} to {niceDate(s.to)}{:else if x.first}Not checked yet. {why(s)}{/if}</p>{/if}</div>
    <span class="act">{#if LOGIN[x.a.bank]}<a class="button" href={LOGIN[x.a.bank]} target="_blank" rel="noopener noreferrer" aria-label="Log in to {x.a.bank} to read more of {x.a.name}">Log in</a>{/if}<a class="small" href="#setup">Import a statement</a></span></li>{/each}</ul>
  {#if cover.start}<p class="muted small keys"><span><i class="read"></i>Payments read</span><span><i class="none"></i>Nothing read that month</span><span><i class="before"></i>Before the first one read</span><span>{shortMonth(kept[0])} {kept[0].slice(0, 4)} to now</span></p>{/if}
  <p class="muted small">To go further back, log in, open the account and scroll down to older payments, or import a CSV file of them in Settings.</p></section>{/if}
<div class="cols">
    <section class="card" id="gaps"><h2>Gaps</h2>
      {#if found.gaps.length}<ul class="rows">{#each found.gaps as g (g.id)}<li><Badge bank={g.a.bank} /><span class="grow">{g.a.name}<span class="sub">Between {niceDate(g.from)} and {niceDate(g.to)}, {g.amount < 0 ? 'more left than the payments show' : 'more arrived than the payments show'}</span></span><span class="num">{fmt(Math.abs(g.amount))}</span>{#if LOGIN[g.a.bank]}<a class="button" href={LOGIN[g.a.bank]} target="_blank" rel="noopener noreferrer">Open the bank</a>{/if}<button class="link small" aria-label="The gap in {g.a.name} up to {niceDate(g.to)} is fine" onclick={() => go('markFine', { id: g.id }, "Won't mention it again")}>It's fine</button></li>{/each}</ul>
        <p class="muted small gap">A payment is probably missing. Log in, open that account and scroll back past the first date. The gap goes by itself once everything is read.</p>
      {:else}<p>{checked.length ? 'None found in the last six months.' : 'None found, but nothing could be checked yet.'}</p>{/if}
    </section>
    <section class="card" id="how"><h2>How it works</h2><p>Each time a balance is read, it's compared with the one before. The payments in between should make up the difference.</p><p class="muted">Payments dated close to a reading can fall on either side of it, so those are allowed for. That means a missing one can sometimes slip through. Investments, Premium Bonds and accounts added by hand aren't checked.</p></section>
</div>

<style>
  .far { list-style: none; margin: 0; padding: 0; display: grid; gap: 20px 44px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 560px), 1fr)); } .far li { display: flex; gap: 12px; align-items: start; } .far p { margin: 0; } .line { display: flex; flex-wrap: wrap; gap: 2px 12px; align-items: baseline; } .line strong { font-weight: 550; }
  .strip { display: flex; gap: 3px; margin: 8px 0 6px; } .strip i { flex: 1 1 0; height: 16px; border-radius: 3px; } .read { background: var(--series); } .none { background: var(--card); border: 1px dashed var(--soft); } .before, .after { background: var(--track); }
  .keys { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 18px 0 6px; } .keys i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: 7px; vertical-align: -1px; } .act { display: grid; gap: 4px; justify-items: end; text-align: right; } .act a { color: inherit; }
  @media (max-width: 560px) { .far li { flex-wrap: wrap; } .far .grow { flex-basis: 70%; } .act { display: flex; gap: 14px; align-items: center; margin-left: 36px; } }
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr)); align-items: start; } .gap { margin-top: 14px; } #gaps li { flex-wrap: wrap; } #gaps .grow { flex: 1 1 220px; } </style>
