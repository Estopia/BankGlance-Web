<script>
  import { BGMore } from '../lib/bg.js';
  import { data, go, say, payee, work } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, plural, pence, pounds, values } from '../lib/format.js';
  import { wanted, when } from '../lib/wishes.js';
  import Facts from '../lib/Facts.svelte';
  import Icon from '../lib/Icon.svelte';
  const list = $derived(wanted()), got = $derived((data.S.wishes || []).filter((w) => w.bought).sort((a, b) => (a.bought.on < b.bought.on ? 1 : -1))), sum = (l, f) => l.reduce((n, x) => n + f(x), 0), S = $derived(data.S);
  let editing = $state(null), buying = $state(null);
  async function save(e, id) {
    e.preventDefault();
    const el = e.target, f = values(el), price = pence(f.price);
    if (!f.name.trim() || !(price > 0)) return say('Add a name and a price.');
    if (await go('saveWish', { id, name: f.name, price, link: f.link }, id ? 'Saved' : `${f.name.trim()} added`)) { editing = null; if (!id) { el.reset(); el.elements.name.focus(); } }
  }
  const bought = async (w, tx) => { if (await go('boughtWish', { id: w.id, tx }, `${w.name} moved to your bought list`)) buying = null; };
  const why = (x) => [x.answer === 'yes' && `The lowest you'd get is about ${fmt(Math.round(x.lowest.total / 100) * 100, { dp: 0 })} on ${niceDate(x.lowest.date)}`, x.answer === 'no' && `About ${fmt(Math.ceil(x.short / 100) * 100, { dp: 0 })} short`, x.skipped.length && `not counting ${x.skipped.map((w) => w.name).join(' or ')}, which ${x.skipped.length > 1 ? 'are' : 'is'} out of reach for now`].filter(Boolean).join(', ').replace(/^n/, 'N');
</script>

{#snippet form(w)}
  <form class="wish" onsubmit={(e) => save(e, w?.id)} novalidate><label class="grow">What<input name="name" maxlength="80" autocomplete="off" value={w?.name || ''} placeholder="Headphones" /></label><label class="price">Price<input name="price" inputmode="decimal" autocomplete="off" value={w ? pounds(w.price) : ''} placeholder="0.00" /></label><label class="link-box">Link, if you want<input name="link" type="url" autocomplete="off" value={w?.link || ''} placeholder="https://" /></label><button class="primary">{w ? 'Save' : 'Add'}</button>{#if w}<button type="button" class="link small" onclick={() => (editing = null)}>Cancel</button><button type="button" class="link small" onclick={() => go('removeWish', { id: w.id }, 'Removed')}>Take it off the list</button>{/if}</form>
{/snippet}

<section class="hero top">{#if list.length}<div><h1>Everything you want</h1><p class="big">{fmt(sum(list, (x) => x.w.price))}</p></div>
  <Facts items={[{ name: 'On the list', value: plural(list.length, 'thing') }, { name: 'You could buy now', value: String(list.filter((x) => x.answer === 'yes').length), note: 'Going down the list in order' }, { name: 'Bought', value: fmt(sum(got, (w) => w.bought.paid)), note: plural(got.length, 'thing') }]} />{:else}<div><h1 class="title">Wish list</h1><p class="muted">What you want, and when you could buy it</p></div>{/if}</section>
<div class="cols">
  <section class="card"><h2>What you want</h2>
    {#if list.length}<ol class="rows">{#each list as x, i (x.w.id)}{const w = $derived(x.w)}<li>
      {#if editing === w.id}{@render form(w)}{:else}
        <div class="one"><span class="order"><button class="link small" aria-label="Move {w.name} up" disabled={!i} onclick={() => go('moveWish', { id: w.id, by: -1 })}>↑</button><button class="link small" aria-label="Move {w.name} down" disabled={i === list.length - 1} onclick={() => go('moveWish', { id: w.id, by: 1 })}>↓</button></span>
          <span class="grow">{#if w.link}<a href={w.link} target="_blank" rel="noopener noreferrer">{w.name}</a>{:else}{w.name}{/if}<span class="sub">{why(x)}</span></span>
          <span class="num">{fmt(w.price)}<span class={['sub', x.answer === 'yes' && 'good']}>{when(x)}</span>{#if work(w.price)}<span class="sub">{work(w.price)}</span>{/if}</span></div>
        <p class="do"><button class="small" aria-expanded={buying === w.id} aria-label="Bought {w.name}" onclick={() => (buying = buying === w.id ? null : w.id)}>Bought it</button><button class="link small" aria-label="Change {w.name}" onclick={() => (editing = w.id)}>Change</button></p>
        {#if buying === w.id}{const near = $derived(BGMore.wishMatches(data.input, w))}<div class="match"><p>{near.length ? 'Which payment was it?' : 'No payment near that price has been read yet.'}</p>{#each near as t (t.id)}<button class="pay" onclick={() => bought(w, t.id)}><Icon t={t} /><span class="grow">{payee(t)}<span class="sub">{niceDate(t.date)}</span></span><span class="num">{fmt(-t.amount)}</span></button>{/each}<button class="link small" onclick={() => bought(w, null)}>{near.length ? 'None of these, I still bought it' : 'I still bought it'}</button></div>{/if}{/if}</li>{/each}</ol>{:else}<p class="muted">Nothing here yet. Add the thing you want most first.</p>{/if}
  </section>
  <div class="stack">
    <section class="card"><h2>Add something</h2>{@render form(null)}</section>
    <section class="card"><h2>How the dates work</h2><p>It buys the list in order, so each one takes the ones above it into account. It uses the same forecast as <a href="#forecast">Forecast</a>, with your everyday accounts only{#if S.settings.buffer}, and always keeps back {fmt(S.settings.buffer)}{/if}.</p><p class="muted small">Move something up if you'd rather have it first. They're estimates, up to three months ahead.</p></section>
  </div>
  <section class="card"><h2>Bought</h2>{#if got.length}<ul class="rows">{#each got as w (w.id)}<li><span class="grow">{w.name}<span class="sub">{niceDate(w.bought.on, w.bought.on.slice(0, 4) !== today().slice(0, 4))}{w.bought.paid < w.price ? `, ${fmt(w.price - w.bought.paid)} less than planned` : w.bought.paid > w.price ? `, ${fmt(w.bought.paid - w.price)} more than planned` : ''}</span></span><span class="num">{fmt(w.bought.paid)}</span><button class="link small" aria-label="Put {w.name} back on the list" onclick={() => go('unbuyWish', { id: w.id }, 'Back on the list')}>Put back</button><button class="link small" aria-label="Remove {w.name}" onclick={() => go('removeWish', { id: w.id }, 'Removed')}>Remove</button></li>{/each}</ul>{:else}<p class="muted">Things move here when you press Bought it.</p>{/if}</section>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); align-items: start; } ol { list-style: none; margin: 0; padding: 0; } ol > li { display: grid; gap: 10px; } .one { display: flex; gap: 12px; align-items: center; } .num { text-align: right; } a { color: inherit; }
  .sub.good { color: var(--good); } .order { display: grid; } .order button { padding: 0 6px; text-decoration: none; font-size: 15px; line-height: 1.3; } .order button:disabled { opacity: 0.25; cursor: default; } .do { display: flex; gap: 10px; align-items: center; margin: 0 0 0 36px; } .do button.small:not(.link) { padding: 4px 11px; font-size: 13px; }
  .match { display: grid; gap: 6px; justify-items: start; margin-left: 36px; } .match p { margin: 0; } .pay { display: flex; gap: 12px; width: 100%; text-align: left; align-items: center; }
  .wish { margin: 0; } .wish input { width: 100%; } .wish .grow { flex: 1 1 160px; } .price { width: 110px; } .link-box { flex: 1 1 100%; }
  @media (min-width: 1130px) and (max-width: 1560px) { .cols > :last-child { grid-column: 1 / -1; } }
</style>
