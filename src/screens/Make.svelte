<script>
  // Write an invoice and see the page as you type. Printing it, or saving it as a PDF, uses Chrome's own window.
  import { BG, BGWork } from '../lib/bg.js';
  import { data, go, make, say, arrive } from '../lib/store.svelte.js';
  import { view } from '../lib/look.svelte.js';
  import { fmt, today, niceDate, pence, pounds, values, daysBetween, plural } from '../lib/format.js';
  const S = $derived(data.S), made = $derived((S.invoices || []).filter((i) => i.lines)), last = data.S.invoices?.at(-1), terms = last ? Math.max(0, daysBetween(last.sent, last.due)) : 14;
  const next = () => { const l = data.S.invoices?.at(-1); return l?.number ? l.number.replace(/\d+(?!.*\d)/, (n) => String(+n + 1).padStart(n.length, '0')) : '1'; };
  const row = (l) => ({ key: Math.random(), what: l?.what || '', qty: l ? String(l.qty / 100) : '1', price: l ? (l.price / 100).toFixed(2) : '' });
  const blank = () => ({ id: null, who: '', address: '', number: next(), sent: today(), supplied: today(), due: BG.addDays(today(), terms), note: '', lines: [row()] });
  const from = (i) => ({ id: i.id, who: i.who, address: i.address, number: i.number || '', sent: i.sent, supplied: i.supplied || '', due: i.due, note: i.note, lines: i.lines.map(row) });
  const asked = data.S.invoices?.find((i) => i.lines && i.id === arrive('invoices/make').id);
  let v = $state(asked ? from(asked) : blank()), editing = $state(!data.S.me);
  const me = $derived(S.me || {}), clients = $derived([...new Map((S.invoices || []).map((i) => [i.who, i.address || ''])).entries()]);
  const line = (l) => ({ what: l.what.trim(), qty: Math.round(parseFloat(l.qty.replace(/,/g, '')) * 100) || 0, price: pence(l.price) ?? 0 });
  const lines = $derived(v.lines.map(line)), total = $derived(lines.reduce((n, l) => n + BGWork.lineTotal(l), 0)), gaps = $derived(BGWork.invoiceGaps(me, { ...v, lines }));
  const MINE = [['name', 'Your full name', 80], ['trading', 'Business name, if you use one', 80], ['address', 'Your address', 300], ['email', 'Email', 120], ['phone', 'Phone', 40], ['bank', 'Name on the account', 80], ['sort', 'Sort code', 12], ['acc', 'Account number', 12], ['note', 'Always say at the bottom', 200]];
  async function mine(e) { e.preventDefault(); if (await go('setMe', values(e.target), 'Your details are saved')) editing = false; }
  async function save() {
    const r = await make('saveInvoice', { id: v.id, who: v.who, number: v.number, address: v.address, sent: v.sent, supplied: v.supplied, due: v.due, note: v.note, lines: $state.snapshot(lines), amount: total });
    if (r) { v.id = r.id; say('Saved. It waits on Invoices until it is paid'); } return r;
  }
  // The file takes the page's title as its name.
  async function pdf() {
    if (view.hidden) return say('Amounts are hidden. Press H to show them first.');
    if (!(await save())) return;
    const was = document.title; document.title = `Invoice ${v.number} ${v.who}`.replace(/[\\/:*?"<>|]/g, ' ').trim(); addEventListener('afterprint', () => (document.title = was), { once: true }); print();
  }
</script>

<section class="hero top bare"><div><h1 class="title">{v.id ? `Invoice ${v.number}` : 'Make an invoice'}</h1><p class="muted">Type on one side, see the page on the other</p></div>
  <div class="controls turn">{#if made.length}<label>Open one<select value={v.id || ''} onchange={(e) => (v = e.target.value ? from(made.find((i) => i.id === e.target.value)) : blank())}><option value="">A new one</option>{#each [...made].reverse() as i (i.id)}<option value={i.id}>{i.number ? `${i.number}, ` : ''}{i.who}</option>{/each}</select></label>{/if}{#if v.id}<button onclick={() => { const n = from(made.find((i) => i.id === v.id)); v = { ...blank(), who: n.who, address: n.address, note: n.note, lines: n.lines }; say('A copy, with the next number and today\'s date'); }}>Use again</button>{/if}</div></section>
<div class="make fill">
  <div class="stack tools">
    <section class="card" id="me"><h2 class="split">Your details{#if !editing}<button class="link small" onclick={() => (editing = true)}>Change</button>{/if}</h2>
      {#if editing}<form onsubmit={mine} novalidate class="mine">{#each MINE as [k, name, most] (k)}<label class={{ wide: ['address', 'note'].includes(k) }}>{name}{#if k === 'address'}<textarea name={k} maxlength={most} rows="3" value={me[k] || ''}></textarea>{:else}<input name={k} maxlength={most} autocomplete="off" value={me[k] || ''} />{/if}</label>{/each}<button class="primary">Save my details</button>{#if S.me}<button type="button" class="link small" onclick={() => (editing = false)}>Cancel</button>{/if}</form><p class="small muted gap">Kept in this Chrome and in your backups. Bank details are optional, and are the ones you want to be paid into.</p>
      {:else}<p>{[me.trading || me.name, me.email || me.phone].filter(Boolean).join(', ') || 'Nothing saved yet'}</p>{/if}</section>
    <section class="card" id="client"><h2>Who it's for</h2><div class="mine"><label>Name<input name="who" list="clients" maxlength="80" autocomplete="off" bind:value={v.who} onchange={() => { const a = clients.find(([n]) => n === v.who)?.[1]; if (a && !v.address) v.address = a; }} /></label><label>Invoice number<input name="number" maxlength="30" autocomplete="off" bind:value={v.number} /></label><label class="wide">Address<textarea name="address" rows="3" maxlength="300" bind:value={v.address}></textarea></label>
      <label>Invoice date<input type="date" name="sent" bind:value={v.sent} onchange={() => { if (v.sent && !v.id) v.due = BG.addDays(v.sent, terms); }} /></label><label>Work done on<input type="date" name="supplied" bind:value={v.supplied} /></label><label>Pay by<input type="date" name="due" bind:value={v.due} /></label></div><datalist id="clients">{#each clients as [n] (n)}<option value={n}></option>{/each}</datalist></section>
    <section class="card" id="lines"><h2>What you did</h2>{#each v.lines as l, i (l.key)}<div class="line"><label class="what">What<input maxlength="200" autocomplete="off" bind:value={l.what} placeholder="Website design" /></label><label>How many<input inputmode="decimal" autocomplete="off" bind:value={l.qty} /></label><label>Each, in £<input inputmode="decimal" autocomplete="off" bind:value={l.price} placeholder="0.00" /></label><span class="num">{fmt(BGWork.lineTotal(lines[i]))}</span>{#if v.lines.length > 1}<button class="link small" aria-label="Remove line {i + 1}" onclick={() => v.lines.splice(i, 1)}>Remove</button>{/if}</div>{/each}
      <p class="split foot"><button onclick={() => v.lines.push(row())}>Add a line</button><strong>{fmt(total)}</strong></p><label>A note, if you want one<input maxlength="300" autocomplete="off" bind:value={v.note} /></label><p class="small muted gap">Hours work too: 1.5 at your hourly rate. For a discount, put a minus in front of the price.</p></section>
  </div>
  <div class="stack">
    <section class="card tools" id="ready"><div class="controls"><button class="primary" onclick={pdf}>Save as PDF</button><button onclick={save}>{v.id ? 'Save changes' : 'Just save it'}</button><span class="small muted">In Chrome's window, choose Save as PDF next to Destination.</span></div>
      {#if gaps.length}<p class="gaps"><strong>Still missing:</strong> {gaps.join('; ')}.</p>{:else}<p class="good">It has everything gov.uk asks for.</p>{/if}<p class="small muted">There's no VAT on it. If you're registered for VAT, use something else. <a href="https://www.gov.uk/invoicing-and-taking-payment-from-customers/invoices-what-they-must-include" target="_blank" rel="noopener noreferrer">What an invoice needs</a></p></section>
    <article class="paper" id="page">
      <header><div><h2>Invoice</h2>{#if v.number}<p>Number {v.number}</p>{/if}</div><div class="own"><strong>{me.trading || me.name || 'Your name'}</strong>{#if me.trading && me.name}<br />{me.name}{/if}{#if me.address}<br />{me.address}{/if}{#if me.email}<br />{me.email}{/if}{#if me.phone}<br />{me.phone}{/if}</div></header>
      <div class="facts"><div><h3>To</h3><p><strong>{v.who || 'Your customer'}</strong>{#if v.address}<br />{v.address}{/if}</p></div><dl>{#each [['Invoice date', v.sent], ['Work done on', v.supplied], ['Pay by', v.due]].filter(([, d]) => d) as [n, d] (n)}<div><dt>{n}</dt><dd>{niceDate(d, true)}</dd></div>{/each}</dl></div>
      <table><tbody><tr><th>What</th><th class="num">How many</th><th class="num">Each</th><th class="num">Amount</th></tr>{#each lines as l, i (i)}<tr><td>{l.what || 'Your work'}</td><td class="num">{l.qty / 100}</td><td class="num">{fmt(l.price)}</td><td class="num">{fmt(BGWork.lineTotal(l))}</td></tr>{/each}<tr class="total"><td colspan="3">Total to pay</td><td class="num">{fmt(total)}</td></tr></tbody></table>
      {#if me.sort || me.acc}<div class="how"><h3>How to pay</h3><p>{me.bank || me.name}<br />Sort code {me.sort}, account {me.acc}{#if v.number}<br />Use {v.number} as the reference{/if}</p></div>{/if}
      {#if v.note || me.note}<p class="note">{[v.note, me.note].filter(Boolean).join('\n')}</p>{/if}
    </article>
  </div>
</div>

<style>
  .turn { margin-left: auto; } .make { display: grid; gap: calc(var(--space) * 18px); grid-template-columns: minmax(0, 1fr); align-items: stretch; } @media (min-width: 1000px) { .make { grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); } }
  .mine { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr)); align-items: end; } .mine input, textarea { width: 100%; } .wide { grid-column: 1 / -1; } textarea { font: inherit; color: inherit; background: var(--field, var(--card)); border: 1px solid var(--line); border-radius: calc(var(--round) * 8px); padding: 9px 12px; resize: vertical; }
  .line { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; padding: 12px 0; border-top: 1px solid var(--line); } .line:first-of-type { border: 0; padding-top: 0; } .what { flex: 1 1 200px; } .what input, #lines > label input { width: 100%; } .line label:not(.what) input { width: 100px; text-align: right; } .line .num { min-width: 80px; padding-bottom: 9px; } .foot { margin: 6px 0 16px; align-items: center; } .foot strong { font-size: 21px; } .gap { margin-top: 14px; } .gaps { background: var(--note); border-radius: calc(var(--round) * 10px); padding: 11px 15px; } #ready p { margin: 14px 0 0; } a { color: inherit; }
  .paper { color-scheme: light; background: #fff; color: #131a2c; --line: #d5dae5; --soft: #566078; border-radius: calc(var(--round) * 6px); padding: clamp(24px, 4vw, 56px); font-size: 15px; } .paper header { display: flex; justify-content: space-between; gap: 24px; flex-wrap: wrap; } .paper h2 { font-size: 32px; margin: 0; letter-spacing: -0.02em; } .own { text-align: right; } .own, .facts p, .how p, .note { white-space: pre-line; overflow-wrap: anywhere; line-height: 1.5; margin: 0; } h3 { font-size: 13px; font-weight: 500; color: var(--soft); margin: 0 0 4px; }
  .facts { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 24px; margin: 38px 0 30px; } dl { margin: 0; display: grid; gap: 5px; } dl div { display: flex; gap: 22px; justify-content: space-between; } dt { color: var(--soft); } dd { margin: 0; font-variant-numeric: tabular-nums; } .paper th { color: var(--soft); } .paper td { overflow-wrap: anywhere; } .total td { font-size: 18px; font-weight: 650; border-top: 2px solid #131a2c; } .how { margin-top: 32px; } .note { margin-top: 24px; }
  @media print { .bare, .tools { display: none !important; } .make { display: block; } .paper { padding: 0; } :global(.tabs) { display: none !important; } tr { break-inside: avoid; } }
</style>
