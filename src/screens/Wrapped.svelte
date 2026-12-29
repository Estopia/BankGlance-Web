<script>
  // The year as full-screen cards. Click, swipe or use the arrow keys.
  import { data, called, catName } from '../lib/store.svelte.js';
  import { fmt, niceDate, longDate, monthName, plural } from '../lib/format.js';
  let { w, onclose } = $props();
  let i = $state(0), hide = $state(false), box = $state(), down = null;
  const money = (p, whole) => (hide ? '£•••' : fmt(whole ? Math.round(p / 100) * 100 : p, whole ? { dp: 0 } : {}));
  const name = (m) => monthName(m).split(' ')[0];
  const span = $derived(w.months.length > 1 ? `${name(w.months[0])} to ${name(w.months.at(-1))}` : name(w.months[0]));
  const cards = $derived([
    { top: `Your ${w.year}, wrapped`, big: plural(w.payments, 'payment'), text: w.whole ? 'A whole year of them. Here is what they add up to.' : `That covers ${span}, the months BankGlance has read. Here is what they add up to.` },
    { top: 'You spent', big: money(w.out, true), text: w.in ? `${money(w.in, true)} came in, so you ${w.kept >= 0 ? `kept ${money(w.kept, true)}` : `spent ${money(-w.kept, true)} more than you made`}.` : 'Money moved between your own accounts is left out.' },
    w.cats.length > 1 && { top: 'Most of it went on', big: catName(w.cats[0][0]), bars: w.cats.map(([c, v]) => [catName(c), v]) },
    w.shop && { top: 'Your top shop', big: called(w.shop.desc), text: `${money(w.shop.spent)} over ${plural(w.shop.times, 'visit')}.` },
    w.food && { top: 'You kept going back to', big: called(w.food.desc), text: `${plural(w.food.times, 'visit')}, about ${money(Math.round(w.food.spent / w.food.times))} a time.` },
    w.day && { top: 'Your biggest day', big: longDate(w.day.date), text: `${money(w.day.bought)} gone. ${called(w.day.list[0].desc)} was the biggest part of it.` },
    w.streak && { top: 'Longest without buying anything', big: plural(w.streak.days, 'day'), text: `${niceDate(w.streak.from)} to ${niceDate(w.streak.to)}. Bills don't count.` },
    w.best && { top: 'Your best month', big: name(w.best.month), text: w.best.kept > 0 ? `You kept ${money(w.best.kept)}.` : `The closest you came to breaking even, ${money(-w.best.kept)} short.` },
    w.earned && { top: 'Money your money made', big: money(w.earned.interest + w.earned.prizes), text: [w.earned.interest && `${money(w.earned.interest)} in interest`, w.earned.wins && `${money(w.earned.prizes)} from ${plural(w.earned.wins, 'prize')}`].filter(Boolean).join(' and ') + '.' },
    { top: `${w.year} in one go`, sum: [['Spent', money(w.out, true)], w.in && ['Kept', money(w.kept, true)], w.shop && ['Top shop', called(w.shop.desc)], w.food && ['Favourite food stop', called(w.food.desc)], w.streak && ['Longest no-spend run', plural(w.streak.days, 'day')], w.best && ['Best month', name(w.best.month)]].filter(Boolean) },
  ].filter(Boolean));
  const card = $derived(cards[i]);
  // Esc closes it by itself, and says so through onclose.
  const shut = () => { box.close(); onclose(); };
  const move = (n) => { if (i + n >= cards.length) return shut(); i = Math.max(0, i + n); };
  function key(e) { if (e.key === 'ArrowRight') move(1); else if (e.key === 'ArrowLeft') move(-1); }
  function up(e) { if (down == null || e.target.closest('button, label')) return (down = null); const d = e.clientX - down; down = null; move(d > 40 ? -1 : d < -40 ? 1 : e.clientX < innerWidth * 0.3 ? -1 : 1); }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog bind:this={box} {@attach (el) => el.showModal()} {onclose} onkeydown={key} onpointerdown={(e) => (down = e.clientX)} onpointerup={up} aria-label="Your {w.year}, wrapped">
  <div class="bars" aria-hidden="true">{#each cards as _, k}<i class={{ on: k <= i }}></i>{/each}</div>
  <div class="tools"><label class="check"><input type="checkbox" bind:checked={hide} />Hide amounts</label><button onclick={shut}>Close</button></div>
  {#key i}<div class="card-in" aria-live="polite">
    <h2>{card.top}</h2>
    {#if card.big}<p class={['huge', card.big.length > 12 && 'long']}>{card.big}</p>{/if}
    {#if card.text}<p class="text">{card.text}</p>{/if}
    {#if card.bars}<ul>{#each card.bars as [c, v]}<li><span>{c}</span><i style:width="{(v / card.bars[0][1]) * 100}%"></i><b>{money(v, true)}</b></li>{/each}</ul>{/if}
    {#if card.sum}<dl>{#each card.sum as [k, v]}<div><dt>{k}</dt><dd>{v}</dd></div>{/each}</dl>{/if}
  </div>{/key}
  <div class="foot"><button disabled={!i} onclick={() => move(-1)}>Back</button><span>{i + 1} of {cards.length}</span><button class="next" onclick={() => move(1)}>{i === cards.length - 1 ? 'Finish' : 'Next'}</button></div>
</dialog>

<style>
  dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; border: 0; margin: 0; padding: clamp(18px, 3vw, 40px); background: #0b1325; color: #eef1f8; display: flex; flex-direction: column; touch-action: pan-y; user-select: none; }
  .bars { display: flex; gap: 6px; } .bars i { flex: 1; height: 4px; border-radius: 2px; background: #25314f; } .bars .on { background: #ffd166; }
  .tools, .foot { display: flex; justify-content: space-between; align-items: center; gap: 14px; margin-top: 18px; } .foot { margin: 0; color: #a4afc6; }
  button { background: #131d33; border-color: #34436a; color: inherit; } button:hover { background: #1c2844; } button:disabled { opacity: 0.35; } .next { background: #ffd166; border-color: transparent; color: #1c1705; } .next:hover { background: #ffdc8a; } .tools label { color: #a4afc6; } .tools label input { accent-color: #ffd166; }
  .card-in { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; justify-content: center; width: min(100%, 1000px); margin: 0 auto; }
  h2 { font-size: clamp(18px, 2.4vw, 28px); font-weight: 500; color: #a4afc6; margin: 0 0 8px; } .huge { font-size: clamp(54px, 11vw, 150px); font-weight: 650; letter-spacing: -0.03em; line-height: 1; margin: 0; color: #ffd166; overflow-wrap: anywhere; } .long { font-size: clamp(42px, 7.5vw, 104px); }
  .text { font-size: clamp(18px, 2.2vw, 28px); line-height: 1.4; margin: 22px 0 0; max-width: 32ch; }
  ul { list-style: none; padding: 0; margin: 30px 0 0; display: grid; gap: 12px; } li { display: grid; grid-template-columns: 130px 1fr 90px; gap: 14px; align-items: center; font-size: 17px; } li i { height: 14px; border-radius: 4px; background: #338ced; min-width: 4px; } b { font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; }
  dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 30px 40px; margin: 20px 0 0; } dt { color: #a4afc6; } dd { margin: 2px 0 0; font-size: clamp(24px, 3vw, 38px); font-weight: 600; letter-spacing: -0.02em; color: #ffd166; overflow-wrap: anywhere; line-height: 1.15; }
  @media (max-width: 560px) { li { grid-template-columns: 92px 1fr 72px; font-size: 14px; gap: 8px; } dl { grid-template-columns: 1fr 1fr; gap: 22px 16px; } }
  @media (prefers-reduced-motion: no-preference) { .card-in { animation: in 0.35s cubic-bezier(0.2, 0.7, 0.2, 1); } @keyframes in { from { opacity: 0; translate: 0 18px; } } }
</style>
