<script>
  import { BGStory } from './bg.js';
  import { data, go, say } from './store.svelte.js';
  import { values } from './format.js';
  import { MONTHS, TODAY, birthdayOf } from './seasons.js';
  const S = $derived(data.S), s = $derived(BGStory.season(undefined, S.birthday)), born = $derived(S.birthday ? { m: +S.birthday.slice(0, 2), d: +S.birthday.slice(3) } : null);
  async function save(e) { e.preventDefault(); const f = values(e.target), day = +f.day || 0, month = +f.month || 0; if (!day !== !month) return say('Pick a day and a month.'); await go('setBirthday', { day, month }, day ? 'Saved' : 'Removed'); }
</script>

<section class="card" id="seasons"><h2>Seasons</h2>
  <label class="check"><input type="checkbox" checked={!S.seasonsOff} onchange={(e) => go('setSeasons', { on: e.target.checked }, 'Saved')} /><span>Change the town and pet with the time of year<span class="sub">{S.seasonsOff ? 'Off.' : `Now: ${TODAY[s.day || s.id]}.`} Anything you've dressed your pet in stays on.</span></span></label>
  {#key S.birthday}<form onsubmit={save} novalidate><label>Your birthday<select name="day"><option value="">Day</option>{#each { length: 31 } as _, i}<option value={i + 1} selected={born?.d === i + 1}>{i + 1}</option>{/each}</select></label><label>Month<select name="month"><option value="">Month</option>{#each MONTHS as m, i (m)}<option value={i + 1} selected={born?.m === i + 1}>{m}</option>{/each}</select></label><button>Save</button></form>{/key}
  <p class="small muted foot">{born ? `Bunting goes up on ${birthdayOf(S.birthday)}.` : 'Optional.'} Only the day and month are saved.</p>
</section>

<style> form { margin-top: 14px; } .foot { margin: 12px 0 0; } </style>
