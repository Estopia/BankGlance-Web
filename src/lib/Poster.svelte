<script>
  // Your year as a picture. Drawn here, saved to your downloads or printed, and never sent anywhere.
  import { tick } from 'svelte';
  import { BGPast } from './bg.js';
  import { data, called, say } from './store.svelte.js';
  import { fmt, niceDate, plural } from './format.js';
  import { view } from './look.svelte.js';
  let { year } = $props();
  const STYLES = { night: { name: 'Night', page: '#0b1325', ink: '#eef1f8', soft: '#a4afc6', mark: '#ffd166', line: '#243150' }, paper: { name: 'Paper', page: '#fbf7ee', ink: '#1b2031', soft: '#6c6a63', mark: '#d6452b', line: '#ddd5c3' }, bold: { name: 'Bold', page: '#ffd166', ink: '#14213d', soft: '#5c5433', mark: '#14213d', line: '#d9ab3b' } };
  const TOWN = { milestone: '#338ced', goal: '#e76624', saver: '#00a888', budget: '#d28e05', quiet: '#00a888', battle: '#e24d8b' }, W = 1080, H = 1440, M = 84;
  let look = $state('night'), amounts = $state(false), names = $state(false), shops = $state([]), drawn = $state({}), printing = $state(false);
  const p = $derived(BGPast.poster(data.input, data.S, year, { names, shops })), money = (n) => (amounts && !view.hidden ? fmt(n, { dp: 0 }) : null);
  const lines = $derived(p ? [p.day && ['Busiest day', niceDate(p.day.date), [plural(p.day.times, 'payment'), money(p.day.bought)]], p.streak && ['Best streak', plural(p.streak, 'day'), ['with nothing bought']], ['Payments made', p.payments.toLocaleString('en-GB'), [money(p.out) && `${money(p.out)} spent`]], p.town.length > 0 && ['Money town', plural(p.town.length, 'building'), ['built this year']]].filter(Boolean) : []);
  function draw(c, id) {
    const g = c.getContext('2d'), s = STYLES[id], font = getComputedStyle(document.body).fontFamily, set = (size, weight, colour) => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = colour; };
    // Cuts a name that's too long for its space.
    const fit = (t, w) => { if (g.measureText(t).width <= w) return t; while (t.length > 1 && g.measureText(t + '…').width > w) t = t.slice(0, -1); return t.trim() + '…'; };
    g.fillStyle = s.page; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    set(34, 600, s.soft); g.fillText('My year in money', M, 122); set(250, 750, s.mark); g.fillText(String(year), M - 10, 340);
    let y = 440; set(30, 600, s.soft); g.fillText('Where I went most', M, y); y += 22;
    p.places.forEach((x, i) => { y += 74; set(38, 700, s.mark); g.fillText(String(i + 1), M, y); const right = money(x.spent) || plural(x.times, 'time'); set(32, 500, s.soft); const w = g.measureText(right).width; g.fillText(right, W - M - w, y); set(46, 650, s.ink); g.fillText(fit(called(x.desc), W - 2 * M - 60 - w - 30), M + 60, y); });
    y += 58; g.fillStyle = s.line; g.fillRect(M, y, W - 2 * M, 3); y += 60;
    const each = (W - 2 * M) / 2; lines.forEach(([name, big, small], i) => { const x = M + (i % 2) * each, at = y + Math.floor(i / 2) * 168; set(28, 600, s.soft); g.fillText(name, x, at); set(56, 700, s.ink); g.fillText(fit(big, each - 30), x, at + 62); set(26, 500, s.soft); g.fillText(fit(small.filter(Boolean).join(', '), each - 30), x, at + 102); });
    // The town along the bottom, one block for each thing built.
    const list = p.town.slice(0, 16), bw = Math.min(74, (W - 2 * M) / Math.max(1, list.length) - 10), floor = H - 96; list.forEach((b, i) => { const h = 40 + ((i * 37) % 46), x = M + i * (bw + 10); g.fillStyle = TOWN[b.kind] || s.mark; g.fillRect(x, floor - h, bw, h); g.beginPath(); g.moveTo(x - 4, floor - h); g.lineTo(x + bw / 2, floor - h - 22); g.lineTo(x + bw + 4, floor - h); g.fill(); g.fillStyle = s.page; g.fillRect(x + bw / 2 - 8, floor - 26, 16, 26); });
    g.fillStyle = s.line; g.fillRect(M, floor, W - 2 * M, 4); set(24, 500, s.soft); g.fillText(p.whole ? 'Made with BankGlance' : `Made with BankGlance, from ${plural(p.months, 'month')} of payments`, M, H - 46);
  }
  $effect(() => { if (!p) return; const all = () => { for (const id in STYLES) if (drawn[id]) draw(drawn[id], id); }; all(); let gone = false; document.fonts?.ready.then(() => { if (!gone) all(); }); return () => (gone = true); });
  const save = () => drawn[look].toBlob((b) => { const url = URL.createObjectURL(b), a = document.createElement('a'); a.href = url; a.download = `my-${year}-poster.png`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); say('Saved to your downloads'); });
  async function paper() { printing = true; await tick(); addEventListener('afterprint', () => (printing = false), { once: true }); print(); }
</script>

{#if p}<section class="card" id="poster"><h2>Year poster</h2><div class="both">  <div class="side"><p>Your {year} on one page, to keep or stick on a wall.</p><p class="small muted">Pick the style you like, then save or print it.</p>
    <label class="check"><input type="checkbox" name="amounts" bind:checked={amounts} disabled={view.hidden} />Show amounts</label><label class="check"><input type="checkbox" name="names" bind:checked={names} />Show people's names</label>
    <div class="picks"><button class="primary" onclick={save}>Save the picture</button><button onclick={paper}>Print it</button></div><p class="small muted">Amounts and anyone who looks like a person are left off unless you tick them. Have a look before you share it: a shop's name can say something too.</p>
    {#if p.left.length}<div class="left"><p class="small">Left off your top five, as they might be people:</p><ul class="rows">{#each p.left as x (x.key)}<li><span class="grow">{called(x.desc)}<span class="sub">{plural(x.times, 'payment')}</span></span><button aria-label="{called(x.desc)} is a shop" onclick={() => (shops = [...shops, x.key])}>It's a shop</button></li>{/each}</ul></div>{/if}</div>
  <div class="styles" role="group" aria-label="Style">{#each Object.entries(STYLES) as [id, s] (id)}<button aria-pressed={look === id} onclick={() => (look = id)}><canvas bind:this={drawn[id]} width={W} height={H} class={{ paper: printing && look === id }} role="img" aria-label="A poster of {year}: {p.places.map((x) => called(x.desc)).join(', ')}. {lines.map(([n, b]) => `${n}: ${b}`).join('. ')}."></canvas><span>{s.name}</span></button>{/each}</div></div></section>{/if}

<style>
  .both { display: grid; grid-template-columns: minmax(220px, 1fr) minmax(0, 3.2fr); gap: 32px; align-items: start; } .styles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: calc(var(--space) * 18px); } .styles button { display: grid; gap: 8px; justify-items: center; padding: 8px; background: none; border: 2px solid transparent; border-radius: calc(var(--round) * 14px); color: inherit; } .styles [aria-pressed='true'] { border-color: var(--mark-line); font-weight: 600; } canvas { width: 100%; height: auto; border-radius: calc(var(--round) * 8px); border: 1px solid var(--line); display: block; } .side { display: grid; gap: 14px; justify-items: start; } .side p { margin: 0; } .left { width: 100%; } .picks { display: flex; flex-wrap: wrap; gap: 8px; }
  @media (max-width: 900px) { .both { grid-template-columns: minmax(0, 1fr); } .styles { gap: 4px; } .styles button { padding: 4px; } } @media print { canvas.paper { width: 100%; max-height: 260mm; object-fit: contain; border: 0; border-radius: 0; } }
</style>
