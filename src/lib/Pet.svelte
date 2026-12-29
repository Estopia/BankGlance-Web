<script>
  // Happier when you're in budget and saving. It can sulk, but nothing bad ever happens to it.
  import { BGMore, BGPlay, BGEarn, BGStory } from './bg.js';
  import { data, go } from './store.svelte.js';
  import { values } from './format.js';
  import { tell } from './tell.js';
  import Outfit from './Outfit.svelte';
  let { full = false } = $props();
  const S = $derived(data.S), run = $derived(BGMore.streak(data.input)), read = $derived(data.accounts.map((a) => a.balanceAt).filter(Boolean).sort().at(-1) || null), kind = $derived(S.pet?.kind || 'cat'), name = $derived(S.pet?.name || 'Your pet');
  const p = $derived(BGPlay.pet(data.input, { budgets: BGEarn.budgetsFor(data.input, S), safe: data.accounts.some((a) => a.kind === 'everyday') ? data.safe.left : null, run: run.now, last: read }));
  const FEELS = { delighted: 'is delighted', happy: 'is happy', unsure: "isn't sure about this", sulking: 'is sulking', asleep: 'has nodded off' };
  let naming = $state(false);
</script>

<section class="card petcard"><h2>{full ? 'Money pet' : name}</h2>
  <div class="who"><svg viewBox="0 -4 120 118" width="140" height="138" class={p.mood} role="img" aria-label="{name} {FEELS[p.mood]}">
    <g class="fur">{#if kind === 'cat'}<path d="M26 48 24 14l24 16zM94 48l2-34-24 16z" />{:else if kind === 'rabbit'}<path d="M44 40C34 20 34 4 42 3s14 16 13 34zM76 40c10-20 10-36 2-37S64 19 65 37z" />{:else}<path d="M30 36C14 34 8 52 14 68c10 2 18-6 20-20zM90 36c16-2 22 16 16 32-10 2-18-6-20-20z" />{/if}<ellipse cx="60" cy="62" rx="39" ry="36" /></g>
    <g class="line">{#if p.mood === 'delighted'}<path d="M39 58q7-9 14 0M67 58q7-9 14 0" /><path d="M47 74q13 15 26 0z" class="mouth" />{:else if p.mood === 'happy'}<circle cx="46" cy="57" r="4" class="dot" /><circle cx="74" cy="57" r="4" class="dot" /><path d="M50 75q10 8 20 0" />{:else if p.mood === 'unsure'}<circle cx="46" cy="57" r="4" class="dot" /><circle cx="74" cy="57" r="4" class="dot" /><path d="M52 78h16" />{:else if p.mood === 'sulking'}<path d="M38 50l14 5M82 50l-14 5" /><circle cx="46" cy="60" r="3.5" class="dot" /><circle cx="74" cy="60" r="3.5" class="dot" /><path d="M50 81q10-9 20 0" />{:else}<path d="M39 58q7 6 14 0M67 58q7 6 14 0M55 77h10" /><path d="M98 20h9l-9 10h9M108 5h6l-6 7h6" />{/if}<path d="M57 67h6l-3 3z" class="dot" /></g>
    <Outfit wear={S.seasonsOff ? S.pet?.wear : BGStory.dress(S.pet?.wear, BGStory.season(undefined, S.birthday))} {kind} />
  </svg>
  <div class="grow"><p class="mood">{full ? `${name} ${FEELS[p.mood]}` : FEELS[p.mood][0].toUpperCase() + FEELS[p.mood].slice(1)}</p>{#if p.asleep}<p class="small muted">Log in to a bank to wake it up.</p>{:else}<ul>{#each p.why.slice(0, full ? 5 : 3) as w}<li class="small"><span class={w.good ? 'good' : 'bad'} aria-label={w.good ? 'Cheers it up' : 'Gets it down'}>{w.good ? '↑' : '↓'}</span>{tell(w.text)}</li>{/each}</ul>{/if}</div></div>
  {#if full}{#if naming}<form onsubmit={async (e) => { e.preventDefault(); if (await go('setPet', values(e.target), 'Saved')) naming = false; }} novalidate><label>Name<input name="name" maxlength="20" autocomplete="off" value={S.pet?.name || ''} /></label><label>It's a<select name="kind" value={kind}><option value="cat">Cat</option><option value="dog">Dog</option><option value="rabbit">Rabbit</option></select></label><button>Save</button></form>{:else}<p class="small"><button class="link small" onclick={() => (naming = true)}>{S.pet?.name ? 'Change its name or kind' : 'Give it a name'}</button></p>{/if}{/if}
</section>

<style>
  .who { display: flex; gap: 20px; align-items: center; margin-bottom: 12px; } svg { flex: none; } .fur { fill: var(--mark); stroke: var(--mark-line); stroke-width: 2.5; stroke-linejoin: round; } .line { fill: none; stroke: #1b2031; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; } .dot { fill: #1b2031; stroke: none; } .mouth { fill: #1b2031; } .asleep .line path:nth-child(2) { stroke: var(--soft); }
  .sulking .fur, .asleep .fur { opacity: 0.72; } .mood { font-size: 20px; font-weight: 600; letter-spacing: -0.015em; line-height: 1.25; } ul { list-style: none; margin: 0; padding: 0; } li { display: flex; gap: 8px; }
  @media (prefers-reduced-motion: no-preference) { .delighted .fur, .delighted .line { animation: hop 1.6s ease-in-out 3; } @keyframes hop { 50% { translate: 0 -4px; } } }
</style>
