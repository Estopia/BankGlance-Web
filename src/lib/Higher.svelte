<script>
  // Which of two places is higher. The two get closer together as your run grows.
  import { BGStory } from './bg.js';
  import { data, op, called } from './store.svelte.js';
  import { fmt, plural } from './format.js';
  import Icon from './Icon.svelte';
  const roll = () => Math.floor(Math.random() * 1e9);
  // `level` only moves on with the next question, so an answer can't change the pair it was about.
  let seed = $state(roll()), run = $state(0), level = $state(0), picked = $state(null), ended = $state(0);
  const q = $derived(BGStory.higher(data.input, seed, level)), best = $derived(data.S.higher || 0);
  const ASK = { total: 'Which has had more of your money?', visits: 'Which have you been to more often?', dearest: 'Where was your dearest single payment?' }, worth = (x) => (q.kind === 'visits' ? plural(x.value, 'visit') : fmt(x.value));
  function pick(i) { if (picked != null) return; picked = i; if (i === q.right) { run++; if (run > best) op('saveHigher', { streak: run }).catch(() => {}); } else { ended = run; run = 0; } }
  function next() { seed = roll(); level = run; picked = null; }
</script>

<section class="card" id="higher"><h2 class="split">Higher or lower<span class="muted small">{run} in a row, best {best}</span></h2>
  {#if !q}<p class="muted">Needs payments at a few more places first.</p>
  {:else}<p class="q">{ASK[q.kind]}</p>
    <div class="pair">{#each q.options as x, i (x.key)}<button class={{ yes: picked != null && i === q.right, no: picked === i && i !== q.right }} disabled={picked != null} onclick={() => pick(i)}><Icon desc={x.desc} /><span>{called(x.desc)}<span class="sub">{picked == null ? '' : worth(x)}</span></span></button>{/each}</div>
    {#if picked == null}<p class="muted small foot">Counts everything BankGlance has read.</p>{:else}<p class="told" role="status">{picked === q.right ? `Right. That's ${run} in a row.` : ended ? `Not this time. Your run ended at ${ended}.` : 'Not this time.'}</p><button class="primary" onclick={next}>{picked === q.right ? 'Next' : 'Start again'}</button>{/if}{/if}
</section>

<style> .q { font-size: 17px; font-weight: 550; } .pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-bottom: 12px; } .pair button { display: grid; justify-items: center; align-content: center; gap: 10px; min-height: 128px; padding: 14px 10px; text-align: center; font-size: 16px; font-weight: 550; overflow-wrap: anywhere; } .pair .sub { min-height: 1.4em; } .pair button:disabled { cursor: default; color: var(--ink); } .pair .yes { border-color: var(--good); box-shadow: inset 0 0 0 1px var(--good); } .pair .no { border-color: var(--bad); box-shadow: inset 0 0 0 1px var(--bad); } .foot { margin: 0; } </style>
