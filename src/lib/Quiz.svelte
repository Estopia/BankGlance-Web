<script>
  // Five questions about your own payments. A new five each time.
  import { BGPlay } from './bg.js';
  import { data, go } from './store.svelte.js';
  import { plural } from './format.js';
  import { tell } from './tell.js';
  let seed = $state(Math.floor(Math.random() * 1e9)), at = $state(-1), picked = $state(null), right = $state(0);
  const list = $derived(BGPlay.quiz(data.input, seed)), q = $derived(list[at]), s = $derived(data.S.quiz);
  function pick(i) { if (picked != null) return; picked = i; if (i === q.right) right++; if (at === 4) go('saveQuiz', { right }); }
  const next = () => { at++; picked = null; };
  const again = () => { seed = Math.floor(Math.random() * 1e9); at = 0; picked = null; right = 0; };
  const verdict = $derived(right === 5 ? 'Perfect.' : right >= 3 ? 'Not bad at all.' : right ? 'You might be surprised by a few of those.' : 'Well, now you know.');
</script>

<section class="card" id="quiz"><h2 class="split">Payment quiz{#if q}<span class="muted small">{at + 1} of 5</span>{/if}</h2>
  {#if !list.length}<p class="muted">Needs a few more payments from last month first.</p>
  {:else if at < 0}<p>Five quick questions about last month, from your own payments.</p><button class="primary" onclick={next}>Start</button>
  {:else if q}<p class="q">{tell(q.q)}</p><div class="opts">{#each q.options as o, i (i)}<button class={{ yes: picked != null && i === q.right, no: picked === i && i !== q.right }} disabled={picked != null} onclick={() => pick(i)}>{tell(o)}</button>{/each}</div>
    {#if picked != null}<p class="told" role="status">{picked === q.right ? 'Right' : 'Not quite'}. {tell(q.note)}.</p><button class="primary" onclick={next}>{at === 4 ? 'See your score' : 'Next'}</button>{/if}
  {:else}<p class="score">{right}<span class="muted">{' '}of 5</span></p><p>{verdict}</p><button class="primary" onclick={again}>Play again</button>{/if}
  {#if s?.played}<p class="muted small gap">Best {s.best} of 5. {plural(s.played, 'game')} played, {Math.round((s.right / (s.played * 5)) * 100)}% right.</p>{/if}
</section>

<style>
  .q { font-size: 17px; font-weight: 550; } .opts { display: grid; gap: 8px; margin-bottom: 12px; } .opts button { text-align: left; } .opts button:disabled { cursor: default; color: var(--soft); } .opts .yes:disabled { border-color: var(--good); color: var(--good); font-weight: 650; } .opts .no:disabled { border-color: var(--bad); color: var(--bad); }
  .score { font-size: 30px; font-weight: 600; letter-spacing: -0.02em; } .score span { font-size: 15px; font-weight: 400; } .gap { margin-top: 14px; }
</style>
