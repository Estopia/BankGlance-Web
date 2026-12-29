<script>
  import { BGDays, BGPlans } from '../lib/bg.js';
  import { data, payee, say } from '../lib/store.svelte.js';
  import { fmt, today, longDate, monthName, plural } from '../lib/format.js';
  import { coming, dayAfter } from '../lib/month.js';
  import Badge from '../lib/Badge.svelte';
  import Facts from '../lib/Facts.svelte';
  import Icon from '../lib/Icon.svelte';
  const now = today(), first = now.slice(0, 7), last = BGPlans.shiftMonth(first, 5), end = BGPlans.shiftMonth(first, 6) + '-01';
  let month = $state(first), picked = $state(now), amounts = $state(false), kinds = $state({ in: true, out: true, move: true, note: true }), box = $state();
  const all = $derived(coming(end)), byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a])));
  const past = $derived(BGPlans.realTx(data.S.tx, data.transfers, data.accounts).filter((t) => t.date.startsWith(first) && t.date < now));
  const KINDS = [['in', 'Money coming in'], ['out', 'Bills and payments'], ['move', 'Between your accounts'], ['note', 'Dates to know, like contract ends and tax']], file = $derived(all.filter((e) => kinds[e.kind]));
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const days = $derived.by(() => { const out = []; for (let d = month + '-01'; d.startsWith(month); d = dayAfter(d)) { const read = past.filter((t) => t.date === d); out.push({ d, list: all.filter((e) => e.date === d), read, spent: sum(read.filter((t) => t.amount < 0), (t) => -t.amount), got: sum(read.filter((t) => t.amount > 0), (t) => t.amount) }); } return out; });
  const skip = $derived((new Date(month + '-01T00:00:00Z').getUTCDay() + 6) % 7), day = $derived(days.find((x) => x.d === picked) || days[0]);
  const here = $derived(days.flatMap((x) => x.list)), into = $derived(sum(here.filter((e) => e.kind === 'in'), (e) => e.amount)), out = $derived(sum(here.filter((e) => e.kind === 'out'), (e) => e.amount));
  function turn(n) { month = BGPlans.shiftMonth(month, n); picked = month === first ? now : month + '-01'; }
  function key(e) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!step) return;
    const to = days[days.findIndex((x) => x.d === e.target.dataset.day) + step]; if (!to) return;
    e.preventDefault(); picked = to.d; box.querySelector(`[data-day="${to.d}"]`)?.focus();
  }
  const says = (x) => `${longDate(x.d)}${x.list.length ? `: ${x.list.map((e) => `${e.name}${e.amount ? ` ${fmt(e.amount)}` : ''}`).join(', ')}` : x.spent ? `: ${fmt(x.spent)} spent` : ''}`;
  function save() {
    const url = URL.createObjectURL(new Blob([BGDays.ics(file, { amounts })], { type: 'text/calendar' })), a = document.createElement('a');
    a.href = url; a.download = `bankglance-calendar-${now}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    say(`Saved ${plural(file.length, 'date')} to your downloads`);
  }
</script>

<section class="hero top"><div class="turn"><button aria-label="Month before" disabled={month === first} onclick={() => turn(-1)}>‹</button><h1 class="title">{monthName(month)}</h1><button aria-label="Month after" disabled={month === last} onclick={() => turn(1)}>›</button></div>
  <Facts items={[{ name: month === first ? 'Still to come in, about' : 'Coming in, about', value: fmt(into, { plus: into > 0 }) }, { name: month === first ? 'Still to go out' : 'Going out', value: fmt(-out) }, { name: 'Dates', value: here.length, note: 'Day-to-day spending isn\'t included' }]} /></section>
<div class="cols fill">
  <section class="card grid">
    <div class="names" aria-hidden="true">{#each ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as n (n)}<span>{n}</span>{/each}</div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="days" bind:this={box} onkeydown={key}>{#each days as x, i (x.d)}<button data-day={x.d} class={['day', x.d < now && 'gone', x.d === now && 'now']} style:grid-column-start={i ? null : skip + 1} aria-label={says(x)} aria-pressed={day.d === x.d} tabindex={day.d === x.d ? 0 : -1} onclick={() => (picked = x.d)}>
      <b>{+x.d.slice(8)}</b>{#each x.list.slice(0, x.list.length > 3 ? 2 : 3) as e (e.kind + e.id)}<span class={['item', e.kind]}><i></i><span>{e.name}</span>{#if e.amount}<em>{fmt(e.amount, { dp: 0 })}</em>{/if}</span>{/each}{#if x.list.length > 3}<span class="more">{x.list.length - 2} more</span>{/if}{#if x.d < now && x.spent}<span class="more">{fmt(x.spent, { dp: 0 })} spent</span>{/if}</button>{/each}</div>
    <p class="key small muted"><span class="item in"><i></i>Coming in</span><span class="item out"><i></i>Going out</span><span class="item move"><i></i>Between your accounts</span><span class="item note"><i></i>A date to know</span></p>
  </section>
  <div class="stack">
    <section class="card" id="day" aria-live="polite"><h2>{longDate(day.d)}{day.d === now ? ', today' : ''}</h2>
      {#if day.list.length}<ul class="rows">{#each day.list as e (e.kind + e.id)}<li><span class="grow">{e.name}<span class="sub">{[e.about, e.likely && 'Your usual amount, on the latest day it tends to land'].filter(Boolean).join('. ')}</span></span>{#if e.amount}<span class={['num', e.kind === 'in' && 'good', e.kind === 'move' && 'muted']}>{fmt(e.amount, { plus: e.kind === 'in' })}</span>{/if}</li>{/each}</ul>{/if}
      {#if day.read.length}<ul class="rows">{#each day.read as t (t.id)}<li><Badge bank={byId[t.acc]?.bank} small /><Icon t={t} /><span class="grow">{payee(t)}</span><span class={['num', t.amount > 0 && 'good']}>{fmt(t.amount, { plus: true })}</span></li>{/each}</ul>{/if}
      {#if !day.list.length && !day.read.length}<p class="muted">{day.d < now ? 'Nothing read for that day.' : 'Nothing known for that day.'}</p>{/if}</section>
    <section class="card" id="phone"><h2>Save for your phone</h2><p>Makes a calendar file with the next six months in it. Send it to your phone, then open it to add them to your calendar.</p>
      <div class="kinds" role="group" aria-label="What goes in it">{#each KINDS as [k, name] (k)}<label class="check"><input type="checkbox" name={k} bind:checked={kinds[k]} />{name}<span class="muted small">{all.filter((e) => e.kind === k).length}</span></label>{/each}</div>
      <label class="check"><input type="checkbox" name="amounts" bind:checked={amounts} />Put the amounts in too</label>
      <p class="line"><button class="primary" disabled={!file.length} onclick={save}>Save {plural(file.length, 'date')}</button></p>
      <p class="muted small">It doesn't update itself. Opening a newer file replaces the old dates in most calendars, but a payment that has moved to another day may leave its old one behind. The file isn't locked, and some calendars are shared or kept online.</p></section>
  </div>
</div>

<style>
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 3fr) minmax(0, 1fr); } .turn { display: flex; align-items: center; gap: 12px; } .turn h1 { min-width: 250px; text-align: center; } .turn button { font-size: 20px; line-height: 1; }
  .grid { container-type: inline-size; display: flex; flex-direction: column; } .names, .days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; } .names { font-size: 13px; color: var(--soft); margin-bottom: 6px; padding-left: 10px; } .days { flex: 1; grid-auto-rows: minmax(104px, 1fr); }
  .day { display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 3px; text-align: left; padding: 7px 9px; font-weight: 400; font-size: 13px; overflow: hidden; } .day b { font-weight: 600; font-size: 14px; } .gone { background: none; color: var(--soft); } .now b { background: var(--mark); color: #14171f; border-radius: calc(var(--round) * 6px); padding: 0 7px; margin-left: -4px; align-self: flex-start; } .day[aria-pressed='true'] { outline: 2px solid var(--mark-line); outline-offset: -1px; }
  .item { display: flex; align-items: center; gap: 6px; min-width: 0; } .item > span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .item em { font-style: normal; font-variant-numeric: tabular-nums; color: var(--soft); } .item i { width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--second); } .in i { background: var(--regular); } .move i { background: var(--soft); } .note i { background: none; border: 2px solid var(--series); } .more { color: var(--soft); }
  @container (max-width: 1050px) { .day em { display: none; } }
  .key { display: flex; flex-wrap: wrap; gap: 6px 20px; margin: 16px 0 0; } .line { margin: 14px 0; } .kinds { display: grid; gap: 8px; margin: 14px 0; padding-bottom: 14px; border-bottom: 1px solid var(--line); } .rows + .rows { margin-top: 14px; }
  @media (max-width: 1100px) { .cols { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 760px) { .days { grid-auto-rows: 58px; gap: 3px; } .day { padding: 4px; flex-flow: row wrap; align-content: flex-start; } .day b { flex-basis: 100%; } .now b { flex-basis: auto; margin: 0 100% 0 0; padding: 0 5px; } .day .item > span, .day em, .more { display: none; } .names { padding-left: 4px; font-size: 12px; } .turn h1 { min-width: 0; font-size: 22px; } }
</style>
