<script>
  // The 1p and 52 week challenges, and a chart of your own to colour in. It only keeps what you tick: it can't move money.
  import { BGKeep } from '../lib/bg.js';
  import { data, go, make, say } from '../lib/store.svelte.js';
  import { view } from '../lib/look.svelte.js';
  import { fmt, today, niceDate, pence, plural, values } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Bar from '../lib/Bar.svelte';
  const S = $derived(data.S), list = $derived((S.saveUps || []).map((c) => BGKeep.saveUp(c, data.accounts)).sort((a, b) => a.finished - b.finished)), sum = (k) => list.reduce((n, c) => n + c[k], 0);
  const homes = $derived(data.accounts.filter((a) => a.kind === 'savings' || a.kind === 'regular' || a.kind === 'everyday')), late = $derived(list.reduce((n, c) => n + c.late.length, 0));
  const ABOUT = { penny: ['1p challenge', 66795, '1p on the first day, then 1p more each day for a year'], weeks: ['52 weeks', 137800, 'A pound in the first week, then a pound more each week'], chart: ['Colour it in', null, 'Your own total, split into squares you tick in any order'] };
  let kind = $state('penny'), adding = $state(false), open = $state(null);
  // What's on a square: its amount, or its number while amounts are hidden.
  const face = (c, x) => (view.hidden ? x.i + 1 : x.amount < 100 ? `${x.amount}p` : `£${x.amount % 100 ? (x.amount / 100).toFixed(2) : x.amount / 100}`);
  const named = (c, x) => `${x.on ? niceDate(x.on, true) : `Square ${x.i + 1}`}, ${view.hidden ? 'amount hidden' : face(c, x)}`;
  async function add(e) {
    e.preventDefault(); const f = values(e.target), target = f.target ? pence(f.target) : null;
    if (kind === 'chart' && !(target > 0)) return say('Add the total you want to save.');
    if (await make('saveSaveUp', { kind, name: f.title, start: f.start || today(), back: !!f.back, target, squares: +f.squares || null, acc: f.acc })) { say('Challenge started'); adding = false; }
  }
  const change = async (e, c) => { e.preventDefault(); const f = values(e.target); if (await go('saveSaveUp', { id: c.id, name: f.title, acc: f.acc }, 'Saved')) open = null; };
  const tick = (c, squares, on, done) => go('tickSquares', { id: c.id, list: squares.map((x) => x.i), on }, done);
</script>

{#snippet where(c)}<label>Where the money goes<select name="acc" value={c?.acc || ''}><option value="">Not linked</option>{#each homes as a (a.id)}<option value={a.id}>{a.name} ({a.bank})</option>{/each}</select></label>{/snippet}

<section class="hero top">{#if list.length}<div><h1>Put away in challenges</h1><p class="big">{fmt(sum('saved'))}</p></div><Facts items={[{ name: 'Still to go', value: fmt(sum('total') - sum('saved')), note: `of ${fmt(sum('total'))}` }, { name: 'Squares ticked', value: String(sum('count')), note: `${list.filter((c) => c.finished).length} finished` }, { name: 'To catch up', value: late ? fmt(sum('behind')) : 'Nothing', note: late ? plural(late, 'square') : 'All up to date' }]} />{#if !adding}<button class="turn" onclick={() => (adding = true)}>Start another</button>{/if}{:else}<div><h1 class="title">Savings challenges</h1><p class="muted">Tick a square each time you put money away</p></div>{/if}</section>

{#if adding || !list.length}<section class="card" id="start"><h2>Start a challenge</h2>
  <div class="kinds">{#each Object.entries(ABOUT) as [id, [name, total, about]] (id)}<button aria-pressed={kind === id} onclick={() => (kind = id)}><strong>{name}{#if total}<span class="num">{fmt(total)}</span>{/if}</strong><span class="sub">{about}</span></button>{/each}</div>
  <form onsubmit={add} novalidate><label>Name<input name="title" maxlength="40" autocomplete="off" placeholder={ABOUT[kind][0]} /></label>{#if kind === 'chart'}<label>Total to save<input name="target" inputmode="decimal" autocomplete="off" placeholder="500" style="width:130px" /></label><label>Squares<input name="squares" inputmode="numeric" autocomplete="off" value="100" style="width:100px" /></label>{:else}<label>Starts on<input name="start" type="date" value={today()} /></label><label class="check"><input name="back" type="checkbox" />Biggest first</label>{/if}{@render where(null)}<button class="primary">Start</button>{#if list.length}<button type="button" class="link small" onclick={() => (adding = false)}>Cancel</button>{/if}</form>
  {#if kind !== 'chart'}<p class="muted small">{kind === 'penny' ? 'The last days are the dearest: the final month alone is about a sixth of it.' : 'The last weeks are the dearest: the final four alone are about a seventh of it.'} Biggest first gets the hard part done early. If you started before today, pick that day.</p>{/if}</section>{/if}

<div class="cols">
  {#each list as c (c.id)}<section class="card save"><h2 class="split">{c.name}<button class="link small" aria-expanded={open === c.id} aria-label="Change {c.name}" onclick={() => (open = open === c.id ? null : c.id)}>Change</button></h2>
    {#if open === c.id}<form class="edit" onsubmit={(e) => change(e, c)} novalidate><label>Name<input name="title" maxlength="40" autocomplete="off" value={c.name} /></label>{@render where(c)}<button class="primary">Save</button><button type="button" class="link small" onclick={() => go('removeSaveUp', { id: c.id }, 'Removed')}>Remove</button></form>{/if}
    <p class="split"><span><strong>{fmt(c.saved)}</strong> of {fmt(c.total)}</span><span class="muted small">{c.finished ? 'Finished' : c.ends ? `Ends ${niceDate(c.ends, true)}` : `${plural(c.squares.length - c.count, 'square')} left`}</span></p><Bar part={c.saved / c.total} label="{Math.round((c.saved / c.total) * 100)}% done" />
    <div class="now">{#if c.finished}<p class="good">Every square is ticked. Well done.</p>
      {:else if c.late.length > 1}<p>{plural(c.late.length, 'square')} due by now, {fmt(c.behind)} altogether.</p><button onclick={() => tick(c, $state.snapshot(c.late), true, `${plural(c.late.length, 'square')} ticked`)}>I've put it all away</button>
      {:else if c.late.length}<p>{c.kind === 'weeks' ? 'This week' : 'Next'}: {fmt(c.late[0].amount)}</p><button onclick={() => tick(c, $state.snapshot(c.late), true, 'Ticked')}>Done</button>
      {:else if c.next?.on}<p class="muted">Up to date. Next is {fmt(c.squares.find((x) => !x.done && !x.due)?.amount ?? c.next.amount)} on {niceDate(c.squares.find((x) => !x.done && !x.due)?.on ?? c.next.on)}.</p>{:else}<p class="muted">Tick any square when you've put that much away.</p>{/if}</div>
    {#if c.check}<p class={['small', c.check.short ? 'bad' : 'muted']}>{c.check.short ? `${c.check.acc.name} has gone up by ${fmt(Math.max(0, c.check.grown))} since you linked it. The squares ticked since come to ${fmt(c.check.asked)}, so ${fmt(c.check.short)} may still need moving.` : c.check.asked ? `${c.check.acc.name} has gone up enough to cover what you've ticked since you linked it.` : `Linked to ${c.check.acc.name}. It gets checked once you tick a square and then log in to that bank.`}</p>{/if}
    <ul class={['grid', c.kind]}>{#each c.squares as x (x.i)}<li><button class={{ late: x.due && !x.done }} aria-pressed={!!x.done} aria-label={named(c, x)} title={named(c, x)} onclick={() => tick(c, [{ i: x.i }], !x.done)}>{face(c, x)}</button></li>{/each}</ul></section>{/each}
</div>
{#if list.length}<p class="muted small foot">BankGlance can't move money, so do that at your bank and tick the square here. A linked account's balance is only a rough check, as other money goes in and out of it too.</p>{/if}

<style>
  .turn { margin-left: auto; } .cols { display: flex; flex-wrap: wrap; gap: calc(var(--space) * 18px); } .save { flex: 1 1 min(100%, 520px); } .save:has(.penny) { flex-basis: 100%; } #start { margin-bottom: 18px; } .foot { margin-top: 16px; }
  .kinds { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); margin-bottom: 18px; } .kinds button { text-align: left; padding: 16px; font-weight: 400; } .kinds strong { display: flex; justify-content: space-between; font-weight: 600; font-size: 16px; } .kinds [aria-pressed='true'] { border-color: var(--mark-line); box-shadow: inset 0 0 0 1px var(--mark-line); }
  .edit { margin-bottom: 16px; } .split strong { font-size: 20px; font-weight: 600; } .now { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; justify-content: space-between; min-height: 40px; margin: 14px 0 6px; } .now p { margin: 0; }
  .grid { list-style: none; margin: 14px 0 0; padding: 0; display: grid; gap: 4px; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); } .grid button { width: 100%; min-height: 34px; padding: 0; border-radius: calc(var(--round) * 6px); font-size: 12px; font-weight: 500; font-variant-numeric: tabular-nums; color: var(--soft); } .grid .late { border-color: var(--mark-line); color: var(--ink); } .grid [aria-pressed='true'] { background: var(--mark); border-color: var(--mark-line); color: #14171f; }
  .weeks { grid-template-columns: repeat(auto-fill, minmax(60px, 1fr)); } .weeks button { min-height: 48px; font-size: 14px; }
</style>
