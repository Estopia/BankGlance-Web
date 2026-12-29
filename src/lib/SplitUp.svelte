<script>
  // Says what parts of one payment were for. Whatever is left stays in the payment's own category.
  import { BG } from './bg.js';
  import { data, go, say, called, catName } from './store.svelte.js';
  import { fmt, pence, pounds } from './format.js';
  let { t, close } = $props();
  const had = () => data.S.split?.[t.id] || [];
  let rows = $state(had().length ? had().map((p) => ({ cat: p.cat, typed: pounds(p.amount) })) : [{ cat: '', typed: '' }]);
  const cats = $derived(data.cats.filter((c) => !['Income', 'Interest'].includes(c.id) && (!c.hidden || rows.some((r) => r.cat === c.id))));
  const total = $derived(-t.amount), left = $derived(total - rows.reduce((n, r) => n + (pence(r.typed) || 0), 0)), own = $derived(catName(BG.categorise(t, data.S.learned)));
  async function save(e) {
    e.preventDefault();
    const parts = rows.filter((r) => r.typed.trim() || r.cat).map((r) => ({ cat: r.cat, amount: pence(r.typed) }));
    if (!parts.length) return say('Say how much was for something else.');
    if (parts.some((p) => !p.cat || !(p.amount > 0))) return say('Give each part a category and an amount.');
    if (left < 0) return say(`That comes to more than ${fmt(total)}.`);
    if (await go('splitTx', { id: t.id, parts }, 'Split up')) close();
  }
</script>

<form class="up" onsubmit={save} novalidate>
  <p>What was part of {called(t.desc)}, {fmt(total)}, for?</p>
  {#each rows as r, i (r)}<div class="part"><label class="grow">Category<select name="part-cat" bind:value={r.cat}><option value="" disabled>Pick one</option>{#each cats as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select></label><label>Amount<input name="part-amount" inputmode="decimal" autocomplete="off" placeholder="0.00" bind:value={r.typed} /></label>{#if rows.length > 1}<button type="button" class="link small" onclick={() => rows.splice(i, 1)}>Remove</button>{/if}</div>{/each}
  <p class="small muted" aria-live="polite">{left < 0 ? `That's ${fmt(-left)} more than the payment.` : `${fmt(left)} stays in ${own}.`}</p>
  <div class="do"><button class="primary">Save</button><button type="button" onclick={() => rows.push({ cat: '', typed: '' })}>Add another part</button>{#if had().length}<button type="button" class="link small" onclick={async () => { if (await go('splitTx', { id: t.id, parts: [] }, 'Back to one piece')) close(); }}>Put it back together</button>{/if}</div>
</form>

<style> .up { display: grid; gap: 10px; align-items: stretch; max-width: 460px; } p { margin: 0; } .part { display: flex; gap: 10px; align-items: end; } .part select, .part input { width: 100%; } .part label:not(.grow) { width: 110px; } .do { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; } </style>
