<script>
  // Type a price and see whether you can afford it, now and over the next three months.
  import { BGPlans, BGFun } from './bg.js';
  import { data, work } from './store.svelte.js';
  import { fmt, niceDate, pence } from './format.js';
  let price = $state('');
  const S = $derived(data.S), s = $derived(S.settings), r = $derived(data.safe), everyday = $derived(data.accounts.filter((a) => a.kind === 'everyday'));
  // The daily amount only looks as far as payday. This looks three months on.
  const points = $derived(pence(price) > 0 && everyday.length ? BGPlans.forecast(data.input, { days: 119, daily: S.daily ?? null }).points : null);
  const verdict = $derived.by(() => {
    if (!points) return null;
    const v = BGFun.afford(points, pence(price), s.buffer), low = `about ${fmt(Math.round(v.lowest.total / 100) * 100, { dp: 0 })} on ${niceDate(v.lowest.date)}`;
    return v.answer === 'yes' ? { word: 'Yes', text: `The lowest you'd get in the next few months is ${low}.` }
      : v.answer === 'wait' ? { word: `Wait until ${niceDate(v.on)}`, text: `Before then you'd ${s.buffer ? `dip into the ${fmt(s.buffer, { dp: 0 })} you keep back` : 'run out'}. If you wait, the lowest you'd get is ${low}.` }
      : { word: 'No', text: `Not in the next three months. You'd be about ${fmt(Math.ceil(v.short / 100) * 100, { dp: 0 })} short${s.buffer ? ' of keeping your usual amount back' : ''}.` };
  });
  const answer = $derived.by(() => {
    const p = pence(price);
    if (!p || p < 0) return 'Type a price to see what it does to your daily amount.';
    const left = r.left - p;
    return left < 0 ? `That's ${fmt(-left)} more than you have to spend before payday.` : `You'd have ${fmt(Math.floor(left / r.days))} a day until ${niceDate(r.until)}, down from ${fmt(r.perDay)}.`;
  });
</script>

<section class="card">
  <h2>Can I afford it?</h2>
  <label>Price<input inputmode="decimal" placeholder="£0.00" bind:value={price} /></label>
  <div class="answer" aria-live="polite">{#if verdict}<p><strong class="word">{verdict.word}</strong></p><p>{verdict.text}</p>{/if}<p class={{ muted: verdict, small: verdict }}>{answer}</p>{#if work(pence(price))}<p class="small muted">That's {work(pence(price))}.</p>{/if}</div>
</section>

<style> .answer { margin-top: 12px; } .word { font-size: 22px; font-weight: 600; letter-spacing: -0.015em; } label input { width: 100%; } </style>
