<script>
  import { BGPlans } from '../lib/bg.js';
  import { data, go, called } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, longDate, plural, pounds, LOGIN } from '../lib/format.js';
  import Badge from '../lib/Badge.svelte';
  import Payday from '../lib/Payday.svelte';
  import Moves from '../lib/Moves.svelte';
  import Facts from '../lib/Facts.svelte';
  const EVERY = { week: 'Every week', '2weeks': 'Every 2 weeks', '4weeks': 'Every 4 weeks', month: 'Monthly', quarter: 'Every 3 months', half: 'Every 6 months', year: 'Yearly' };
  const A_YEAR = { week: 52, '2weeks': 26, '4weeks': 13, month: 12, quarter: 4, half: 2, year: 1 };

  const S = $derived(data.S), p = $derived(data.plan);
  const byId = $derived(Object.fromEntries(data.accounts.map((a) => [a.id, a])));
  const everyday = $derived(data.accounts.filter((a) => a.kind === 'everyday'));
  const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const out = $derived(sum(p.events.filter((e) => e.amount < 0 && !e.to), (e) => -e.amount)), ins = $derived(p.events.filter((e) => e.pay)), pay = $derived(sum(ins, (e) => e.amount));
  const have = $derived(sum(p.rows, (r) => r.start)), left = $derived(sum(p.rows, (r) => r.end));
  const busy = $derived(p.rows.filter((r) => r.in || r.out)), idle = $derived(p.rows.filter((r) => !r.in && !r.out));
  const guessed = $derived([...new Set(p.events.filter((e) => e.assumed && !e.pay).map((e) => called(e.name)))]);

  const name = (o) => (o.sink ? `Into ${o.sink.name}` : called(o.name));
  const orders = $derived(BGPlans.readyOrders(S.orders, data.accounts, S.tx, data.transfers).sort((a, b) => ((a.when || '9') < (b.when || '9') ? -1 : 1)));
  // Missing from the bank's list the last time that list was read, so it may have been cancelled.
  const gone = (o) => o.source === 'bank' && orders.some((x) => x.source === 'bank' && x.bank === o.bank && (x.from || null) === (o.from || null) && x.seenAt > o.seenAt);
  const guesses = $derived(BGPlans.orderGuesses(S.orders, data.accounts, S.tx, data.transfers, S.orderNo));
  const guessName = (g) => (byId[g.to] ? `Into ${byId[g.to].name}` : called(g.name));
  const listed = $derived(new Set((S.orders || []).filter((o) => o.source === 'bank').map((o) => o.bank)));
  const unread = $derived([...new Set(everyday.map((a) => a.bank))].filter((b) => LOGIN[b] && !listed.has(b)));
  const hidden = $derived(Object.keys(S.orderNo || {}).length + (S.orders || []).filter((o) => o.hide).length);
</script>

{#if !everyday.length}
  <section class="card"><h2>No everyday accounts yet</h2><p>Log in to a bank first, then your plan up to payday will show up here.</p></section>
{:else}
  <section class="hero top">
    <div><h1>Left on {niceDate(p.until)} after everything below</h1><p class={['big', left < 0 && 'bad']}>{fmt(left)}</p></div>
    <Facts items={[{ name: 'In everyday accounts', value: fmt(have) }, { name: 'Coming in, about', value: pay ? fmt(pay, { plus: true }) : 'Not counted', note: ins.length === 1 ? `${niceDate(ins[0].date)} into ${byId[ins[0].acc].name}` : ins.length ? `${ins.length} payments` : p.pay || p.income.length ? 'Nothing more expected by then' : 'No regular pay found near payday' }, { name: 'Bills and saving', value: fmt(-out) }]} />
  </section>
  <p class="muted small under">Food, fun and other day-to-day spending isn't taken off, so expect less than this. Money coming in is set on <a href="#income">Income</a>. {#if !S.settings.setUp}Payday is set to the {S.settings.payday}th. <a href="#setup">Change it</a>{/if}</p>
  <Payday />
  <div class="cols fill">
    <div class="stack">
      <Moves />
      <section class="card spread">
        <h2>Enough in each account?</h2>
        <ul class="rows">{#each busy as r (r.a.id)}<li><Badge bank={r.a.bank} /><span class="grow">{r.a.name}<span class="sub">{fmt(r.start)} now{r.in ? `, ${fmt(r.in)} coming in` : ''}{r.out ? `, ${fmt(r.out)} going out` : ''}</span></span><span class={['num', r.short && 'bad']}>{fmt(r.low)}<span class="sub">{r.low < r.start ? `lowest, ${niceDate(r.lowOn)}` : 'lowest'}</span></span></li>{/each}</ul>
        {#if idle.length}<p class="muted small">Nothing due in or out of {idle.map((r) => r.a.name).join(', ')}.</p>{/if}
        {#if p.unread.length}<p class="small bad">No balance read for {p.unread.map((a) => a.name).join(', ')}.</p>{/if}
      </section>
    </div>
    <section class="card spread">
      <h2>What happens when</h2>
      {#if p.events.length}<ul class="rows">{#each p.events as e (e.id)}<li><span class="small when">{longDate(e.date)}</span><Badge bank={byId[e.acc]?.bank} /><span class="grow">{e.to ? `${byId[e.acc].name} to ${byId[e.to].name}` : called(e.name)}<span class="sub">{e.to ? 'Standing order between your accounts' : `${e.pay ? 'Into' : 'From'} ${byId[e.acc]?.name}${e.assumed ? ', probably' : ''}`}</span></span><span class={['num', e.pay && 'good', e.to && 'muted']}>{fmt(e.to ? -e.amount : e.amount, { plus: e.pay })}</span></li>{/each}</ul>
        {#if guessed.length}<p class="muted small">Not sure which account pays {guessed.join(', ')}, so {p.main.name} is assumed.</p>{/if}
      {:else}<p class="muted">Nothing known yet. Add bills in Settings, or open your banks' standing orders pages.</p>{/if}
    </section>
    <div class="stack">
      {#if guesses.length}<section class="card">
        <h2>Are these standing orders?</h2>
        <p class="muted small">Worked out from your payments, so say yes to the ones that are. Pay-ins to regular savers are already in the plan either way.</p>
        <ul class="rows">{#each guesses as g (g.key)}<li><Badge bank={byId[g.acc]?.bank || byId[g.to]?.bank} /><span class="grow">{guessName(g)}<span class="sub">{g.every === 'week' ? 'Every week' : `Around day ${g.day} of the month`}{g.acc ? `, from ${byId[g.acc].name}` : ''}. Seen {g.times === 1 ? 'once' : `${g.times} times`}</span></span><span class="num">{fmt(g.amount)}</span><span class="pick"><button aria-label="Yes, {guessName(g)} for {pounds(g.amount)} is a standing order" onclick={() => go('acceptOrder', g, 'Added to your standing orders')}>Yes</button><button class="link small" aria-label="No, {guessName(g)} for {pounds(g.amount)} is not a standing order" onclick={() => go('refuseOrder', { key: g.key, name: guessName(g) }, "Won't ask again")}>No</button></span></li>{/each}</ul>
      </section>{/if}
      <section class="card spread">
        <h2 class="split">Standing orders {#if orders.length}<span class="num">{fmt(Math.round(sum(orders, (o) => o.amount * A_YEAR[o.every || 'month']) / 12))} a month</span>{/if}</h2>
        {#if orders.length}<ul class="rows">{#each orders as o (o.id)}<li><Badge bank={o.bank} /><span class="grow">{name(o)}<span class="sub">{EVERY[o.every] || 'Probably monthly'}{o.when ? `, next ${longDate(o.when)}` : ', next date not known'}{o.src ? `, from ${o.src.name}` : ''}</span><span class="sub">{o.source === 'bank' ? `From ${o.bank}'s list, read ${niceDate(o.seenAt)}` : 'You said yes to this one'}</span>{#if o.was}<span class="small">{o.amount > o.was ? 'Up' : 'Down'} from {fmt(o.was)}</span>{/if}{#if gone(o)}<span class="small bad">Not on the bank's list last time. If you cancelled it, remove it.</span>{:else if o.quiet}<span class="small bad">Not seen going out since {niceDate(o.last)}.</span>{/if}
            {#if !o.src}<select aria-label="Account {name(o)} is paid from" onchange={(e) => go('setOrderFrom', { id: o.id, acc: e.target.value }, 'Saved')}><option value="">Paid from…</option>{#each everyday as a}<option value={a.id}>{a.name} ({a.bank})</option>{/each}</select>{/if}</span><span class="num">{fmt(o.amount)}</span><button class="link small" aria-label="Remove {name(o)}" onclick={() => go('removeOrder', { id: o.id }, 'Removed here. This does not cancel it at your bank')}>Remove</button></li>{/each}</ul>
        {:else}<p class="muted">None yet.</p>{/if}
        {#if unread.length}<p class="small">To add {listed.size ? 'the rest' : 'them'}, log in and open the standing orders page at {#each unread as b, i (b)}{i ? (i === unread.length - 1 ? ' and ' : ', ') : ''}<a href={LOGIN[b]} target="_blank" rel="noopener noreferrer">{b.replace('The Co-operative', 'Co-op')}</a>{/each}.</p>{/if}
        {#if hidden}<p><button class="link small" onclick={() => go('unrefuseOrders', {}, 'They are back')}>Bring back {plural(hidden, 'removed or refused one')}</button></p>{/if}
      </section>
    </div>
  </div>
{/if}

<style>
  .under { margin: -10px 4px 0; } a { color: inherit; text-underline-offset: 3px; }
  .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .when { min-width: 80px; color: var(--soft); } .rows + p { margin-top: 14px; } p + .rows { margin-top: 14px; }
  .pick { display: flex; gap: 6px; align-items: center; } .grow > .small { display: block; } select { margin-top: 6px; }
  .num .sub { font-weight: 400; } .spread > .rows > li { max-height: 108px; }
  @media (max-width: 1700px) { .cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } .cols > :last-child { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 400px), 1fr)); } }
  @media (max-width: 980px) { .cols { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 560px) { .rows > li { flex-wrap: wrap; } .rows .grow { flex-basis: 50%; } .when { flex-basis: 100%; } }
</style>
