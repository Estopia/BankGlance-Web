<script>
  import { BGFun } from './bg.js';
  import { data, go, say, catName } from './store.svelte.js';
  import { fmt, niceDate, pence, values } from './format.js';
  import Icon from './Icon.svelte';
  const S = $derived(data.S), o = $derived(data.input), guesses = $derived(BGFun.guessResults(o, S.guesses));

  // Starts with the newest week, then picks at random. `shown` keeps the answer up until you ask for another.
  const rounds = $derived(BGFun.guessRounds(o, S.guesses));
  let picked = $state(null), shown = $state(null);
  const round = $derived(rounds.find((r) => r.week === picked?.week && r.cat === picked?.cat) || rounds[0]), answer = $derived(shown && guesses.find((g) => g.week === shown.week && g.cat === shown.cat));
  function another() {
    const left = rounds.filter((r) => r !== round || shown);
    picked = left[Math.floor(Math.random() * left.length)]; shown = null;
  }
  async function guess(e) {
    e.preventDefault();
    const p = pence(values(e.target).guess);
    if (p == null || p < 0) return say('Type a guess, such as 25.');
    const { week, cat } = round;
    if (await go('saveGuess', { week, cat, guess: p })) shown = { week, cat };
  }
</script>

<section class="card"><h2>Guess your spending</h2>
  {#if answer}<p class="score">{answer.score}{' '}<span class="muted">of 100</span></p><p>You guessed {fmt(answer.guess)} for {catName(answer.cat).toLowerCase()} and spent {fmt(answer.actual)}. {answer.score >= 90 ? 'Spot on.' : answer.guess < answer.actual ? 'You spent more than you thought.' : 'You spent less than you thought.'}</p>
    {#if round}<button class="primary gap" onclick={another}>Guess another</button>{:else}<p class="muted gap">That's every one done. New ones arrive each Monday.</p>{/if}
  {:else if round}<p>What did you spend on <strong>{catName(round.cat).toLowerCase()}</strong> from {niceDate(round.week)} to {niceDate(round.to)}? No peeking.</p>
    {#key round}<form onsubmit={guess} novalidate><label>Your guess<input name="guess" inputmode="decimal" style="width:130px" /></label><button class="primary">Guess</button>{#if rounds.length > 1}<button type="button" onclick={another}>Different one</button>{/if}</form>{/key}
  {:else}<p class="muted">{guesses.length ? "You've done every one. New ones arrive each Monday, once your bank has been read." : 'Needs a few weeks of payments first.'}</p>{/if}
  {#if guesses.length > (answer ? 1 : 0)}<ul class="rows gap">{#each guesses.filter((g) => g !== answer).slice(0, 6) as g (g.week + g.cat)}<li><Icon cat={g.cat} /><span class="grow">{catName(g.cat)}<span class="sub">Week of {niceDate(g.week)}. Guessed {fmt(g.guess)}, spent {fmt(g.actual)}</span></span><span class="num">{g.score}</span></li>{/each}</ul>{/if}
</section>

<style> .score { font-size: 30px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.2; } .score span { margin-left: 6px; font-size: 15px; font-weight: 400; letter-spacing: 0; } .gap { margin-top: 14px; } strong { font-weight: 600; } </style>
