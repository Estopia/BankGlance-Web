<script>
  // One mystery payment, five suspects, and clues one at a time. Fewer clues, more points.
  import { BGAlbum } from './bg.js';
  import { data, go, called } from './store.svelte.js';
  import { fmt, niceDate, plural } from './format.js';
  import { tell } from './tell.js';
  const fresh = () => Math.floor(Math.random() * 1e9);
  let seed = $state(fresh()), shown = $state(0), picked = $state(null);
  const g = $derived(BGAlbum.detective(data.input, seed)), s = $derived(data.S.cases), worth = $derived(BGAlbum.caseScore(shown, true)), right = $derived(picked != null && picked === g?.right);
  function accuse(i) { if (picked != null) return; picked = i; go('saveCase', { score: BGAlbum.caseScore(shown, i === g.right) }); }
  const again = () => { seed = fresh(); shown = 1; picked = null; };
</script>

<section class="card" id="detective"><h2 class="split">Money detective{#if g && shown && picked == null}<span class="muted small">Worth {plural(worth, 'point')}</span>{/if}</h2>
  {#if !g}<p class="muted">Needs payments to five different places in the last six months.</p>
  {:else if !shown}<p>One payment, five suspects. Work out who got your money in as few clues as you can.</p><button class="primary" onclick={() => (shown = 1)}>Take the case</button>
  {:else}<ol>{#each g.clues.slice(0, shown) as c (c.id)}<li>{tell(c.say)}</li>{/each}</ol>
    <div class="who">{#each g.suspects as x, i (x.key)}<button class={{ yes: picked != null && i === g.right, no: picked === i && i !== g.right }} disabled={picked != null} onclick={() => accuse(i)}>{called(x.desc)}</button>{/each}</div>
    {#if picked == null}{#if shown < g.clues.length}<button onclick={() => shown++}>Another clue</button>{:else}<p class="small muted">That's every clue. Pick one.</p>{/if}
    {:else}<p role="status">{right ? `Case closed. ${plural(worth, 'point')}.` : 'Wrong one.'} It was {called(g.t.desc)}, {fmt(-g.t.amount)} on {niceDate(g.t.date, true)}.</p><button class="primary" onclick={again}>Next case</button>{/if}{/if}
  {#if s?.played}<p class="muted small gap">{s.solved} of {plural(s.played, 'case')} solved, {plural(s.points, 'point')} altogether.</p>{/if}
</section>

<style>
  ol { margin: 0 0 14px; padding-left: 20px; display: grid; gap: 6px; } .who { display: grid; gap: 8px; margin-bottom: 12px; } .who button { text-align: left; } .who button:disabled { cursor: default; color: var(--soft); } .who .yes:disabled { border-color: var(--good); color: var(--good); font-weight: 650; } .who .no:disabled { border-color: var(--bad); color: var(--bad); } .gap { margin-top: 14px; }
</style>
