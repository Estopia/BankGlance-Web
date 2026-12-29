<script>
  // One line at a time about your own spending, with the payments behind it. No repeats until you've had them all.
  import { BGStory } from './bg.js';
  import { data, called } from './store.svelte.js';
  import { fmt, niceDate, plural, today } from './format.js';
  import { tell } from './tell.js';
  import Icon from './Icon.svelte';
  const list = $derived(BGStory.roasts(data.input));
  let hard = $state(false), at = $state(null), seen = $state([]), proof = $state(false);
  const r = $derived(list.find((x) => x.id === at)), left = $derived(list.filter((x) => !seen.includes(x.id)).length), year = today().slice(0, 4);
  function next() {
    let from = list.filter((x) => !seen.includes(x.id)); if (!from.length) { seen = []; from = list.filter((x) => x.id !== at || list.length === 1); }
    const x = from[Math.floor(Math.random() * from.length)]; at = x.id; seen = [...seen, x.id]; proof = false;
  }
</script>

<section class="card" id="roast"><h2 class="split">Roast me<span class="how" role="group" aria-label="How hard"><button aria-pressed={!hard} onclick={() => (hard = false)}>Gentle</button><button aria-pressed={hard} onclick={() => (hard = true)}>Brutal</button></span></h2>
  {#if !list.length}<p class="muted">Not enough to go on yet. It needs a few weeks of payments.</p>
  {:else if !r}<p>Your own spending, read back to you. Every number is real.</p><button class="primary" onclick={next}>Go on then</button>
  {:else}<p class="says" role="status">{tell(hard ? r.brutal : r.gentle)}</p>
    <p class="row"><button class="primary" onclick={next}>Another</button><button aria-expanded={proof} onclick={() => (proof = !proof)}>Is that true?</button><span class="muted small">{left ? `${left} more to hear` : "That's all of them, so the next one starts again"}</span></p>
    {#if proof}<ul class="rows proof">{#each r.list.slice(0, 12) as t (t.id)}<li><Icon {t} /><span class="grow">{called(t.desc)}<span class="sub">{niceDate(t.date, t.date.slice(0, 4) !== year)}</span></span><span class="num">{fmt(-t.amount)}</span></li>{/each}</ul><p class="muted small foot">{plural(r.list.length, 'payment')}, {fmt(r.list.reduce((n, t) => n - t.amount, 0))} in all{r.list.length > 12 ? '. These are the newest 12' : ''}.</p>{/if}{/if}
</section>

<style> .split { align-items: center; } .how { display: flex; gap: 6px; } .how button { padding: 5px 11px; font-size: 13.5px; font-weight: 500; } .how [aria-pressed='true'] { background: var(--button); color: var(--on-button); border-color: transparent; } .says { font-size: 21px; font-weight: 550; line-height: 1.35; letter-spacing: -0.012em; text-wrap: pretty; } .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin: 0; } .proof { margin-top: 16px; } .foot { margin: 12px 0 0; } </style>
