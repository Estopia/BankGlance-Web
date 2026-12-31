<script>
  // The setup guide. It works on its own copy, and saves it as one change when you press Finish.
  import { untrack } from 'svelte';
  import { data, go, op, say, start, link } from '../lib/store.svelte.js';
  import { today, age, pence, pounds, plural, LOGIN } from '../lib/format.js';
  import { paint } from '../lib/look.svelte.js';
  import { tour, skipAll, reset } from '../lib/tour.svelte.js';
  import { GUIDE } from '../guide.js';
  import { GROUPS, pagesOf, isOn } from '../modules.js';
  import { START } from '../cards.js';
  import { WANTS, LEVELS, offFor, homeFor } from '../lib/wants.js';
  import LookForm from '../lib/LookForm.svelte';
  import Badge from '../lib/Badge.svelte';
  import Icon from '../lib/Icon.svelte';
  import Review from './Review.svelte';

  const S = $derived(data.S), first = untrack(() => S), old = Object.keys(first.accounts).length > 0;
  const PAGES = GROUPS.flatMap((g) => g.modules).flatMap(pagesOf);
  const STEPS = ['How it works', 'What you want', 'How much', 'How it looks', 'Payday', 'Tours', 'Your banks'];
  let at = $state(0), wants = $state(old ? [] : ['budget', 'save']), level = $state(old ? 'now' : 'simple'), head = $state();
  let look = $state({ mode: 'auto', accent: 'yellow', icons: 'emoji', ...first.look }), off = $state({ ...first.off }), cards = $state(!old && !first.home);
  let payday = $state(String(first.settings.payday)), buffer = $state(pounds(first.settings.buffer)), early = $state(first.settings.weekendsEarly), tours = $state(tour.seen.length < Object.keys(GUIDE).length);
  const toursWere = untrack(() => tours);
  if (!old) refill();
  function refill() { if (level !== 'now') off = offFor(level, wants, PAGES); }
  const want = (id) => { wants = wants.includes(id) ? wants.filter((w) => w !== id) : [...wants, id]; refill(); };
  function setLevel(id) { level = id; if (id === 'now') off = { ...first.off }; else refill(); }
  const flip = (id, on) => { const next = { ...off }; if (on) delete next[id]; else next[id] = true; off = next; };
  const count = $derived(PAGES.filter((m) => isOn(m, off)).length);
  // Shows your choice straight away. Leaving the guide puts the saved one back.
  $effect(() => { S.look; paint(look); });

  const pending = $derived(Object.values(S.pending)), read = $derived.by(() => { const by = {}; for (const a of data.accounts) if (a.bank && a.balanceAt && !(by[a.bank] >= a.balanceAt)) by[a.bank] = a.balanceAt; return by; });
  function step(n) {
    if (at === 4 && n > 4) { const d = +payday, b = buffer.trim() ? pence(buffer) : 0; if (!(Number.isInteger(d) && d >= 1 && d <= 31)) return say('Payday is a day from 1 to 31.'); if (b == null || b < 0) return say('Type an amount like 50, or leave it empty.'); }
    at = n; head?.focus({ preventScroll: true }); scrollTo(0, 0);
  }
  async function leave() { try { await op('metSetup'); start.open = false; paint(S.look); } catch (e) { say(e.message); } }
  async function finish() {
    try { await op('metSetup'); } catch (e) { return say(e.message); }
    const d = +payday, b = buffer.trim() ? pence(buffer) : 0, s = first.settings, pay = d !== s.payday || b !== s.buffer || early !== s.weekendsEarly || !old;
    const kept = Object.fromEntries(Object.entries(off).filter(([k]) => PAGES.some((m) => m.id === k && !m.fixed)));
    if (!(await go('setUp', { off: kept, look, ...(pay && { pay: { payday: d, buffer: b, weekendsEarly: early } }), ...(cards && { home: homeFor(START, wants) }) }, 'All set'))) return;
    if (tours !== toursWere) tours ? reset() : skipAll();
    location.hash = off.home ? 'spend' : 'home'; start.open = false;
  }
</script>

<div class="shell">
  <aside><strong><img src="/icon.svg" alt="" width="28" height="28" />BankGlance</strong>
    <ol>{#each STEPS as name, i (name)}<li><button aria-current={i === at ? 'step' : null} class={{ done: i < at }} onclick={() => step(i)}><i>{i < at ? '✓' : i + 1}</i>{name}</button></li>{/each}</ol>
    <p>{old ? 'It starts from what you have now. Nothing changes until you press Finish.' : 'It takes about two minutes. You can change all of it later in Settings.'}</p></aside>
  <main>
    <h1 class="title" tabindex="-1" bind:this={head}>{['How BankGlance works', 'What do you want it for?', 'How much do you want to see?', 'Make it look right', 'When do you get paid?', 'Want showing around?', 'Your banks'][at]}</h1>
    <div class="body">
    {#if at === 0}
      <ol class="how"><li><b>1</b><h2>You log in</h2><p>Open your bank in Chrome and log in the way you always do. BankGlance never sees your password.</p></li><li><b>2</b><h2>It reads the page</h2><p>Balances and payments are read from what's on your screen. It never presses or types anything at your bank.</p></li><li><b>3</b><h2>You see it here</h2><p>All your banks in one place, with budgets, bills and savings worked out for you.</p></li></ol>
      <section class="card"><h2>Good to know</h2><ul class="know"><li>Everything stays in this Chrome. Nothing is sent anywhere.</li><li>It can't fetch anything by itself, so log in again whenever you want fresh numbers.</li><li>The first time it sees an account, it asks you to check it.</li><li>{link.lock === 'password' ? 'Your data is encrypted with your password.' : `Your data isn't encrypted here. You can add a ${link.keeps ? 'password or PIN' : 'PIN'} and save locked backups in Settings.`}</li></ul></section>
    {:else if at === 1}
      <p class="lead">Pick as many as you like.{#if old} If you keep your pages as they are, this changes nothing.{/if}</p>
      <div class="tiles">{#each Object.entries(WANTS) as [id, w] (id)}<button aria-pressed={wants.includes(id)} onclick={() => want(id)}><Icon cat={{ budget: 'Groceries', save: 'Income', debt: 'Bills', work: 'Transport', shifts: 'Holidays', split: 'Eating out', fun: 'Fun' }[id]} style={look.icons} /><span><strong>{w.name}</strong><span class="sub">{w.about}</span></span></button>{/each}</div>
      <label class="check"><input type="checkbox" bind:checked={cards} />Put cards for these on Home{old ? ', in place of the ones there now' : ''}</label>
    {:else if at === 2}
      <div class="tiles levels">{#each [...(old ? [['now', { name: 'As it is now', about: 'Keep the pages you have' }]] : []), ...Object.entries(LEVELS)] as [id, l] (id)}<button aria-pressed={level === id} onclick={() => setLevel(id)}><span><strong>{l.name}</strong><span class="sub">{l.about}</span></span></button>{/each}</div>
      <section class="card"><h2 class="split">Pages <span class="muted small" aria-live="polite">{count} of {PAGES.length} on</span></h2><p class="muted small">Switch any on or off yourself. Turning one off never deletes anything in it.</p>
        <div class="pages">{#each GROUPS as g (g.name)}{const list = $derived(g.modules.filter((m) => !m.fixed))}{#if list.length}<div><h3>{g.name}</h3>{#each list as m (m.id)}{#each pagesOf(m) as p (p.id)}<label class={['check', p.up && 'under']}><input type="checkbox" checked={isOn(p, off)} disabled={!!p.up && !!off[p.up.id]} onchange={(e) => flip(p.id, e.target.checked)} /><span>{p.name}<span class="sub">{p.about}</span></span></label>{/each}{/each}</div>{/if}{/each}</div></section>
    {:else if at === 3}
      <div class="two"><section class="card"><LookForm {look} set={(ch) => (look = { ...look, ...ch })} /></section>
        <section class="card"><h2>What it looks like</h2><ul class="rows">{#each [['Groceries', 'Corner shop', -1240], ['Transport', 'Bus ticket', -220], ['Subscriptions', 'Film streaming', -899], ['Income', 'Wages', 120000]] as [cat, name, n] (cat)}<li><Icon {cat} style={look.icons} /><span class="grow">{name}<span class="sub">{cat}</span></span><span class={['num', n > 0 && 'good']}>{n < 0 ? '−' : '+'}£{(Math.abs(n) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2 })}</span></li>{/each}</ul><p class="muted small">Made-up payments, to show the look.</p></section></div>
    {:else if at === 4}
      <section class="card"><div class="pay"><label>Day of the month<input inputmode="numeric" autocomplete="off" bind:value={payday} style="width:120px" /></label><label>Always keep back<input inputmode="decimal" autocomplete="off" placeholder="0.00" bind:value={buffer} style="width:140px" /></label></div>
        <label class="check"><input type="checkbox" bind:checked={early} />Paid on the Friday if it lands on a weekend</label>
        <p class="muted">BankGlance uses this to work out what's safe to spend each day. What you keep back is never counted as spare. If your pay moves around, pick the day most of it arrives.</p></section>
    {:else if at === 5}
      <div class="tiles">{#each [[true, 'Yes, show me each page', 'A short tour the first time you open one, with a Skip button'], [false, 'No tours', 'The ? button still explains any page when you want it']] as [v, name, about] (name)}<button aria-pressed={tours === v} onclick={() => (tours = v)}><span><strong>{name}</strong><span class="sub">{about}</span></span></button>{/each}</div>
    {:else}
      <p class="lead">Press one you use, log in as normal, and come back. Open each account once so its payments are read too.</p>
      {#each pending as p (p.key)}<Review {p} />{/each}
      <div class="tiles banks">{#each Object.entries(LOGIN) as [bank, url] (bank)}<a class={{ got: read[bank] }} href={url} target="_blank" rel="noopener noreferrer"><Badge {bank} /><span><strong>{bank}</strong><span class="sub">{read[bank] ? `Read ${age(read[bank])}` : pending.some((p) => p.bank === bank) ? 'Check it above' : 'Not read yet'}</span></span>{#if read[bank]}<b aria-hidden="true">✓</b>{/if}</a>{/each}</div>
      <p class="muted small">You can finish now and add banks any time. Another bank may work too, but these are the ones it has been taught.</p>
    {/if}
    </div>
    <div class="foot">{#if at}<button onclick={() => step(at - 1)}>Back</button>{/if}{#if at < STEPS.length - 1}<button class="primary" onclick={() => step(at + 1)}>Next</button>{/if}<button class={{ primary: at === STEPS.length - 1, link: at < STEPS.length - 1 }} onclick={at < STEPS.length - 1 ? leave : finish}>{at < STEPS.length - 1 ? 'Skip setup' : 'Finish'}</button>{#if at === STEPS.length - 1}<button class="link" onclick={leave}>Skip setup</button>{/if}</div>
  </main>
</div>

<style>
  .shell { display: grid; grid-template-columns: 290px minmax(0, 1fr); min-height: calc(100vh / var(--zoom)); zoom: var(--zoom); }
  aside { background: var(--side); color: #fff; padding: 28px 20px; border-right: 1px solid var(--side-line); display: flex; flex-direction: column; } aside strong { display: flex; align-items: center; gap: 11px; font-size: 19px; font-weight: 650; padding: 0 10px; } aside ol { list-style: none; margin: 30px 0 0; padding: 0; display: grid; gap: 4px; } aside p { margin-top: auto; padding: 0 10px; color: #aeb8d0; font-size: 14px; }
  aside button { display: flex; align-items: center; gap: 13px; width: 100%; border: 0; background: none; color: #c3cade; text-align: left; font-size: 15.5px; padding: 9px 10px; } aside button:hover { background: #ffffff14; color: #fff; } aside i { font-style: normal; width: 26px; height: 26px; border-radius: 50%; border: 1px solid #ffffff40; display: grid; place-items: center; font-size: 13px; } aside [aria-current] { color: #fff; font-weight: 600; } aside [aria-current] i, .done i { background: var(--mark); border-color: var(--mark); color: #14171f; } aside :focus-visible { outline-color: #fff; }
  main { padding: 48px clamp(20px, 5vw, 90px) 36px; display: flex; flex-direction: column; gap: 26px; min-width: 0; } h1:focus { outline: none; } h1.title { font-size: 36px; } .body { flex: 1; display: grid; gap: 20px; align-content: start; } .lead { font-size: 17px; margin: 0; } .foot { display: flex; gap: 12px; align-items: center; position: sticky; bottom: 0; background: var(--page); padding: 14px 0; border-top: 1px solid var(--line); } .foot button:not(.link) { padding: 10px 22px; }
  .how { list-style: none; margin: 0; padding: 0; display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); } .how li { background: var(--card); border-radius: calc(var(--round) * 14px); padding: 26px; font-size: 16px; } .how b { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: var(--mark); color: #14171f; font-size: 18px; margin-bottom: 16px; } .how h2 { font-size: 20px; margin-bottom: 8px; } .know { margin: 0; padding-left: 20px; display: grid; gap: 8px; }
  .tiles { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); } .tiles > * { display: flex; align-items: center; gap: 15px; padding: 20px; background: var(--card); border: 2px solid transparent; border-radius: calc(var(--round) * 14px); text-align: left; color: var(--ink); text-decoration: none; font-weight: 400; } .tiles > * > span:last-of-type { flex: 1; } .tiles strong { font-size: 17px; font-weight: 600; } .tiles > :hover { background: var(--press); } .tiles [aria-pressed='true'] { border-color: var(--mark-line); } .tiles b { color: var(--good); font-size: 20px; }
  .pages { columns: 260px; column-gap: 34px; margin-top: 18px; } .pages > div { padding-bottom: 20px; } .pages h3 { font-size: 13px; font-weight: 500; color: var(--soft); margin: 0 0 8px; break-after: avoid; } .pages .check { align-items: start; padding: 5px 0; break-inside: avoid; font-size: 15px; color: var(--ink); } .pages input { margin-top: 4px; } .under { margin-left: 24px; }
  .pay { display: flex; flex-wrap: wrap; gap: 14px; margin-bottom: 14px; } .card .muted { margin-top: 14px; }
  @media (min-width: 2600px) and (min-height: 900px) { .shell { --zoom: calc(1.65 * var(--size)); } }
  @media (max-width: 760px) { .shell { display: block; } aside { padding: 14px 16px; border: 0; } aside ol { display: flex; margin-top: 12px; gap: 6px; } aside button { width: auto; padding: 4px; font-size: 0; gap: 0; } aside i { font-size: 13px; } aside p { display: none; } main { padding: 24px 16px; } }
</style>
