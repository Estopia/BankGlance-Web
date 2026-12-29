<script>
  // What to put aside from your own work.
  import { BGEarn, BGPlans, BGTidy, BGWatch } from '../lib/bg.js';
  import { data, go, say, payee, called, visit } from '../lib/store.svelte.js';
  import { getPhoto } from '../lib/photo.js';
  import { fmt, today, niceDate, plural, pence, pounds, proper } from '../lib/format.js';
  import Facts from '../lib/Facts.svelte';
  import Bar from '../lib/Bar.svelte';
  import Icon from '../lib/Icon.svelte';
  const S = $derived(data.S), now = BGPlans.taxYear(today());
  let year = $state(now), shown = $state(12);
  const r = $derived(BGEarn.taxPot(data.input, S, year)), first = $derived(S.tx.reduce((d, t) => (t.date < d ? t.date : d), today())), short = $derived(r.bill && r.have != null ? r.bill.total - r.have : null);
  const homes = $derived([...(S.pots || []).map((p) => [`pot:${p.id}`, `${p.name}, a pot`]), ...data.accounts.filter((a) => ['savings', 'everyday'].includes(a.kind)).map((a) => [`acc:${a.id}`, `${a.name}${a.bank ? `, ${a.bank}` : ''}`])]);
  const who = (x) => (x.t ? payee(x.t) : x.name), shops = $derived(Object.keys(S.tax?.shops || {}));
  const said = $derived(!r.bill ? '' : r.way === 'under' ? 'Under £1,000 of work income in a tax year is tax-free.' : r.way === 'costs' ? 'Your costs are taken off, as they come to more than the £1,000 allowance.' : 'The £1,000 trading allowance is taken off, as it saves you more than your costs.');
  function pay(e) { const v = e.target.value.trim(), p = v ? pence(v) : null; if (v && !(p >= 0)) return say('Type your yearly pay, like 12000, or 0.'); go('setTax', { pay: p }, 'Saved'); }
  const pack = $derived(BGTidy.taxPack(data.input, S, year, who));
  let packing = $state(false);
  // Photos are kept apart from everything else, so they're fetched one at a time. One that can't be opened counts as missing.
  async function savePack() {
    packing = true; const pics = {}, S = data.S, y = year;
    for (const p of pack.photos) { const d = await getPhoto(p.id), b = d?.split(',')[1]; if (b) pics[p.id] = Uint8Array.from(atob(b), (c) => c.charCodeAt(0)); }
    const lost = pack.photos.filter((p) => !pics[p.id]).length, p = BGTidy.taxPack(data.input, { ...S, receipts: (S.receipts || []).map((x) => ({ ...x, photo: x.photo && !!pics[x.id] })) }, y, who);
    const url = URL.createObjectURL(new Blob([BGTidy.zip([...p.files, ...p.photos.map((x) => ({ name: x.name, data: pics[x.id] }))])], { type: 'application/zip' })), a = document.createElement('a');
    a.href = url; a.download = p.file; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); packing = false; say(lost ? `Saved, but ${plural(lost, 'receipt photo')} couldn't be opened` : 'Saved to your downloads. The file is not locked.');
  }
  function save() {
    const url = URL.createObjectURL(new Blob([BGWatch.csv(['Date', 'Type', 'Name', 'Amount (£)'], BGEarn.taxRows(r, who))], { type: 'text/csv' })), a = document.createElement('a');
    a.href = url; a.download = `bankglance-tax-${year}-to-${year + 1}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); say('Saved to your downloads. The file is not locked.');
  }
</script>

<section class="hero top">{#if r.bill}<div><h1>Put aside for tax, about</h1><p class="big">{fmt(r.bill.total)}</p><p class="small muted">{year === now ? `So far, 6 April to today` : `6 April ${year} to 5 April ${year + 1}`}</p></div>{:else}<div><h1 class="title">Tax on your own work</h1><p class="muted">{r.figures ? "Over £100,000 isn't worked out here" : `The figures for ${year} to ${year + 1} aren't added yet`}</p></div>{/if}
  <Facts items={[{ name: 'Work income', value: fmt(r.gross), note: plural(r.income.length, 'payment') }, { name: 'Costs', value: fmt(r.spent), note: plural(r.costs.length, 'payment') }, { name: 'Profit', value: fmt(r.profit) }, r.bill && r.over && { name: 'From the next £100', value: `About ${fmt(r.next * 100, { dp: 0 })}` }]} />
  <div class="controls turn"><button disabled={BGPlans.taxYear(first) >= year} onclick={() => year--}>Year before</button><button disabled={year === now} onclick={() => year++}>Year after</button></div></section>
<div class="cols fill">
  <div class="stack">
    <section class="card" id="bill"><h2>How it adds up</h2>
      {#if r.bill}<ul class="rows"><li><span class="grow">Taxable profit<span class="sub">{said}</span></span><span class="num">{fmt(r.taxable)}</span></li><li><span class="grow">Income Tax</span><span class="num">{fmt(r.bill.income)}</span></li><li><span class="grow">National Insurance<span class="sub">Class 4, for self-employed work</span></span><span class="num">{fmt(r.bill.ni)}</span></li></ul>
        {#if !r.know && r.over}<p class="small bad">Type your yearly pay below, even if it's 0. A job uses up your tax-free amount, so this could be too low.</p>{/if}
      {:else}<p>{r.figures ? 'With pay and profit over £100,000 the tax-free amount shrinks, so ask an accountant or use the calculator on gov.uk.' : 'Your income and costs still show, and you can export them.'}</p>{/if}
      {#if r.bill && r.have != null}<div class="have"><p class="split"><span>In {r.pot?.name || r.acc.name}</span><span class="num">{fmt(r.have)}</span></p><Bar part={r.bill.total ? r.have / r.bill.total : 1} label="{fmt(r.have)} of {fmt(r.bill.total)} put aside" /><p class={['small', short > 0 ? 'bad' : 'good']}>{short > 0 ? `${fmt(short)} more to put aside.` : "That's enough so far."}</p></div>{/if}
    </section>
    <section class="card" id="you"><h2>About you</h2>
      <div class="controls"><label>Where you live<select value={r.place} onchange={(e) => go('setTax', { place: e.target.value }, 'Saved')}><option value="scotland">Scotland</option><option value="uk">England, Wales or Northern Ireland</option></select></label>
        <label>Yearly pay from jobs, before tax{#key S.tax?.pay}<input inputmode="decimal" autocomplete="off" placeholder="0" value={r.know ? (r.pay ? pounds(r.pay) : '0') : ''} onchange={pay} style="width:150px" />{/key}</label>
        <label>Kept in<select value={S.tax?.from || ''} onchange={(e) => go('setTax', { from: e.target.value || null }, 'Saved')}><option value="">Not chosen</option>{#each homes as [id, name] (id)}<option value={id}>{name}</option>{/each}</select></label></div>
      <p class="small muted gap">Your payslip or P60 has your pay before tax. The bank only shows it after.</p></section>
    <section class="card" id="dates"><h2>Dates to know</h2>
      {#if r.over}<ul class="rows"><li><span class="grow">Register with HMRC by<span class="sub">Your work income passed £1,000 in this tax year</span></span><span class="num">{niceDate(r.register, true)}</span></li><li><span class="grow">Send your return and pay by</span><span class="num">{niceDate(r.due, true)}</span></li></ul>
        <label class="check gap"><input type="checkbox" checked={r.registered} onchange={(e) => go('setTax', { registered: e.target.checked }, 'Saved')} />I'm registered for Self Assessment</label>
      {:else}<p>Nothing to do while work income is £1,000 or less in a tax year. That's before costs. {r.gross ? `You're at ${fmt(r.gross)}.` : ''}</p>{#if r.gross}<Bar part={r.gross / 100000} label="{fmt(r.gross)} so far" />{/if}{/if}
      <p class="small muted gap">Some people have to send a return for other reasons. <a href="https://www.gov.uk/check-if-you-need-tax-return" target="_blank" rel="noopener noreferrer">Check on gov.uk</a></p></section>
  </div>
  <div class="stack">
    <section class="card" id="who"><h2>Who pays you for work</h2>
      {#if r.payers.length}<p class="small muted">Tick anyone who pays you as self-employed, not wages from a job. Paid invoices count by themselves.</p><ul class="rows">{#each r.payers.slice(0, shown) as x (x.key)}<li><label class="check grow"><input type="checkbox" checked={x.on} onchange={(e) => go('taxPayer', { key: x.key, keys: x.keys, on: e.target.checked }, e.target.checked ? 'Counted as work' : 'Not counted')} /><Icon desc={x.name} plus /><span class="grow">{called(x.name)}<span class="sub">{plural(x.times, 'payment')}</span></span></label><span class="num">{fmt(x.amount)}</span></li>{/each}</ul>{#if r.payers.length > shown}<button onclick={() => (shown += 40)}>Show {r.payers.length - shown} more</button>{/if}
      {:else}<p class="muted">Nobody else has paid you in this tax year. Paid invoices count by themselves.</p>{/if}</section>
  </div>
  <div class="stack">
    <section class="card" id="costs"><h2>Costs</h2>
      {#if r.travel.worth}<p class="split"><span>Travel, {r.travel.far / 10} miles<span class="sub"><a href="#invoices/travel">See the trips</a></span></span><span class="num">{fmt(r.travel.worth)}</span></p>{/if}{#if r.costs.length > r.travel.list.length || (r.costs.length && !r.travel.worth)}<ul class="rows">{#each r.costs.filter((x) => !x.trip) as x (x.id)}<li><Icon t={x.t} /><span class="grow">{payee(x.t)}<span class="sub">{niceDate(x.date, true)}{x.always ? ', always a cost' : ''}</span></span><span class="num">{fmt(x.amount)}</span><button class="link small" aria-label="{payee(x.t)} on {niceDate(x.date)} is not a cost" onclick={() => go('taxCost', { id: x.id, on: false }, 'Not a cost')}>Not a cost</button></li>{/each}</ul>{:else if !r.travel.worth}<p>None yet. In Transactions, press Edit on something you bought for work, then Work cost.</p>{/if}
      {#if shops.length}<p class="small muted gap">Always a cost: {shops.map((k) => proper(called(k).toUpperCase())).join(', ')}</p>{/if}
      <p class="small muted gap">Only count things bought wholly for work, and keep the receipts.</p></section>
    <section class="card" id="export"><h2>Records to keep</h2><p>Everything for {year} to {year + 1} in one zip: {[plural(r.income.length, 'payment') + ' in', plural(pack.costs.length, 'cost'), pack.invoices.length && plural(pack.invoices.length, 'invoice'), pack.photos.length && plural(pack.photos.length, 'receipt photo'), pack.interest.length && 'bank interest'].filter(Boolean).join(', ')}.</p>
      {#if pack.missing.length}<h3>No receipt photo yet</h3><ul class="rows">{#each pack.missing.slice(0, 6) as c (c.id)}<li><Icon t={c.t} /><span class="grow">{payee(c.t)}<span class="sub">{niceDate(c.date, true)}</span></span><span class="num">{fmt(c.amount)}</span><button class="link small" aria-label="Add a receipt for {payee(c.t)} on {niceDate(c.date)}" onclick={() => visit('receipts', { tx: c.id })}>Add</button></li>{/each}</ul>{#if pack.missing.length > 6}<p class="small muted">And {pack.missing.length - 6} more, all listed in the zip.</p>{/if}{:else if pack.costs.length}<p class="good small">Every cost has a receipt photo.</p>{/if}
      <p class="keep"><button class="primary" disabled={packing || (!r.income.length && !r.costs.length)} onclick={savePack}>{packing ? 'Getting it ready' : 'Save the zip'}</button><button disabled={!r.income.length && !r.costs.length} onclick={save}>Just a spreadsheet</button></p>
      <p class="small muted">Keep them until at least {pack.keep}. HMRC asks for 5 years after the 31 January deadline. The zip isn't locked, and your invoices can have your address and bank details in them. Open an invoice and print it to get a PDF.</p></section>
    <section class="card" id="not"><h2>What this leaves out</h2><p class="muted">Student loans, tax on savings, pension payments, payments on account, and equipment you claim for over several years. It's an estimate to help you save enough. It isn't a tax return, and HMRC's figure is the one that counts.</p><p class="small muted">Rates for 2026 to 2027 from gov.uk, checked 29 December 2026.</p></section>
  </div>
</div>

<style> .keep { display: flex; flex-wrap: wrap; gap: 10px; margin: 16px 0; } #export h3 { margin-top: 16px; } .cols { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: repeat(auto-fit, minmax(min(100%, 400px), 1fr)); } .turn { margin-left: auto; } .gap { margin-top: 14px; } .have { display: grid; gap: 8px; margin-top: 18px; } .have p { margin: 0; } a { color: inherit; } .check .sub { margin: 0; } button:disabled { opacity: 0.45; cursor: default; } @media (min-width: 850px) and (max-width: 1500px) { .cols > :last-child { grid-column: 1 / -1; } } </style>
