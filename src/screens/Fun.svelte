<script>
  import { BG, BGFun, BGMore, BGPast, BGPlans } from '../lib/bg.js';
  import { data, go, say, catName } from '../lib/store.svelte.js';
  import { fmt, today, niceDate, monthName, plural, pence, values } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Bar from '../lib/Bar.svelte';
  import Streak from '../lib/Streak.svelte';
  import Pet from '../lib/Pet.svelte';
  import Wardrobe from '../lib/Wardrobe.svelte';
  import Quests from '../lib/Quests.svelte';
  import Seasons from '../lib/Seasons.svelte';
  import Town from '../lib/Town.svelte';
  import Boss from '../lib/Boss.svelte';
  import Records from '../lib/Records.svelte';
  const S = $derived(data.S), o = $derived(data.input), now = today(), month = now.slice(0, 7), monthEnd = BG.addDays(BGPlans.shiftMonth(month, 1) + '-01', -1);
  const run = $derived(BGMore.streak(o)), days = $derived(run.days), boughtToday = $derived(days.find((d) => d.date === now)?.bought);
  const order = { going: 0, waiting: 1, won: 2, lost: 3 };
  const list = $derived((S.challenges || []).map((c) => BGFun.challenge(o, c, days)).sort((a, b) => order[a.state] - order[b.state] || (a.to < b.to ? 1 : -1)));
  const won = $derived(list.filter((c) => c.state === 'won').length);
  const guesses = $derived(BGFun.guessResults(o, S.guesses));
  const badges = $derived(BGFun.badges({ best: run.best, challenges: list, guesses, races: BGPast.wins(o) })), got = $derived(badges.filter((b) => b.got).length);

  // Challenges.
  const CATS = $derived(data.cats.filter((c) => !c.hidden && !['Income', 'Interest', 'Bills', 'Subscriptions'].includes(c.id)));
  let type = $state('quiet'), cat = $state('Eating out');
  const last = $derived(BGFun.spentOn(o, cat, BGPlans.shiftMonth(month, -1) + '-01', BG.addDays(month + '-01', -1)));
  const title = (c) => (c.type === 'quiet' ? `${plural(c.target, 'day')} with nothing bought` : c.type === 'less' ? `${catName(c.cat)}: no more than ${fmt(c.target)}` : `Put away ${fmt(c.target)}`);
  const how = (c) => (c.type === 'quiet' ? `${plural(c.have, 'day')} so far` : c.type === 'less' ? `${fmt(c.have)} spent, ${fmt(Math.abs(c.target - c.have))} ${c.have > c.target ? 'over' : 'left'}` : `${fmt(c.have)} of ${fmt(c.target)} so far`);
  const status = (c) => ({ won: 'Won', lost: 'Not this time', waiting: 'Over. Log in to your bank to see how it went', going: c.left === 1 ? 'Last day' : `${plural(c.left, 'day')} left` })[c.state];
  async function add(e) {
    e.preventDefault();
    const el = e.target, f = values(el), target = type === 'quiet' ? +f.days : pence(f.amount);
    if (type === 'quiet' ? !(Number.isInteger(target) && target > 0) : !(target > 0)) return say(type === 'quiet' ? 'Say how many days.' : 'Add an amount.');
    if (!f.to || f.to < now) return say('Pick an end date from today on.');
    if (type === 'quiet' && target > BG.daysBetween(f.from, f.to) + 1) return say("There aren't that many days before it ends.");
    await go('addChallenge', { type, target, from: f.from, to: f.to, ...(type === 'less' && { cat }) }, 'Challenge on');
  }

  const average = $derived(guesses.length ? Math.round(guesses.reduce((n, g) => n + g.score, 0) / guesses.length) : null);

  // Premium Bonds. Compared with your own best savings rate until you type another.
  const bonds = $derived(data.accounts.some((a) => a.kind === 'bonds' && a.balance > 0));
  const best = $derived(Math.max(0, ...data.accounts.filter((a) => a.kind === 'savings').map((a) => BGPlans.rateOf(a, S.tx).rate || 0)) || null), rate = $derived(S.bonds?.rate ?? best);
  const luck = $derived(BGFun.bondsLuck({ accounts: data.accounts, tx: S.tx }, { since: S.bonds?.since, prizes: S.prizes, rate }));
  const verdict = $derived(!luck.draws ? null : !luck.won.length ? (luck.none > 0.5 ? 'Nothing yet, like most people' : 'Unlucky so far') : luck.got > luck.expected ? 'Luckier than average' : 'Below average so far');
  const chance = (p) => (p > 0.99 ? 'over 99%' : p < 0.01 ? 'under 1%' : `about ${Math.round(p * 100)}%`);
  async function prize(e) {
    e.preventDefault();
    const el = e.target, f = values(el), amount = pence(f.amount);
    if (!(amount > 0) || !f.date) return say('Add the amount and the date.');
    if (await go('addPrize', { date: f.date, amount }, 'Added')) el.reset();
  }
</script>

{#if !days.length}
  <section class="card"><h2>Nothing to play with yet</h2><p>Open your everyday account in your bank so its payments get read, and the games start here.</p></section>
{:else}
  <section class="hero top">
    <div><h1>{run.now ? 'With nothing bought, you are on' : 'Nothing-bought run'}</h1><p class="big">{plural(run.now?.days || 0, 'day')}</p><p class="small muted">{boughtToday ? 'You bought something today, so it starts again tomorrow.' : run.behind.length ? "Your payments haven't all been read yet, so this may be behind." : 'Buy nothing today and it goes up tomorrow. Bills never count.'}</p></div>
    <Facts items={[{ name: 'Longest run', value: plural(run.best?.days || 0, 'day'), note: run.best && `${niceDate(run.best.from)} to ${niceDate(run.best.to, true)}` }, { name: 'Challenges won', value: String(won), note: `${list.filter((c) => c.state === 'going').length} going now` }, { name: 'Guessing score', value: average == null ? 'None yet' : `${average} of 100`, note: guesses.length ? `Over ${guesses.length} ${guesses.length === 1 ? 'guess' : 'guesses'}` : 'Have a go on Games' }, { name: 'Badges', value: `${got} of ${badges.length}` }]} />
  </section>
  <div class="arena"><Town /><Boss full /></div>
  <div class="games">
    <div class="stack"><Quests /><section class="card"><h2>Challenges</h2>
      {#if list.length}<ul class="rows list">{#each list as c (c.id)}<li><span class="grow"><span class="split"><strong>{title(c)}</strong><span class={['small', c.state === 'won' ? 'good' : c.state === 'lost' ? 'bad' : 'muted']}>{status(c)}</span></span><Bar part={c.part} over={c.state === 'lost' && c.type === 'less'} label={how(c)} /><span class="split small"><span class="muted">{how(c)}, {niceDate(c.from)} to {niceDate(c.to)}</span><button class="link small" aria-label="Remove {title(c)}" onclick={() => go('removeChallenge', { id: c.id }, 'Removed')}>Remove</button></span></span></li>{/each}</ul>{:else}<p class="muted">None yet. Start one below, and it keeps score from your real payments.</p>{/if}
      <form class="new" onsubmit={add} novalidate>
        <label>Challenge<select bind:value={type}><option value="quiet">Days with nothing bought</option><option value="less">Spend less on something</option><option value="save">Put money away</option></select></label>
        {#if type === 'quiet'}<label>How many days<input name="days" type="number" min="1" value="10" /></label>{:else}
          {#if type === 'less'}<label>On<select bind:value={cat}>{#each CATS as c}<option value={c.id}>{c.name}</option>{/each}</select></label>{/if}
          <label>{type === 'less' ? 'No more than' : 'How much'}<input name="amount" inputmode="decimal" placeholder="50" /></label>{/if}
        <label>From<input name="from" type="date" value={type === 'less' ? month + '-01' : now} max={now} /></label><label>Until<input name="to" type="date" min={now} value={monthEnd} /></label>
        <button class="primary">Start it</button>
      </form>
      {#if type === 'less'}<p class="muted small gap">{last ? `You spent ${fmt(last)} on this in ${monthName(BGPlans.shiftMonth(month, -1))}.` : 'Nothing read for this last month.'}</p>{:else if type === 'save'}<p class="muted small gap">Counts money moved from your everyday accounts into savings, less anything you take back out.</p>{/if}
    </section><section class="card bonds"><h2>Premium Bonds luck</h2>
      {#if !bonds}<p class="muted">Add your Premium Bonds in Settings to see how lucky you've been.</p>{:else}
        {#if verdict}<p class="score">{verdict}</p>
          <dl><div><dt>You've won</dt><dd>{fmt(luck.got)}</dd></div><div><dt>Average for you</dt><dd>{fmt(luck.expected)}</dd></div>{#if luck.savings != null}<div><dt>Savings at {rate}%</dt><dd>{fmt(luck.savings)}</dd></div>{/if}</dl>
          <p class="small muted gap">{plural(luck.draws, 'draw')} since {monthName(luck.first)}, as if you'd held {fmt(luck.held, { dp: 0 })} the whole time. The chance of winning nothing at all in that time was {chance(luck.none)}. A few huge prizes pull the average up, so most people get less than it.{luck.cut ? ' Draws before September 2023 are left out.' : ''}</p>
        {:else}<p>{S.bonds?.since ? 'Your bonds have not been in a draw yet. They need holding for a whole month first.' : 'When did you get them? Your prizes get compared with the average from then on.'}</p>{/if}
        <form class="gap" onsubmit={(e) => e.preventDefault()}><label>Held since<input type="date" max={now} value={S.bonds?.since || ''} onchange={(e) => go('setBonds', { since: e.target.value }, 'Saved')} /></label><label>Compare with savings at %<input inputmode="decimal" style="width:110px" value={rate ?? ''} onchange={(e) => go('setBonds', { rate: parseFloat(e.target.value) || 0 }, 'Saved')} /></label></form>
        <h3>Your prizes</h3>
        {#if luck.won?.length}<ul class="rows">{#each luck.won as p (p.id)}<li><span class="grow">{niceDate(p.date, true)}{#if p.read}<span class="sub">Read from your bank</span>{/if}</span><span class="num good">{fmt(p.amount)}</span>{#if !p.read}<button class="link small" aria-label="Remove the {fmt(p.amount)} prize" onclick={() => go('removePrize', { id: p.id }, 'Removed')}>Remove</button>{/if}</li>{/each}</ul>{/if}
        <form class="gap" onsubmit={prize} novalidate><label>Prize<input name="amount" inputmode="decimal" placeholder="25" style="width:100px" /></label><label>Date<input name="date" type="date" max={now} /></label><button>Add</button></form>
        <p class="small muted gap">Prizes paid into your bank are found by themselves when it calls them a prize. Add any others, such as ones put back into bonds. Goes by <a href="https://www.nsandi.com/historical-interest-rates" target="_blank" rel="noopener noreferrer">NS&I's published rates</a>, now 4.35%, checked on 27 December 2026.</p>{/if}
    </section></div>
    <div class="stack"><Pet full /><Wardrobe /><Seasons /></div>
    <div class="stack last"><div class="stack"><Records {days} /></div><div class="stack"><section class="card"><h2>Badges</h2><ul class="badges">{#each badges as b (b.name)}<li class={{ got: b.got }}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14M8.2 13.9 7 23l5-3 5 3-1.2-9.1" /></svg><span>{b.name}<span class="sub">{b.got ? 'Got it' : b.how}</span></span></li>{/each}</ul></section><Streak brief /></div></div>
  </div>
{/if}

<style>
  .arena { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); align-items: start; } @media (max-width: 1100px) { .arena { grid-template-columns: minmax(0, 1fr); } }
  .games { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .hero.top > div { max-width: 420px; }
  .gap { margin-top: 14px; } .list { margin-bottom: 20px; } .list .grow { display: grid; gap: 8px; } strong { font-weight: 600; } .new { border-top: 1px solid var(--line); padding-top: 16px; margin-top: 16px; } .new label { flex: 1 1 150px; } .new label:first-child { flex-basis: 230px; } .new input, .new select { width: 100%; }
  .score { font-size: 30px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.2; } .score span { margin-left: 6px; font-size: 15px; font-weight: 400; letter-spacing: 0; }
  .badges { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 16px; } .badges li { display: flex; gap: 11px; color: var(--soft); } .badges svg { fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linejoin: round; flex: none; opacity: 0.6; } .badges .got { color: var(--ink); font-weight: 550; } .got svg { fill: var(--mark); stroke: var(--mark-line); opacity: 1; }
  dl { display: flex; flex-wrap: wrap; gap: 14px 34px; margin: 14px 0 0; } dt { font-size: 13px; color: var(--soft); } dd { margin: 0; font-size: 21px; font-weight: 600; letter-spacing: -0.015em; } h3 { font-size: 15px; font-weight: 600; margin: 22px 0 10px; } a { color: inherit; }
  .games { align-items: start; } .last > .stack { align-content: start; }
  @media (max-width: 1600px) { .games { grid-template-columns: repeat(2, minmax(0, 1fr)); } .last { display: grid; gap: calc(var(--space) * 18px); grid-column: 1 / -1; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; } }
  @media (max-width: 980px) { .games, .last { grid-template-columns: minmax(0, 1fr); } }
</style>
