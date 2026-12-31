<script>
  import { GUIDE } from '../guide.js';
  import { reset, seen } from '../lib/tour.svelte.js';
  import { BG } from '../lib/bg.js';
  import { data, link, go, say, start } from '../lib/store.svelte.js';
  import { fmt, today, pence, pounds, plural, values, KINDS } from '../lib/format.js';
  import { GROUPS, pagesOf, isOn } from '../modules.js';
  import Backup from '../lib/Backup.svelte';
  import Badge from '../lib/Badge.svelte';
  import LockForm from '../lib/LockForm.svelte';
  import GoBack from '../lib/GoBack.svelte';
  import LookForm from '../lib/LookForm.svelte';
  import KeysForm from '../lib/KeysForm.svelte';
  import MenuCard from '../lib/MenuCard.svelte';
  const S = $derived(data.S);
  const ALERTS = {
    'Pay and bills': { late: "Pay that hasn't arrived", low: 'An account about to run low', move: 'Money to move tomorrow', shift: 'Less pay than your shifts say', yearly: 'A yearly bill due within 2 weeks', contract: 'A contract about to end', price: 'A price rise', trial: 'A free trial about to end' },
    Spending: { limit: 'Nearly at your weekly limit', odd: 'An odd payment', gap: 'A payment that may be missing', cancelled: 'Something you cancelled charging you', refund: 'A refund that is late', receipt: 'Return dates and warranties', card: 'A gift card about to run out' },
    Saving: { ends: 'A saver about to finish', rate: 'An interest rate that drops', offer: 'A switch offer running out', milestone: 'A savings milestone', roundup: 'Round-ups to move, every Monday' },
    'Owed to you and work': { owed: "Money you've been owed for a month", invoice: 'An invoice that is late', tax: 'Work income passing £1,000' },
    'Looking back': { week: 'Your week, every Monday', checkin: 'Your monthly check-in', record: 'Beating a personal record' },
    'Keeping up to date': { stale: "A bank you haven't read for a while", meter: 'A meter not read for a month', note: 'A note you asked to see again', own: 'Alerts you made yourself', capsule: 'A time capsule is ready to open', doc: 'Something that is about to run out', vehicle: 'MOT, tax or insurance due', backup: 'Time for a backup' },
  };
  const own = $derived(data.due.own);
  const sorted = $derived([...data.accounts].sort((a, b) => (a.bank || '~').localeCompare(b.bank || '~') || a.name.localeCompare(b.name)));
  let csvAcc = $state(''), csvFile = $state();
  const csvTo = $derived(csvAcc && S.accounts[csvAcc] ? csvAcc : data.accounts[0]?.id);

  function payday(e) {
    e.preventDefault();
    const f = values(e.target), day = +f.payday, buffer = pence(f.buffer || '0');
    if (!(day >= 1 && day <= 31) || buffer == null || buffer < 0) return say('Check the day (1 to 31) and the amount.');
    go('setSettings', { payday: day, buffer, weekendsEarly: !!f.early }, 'Saved');
  }
  const banks = $derived([...new Set(data.accounts.filter((a) => a.bank && a.kind !== 'bonds').map((a) => a.bank))].sort());
  function hourly(e) {
    e.preventDefault();
    const v = values(e.target).hour.trim(), amount = v ? pence(v) : null;
    if (v && !(amount > 0)) return say('Type what an hour pays, like 11.50.');
    go('setHourly', { amount }, amount ? 'Prices now show as time too' : 'Turned off');
  }
  function low(e) {
    e.preventDefault();
    const f = values(e.target), under = pence(f.under || '0');
    if (under == null || under < 0) return say('Type an amount, or 0.');
    go('setLow', { under, days: +f.days }, 'Saved');
  }
  async function addBill(e) {
    e.preventDefault();
    const el = e.target, f = values(el), amount = pence(f.amount), day = +f.day;
    if (!f.name.trim() || !(amount > 0) || !(day >= 1 && day <= 31)) return say('Add a name, an amount and a day from 1 to 31.');
    if (await go('addBill', { name: f.name.trim(), amount, day }, 'Added')) el.reset();
  }
  async function addAccount(e) {
    e.preventDefault();
    const el = e.target, f = values(el), balance = pence(f.balance);
    if (!f.name.trim() || balance == null) return say('Add a name and a balance.');
    if (await go('addAccount', { name: f.name.trim(), kind: f.kind, balance }, 'Added')) el.reset();
  }
  const text = async (e) => { const el = e.target, t = await el.files[0]?.text(); el.value = ''; return t; };
  async function importCsv(e) {
    const t = await text(e);
    if (t == null) return;
    const rows = BG.csvToRows(t);
    if (!rows?.length) return say("Couldn't find dates and amounts in that file.");
    if (rows.every((r) => r.guessed) && !confirm('This file has no minus signs, so every row would count as money in. Import anyway?')) return;
    go('importRows', { id: csvTo, rows }, (r) => `Added ${r.added} of ${r.found}. The rest were already here.`);
  }
</script>

<section class="hero top"><div><h1 class="title">Settings</h1><p class="muted">New here? <a href="#help">Read the help</a></p></div><button onclick={() => { start.open = true; scrollTo(0, 0); }}>Run setup again</button></section>
<div class="page fill">
<div class="stack">
  <section class="card"><h2>Payday</h2>
    <form onsubmit={payday} novalidate>
      <label>Day of the month<input name="payday" type="number" min="1" max="31" value={S.settings.payday} style="width:110px" /></label>
      <label>Always keep back<input name="buffer" inputmode="decimal" value={(S.settings.buffer / 100).toFixed(2)} style="width:130px" /></label>
      <label class="check"><input type="checkbox" name="early" checked={S.settings.weekendsEarly} />Paid on the Friday if it lands on a weekend</label>
      <button class="primary">Save</button>
    </form>
  </section>
  <section class="card"><h2>Bills and planned saving</h2>
    <ul class="rows">{#each S.bills as b (b.id)}<li><span class="grow">{b.name}<span class="sub">Day {b.day}{own.has(b.id) ? '. Moves between your own accounts, so not counted as a bill' : ''}</span></span><span class="num">{fmt(b.amount)}</span><button class="link small" aria-label="Remove {b.name}" onclick={() => go('removeBill', { id: b.id }, 'Removed')}>Remove</button></li>{/each}</ul>
    <form onsubmit={addBill} novalidate>
      <label>Name<input name="name" style="width:140px" /></label><label>Amount<input name="amount" inputmode="decimal" style="width:90px" /></label><label>Day<input name="day" type="number" min="1" max="31" style="width:75px" /></label><button>Add</button>
    </form>
    <p class="muted small below">Regular savers come off what is safe to spend by themselves once BankGlance knows their pay-in day. Standing orders you've read or accepted do too. See Plan.</p>
  </section>
  <section class="card" id="look"><h2>Look</h2><LookForm /></section>
  <section class="card" id="shortcuts"><h2>Keyboard shortcuts</h2><KeysForm /></section>
  <section class="card"><h2>Backups</h2><Backup /></section>
  <section class="card"><h2>Import or delete</h2>
    {#if data.accounts.length}
      <div class="controls">
        <label>Bank statement (CSV) for<select value={csvTo} onchange={(e) => (csvAcc = e.target.value)}>{#each data.accounts as a}<option value={a.id}>{a.name}{a.bank ? ` (${a.bank})` : ''}</option>{/each}</select></label>
        <button onclick={() => csvFile.click()}>Choose file</button><input bind:this={csvFile} type="file" accept=".csv,text/csv" hidden onchange={importCsv} />
      </div>
    {/if}
    <div class="controls below">
      <button class="bad" onclick={() => confirm('Delete every account, transaction and setting from BankGlance? This cannot be undone.') && go('wipe', {}, 'Everything deleted')}>Delete everything</button>
    </div>
    <p class="muted small below">{link.lock === 'password' ? 'Your data is kept in this Chrome profile, encrypted with your password.' : 'Your data is kept in this Chrome profile and is not encrypted. Anyone who can use your computer account could read it.'}</p>
    <p class="muted small">Connected to BankGlance {link.version}. To disconnect this website, use the BankGlance button in Chrome's toolbar.</p>
  </section>
  <MenuCard groups={GROUPS} {isOn} />
</div>
<div class="stack">
  <section class="card"><h2>Accounts</h2>
    <ul class="rows accounts">{#each sorted as a (a.id)}<li><Badge bank={a.bank} /><span class="grow">{a.name}<span class="sub">{a.bank}</span></span><select aria-label="Type for {a.name}" value={a.kind} onchange={(e) => go('editAccount', { id: a.id, kind: e.target.value }, 'Saved')}>{#each Object.entries(KINDS) as [v, t]}<option value={v}>{t}</option>{/each}</select><button class="link small" aria-label="Remove {a.name}" onclick={() => confirm(`Remove ${a.name} and its transactions from BankGlance?`) && go('removeAccount', { id: a.id }, 'Removed')}>Remove</button></li>{/each}</ul>
    <form onsubmit={addAccount}>
      <label>Add by hand<input name="name" placeholder="Premium Bonds" style="width:150px" /></label><label>Type<select name="kind">{#each Object.entries(KINDS) as [v, t]}<option value={v} selected={v === 'bonds'}>{t}</option>{/each}</select></label><label>Balance<input name="balance" inputmode="decimal" style="width:110px" /></label><button>Add</button>
    </form>
    {#if Object.values(S.keys).includes('ignore')}<p class="below"><button class="link" onclick={() => go('unignore', {}, 'They will show up next time you log in')}>Ask again about accounts I said never to save</button></p>{/if}
  </section>
  <section class="card" id="tours"><h2>Tours</h2><p>Each page shows you around the first time you open it. You've seen {seen()} of {Object.keys(GUIDE).length}.</p><button onclick={() => { reset(); say('Seen pages reset'); }} disabled={!seen()}>Reset seen pages</button></section>
  <section class="card" id="alerts"><h2>Chrome notifications</h2>
    <div class="groups kinds">{#each Object.entries(ALERTS) as [group, kinds] (group)}<div role="group" aria-label={group}><h3>{group}</h3><div class="alerts">{#each Object.entries(kinds) as [kind, name] (kind)}<label class="check"><input type="checkbox" checked={!!S.alerts?.[kind]} onchange={(e) => go('setAlerts', { kind, on: e.target.checked }, 'Saved')} />{name}</label>{/each}</div></div>{/each}</div>
    <div class="alerts"><label class="check split-off"><input type="checkbox" checked={!!S.alerts?.amounts} onchange={(e) => go('setAlerts', { kind: 'amounts', on: e.target.checked }, 'Saved')} />Show names and amounts in them</label></div>
    {#if S.alerts?.low}<h3 class="below">Warn me about a low account</h3>{#key S.low}<form id="low" onsubmit={low} novalidate><label>If it could drop below<input name="under" inputmode="decimal" autocomplete="off" value={pounds(S.low?.under || 0) || '0.00'} style="width:120px" /></label><label>In the next<select name="days">{#each [1, 2, 3, 5, 7, 14] as n (n)}<option value={n} selected={n === (S.low?.days || 3)}>{plural(n, 'day')}</option>{/each}</select></label><button>Save</button></form>{/key}<p class="muted small below">Counts what's due and what you usually spend from each everyday account. At most one a week for each.</p>{/if}
    {#if S.alerts?.stale}<h3 class="below">Remind me about a bank after</h3><div class="alerts wide banks">{#each banks as b (b)}<label>{b}<select aria-label="Remind me about {b}" value={String(S.stale?.[b] ?? 7)} onchange={(e) => go('setStale', { bank: b, days: +e.target.value }, 'Saved')}>{#each [2, 3, 5, 7, 14, 30] as n (n)}<option value={String(n)}>{n} days</option>{/each}<option value="0">Never</option></select></label>{/each}</div><p class="muted small below">Press the notification to open that bank's login page. You still log in yourself.</p>{/if}
    <p class="muted small below">Checked every hour while Chrome is open, and each one shows once.{link.keeps ? ' They are worked out up to two weeks ahead each time you open this website.' : ''} If nothing appears, allow Chrome in your Mac's notification settings.</p>
  </section>
</div>
<div class="stack side">
  <section class="card" id="modules"><h2>Modules</h2>
    <p class="muted small">Switch off any screen or tab you don't use and it goes away. Nothing is deleted, so you can bring it back any time.</p>
    <div class="groups">{#each GROUPS as g (g.name)}{const list = $derived(g.modules.filter((m) => !m.fixed))}{#if list.length}<div><h3>{g.name}</h3><div class="alerts">{#each list.flatMap(pagesOf) as m (m.id)}<label class={['check', m.up && 'under']}><input type="checkbox" aria-label={m.name} checked={isOn(m, S.off)} disabled={!!m.up && !!S.off?.[m.up.id]} onchange={(e) => go('setModule', { id: m.id, on: e.target.checked }, e.target.checked ? `${m.name} is on` : `${m.name} is off`)} /><span>{m.name}<span class="sub">{m.about}</span></span></label>{/each}</div></div>{/if}{/each}</div>
  </section>
  <section class="card" id="back"><h2>Go back a day</h2><GoBack /></section>
  <section class="card" id="pin"><h2>Lock</h2><LockForm /></section>
  <section class="card" id="hours"><h2>Hours of work</h2><p class="small">Type what an hour of work pays you after tax, and prices also show as time. Leave it empty to turn it off.</p>{#key S.hourly}<form onsubmit={hourly} novalidate><label>An hour pays<input name="hour" inputmode="decimal" autocomplete="off" placeholder="11.50" value={S.hourly ? pounds(S.hourly) : ''} style="width:120px" /></label><button>Save</button></form>{/key}</section>
</div>
</div>

<style>
  .page { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 400px), 1fr)); }
  @media (max-width: 560px) { .accounts li { flex-wrap: wrap; } .accounts .grow { flex: 1 1 calc(100% - 60px); } .accounts select { margin-left: 50px; } }
  @media (min-width: 1070px) and (max-width: 1520px) { .side { grid-column: 1 / -1; } }
  .groups { columns: 210px; column-gap: 28px; margin-top: 16px; } .groups > div { break-inside: avoid; padding-bottom: 20px; } .kinds { columns: 270px; } h3 { font-size: 13px; font-weight: 500; color: var(--soft); margin: 0 0 8px; }
  .alerts { display: grid; gap: 10px; } .alerts label { color: var(--ink); font-size: 15px; } .wide { grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr)); } .banks { gap: 12px 18px; } .banks label { display: flex; align-items: center; justify-content: space-between; gap: 10px; } .split-off { grid-column: 1 / -1; border-top: 1px solid var(--line); padding-top: 12px; }
  .under { margin-left: 26px; } .below { margin-top: 14px; } li select { max-width: 175px; } </style>
