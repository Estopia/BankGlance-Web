<script>
  // A note and a few guesses for later. Shut until its day, then shown beside what really happened.
  import { BG, BGAlbum } from '../lib/bg.js';
  import { data, go, say, called } from '../lib/store.svelte.js';
  import { veil } from '../lib/look.svelte.js';
  import { fmt, today, niceDate, pence, plural, values } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  const S = $derived(data.S), list = $derived((S.capsules || []).map((c) => BGAlbum.capsule(data.input, c))), shut = $derived(list.filter((c) => !c.open).sort((a, b) => (a.opens < b.opens ? -1 : 1))), open = $derived(list.filter((c) => c.open).sort((a, b) => (a.opens < b.opens ? 1 : -1))), ready = $derived(open.filter((c) => !c.seen));
  const places = $derived([...BGAlbum.album(data.input, S).cards].sort((a, b) => b.times - a.times).slice(0, 60)), NAMES = { total: 'Everything together', savings: 'Savings and bonds' };
  const tomorrow = BG.addDays(today(), 1), year = `${+today().slice(0, 4) + 1}${today().slice(4) === '-02-29' ? '-02-28' : today().slice(4)}`;
  async function save(e) {
    e.preventDefault(); const el = e.target, f = values(el), total = f.total.trim() ? pence(f.total) : null, savings = f.savings.trim() ? pence(f.savings) : null, p = places.find((x) => x.key === f.shop); if ((f.total.trim() && total == null) || (f.savings.trim() && !(savings >= 0))) return say('Check the amounts.');
    if (await go('saveCapsule', { note: f.note, opens: f.opens, guess: { total, savings, shop: p ? { key: p.key, desc: p.desc } : null } }, `Shut until ${niceDate(f.opens, true)}`)) for (const k of ['note', 'total', 'savings', 'shop']) el.elements[k].value = '';
  }
</script>

<section class="hero top"><div><h1 class="title">Time capsule</h1><p class="muted">{ready.length ? `${plural(ready.length, 'capsule')} ready to open` : shut.length ? `${plural(shut.length, 'capsule')} waiting` : 'Leave something for yourself to find later'}</p></div>{#if shut.length}<Facts items={[{ name: 'Next one opens', value: niceDate(shut[0].opens, true), note: shut[0].days === 1 ? 'Tomorrow' : `In ${plural(shut[0].days, 'day')}` }]} />{/if}</section>
<div class="cols">
  <section class="card" id="make"><h2>Make one</h2><form onsubmit={save} novalidate><label class="full">Note to future you<textarea name="note" rows="4" maxlength="2000" placeholder="What are you hoping for?"></textarea></label><label>Opens on<input name="opens" type="date" min={tomorrow} value={year} /></label><p class="full guess">Guess how things will be by then. Leave any out.</p><label>Everything together<input name="total" inputmode="decimal" autocomplete="off" placeholder="0.00" style="width:140px" /></label><label>Savings and bonds<input name="savings" inputmode="decimal" autocomplete="off" placeholder="0.00" style="width:140px" /></label><label class="wide">Where you'll have spent most<select name="shop"><option value="">No guess</option>{#each places as p (p.key)}<option value={p.key}>{called(p.desc)}</option>{/each}</select></label><button class="primary">Shut it</button></form>
    <p class="small muted gap">It can't be read or changed here until its day. This is for fun, not for secrets: it's in your saved data and backups like everything else.</p></section>
  <div class="stack"><section class="card" id="shut"><h2>Still shut</h2>{#if shut.length}<ul class="rows">{#each shut as c (c.id)}<li><span class="grow">Opens {niceDate(c.opens, true)}<span class="sub">Made {niceDate(c.made, true)}, {plural(c.days, 'day')} to go</span></span><button class="link small" aria-label="Remove the one for {niceDate(c.opens, true)}" onclick={() => go('removeCapsule', { id: c.id }, 'Removed without being read')}>Remove unread</button></li>{/each}</ul>{:else}<p class="muted">None waiting.</p>{/if}
    {#if shut.length && !S.alerts?.capsule}<p class="small gap"><button class="link small" onclick={() => go('setAlerts', { kind: 'capsule', on: true }, 'You will be told on the day')}>Tell me when one opens</button></p>{/if}</section>
  {#each open as c (c.id)}<section class="card opened"><div class="split"><h2>{c.seen ? `From ${niceDate(c.made, true)}` : 'Ready to open'}</h2>{#if c.seen}<button class="link small" onclick={() => go('removeCapsule', { id: c.id }, 'Removed')}>Remove</button>{/if}</div>
    {#if !c.seen}<p>You made this on {niceDate(c.made, true)} and left it for {niceDate(c.opens, true)}.</p><button class="primary" onclick={() => go('openCapsule', { id: c.id })}>Open it</button>
    {:else}{#if c.note}<p class="note">{veil(c.note)}</p>{/if}
      {#if c.rows.some((r) => r.guess != null) || c.shop.guess}<table><thead><tr><th scope="col">On {niceDate(c.opens, true)}</th><th scope="col">You said</th><th scope="col">Really</th></tr></thead><tbody>{#each c.rows.filter((r) => r.guess != null) as r (r.id)}<tr><th scope="row">{NAMES[r.id]}<span class="sub">{r.off ? `${fmt(Math.abs(r.off))} too ${r.off > 0 ? 'high' : 'low'}` : 'Spot on'}</span></th><td>{fmt(r.guess)}</td><td>{fmt(r.real)}</td></tr>{/each}{#if c.shop.guess}<tr><th scope="row">Spent most at<span class="sub">{c.shop.right ? 'Right' : 'Not this time'}</span></th><td>{called(c.shop.guess.desc)}</td><td>{c.shop.real ? called(c.shop.real.desc) : 'Nowhere'}</td></tr>{/if}</tbody></table>{/if}
      {#if c.behind}<p class="small muted gap">Your bank hasn't been read up to that day, so what really happened could still change.</p>{/if}{/if}</section>{/each}</div>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; } @media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } } .stack > :last-child { flex: none; } .full { flex: 1 0 100%; } textarea { width: 100%; resize: vertical; font: inherit; color: inherit; background: var(--card); border: 1px solid var(--line); border-radius: calc(var(--round) * 9px); padding: 10px 12px; } .guess { margin: 8px 0 0; } .wide { flex: 1 1 180px; } .wide select { width: 100%; } .gap { margin-top: 14px; } .note { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 17px; line-height: 1.5; padding-left: 14px; border-left: 3px solid var(--mark-line); }
  table { width: 100%; } td, thead th:not(:first-child) { text-align: right; } tbody th { font-weight: 400; text-align: left; } tbody tr th { border-top: 1px solid var(--line); padding-top: calc(var(--space) * 9px); }
</style>
