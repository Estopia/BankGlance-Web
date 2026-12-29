<script>
  // One guessed payment at a time. Everything here also works from the keyboard.
  import { BG, BGTidy } from '../lib/bg.js';
  import { data, go, say, called, catName, toast, undo } from '../lib/store.svelte.js';
  import { fmt, niceDate, plural } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Badge from '../lib/Badge.svelte';
  import Icon from '../lib/Icon.svelte';
  const all = $derived(BGTidy.tidyList(data.input, data.S)), byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a])));
  let skipped = $state([]), done = $state([]), front = $state(null), one = $state(false), turn = Promise.resolve();
  // Presses wait for the one before, and for its change to arrive, so a quick run of keys always answers what's on screen.
  const inTurn = (f) => () => (turn = turn.then(f)), arrived = async (ok) => { for (let i = 0; i < 100 && !ok(); i++) await new Promise((r) => setTimeout(r, 10)); };
  const left = $derived(all.list.filter((x) => !skipped.includes(x.key))), x = $derived(left.find((y) => y.key === front) || left[0] || null), next = $derived(left.filter((y) => y !== x));
  const cats = $derived(data.cats.filter((c) => !c.hidden && c.id !== 'Transfer'));
  // The nine you've used most, kept in one order so a number always means the same thing while you're here.
  const nine = (() => { const n = {}; for (const t of data.S.tx) if (t.amount < 0 && !data.transfers.has(t.id)) { const c = BG.categorise(t, data.S.learned); n[c] = (n[c] || 0) + 1; } return data.cats.filter((c) => !c.hidden && !['Transfer', 'Other', 'Income'].includes(c.id)).sort((a, b) => (n[b.id] || 0) - (n[a.id] || 0)).slice(0, 9).map((c) => c.id); })();
  const keys = $derived(nine.filter((id) => cats.some((c) => c.id === id))), rest = $derived(cats.filter((c) => !keys.includes(c.id)));
  const answer = (cat) => inTurn(async () => {
    if (!x) return;
    const was = x, just = one && was.times > 1, many = was.times > 1 && !just;
    if (await go('tidyCat', { id: was.id, cat, one: just }, many ? `All ${was.times} from ${called(was.desc)} are now ${catName(cat)}` : `${called(was.desc)} is now ${catName(cat)}`)) { done.push({ key: was.key, undo: toast.undo }); front = just ? was.key : null; one = false; await arrived(() => !all.list.some((y) => y.list.some((t) => t.id === was.id))); }
  })();
  const skip = inTurn(() => { const k = x?.key; if (!k) return; done.push({ key: k, skip: true }); skipped.push(k); front = null; one = false; });
  const back = inTurn(async () => {
    const last = done.at(-1); if (!last) return say('Nothing to go back to.');
    done.pop(); if (last.skip) skipped = skipped.filter((k) => k !== last.key); else await undo({ id: last.undo }); front = last.key; one = false;
  });
  function key(e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || document.querySelector('dialog[open]') || e.target.closest?.('input:not([type=checkbox]), select, textarea')) return;
    const k = e.key.toLowerCase(), n = +e.key;
    // Enter on a button you've moved to presses that button instead.
    if (e.key === 'Enter') { if (x && !x.lost && !e.target.closest?.('button, a')) { e.preventDefault(); answer(x.cat); } }
    else if (k === 's') skip(); else if (k === 'z') back(); else if (n && keys[n - 1]) answer(keys[n - 1]);
  }
</script>

<svelte:window onkeydown={key} />
<section class="hero top"><div><h1 class="title">Tidy up</h1><p class="muted">{all.list.length ? `${plural(all.list.length, 'place')} to check` : 'Every payment has a category you or a rule chose'}</p></div>
  <Facts items={[{ name: 'Sorted', value: `${all.sure.toLocaleString('en-GB')} of ${plural(all.all, 'payment')}` }, { name: "Couldn't guess", value: plural(all.list.filter((y) => y.lost).length, 'place') }, { name: 'Only guessed', value: plural(all.list.filter((y) => !y.lost).length, 'place') }]} /></section>
<div class="cols">
  <section class="card" id="ask" aria-live="polite">
    {#if x}<div class="who"><Icon desc={x.desc} /><div class="grow"><h2>{called(x.desc)}</h2><p class="muted">{x.times > 1 ? `${x.times} payments, last on ${niceDate(x.last, true)}` : niceDate(x.last, true)}</p></div><p class="num total">{fmt(x.spent)}</p></div>
      <p class="q">{#if x.lost}What is this?{:else}Is this <strong>{catName(x.cat)}</strong>?{/if}</p>
      <div class="do">{#if !x.lost}<button class="primary" onclick={() => answer(x.cat)}>Yes, {catName(x.cat)} <kbd>Enter</kbd></button>{/if}<button onclick={skip}>Skip <kbd>S</kbd></button><button disabled={!done.length} onclick={back}>Back <kbd>Z</kbd></button></div>
      <div class="cats">{#each keys as id, i (id)}<button onclick={() => answer(id)}><Icon cat={id} small /><span class="grow">{catName(id)}</span><kbd>{i + 1}</kbd></button>{/each}</div>
      <label class="other">Something else<select value="" onchange={(e) => { const v = e.target.value; e.target.value = ''; if (v) answer(v); }}><option value="">Pick one</option>{#each rest as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select></label>
      {#if x.times > 1}<label class="check gap"><input type="checkbox" bind:checked={one} />Just this one, on {niceDate(x.last)}</label><p class="small muted">{one ? 'The others from here will be asked about next.' : `Your answer covers all ${x.times}, and new ones too.`}</p>{:else}<p class="small muted gap">Your answer covers new payments from here too.</p>{/if}
    {:else}<h2>{skipped.length ? 'Only the ones you skipped are left' : 'All tidy'}</h2><p>{skipped.length ? `${plural(skipped.length, 'place')} to come back to.` : 'New places turn up here when your bank is next read.'}</p><div class="do">{#if skipped.length}<button class="primary" onclick={() => (skipped = [])}>Show them again</button>{/if}{#if done.length}<button onclick={back}>Back <kbd>Z</kbd></button>{/if}</div>{/if}
  </section>
  <section class="card" id="paid"><h2>{x ? 'The payments' : 'Payments'}</h2>{#if x}<ul class="rows">{#each x.list.slice(0, 8) as t (t.id)}<li><Badge bank={byId[t.acc]?.bank} small /><span class="grow">{niceDate(t.date, true)}<span class="sub">{t.desc}</span></span><span class="num">{fmt(-t.amount)}</span></li>{/each}</ul>{#if x.times > 8}<p class="small muted gap">And {x.times - 8} more.</p>{/if}{:else}<p class="muted">Nothing to show.</p>{/if}</section>
  <section class="card" id="next"><h2>Up next</h2>{#if next.length}<ul class="rows">{#each next.slice(0, 8) as y (y.key)}<li><Icon desc={y.desc} /><button class="link grow" onclick={() => { front = y.key; one = false; }}>{called(y.desc)}<span class="sub">{y.lost ? "Couldn't guess" : `Guessed ${catName(y.cat)}`}, {plural(y.times, 'payment')}</span></button><span class="num">{fmt(y.spent)}</span></li>{/each}</ul>{#if next.length > 8}<p class="small muted gap">And {next.length - 8} more.</p>{/if}{:else}<p class="muted">{x ? 'This is the last one.' : 'Nothing left.'}</p>{/if}</section>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr); align-items: start; } @media (max-width: 1500px) { .cols { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } #ask { grid-column: 1 / -1; } } @media (max-width: 760px) { .cols { grid-template-columns: minmax(0, 1fr); } }
  .who { display: flex; gap: 14px; align-items: center; } .who h2, .who p { margin: 0; overflow-wrap: anywhere; } .who h2 { font-size: 26px; } .total { font-size: 24px; } .q { font-size: 19px; margin: 22px 0 14px; }
  .do { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; } .cats { display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr)); margin: 20px 0; } .cats button { display: flex; align-items: center; text-align: left; font-weight: 500; }
  kbd { font: inherit; font-size: 12px; font-weight: 500; border: 1px solid currentColor; border-radius: 5px; padding: 0 6px; margin-left: 6px; opacity: 0.65; } .other select { width: 100%; max-width: 320px; } .gap { margin-top: 16px; } button.link.grow { text-align: left; text-decoration: none; } button.link.grow:hover { text-decoration: underline; } button:disabled { opacity: 0.45; cursor: default; }
</style>
