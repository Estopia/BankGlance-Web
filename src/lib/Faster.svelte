<script>
  // What paying a bit more each month would do to everything you owe.
  import { BGPlus } from './bg.js';
  import { fmt, niceDate, daysBetween, plural } from './format.js';
  let { loans } = $props();
  let extra = $state(5000), first = $state('dear'), roll = $state(false);
  const open = $derived(loans.filter((l) => !l.done)), most = $derived(Math.max(30000, Math.ceil(open.reduce((n, l) => n + l.pay, 0) / 10000) * 20000));
  const now = $derived(BGPlus.payFaster(open)), ways = $derived((open.length > 1 ? ['dear', 'small'] : ['dear']).map((id) => ({ id, name: open.length > 1 ? { dear: 'Dearest rate first', small: 'Smallest first' }[id] : 'With the extra', r: BGPlus.payFaster(open, { extra, first: id, roll }) }))), pick = $derived(ways.find((w) => w.id === first) || ways[0]);
  const sooner = (a, b) => { const n = a && b ? daysBetween(b, a) : 0, m = Math.round(n / 30.4375); return n < 1 ? 'No sooner' : m < 1 ? `${plural(n, 'day')} sooner` : m < 24 ? `${plural(m, 'month')} sooner` : `${Math.floor(m / 12)} years${m % 12 ? ` ${plural(m % 12, 'month')}` : ''} sooner`; };
  const saved = (r) => (now.interest == null || r.interest == null ? null : Math.max(0, now.interest - r.interest));
</script>

<section class="card all" id="faster"><h2>Pay it off faster</h2>
  <div class="in"><label class="slide"><span class="split">Extra each month <strong class="num">{fmt(extra, { dp: 0 })}</strong></span><input type="range" name="extra" min="0" max={most} step="500" value={extra} aria-valuetext="{fmt(extra, { dp: 0 })} extra a month" oninput={(e) => (extra = +e.target.value)} /></label>
    {#if open.length > 1}<label class="check"><input type="checkbox" bind:checked={roll} />Once one is clear, put its payment on the next</label>{/if}</div>
  <div class="scroll"><table><thead><tr><th></th><th>Clear by</th><th class="num">Interest still to pay</th><th class="num">Interest saved</th></tr></thead><tbody>
    <tr><th scope="row">As it is now</th><td>{now.clear ? niceDate(now.clear, true) : 'Never, at this rate'}</td><td class="num">{now.interest == null ? '' : fmt(now.interest)}</td><td></td></tr>
    {#each ways as w (w.id)}<tr class={{ on: ways.length > 1 && w === pick }}><th scope="row">{#if ways.length > 1}<button class="link" aria-pressed={w === pick} onclick={() => (first = w.id)}>{w.name}</button>{:else}{w.name}{/if}</th><td>{w.r.clear ? niceDate(w.r.clear, true) : 'Never, at this rate'}<span class="sub">{now.clear ? sooner(now.clear, w.r.clear) : w.r.clear ? 'Instead of never' : ''}</span></td><td class="num">{w.r.interest == null ? '' : fmt(w.r.interest)}</td><td class="num good">{saved(w.r) == null ? '' : fmt(saved(w.r))}</td></tr>{/each}</tbody></table></div>
  {#if open.length > 1}<h3>In this order, {pick.name.toLowerCase()}</h3><ol>{#each pick.r.list as x (x.id)}<li><span>{x.name}</span><span class="muted small">{x.clear ? `Clear ${niceDate(x.clear, true)}` : 'Not cleared'}</span></li>{/each}</ol>{/if}
  <p class="small muted">{now.unrated ? `${now.unrated === now.count ? (now.count === 1 ? 'It has no interest rate typed in' : 'None of these have an interest rate typed in') : `${plural(now.unrated, 'thing')} here ${now.unrated === 1 ? 'has' : 'have'} no interest rate typed in`}, so the interest saved on ${now.unrated === 1 ? 'it' : 'them'} isn't known. ` : ''}Check for an early repayment fee before you pay more. This only shows what would happen, and starts a month from now.</p>
</section>

<style>
  .all { grid-column: 1 / -1; } .in { display: flex; flex-wrap: wrap; gap: 14px 40px; align-items: end; margin-bottom: 18px; } .slide { display: grid; gap: 6px; flex: 1 1 320px; max-width: 620px; } .slide input { width: 100%; padding: 0; accent-color: var(--series); min-height: 24px; } .slide .split { color: var(--ink); } .slide strong { font-size: 18px; font-weight: 600; } tbody th { color: var(--ink); } tbody tr th { border-top: 1px solid var(--line); padding-top: calc(var(--space) * 9px); } .on th, .on td { background: var(--press); } td, th { padding-left: 10px; } .good { color: var(--good); }
  h3 { font-size: 15px; margin: 22px 0 10px; font-weight: 600; } ol { margin: 0; padding: 0; list-style: none; counter-reset: n; display: flex; flex-wrap: wrap; gap: 10px 34px; } ol li { counter-increment: n; display: flex; gap: 10px; align-items: baseline; } ol li::before { content: counter(n) '.'; font-weight: 600; } p { margin: 18px 0 0; }
</style>
