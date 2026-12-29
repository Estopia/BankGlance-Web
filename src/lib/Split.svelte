<script>
  // Who owes you for a payment. Shares start out equal, counting you, until you type your own.
  import { BGFun } from './bg.js';
  import { data, go, say, called } from './store.svelte.js';
  import { fmt, pence, pounds, proper } from './format.js';
  import { match as known } from './people.js';
  let { t, people, shares, close } = $props();
  const total = $derived(-t.amount), left = $derived(total - shares.reduce((n, s) => n + s.amount, 0)), own = $derived(BGFun.personKey(data.input, t.desc));
  let rows = $state([{ who: '', typed: null }]);
  const equal = $derived(Math.min(left, Math.floor(total / (shares.length + rows.length + 1))));
  const worth = (r) => (r.typed == null ? equal : pence(r.typed));
  // It says who it took a first name to be.
  const match = (who) => known(data.input, people, who);
  const yours = $derived(left - rows.reduce((n, r) => n + (worth(r) || 0), 0));
  async function save(e) {
    e.preventDefault();
    const list = rows.filter((r) => r.who.trim()).map((r) => ({ p: match(r.who), who: r.who.trim(), amount: worth(r) }));
    if (!list.length) return say('Type who owes you.');
    if (list.some((r) => !(r.amount > 0))) return say('Add how much each person owes.');
    const keys = list.map((r) => r.p?.key || BGFun.personKey(data.input, r.who));
    if (new Set(keys).size < keys.length) return say('The same person is there twice.');
    if (list.reduce((n, r) => n + r.amount, 0) > left) return say(`That comes to more than ${fmt(left)}.`);
    for (const [i, r] of list.entries()) {
      // A payment straight to that person is marked itself, the same as on the People screen.
      const ok = keys[i] === own ? await go('markDebt', { tx: t.id, type: r.amount === total ? 'loan' : 'split', ...(r.amount !== total && { amount: r.amount }) }) : await go('addDebt', { who: r.p?.descs[0] || r.who, type: 'share', tx: t.id, amount: r.amount });
      if (!ok) return;
    }
    say(list.length === 1 ? `${proper(list[0].p?.name || list[0].who)} owes you ${fmt(list[0].amount)} for this` : `${list.length} people owe you for this`);
    close();
  }
</script>

<form class="split-form" onsubmit={save} novalidate>
  <p>Who owes you for {called(t.desc)}, {fmt(total)}?</p>
  {#each shares as s (s.id)}<div class="who"><span class="grow">{s.name}</span><span class="num">{fmt(s.amount)}</span><button type="button" class="link small" aria-label="Remove {s.name}'s share" onclick={() => (s.mark ? go('markDebt', { tx: t.id, type: null }, 'Removed') : go('removeDebt', { id: s.id }, 'Removed'))}>Remove</button></div>{/each}
  {#if left > 0}
    {#each rows as r, i (r)}{const p = $derived(match(r.who))}<div class="who">
      <!-- svelte-ignore a11y_autofocus -->
      <label class="grow">Name<input name="split-who" list="people-known" maxlength="60" autocomplete="off" autofocus={i === 0} placeholder="Paul" bind:value={r.who} />{#if p && proper(p.name).toLowerCase() !== r.who.trim().toLowerCase()}<span class="sub">That's {proper(p.name)}</span>{/if}</label>
      <label>Owes you<input name="split-share" inputmode="decimal" value={r.typed ?? pounds(equal)} oninput={(e) => (r.typed = e.target.value)} /></label>
      {#if rows.length > 1}<button type="button" class="link small" onclick={() => rows.splice(i, 1)}>Remove</button>{:else}<button type="button" class="link small" onclick={() => (r.typed = pounds(left))}>All of it</button>{/if}
    </div>{/each}
    <p class="small muted">{yours < 0 ? `That's ${fmt(-yours)} more than the payment.` : `Your share is ${fmt(yours)}.`}</p>
    <div class="do"><button class="primary">Save</button><button type="button" onclick={() => rows.push({ who: '', typed: null })}>Add another person</button></div>{/if}
</form>

<style>
  .split-form { display: grid; gap: 10px; align-items: stretch; max-width: 460px; padding: 6px 0 10px; } p { margin: 0; } .who { display: flex; gap: 10px; align-items: start; } .who input { width: 100%; } .who label:not(.grow) { width: 110px; } .who button { margin-top: 28px; white-space: nowrap; } .who > span ~ button { margin-top: 0; } .do { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
</style>
