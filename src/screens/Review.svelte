<script>
  import { data, go } from '../lib/store.svelte.js';
  import { fmt, niceDate, plural, KINDS } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  let { p } = $props();
  // Starting values only: later reads of the page shouldn't undo what's being typed.
  // svelte-ignore state_referenced_locally
  let name = $state(p.name), kind = $state(p.kind), target = $state(''), flip = $state(false);
</script>

<section class="card">
  <h2 class="head"><Badge bank={p.bank} /> Check this: {p.name}</h2>
  <p>{p.bank}{p.last4 ? `, ending ${p.last4}` : ''}. Balance {p.balance == null ? 'not found' : fmt(p.balance)}, {plural(p.rows.length, 'transaction')}. If this matches your bank, later visits will save by themselves.</p>
  {#if p.rows.length}
    <ul class="rows">{#each p.rows.slice(0, 4) as r}<li><span class="muted small">{niceDate(r.date)}</span><span class="grow">{r.desc}</span><span class="num">{fmt(flip ? -r.amount : r.amount, { plus: true })}</span></li>{/each}</ul>
  {/if}
  {#if p.guessed}<p class="small">{p.guessed} had no plus or minus on the page, so they're treated as money out. Check they look right.</p>{/if}
  <div class="controls">
    <label>Save as<select bind:value={target}><option value="">A new account</option>{#each data.accounts as a}<option value={a.id}>{a.name} ({a.bank || 'added by hand'})</option>{/each}</select></label>
    {#if !target}
      <label>Name<input bind:value={name} maxlength="60" /></label>
      <label>Type<select bind:value={kind}>{#each Object.entries(KINDS) as [v, t]}<option value={v}>{t}</option>{/each}</select></label>
    {/if}
    {#if p.rows.length}<label class="check"><input type="checkbox" bind:checked={flip} />In and out are the wrong way round</label>{/if}
  </div>
  <div class="controls">
    <button class="primary" onclick={() => go('accept', { key: p.key, accountId: target || null, name: name.trim(), kind, flip }, 'Saved')}>Looks right, save it</button>
    <button onclick={() => go('dismiss', { key: p.key })}>Not now</button>
    <button onclick={() => go('ignore', { key: p.key })}>Never save this one</button>
  </div>
</section>

<style>
  .card { background: var(--note); }
  .head { display: flex; gap: 12px; align-items: center; }
  .controls { margin-top: 16px; }
</style>
