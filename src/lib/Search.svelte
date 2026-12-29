<script>
  // Finds anything by name: screens, accounts, shops, who pays you, people, tags, categories and payments.
  import { onMount } from 'svelte';
  import { BG, BGAsk, BGFun } from './bg.js';
  import { data, called, payee, catName, visit } from './store.svelte.js';
  import { fmt, niceDate, proper, plural } from './format.js';
  import Icon from './Icon.svelte';
  import { tell } from './tell.js';
  import { BASICS, GUIDE } from '../guide.js';
  import { nameOf } from './tour.svelte.js';
  import { pagesOf } from '../modules.js';
  let { groups, close } = $props();
  let box = $state(), words = $state(''), at = $state(0);
  const on = $derived(new Set(groups.flatMap((g) => g.modules).map((m) => m.id))), byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a])));
  const things = $derived([
    { name: 'Screens', most: 6, list: groups.flatMap((g) => g.modules).flatMap(pagesOf).map((m) => ({ text: m.name, note: m.about, go: [m.id] })) },
    { name: 'Accounts', most: 5, list: data.accounts.map((a) => ({ text: a.name, note: a.bank || 'Added by hand', side: a.balance == null ? '' : fmt(a.balance), go: ['transactions', { acc: a.id }] })) },
    { name: 'Shops', most: 5, need: 'shops', list: BGFun.shops(data.input).map((s) => ({ icon: { desc: s.desc }, text: called(s.desc), also: s.desc, note: `${catName(s.cat)}, ${plural(s.times, 'payment')}`, side: fmt(s.total), go: ['shops', { key: s.key }] })) },
    { name: 'Who pays you', most: 5, need: on.has('people') ? 'people' : 'transactions', list: BGFun.payers(data.input).filter((p) => !p.maybe).map((p) => ({ icon: { desc: p.paid[0].desc, plus: true }, text: called(p.paid[0].desc), also: `${p.name} ${p.descs.join(' ')}`, note: `${plural(p.paid.length, 'payment')}, last one ${niceDate(p.paid[0].date, true)}`, side: fmt(p.total), go: on.has('people') ? ['people', { key: p.key }] : ['transactions', { search: p.name }] })) },
    { name: 'People', most: 5, need: 'people', list: BGFun.people(data.input).filter((p) => p.maybe).map((p) => ({ text: proper(p.name), also: p.descs.join(' '), note: `Given ${fmt(p.given)}, got ${fmt(p.got)}`, go: ['people', { key: p.key }] })) },
    { name: 'Tags', most: 5, need: 'tags', list: (data.S.tags || []).map((t) => ({ text: t.name, note: 'Tag', go: ['tags', { key: t.id }] })) },
    { name: 'Categories', most: 5, list: data.cats.filter((c) => !c.hidden).map((c) => ({ icon: { cat: c.id }, text: c.name, note: 'See its payments', go: ['transactions', { cat: c.id }] })) },
    { name: 'Help', most: 4, list: [...BASICS.map((b) => ({ text: b.name, also: 'help', deep: (b.text || b.steps || b.keys).flat(2).join(' '), note: 'Help', go: ['help', { topic: b.id }] })), ...groups.flatMap((g) => g.modules).flatMap(pagesOf).flatMap((m) => (GUIDE[m.id]?.tour || []).map((s) => ({ text: nameOf(s), also: `${m.name} help`, deep: s.text, note: `Help for ${m.name}. ${s.text}`, go: ['help', { topic: m.id }] })))] },
    { name: 'Payments', most: 8, need: 'transactions', list: [...data.S.tx].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).map((t) => ({ icon: { t }, text: payee(t), also: `${t.desc} ${BG.fmt(Math.abs(t.amount))} ${niceDate(t.date, true)} ${data.S.notes?.[t.id] || ''}`, note: `${niceDate(t.date, true)}, ${byId[t.acc]?.name}${data.S.notes?.[t.id] ? `. ${data.S.notes[t.id]}` : ''}`, side: fmt(t.amount, { plus: true }), go: ['transactions', { search: t.desc }] })) },
  ].filter((g) => on.has(g.need || 'spend') && (['Screens', 'Help'].includes(g.name) || g.list.every((x) => on.has(x.go[0])))));
  // A question gets its answer first, from the payments you have. Everything else that matches still shows below.
  const answer = $derived(words.trim() ? BGAsk.ask(words, data.input, { cats: data.cats, names: data.S.names, safe: data.accounts.some((a) => a.kind === 'everyday') ? data.safe : null, due: data.safe.due.map((b) => ({ name: b.name, amount: b.amount, on: b.due })) }) : null);
  const TRY = ['How much did I spend last month?', 'Where did I spend the most this month?', 'How much on groceries in the last 3 months?', 'When is payday?'];
  const found = $derived.by(() => {
    const q = words.toLowerCase().split(/\s+/).filter(Boolean); let n = 0;
    if (!q.length) return [{ name: 'Ask something', list: TRY.map((text) => ({ text, ask: text })) }, ...things.slice(0, 1)].map((g) => ({ ...g, list: g.list.map((x) => ({ ...x, n: n++ })) }));
    // Names that start with what's typed come first.
    const rank = (x) => (x.text.toLowerCase().startsWith(q[0]) ? 0 : 1);
    // Something called exactly that comes first of all. Screens that only mention it in their description go below things that are called it.
    const exact = (g) => g.list.some((x) => x.text.toLowerCase() === q.join(' ')), late = (g) => (exact(g) ? -1 : 0) + +(g.name === 'Screens' && !g.list.some((x) => q.every((w) => x.text.toLowerCase().includes(w))));
    const first = answer ? [{ name: 'Answer', list: [{ text: tell(answer.say), answer, note: answer.note ? tell(answer.note) : answer.go && on.has(answer.go[0]) ? 'Press Enter to see more' : '', go: answer.go && on.has(answer.go[0]) ? answer.go : null, n: n++ }] }] : [];
    // What help says inside is only looked through when nothing goes by that name.
    const look = (deep) => things.map((g) => ({ ...g, list: g.list.filter((x) => { const s = `${x.text} ${x.also || ''} ${g.name === 'Screens' ? x.note : ''} ${deep ? x.deep || '' : ''}`.toLowerCase(); return q.every((w) => s.includes(w)); }).sort((a, b) => rank(a) - rank(b)).slice(0, g.most) })).filter((g) => g.list.length).sort((a, b) => late(a) - late(b));
    let hits = look(false); if (!hits.length && !answer) hits = look(true);
    return [...first, ...hits.map((g) => ({ ...g, list: g.list.map((x) => ({ ...x, n: n++ })) }))];
  });
  const flat = $derived(found.flatMap((g) => g.list)), pick = $derived(Math.min(at, flat.length - 1));
  function open(x) { if (x.ask) { words = x.ask; at = 0; return; } if (!x.go) return; close(); visit(...x.go); }
  function key(e) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && flat.length) { e.preventDefault(); at = (pick + step + flat.length) % flat.length; box.querySelector(`#found-${at}`)?.scrollIntoView({ block: 'nearest' }); }
    // Otherwise the first press would only empty the box.
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Enter' && flat[pick]) { e.preventDefault(); open(flat[pick]); }
  }
  onMount(() => box.showModal());
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={box} aria-label="Search" onclose={close} onclick={(e) => e.target === box && close()}>
  <div class="in">
    <!-- svelte-ignore a11y_autofocus -->
    <input type="search" autofocus role="combobox" aria-expanded="true" aria-controls="found" aria-activedescendant={flat.length ? `found-${pick}` : null} aria-label="Search everything" placeholder="Search, or ask how much at Greggs in October" autocomplete="off" bind:value={words} oninput={() => (at = 0)} onkeydown={key} />
    <div class="found" id="found" role="listbox" aria-label="Results">
      {#each found as g (g.name)}<div role="group" aria-label={g.name}><p>{g.name}</p>{#each g.list as x (x.n)}<button id="found-{x.n}" role="option" aria-selected={x.n === pick} tabindex="-1" onpointermove={() => (at = x.n)} onclick={() => open(x)}>{#if x.icon}<Icon {...x.icon} />{/if}<span class={['grow', x.answer && 'answer']}>{x.text}<span class="sub">{x.note}</span></span>{#if x.side}<span class="num">{x.side}</span>{/if}</button>{#if x.answer?.list.length > 1}<ul>{#each x.answer.list as y (y.id)}<li><span class="grow">{called(y.desc)}</span><span class="muted">{y.date ? niceDate(y.date) : plural(y.times, 'payment')}</span><span class="num">{fmt(Math.abs(y.amount))}</span></li>{/each}</ul>{/if}{/each}</div>
      {:else}<p class="none">Nothing matches "{words}".</p>{/each}
    </div>
  </div>
</dialog>

<style>
  dialog { zoom: var(--zoom); width: min(640px, calc(100vw - 32px)); margin: 9vh auto 0; padding: 0; border: 1px solid var(--line); border-radius: calc(var(--round) * 16px); background: var(--card); color: var(--ink); overflow: hidden; } dialog::backdrop { background: #060b17a6; }
  .in { display: flex; flex-direction: column; max-height: calc(76vh / var(--zoom)); } input { border: 0; border-bottom: 1px solid var(--line); border-radius: 0; background: none; padding: 17px 20px; font-size: 18px; outline: none; }
  .found { overflow-y: auto; padding: 8px; } .found p { margin: 10px 12px 4px; font-size: 13px; color: var(--soft); } .found .none { margin: 18px 12px; font-size: 15px; }
  .answer { font-size: 18px; font-weight: 600; letter-spacing: -0.01em; line-height: 1.35; } .answer .sub { letter-spacing: 0; margin-top: 3px; } ul { list-style: none; margin: 2px 12px 8px; padding: 0; font-size: 14px; } li { display: flex; gap: 14px; padding: 5px 0; border-top: 1px solid var(--line); }
  button { display: flex; width: 100%; align-items: center; gap: 14px; border: 0; background: none; text-align: left; padding: 8px 12px; font-weight: 500; } button:hover { background: none; } button[aria-selected='true'] { background: var(--press); }
</style>
