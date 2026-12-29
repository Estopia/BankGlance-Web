<script>
  import { data, go } from './store.svelte.js';
  import { STYLES } from './icons.js';
  import { MODES, ACCENTS, THEMES, SPACES, SIZES, CORNERS, view, hide, paint, shades } from './look.svelte.js';
  // The setup guide passes its own copy and what to do with a change.
  let { look: given = null, set = (ch) => go('setLook', ch) } = $props();
  const look = $derived({ mode: 'auto', accent: 'yellow', icons: 'emoji', theme: 'none', space: 'normal', size: 'normal', round: 'normal', ...(given || data.S.look) }), name = (a) => a[0].toUpperCase() + a.slice(1);
  // Following the picker, the page changes as you drag, and it's only saved when you let go.
  let own = $state(null);
  const colour = $derived(own || look.own || '#5b8def'), made = $derived(shades(colour)), moved = $derived([made.mark !== colour && 'lighter on dark backgrounds', made.deep !== colour && 'darker on light ones'].filter(Boolean));
  const plain = $derived(['theme', 'space', 'size', 'round'].every((k) => look[k] === 'none' || look[k] === 'normal') && look.accent === 'yellow');
</script>

{#snippet picks(title, key, options)}<fieldset class="modes"><legend>{title}</legend>{#each Object.entries(options) as [id, label] (id)}<button type="button" aria-pressed={look[key] === id} onclick={() => set({ [key]: id })}>{label}</button>{/each}</fieldset>{/snippet}

{@render picks('Background', 'mode', MODES)}
<fieldset class="modes themes"><legend>Theme</legend>{#each Object.entries(THEMES) as [id, t] (id)}<button type="button" data-theme={id} data-accent={t.accent} aria-pressed={look.theme === id} onclick={() => set({ theme: id, accent: t.accent })}><i></i>{t.name}</button>{/each}{#if look.mode === 'black' && look.theme !== 'none'}<span class="sub">Extra black keeps its own backgrounds, so only the colour changes.</span>{/if}</fieldset>
<fieldset class="accents"><legend>Colour for buttons and the menu</legend>{#each ACCENTS as a (a)}<button type="button" data-accent={a} aria-pressed={look.accent === a} aria-label={name(a)} title={name(a)} onclick={() => set({ accent: a })}><i></i></button>{/each}
  <label class="own"><input type="color" aria-label="Your own colour" value={colour} oninput={(e) => { own = e.target.value; paint({ ...look, accent: 'own', own }); }} onchange={async (e) => { await set({ accent: 'own', own: e.target.value }); own = null; }} /><span>Your own</span></label>
  {#if look.accent === 'own' || own}<span class="sub">{moved.length ? `Made ${moved.join(' and ')}, so words on it can be read.` : 'Words can be read on it as it is.'}</span>{/if}</fieldset>
{@render picks('Spacing', 'space', SPACES)}
{@render picks('Size of everything', 'size', SIZES)}
{@render picks('Corners', 'round', CORNERS)}
<fieldset class="modes" id="icons"><legend>Icons beside categories, shops and payments</legend>{#each Object.entries(STYLES) as [id, label] (id)}<button type="button" aria-pressed={look.icons === id} onclick={() => set({ icons: id })}>{label}</button>{/each}{#if !given && ['emoji', 'tiles'].includes(look.icons)}<span class="sub">Change one on <a href="#categories">Categories</a>, or on a shop's page.</span>{/if}</fieldset>
{#if !given}{#if !plain}<p><button type="button" class="link" onclick={() => go('setLook', { theme: 'none', space: 'normal', size: 'normal', round: 'normal', accent: 'yellow' }, 'Back to how it started')}>Put the look back to normal</button></p>{/if}<label class="check"><input type="checkbox" checked={view.hidden} onchange={(e) => hide(e.target.checked)} /><span>Hide every amount<span class="sub">Or press H on any screen. Hides them in the extension's popup too.</span></span></label><label class="check"><input type="checkbox" checked={!data.S.peekOff} onchange={(e) => go('setPeek', { on: e.target.checked }, 'Saved')} /><span>Quick looks<span class="sub">Rest on a shop, person or category to see what you usually do there.</span></span></label>{/if}

<style>
  .sub { flex-basis: 100%; } a { color: inherit; } fieldset { margin-bottom: 18px; gap: 8px; } .modes button { padding: 7px 13px; } .modes [aria-pressed='true'] { background: var(--button); color: var(--on-button); border-color: transparent; }
  .themes button { display: flex; align-items: center; gap: 8px; } .themes i { width: 16px; height: 16px; border-radius: 50%; background: linear-gradient(135deg, var(--tint, #14213d) 50%, var(--mark) 50%); box-shadow: 0 0 0 1px #ffffff80; }
  .accents { align-items: center; } .accents button { padding: 4px; border-radius: 50%; line-height: 0; background: none; border-color: transparent; } .accents i { display: block; width: 26px; height: 26px; border-radius: 50%; background: var(--mark); } .accents [aria-pressed='true'] { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
  .own { display: flex; align-items: center; gap: 8px; } .own input { width: 36px; height: 36px; padding: 3px; cursor: pointer; }
</style>
