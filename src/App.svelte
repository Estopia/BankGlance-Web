<script>
  import { tick } from 'svelte';
  import { today, daysBetween, age, LOGIN } from './lib/format.js';
  import Badge from './lib/Badge.svelte';
  import { data, link, toast, hello, go, say, visits, undo, start, framed, tellUp } from './lib/store.svelte.js';
  import { version } from '../shared/version.json';
  import { GROUPS, MODULES, pagesOf, isOn } from './modules.js';
  import { ordered } from './lib/menu.js';
  import { STORE } from './lib/links.js';
  import Lock from './lib/Lock.svelte';
  import Search from './lib/Search.svelte';
  import { view, hide } from './lib/look.svelte.js';
  import { tour, show } from './lib/tour.svelte.js';
  import Tour from './lib/Tour.svelte';
  import Start from './screens/Start.svelte';
  import Refresh from './lib/Refresh.svelte';
  import Review from './screens/Review.svelte';
  import Peek from './lib/Peek.svelte';
  import Side from './lib/Side.svelte';
  import Beside from './lib/Beside.svelte';
  import Sticky from './lib/Sticky.svelte';
  import Big from './lib/Big.svelte';
  import BigPick from './lib/BigPick.svelte';
  import KeyHint from './lib/KeyHint.svelte';
  import { pageFor } from './lib/keys.js';

  // When each bank was last read, going by whichever of its accounts is furthest behind.
  const banks = $derived.by(() => {
    const by = {};
    for (const a of data.accounts) if (a.bank && a.balanceAt && a.kind !== 'bonds' && !(by[a.bank] < a.balanceAt)) by[a.bank] = a.balanceAt;
    return Object.entries(by).sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[0] < b[0] ? -1 : 1));
  });
  const read = () => (Object.hasOwn(MODULES, location.hash.slice(1)) ? location.hash.slice(1) : '');
  let here = $state(read()), searching = $state(false);
  const off = $derived(data.S.off || {}), on = (m) => isOn(m, off);
  // Opens on Home, or on Spend if Home is switched off.
  const tab = $derived(here || (off.home ? 'spend' : 'home')), now = $derived(MODULES[tab]), Screen = $derived(now.Screen), top = $derived(now.up || now), beside = $derived(top.tabs?.filter((t) => on(MODULES[t.id])) || []);
  const groups = $derived(ordered(GROUPS, data.S.menu).map((g) => ({ ...g, modules: g.modules.filter(on).map((m) => ({ ...m, tabs: m.tabs?.filter((t) => on(MODULES[t.id])) })) })).filter((g) => g.modules.length));
  // Closed parts of the menu, kept in this browser. The page you're on always stays in view.
  let closed = $state((() => { try { const l = JSON.parse(localStorage.getItem('closed')); return Array.isArray(l) ? l : []; } catch { return []; } })());
  // Room is left under the menu when a part closes, so the heading you pressed never moves. It goes as you scroll back up.
  let spare = $state(0);
  const need = () => { const g = menu.lastElementChild; return Math.max(0, Math.ceil(menu.scrollTop + menu.clientHeight - (g.offsetTop + g.offsetHeight - menu.offsetTop + 14))); };
  async function fold(name) { const at = menu.scrollTop; spare = 2000; closed = closed.includes(name) ? closed.filter((x) => x !== name) : [...closed, name]; try { localStorage.setItem('closed', JSON.stringify(closed)); } catch { /* Private windows may refuse. */ } await tick(); menu.scrollTop = at; spare = at ? need() : 0; }
  const pending = $derived(Object.values(data.S.pending));
  const number = (v) => v.split('.').reduce((n, x) => n * 1000 + +x, 0);
  const behind = $derived(link.status === 'on' && number(link.version) < number(version));
  // An older extension couldn't save it, so the guide waits.
  const starting = $derived(!framed && link.status === 'on' && !behind && (start.open || !data.S.started));
  const keys = /Mac/.test(navigator.platform) ? '⌘K' : 'Ctrl K';
  // ---- pages side by side ----
  // Each needs 640 pixels, after the menu. In a narrower window they wait, and this shows one page as normal.
  let width = $state(innerWidth), tall = $state(innerHeight), placing = $state(false), front = $state(0), count = 0;
  const room = $derived.by(() => { const z = +getComputedStyle(document.documentElement).getPropertyValue('--zoom') || 1; return framed ? 1 : Math.min(3, Math.floor((width / z - 224) / 640)); });
  const kept = () => { try { return JSON.parse(sessionStorage.getItem('panes')) || []; } catch { return []; } }, pane = (id) => ({ k: ++count, id });
  let panes = $state(framed ? [] : kept().filter((id) => Object.hasOwn(MODULES, id)).slice(0, 3).map(pane));
  const split = $derived(panes.length > 1 && panes.length <= room && link.status === 'on' && !starting && !behind);
  $effect(() => { if (!framed) try { sessionStorage.setItem('panes', JSON.stringify(panes.map((p) => p.id))); } catch { /* Private windows may refuse. */ } });
  // The menu and the address follow whichever page you're using.
  const point = (i) => { front = i; const id = panes[i]?.id; if (id && id !== tab) { history.replaceState(null, '', `#${id}`); here = id; } };
  function place(ids) { placing = false; const old = [...panes]; panes = ids.length > 1 ? ids.map((id) => { const i = old.findIndex((p) => p.id === id); return i < 0 ? pane(id) : old.splice(i, 1)[0]; }) : []; if (ids.length > 1) point(ids.length - 1); else { front = 0; if (ids[0] !== tab) location.hash = ids[0]; } }
  const shut = (i) => place(panes.filter((_, j) => j !== i).map((p) => p.id));
  $effect(() => { if (framed) tellUp({ type: 'here', id: tab }); });
  // A page further down the menu is scrolled to, so you can always see where you are.
  let menu = $state();
  // Only when the page or window size changes, or once the menu first has its final height. New data mustn't move it.
  const spot = $derived(`${top.id} ${link.status} ${banks.length > 0} ${width} ${tall}`);
  $effect(() => { spot; const a = menu?.querySelector('a[aria-current]'); if (!a || menu.scrollHeight <= menu.clientHeight) return; const m = menu.getBoundingClientRect(), r = a.getBoundingClientRect(), k = menu.offsetHeight / m.height; if (r.top < m.top) menu.scrollTop -= (m.top - r.top) * k + 46; else if (r.bottom > m.bottom) menu.scrollTop += (r.bottom - m.bottom) * k + 24; });
  hello();
  // Help itself has no tour.
  const help = () => { if (tab === 'help' || !on(now)) location.hash = 'help'; else show(tab); };
  // The first visit to a screen starts its tour, once there's something on it to show.
  $effect(() => { if (!framed && !split && link.status === 'on' && !starting && tab !== 'help' && on(now) && data.accounts.length && !searching && !big && !choosing && !tour.id && !tour.seen.includes(tab)) show(tab); });
  // ---- the big screen, notes and G then a key ----
  let choosing = $state(false), big = $state(null), noting = $state(false), leaping = $state(false), hint = $state(false), wait;
  const land = () => { leaping = hint = false; clearTimeout(wait); };
  $effect(() => { if (link.status !== 'on') { big = null; choosing = false; land(); } });
  // The key after G goes nowhere else, as some screens have keys of their own.
  function second(e) {
    if (!leaping || ['Shift', 'CapsLock'].includes(e.key)) return;
    land(); if (e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault(); e.stopPropagation(); if (!/^[a-z0-9]$/i.test(e.key)) return;
    const to = pageFor(data.S, e.key.toLowerCase()); if (to) location.hash = to; else say(`No page opens with G then ${e.key.toUpperCase()}`);
  }
  function key(e) {
    if (starting) return;
    // Only H does anything on the big screen, apart from its own keys.
    if (big && (e.key.toLowerCase() !== 'h' || e.metaKey || e.ctrlKey)) return;
    const plain = !e.metaKey && !e.ctrlKey && !e.altKey, k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && k === 'k' && link.status === 'on') { e.preventDefault(); searching = !searching; }
    // While you're typing, Cmd+Z undoes the typing instead.
    else if ((e.metaKey || e.ctrlKey) && !e.altKey && k === 'z' && link.status === 'on' && !e.target.closest?.('textarea, input:not([type=checkbox], [type=radio], [type=range])')) { e.preventDefault(); if (!e.repeat) undo({ redo: e.shiftKey }); }
    // H is still a letter in anything you type or pick from.
    else if (e.key === '?' && link.status === 'on' && !e.repeat && !e.target.closest?.('input, select, textarea, dialog')) { e.preventDefault(); help(); }
    else if (k === 'g' && plain && !e.repeat && !data.S.keysOff && link.status === 'on' && !e.target.closest?.('input, select, textarea, dialog')) { leaping = true; wait = setTimeout(() => (hint = true), 600); }
    else if (k === 'h' && plain && !e.repeat && !e.target.closest?.('input, select, textarea, dialog')) hide();
  }
</script>

<svelte:window bind:innerWidth={width} bind:innerHeight={tall} onpointerdown={(e) => { if (leaping && !e.target.closest?.('.hint')) land(); if (framed) tellUp({ type: 'front' }); }} onkeydowncapture={second} onblur={land} onfocusin={() => framed && tellUp({ type: 'front' })} onhashchange={() => { here = read(); noting = false; land(); if (split && panes[front] && panes[front].id !== tab) panes[front].id = tab; if (tour.id !== tab) tour.id = ''; scrollTo(0, 0); }} onkeydown={key} />
<svelte:head><title>{starting ? 'Setup' : now.name} · BankGlance</title></svelte:head>

{#if starting}<Start />{:else}
<div class={['shell', framed && 'alone', split && 'both']} inert={!!big}>
  {#if !framed}<header>
    <strong><img src="/icon.svg" alt="" width="26" height="26" />BankGlance{#if link.status === 'on'}<button class={['help', tab !== 'help' && !tour.seen.includes(tab) && 'fresh']} aria-label={tab === 'help' ? 'Help' : `Tour of ${now.name}`} title={tab === 'help' ? 'Help' : `Show me around ${now.name} (?)`} onclick={help}>?</button>{/if}</strong>
    {#if link.status === 'on'}<div class="quick"><button class="find" title="Search ({keys})" onclick={() => (searching = true)}><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="m21 21-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0" /></svg><span>Search</span><kbd>{keys}</kbd></button><div>{#if room > 1 && !behind}<button class="eye" aria-label="Pages side by side" title="Pages side by side" aria-pressed={split} onclick={() => (placing = true)}><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M12 4v16" /></svg></button>{/if}{#if !behind}<button class="eye" aria-label="Add a note to this page" title="Add a note to this page" aria-pressed={noting} disabled={split} onclick={() => (noting = !noting)}><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5zM15 3v6h6" /></svg></button><button class="eye screen" aria-label="Big screen" title="Big screen" onclick={() => (choosing = true)}><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" /></svg></button>{/if}<button class="eye" aria-pressed={view.hidden} aria-label="Hide amounts" title={view.hidden ? 'Show amounts (H)' : 'Hide amounts (H)'} onclick={() => hide()}><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d={view.hidden ? 'M10.7 5.1a10.7 10.7 0 0 1 11.2 6.6 1 1 0 0 1 0 .7 10.7 10.7 0 0 1-1.4 2.5M14.1 14.2a3 3 0 0 1-4.2-4.2M17.5 17.5a10.8 10.8 0 0 1-15.4-5.2 1 1 0 0 1 0-.7 10.8 10.8 0 0 1 4.4-5.1M2 2l20 20' : 'M2.1 12.3a1 1 0 0 1 0-.7 10.8 10.8 0 0 1 19.8 0 1 1 0 0 1 0 .7 10.8 10.8 0 0 1-19.8 0M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'} /></svg></button></div></div>{/if}
    <nav aria-label="Sections" bind:this={menu} onscroll={() => { if (spare && spare < 2000) spare = Math.min(spare, need()); }} style:padding-bottom={spare ? `${14 + spare}px` : null}>
      {#each groups as g (g.name)}<div class={['group', g.name && closed.includes(g.name) && 'closed']} role="group" aria-label={g.name || null}>{#if g.name}<p><button class="fold" aria-expanded={!closed.includes(g.name)} onclick={() => fold(g.name)}>{g.name}<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></button></p>{/if}
        {#each g.modules as m (m.id)}<a href="#{m.id}" aria-current={m.id === top.id ? 'page' : null}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={m.icon} /></svg>{m.name}</a>{/each}</div>{/each}
    </nav>
    {#if banks.length}<section class="read"><h2>Last read</h2><ul>{#each banks as [bank, at] (bank)}<li><svelte:element this={LOGIN[bank] ? 'a' : 'span'} class="bank" href={LOGIN[bank]} target={LOGIN[bank] && '_blank'} rel={LOGIN[bank] && 'noopener noreferrer'} title={LOGIN[bank] && `Log in to ${bank} to refresh it`}><Badge {bank} small /><span class="name">{bank.replace('The Co-operative', 'Co-op')}</span><span class={['at', daysBetween(at, today()) > 3 && 'old']}>{age(at).replace(' ago', '')}</span><span class={['days', daysBetween(at, today()) > 3 && 'old']} aria-hidden="true">{Math.max(0, daysBetween(at, today()))}d</span></svelte:element></li>{/each}</ul><Refresh /></section>{/if}
  </header>{/if}
  {#if split}<main class="wide">{#if pending.length}<p class="check"><span>{pending.length === 1 ? '1 new account' : `${pending.length} new accounts`} to check.</span><button onclick={() => place([tab])}>Check {pending.length === 1 ? 'it' : 'them'}</button></p>{/if}<Side {panes} active={front} pick={point} moved={(i, id) => { panes[i].id = id; if (i === front) point(i); }} close={shut} /></main>{:else}<main>
    {#if link.status === 'on'}
      {#if behind}<section class="card"><h2>Update the extension</h2><p>Chrome is still running BankGlance {link.version}, and this page needs {version}. Chrome updates it by itself, usually within a day. To do it now, open chrome://extensions, turn on Developer mode, press <strong>Update</strong>, then refresh this page. If you loaded it from a folder, press its reload arrow instead. Until then, some buttons won't save.</p></section>{/if}
      {#each framed ? [] : pending as p (p.key)}<Review {p} />{/each}
      {#if on(now) && beside.length}<div class="tabs" role="group" aria-label="Parts of {top.name}">{#each [top, ...beside] as t (t.id)}<a href="#{t.id}" aria-current={t.id === tab ? 'page' : null}>{t.name}</a>{/each}</div>{/if}
      {#if on(now)}{#key tab}<Sticky on="page" at={tab} name={now.up ? `${top.name}: ${now.name}` : now.name} bind:adding={noting} />{/key}{#key visits.n}<Screen {...tab === 'help' ? { groups: GROUPS, pagesOf, isOn } : {}} />{/key}{:else}{const m = $derived(on(top) ? now : top)}<section class="card"><h2>{m.name} is switched off</h2><p>{m.about}. Nothing in it has been deleted.</p><button class="primary" onclick={() => go('setModule', { id: m.id, on: true }, `${m.name} is back`)}>Switch it on</button></section>{/if}
    {:else if link.status === 'locked'}<Lock />
    {:else if link.status === 'off'}
      <section class="card"><h2>Connect BankGlance</h2><p>Click the BankGlance button in Chrome's toolbar, then <strong>Connect and open website</strong>. Until you do, this page can't see any of your data.</p></section>
    {:else if link.status === 'stale'}
      <section class="card"><h2>BankGlance was reloaded</h2><p>Refresh this page to carry on.</p><button class="primary" onclick={() => location.reload()}>Refresh</button></section>
    {:else if link.status === 'missing'}
      <section class="card"><h2>Add BankGlance to Chrome first</h2><p>This page gets everything from the BankGlance extension, and it can't find it in this browser. If you already have it, check it's switched on in chrome://extensions, then refresh.</p><div class="controls">{#if STORE}<a class="button go" href={STORE}>Add to Chrome</a>{/if}<button class={{ primary: !STORE }} onclick={() => location.reload()}>Refresh</button><a class="button" href="/">What is BankGlance?</a></div></section>
    {/if}
  </main>{/if}
</div>{/if}
{#if !starting && tour.id && tour.id === tab && link.status === 'on'}{#key tab}<Tour id={tab} name={now.name} />{/key}{/if}
{#if !starting && link.status === 'on' && !data.S.peekOff}<Peek />{/if}
{#if hint}<KeyHint close={land} />{/if}
{#if choosing && link.status === 'on'}<BigPick begin={(v) => { choosing = false; big = v; }} close={() => (choosing = false)} />{/if}
{#if big && link.status === 'on'}<Big {...big} close={() => (big = null)} />{/if}
{#if placing && link.status === 'on'}<Beside {groups} {panes} here={tab} {room} open={place} close={() => (placing = false)} />{/if}
{#if !starting && searching && link.status === 'on'}<Search {groups} close={() => (searching = false)} />{/if}
<div class="toast" hidden={!toast.text}><p role="status" aria-live="polite">{view.hidden ? toast.text.replace(/£[\d,.]*\d/g, '£•••') : toast.text}</p>{#if toast.undo}<button onclick={() => undo({ id: toast.undo })}>Undo</button>{/if}</div>

<style>
  .shell { display: grid; grid-template-columns: 224px minmax(0, 1fr); min-height: calc(100vh / var(--zoom)); zoom: var(--zoom); }
  header { background: var(--side); color: #fff; padding: 20px 14px 14px; border-right: 1px solid var(--side-line); position: sticky; top: 0; height: calc(100vh / var(--zoom)); display: flex; flex-direction: column; overflow-y: auto; container: menu / size; }
  .alone { display: block; } .alone main { padding: 24px; min-height: calc(100vh / var(--zoom)); } .wide { padding: 0; gap: 0; height: calc(100vh / var(--zoom)); } .check { display: flex; gap: 14px; align-items: center; margin: 0; padding: 8px 24px; background: var(--card); border-bottom: 1px solid var(--line); }
  strong { font-weight: 650; } header > strong { font-size: 18px; letter-spacing: -0.015em; padding: 0 10px; display: flex; align-items: center; gap: 10px; }
  .help { margin-left: auto; width: 28px; height: 28px; min-height: 0; padding: 0; border-radius: 50%; background: #ffffff12; border: 1px solid #ffffff26; color: #c3cade; font-size: 15px; font-weight: 600; } .help:hover { background: #ffffff20; color: #fff; } .help:focus-visible { outline-color: #fff; } .fresh, .fresh:hover { background: var(--mark); border-color: var(--mark); color: #14171f; }
  .read { margin-top: auto; flex: none; border-top: 1px solid #ffffff38; padding: 16px 10px 0; font-size: 13px; color: #aeb8d0; } .read h2 { font-size: 13px; font-weight: 500; letter-spacing: 0; margin: 0 0 8px; } .read ul { list-style: none; margin: 0; padding: 0; display: grid; margin: 0 -8px; } .read .bank { display: flex; align-items: center; gap: 9px; padding: 4px 8px; border-radius: calc(var(--round) * 7px); white-space: nowrap; font-weight: 400; color: inherit; } .name { flex: 1; color: #e3e8f4; overflow: hidden; text-overflow: ellipsis; } .old { color: var(--mark); } .days { display: none; }
  /* A window too short for every bank's name shows icons and days instead. */
  @container menu (max-height: 1170px) { .read { padding-top: 12px; } .read ul { grid-template-columns: repeat(4, 1fr); } .read ul { margin-inline: -4px; } .read .bank { padding: 3px 2px; gap: 4px; font-size: 11.5px; } .name, .at { display: none; } .days { display: inline; } }
  .quick { display: grid; gap: 6px; margin: 16px 0 0; } .quick > div { display: flex; gap: 6px; } .quick .eye { flex: 1; justify-content: center; } .quick button:disabled { opacity: 0.4; cursor: default; } .quick button { display: flex; align-items: center; gap: 11px; padding: 6px 11px; background: #ffffff12; border-color: #ffffff26; color: #c3cade; font-weight: 500; text-align: left; } .quick button:hover { background: #ffffff20; border-color: #ffffff40; color: #fff; } .quick :focus-visible { outline-color: #fff; } .find span { flex: 1; } .quick .eye[aria-pressed='true'] { background: var(--mark); color: #14171f; border-color: transparent; } kbd { font: inherit; font-size: 12px; opacity: 0.8; }
  /* The menu scrolls by itself when it's taller than the window, so Last read stays in sight. */
  nav { display: grid; gap: calc(var(--space) * 16px); align-content: start; margin: 18px -14px 0; padding: 2px 14px 14px; flex: 1 1 auto; min-height: 160px; overflow-y: auto; overflow-anchor: none; scrollbar-width: thin; scrollbar-color: #ffffff30 transparent; } .group { display: grid; gap: calc(var(--space) * 3px); } .group p { margin: 0 0 5px; font-size: 12px; line-height: 1.4; } .fold { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 0; padding: 4px 12px; border: 0; border-radius: calc(var(--round) * 6px); background: none; color: #aeb8d0; font: inherit; text-align: left; } .fold:hover { background: #ffffff14; color: #fff; } .fold:focus-visible { outline-color: #fff; } .fold svg { transition: rotate 0.14s; } .closed .fold svg { rotate: -90deg; } .group + .group { border-top: 1px solid #ffffff38; padding-top: calc(var(--space) * 16px); }
  @media (min-width: 761px) { .closed a:not([aria-current]) { display: none; } .closed p { margin: 0; } }
  svg { fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  a { display: flex; align-items: center; gap: 11px; color: #c3cade; text-decoration: none; padding: calc(var(--space) * 5px) 12px; border-radius: calc(var(--round) * 8px); font-size: 14.5px; line-height: 1.4; font-weight: 500; white-space: nowrap; }
  a:hover { color: #fff; background: #ffffff14; } a[aria-current] { background: var(--mark); color: #14171f; font-weight: 600; } a:focus-visible { outline-color: #fff; }
  main { width: 100%; padding: calc(var(--space) * 32px); display: flex; flex-direction: column; gap: calc(var(--space) * 18px); }
  main > :global(.fill) { flex: 1 0 auto; } main > :global(button) { align-self: start; }
  main > :global(*) { min-width: 0; }
  .tabs { display: flex; gap: 4px; margin: -10px 0 0; border-bottom: 1px solid var(--line); overflow-x: auto; } .tabs a { color: var(--soft); border-radius: calc(var(--round) * 8px) calc(var(--round) * 8px) 0 0; padding: 8px 14px; font-size: 15px; border-bottom: 2px solid transparent; margin-bottom: 0; } .tabs a:hover { color: var(--ink); background: var(--press); } .tabs a[aria-current] { color: var(--ink); background: none; border-color: var(--mark-line); } .tabs a:focus-visible { outline-color: var(--series); outline-offset: -2px; }
  .toast { position: fixed; bottom: 20px; right: 20px; margin: 0; background: var(--ink); color: var(--page); padding: 10px 16px; border-radius: calc(var(--round) * 10px); display: flex; align-items: center; gap: 14px; z-index: 5; } .toast p { margin: 0; } .toast button { background: none; border: 0; padding: 2px 4px; margin: -2px -4px; color: inherit; text-decoration: underline; text-underline-offset: 3px; }
  @media (max-width: 760px) {
    .shell { display: block; }
    header { position: relative; height: auto; container-type: normal; padding: 14px 16px 10px; } header > strong { padding: 0; } .help { margin-left: 0; } .quick .screen, .find span { display: none; } .quick { display: flex; position: absolute; top: 10px; right: 16px; margin: 0; } .quick button { padding: 5px 11px; min-height: 0; } a { padding: 7px 12px; } kbd { display: none; } .read { display: none; }
    nav { display: flex; margin: 10px -16px 0; padding: 2px 16px; min-height: 0; overflow: auto hidden; gap: 0; } .group { display: contents; } .group + .group::before { content: ''; flex: none; width: 1px; margin: 6px 8px; background: #ffffff38; } .group p { display: none; }
    main { padding: 20px 16px 48px; }
  }
</style>
