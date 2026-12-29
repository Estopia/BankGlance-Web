<script>
  // How one payment was read, and what it does and doesn't count towards. Each answer can be put right from here.
  import { BGWhy } from './bg.js';
  import { data, go, called, catName, visit } from './store.svelte.js';
  import { niceDate, plural } from './format.js';
  let { t } = $props();
  const w = $derived(BGWhy.why(data.input, data.S, t.id)), name = $derived(called(t.desc)), nameOf = (id) => data.accounts.find((a) => a.id === id)?.name;
  const moved = $derived.by(() => {
    const m = w?.move; if (!m) return null; const other = nameOf(m.other), way = t.amount < 0 ? 'to' : 'from';
    return { pair: `the same amount shows up in ${other || 'another account'} around the same day`, named: `it names ${other || 'one of your accounts'}`, savings: 'its name says savings', usual: `payments ${way} this name are usually your own money`, you: 'you marked it as one' }[m.why] || 'it matches one of your accounts';
  });
  const by = $derived(!w ? '' : w.by === 'you' ? 'You picked it.' : w.by === 'rule' ? `Your rule for "${w.rule.text}" picked it.` : 'Guessed from its name.');
  const TITLE = { in: 'Counts as money in', out: 'Counts as spending', income: 'Counts as income', bill: 'On your list of bills', regular: 'On your list of subscriptions' };
  const why = (a) => ({
    counts: t.amount < 0 ? 'It left an everyday account, and nothing says otherwise.' : 'It came from outside your own accounts.', gone: 'Its account has been removed.', skip: 'One of your rules says never to count it.',
    move: `It's a move between your own accounts: ${moved}.`, kind: 'Only everyday accounts count here. In savings, just interest and prizes do.',
    income: `It's part of ${called(a.name || t.desc)} on Income.`, stopped: `It's part of ${called(a.name || t.desc)} on Income, but nothing has come for a while, so that isn't in your totals.`,
    interest: "It's interest, which has its own page.", refund: "Its name says it's a refund or reward, not pay.", refused: "You said this name isn't income, or removed it.", asked: 'Income is waiting for you to say yes to it.',
    category: `It's under ${catName(w.cat)}, so it wasn't suggested. Saying yes counts all of their payments, and refunds still won't.`, few: `Only ${plural(a.times, 'payment')} from this name so far, and it takes a few to see a pattern.`, pattern: "Their payments don't follow a pattern, so it wasn't suggested.",
    listed: 'It matches one on Plan, so it was taken off before it left.', unlisted: "No bill, saver or standing order matches it, so it wasn't expected.",
    regular: 'It goes out every month at about the same price.', hidden: 'You took this name off the list.', cancelled: 'You marked it as cancelled.', noPattern: "It doesn't go out every month at about the same price.",
  })[a.why];
  const fixes = {
    notMove: { name: "It isn't a transfer", run: () => go('setTransfer', { id: t.id, on: false }, 'It counts now') }, rule: { name: 'See your rules', run: () => (location.hash = 'categories') },
    accept: { name: 'Count it as income', run: (a) => go('acceptIncome', a.accept, `${name} is on your income now`) }, plan: { name: 'See your plan', run: () => (location.hash = 'plan') },
    unhide: { name: 'Put it back', run: (a) => go('setRegular', { key: a.key, hide: false }, 'Back on the list') },
  };
</script>

{#if w}<dl class="why">
  <div><dt>Read from</dt><dd>{w.acc ? `${w.acc.name}${w.acc.bank ? `, ${w.acc.bank}` : ''}` : 'An account you removed'}<span class="sub">{t.desc}</span></dd></div>
  <div><dt>Category</dt><dd>{w.move ? 'Transfer' : w.skip ? 'Not counted' : catName(w.cat)}<span class="sub">{w.move ? `Because ${moved}.` : by}{#if w.by === 'rule'} <a href="#categories">See your rules</a>{/if}</span></dd></div>
  {#each w.answers as a (a.q)}<div><dt>{TITLE[a.q]}</dt><dd><strong class={a.yes ? 'good' : 'no'}>{a.yes ? 'Yes' : 'No'}</strong><span class="sub">{why(a)}</span>{#if a.fix && fixes[a.fix]}<button type="button" onclick={() => fixes[a.fix].run(a)}>{fixes[a.fix].name}</button>{/if}</dd></div>{/each}
</dl>
{#if data.S.off?.income !== true && t.amount > 0 && w.answers.some((a) => a.why === 'asked')}<p class="small muted">You can also answer it <button type="button" class="link small" onclick={() => visit('income')}>on Income</button>.</p>{/if}{/if}

<style>
  .why { margin: 0; display: grid; gap: 14px 26px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); } dt { font-size: 13px; color: var(--soft); } dd { margin: 2px 0 0; font-weight: 550; overflow-wrap: anywhere; } strong { font-weight: 600; } .no { color: var(--soft); } dd button { margin-top: 8px; padding: 5px 11px; font-size: 13px; } a { color: inherit; }
</style>
