<script>
  import { BGFun, BGMore, BGPlay } from '../lib/bg.js';
  import { data } from '../lib/store.svelte.js';
  import { plural } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Roast from '../lib/Roast.svelte';
  import Higher from '../lib/Higher.svelte';
  import Quiz from '../lib/Quiz.svelte';
  import Guess from '../lib/Guess.svelte';
  import Bingo from '../lib/Bingo.svelte';
  import Detective from '../lib/Detective.svelte';
  const S = $derived(data.S), days = $derived(BGMore.streak(data.input).days), card = $derived(BGPlay.bingo(data.input, days)), guesses = $derived(BGFun.guessResults(data.input, S.guesses));
</script>

{#if !days.length}
  <section class="card"><h2>Nothing to play with yet</h2><p>Open your everyday account in your bank so its payments get read, and the games start here.</p></section>
{:else}
  <section class="hero top"><div><h1>Bingo this month</h1><p class="big">{card.done} of 9</p><p class="small muted">Every game here is made from your own payments. Nothing leaves this computer.</p></div>
    <Facts items={[{ name: 'Higher or lower', value: S.higher ? `${S.higher} in a row` : 'Not played', note: 'Your best' }, { name: 'Payment quiz', value: S.quiz?.played ? `${S.quiz.best} of 5` : 'Not played', note: S.quiz?.played ? `Best of ${plural(S.quiz.played, 'game')}` : 'Five questions' }, { name: 'Guessing score', value: guesses.length ? `${Math.round(guesses.reduce((n, g) => n + g.score, 0) / guesses.length)} of 100` : 'None yet', note: guesses.length ? `Over ${guesses.length} ${guesses.length === 1 ? 'guess' : 'guesses'}` : 'A new one each Monday' }]} /></section>
  <div class="games"><div class="stack"><Roast /><Detective /><Quiz /></div><div class="stack"><Higher /><Guess /></div><Bingo {days} /></div>
{/if}

<style>
  .hero.top > div { max-width: 420px; } .games { display: grid; gap: calc(var(--space) * 18px); align-items: start; grid-template-columns: repeat(3, minmax(0, 1fr)); } .games > * { min-width: 0; }
  @media (max-width: 1600px) { .games { grid-template-columns: repeat(2, minmax(0, 1fr)); } .games > :global(:last-child) { grid-column: 1 / -1; } }
  @media (max-width: 980px) { .games { grid-template-columns: minmax(0, 1fr); } }
</style>
