<script>
  // The figures behind a screen's main number, in a row beside it.
  let { items } = $props();
</script>

<dl>{#each items.filter(Boolean) as { name, value, note, strong } (name)}<div class={{ strong }}><dt>{name}</dt><dd class={{ sum: /^\W?£\S*$/.test(value) }}>{value}</dd>{#if note}<dd class="note">{note}</dd>{/if}</div>{/each}</dl>

<style>
  dl { margin: 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); flex: 1 1 520px; }
  div { padding: 2px 22px; border-left: 1px solid var(--line); min-width: 0; } .strong { border-left: 2px solid var(--mark-line); }
  dt, .note { font-size: 13px; color: var(--soft); } dd { margin: 2px 0 0; font-size: 21px; font-weight: 600; letter-spacing: -0.015em; font-variant-numeric: tabular-nums; } .sum { white-space: nowrap; } .note { font-size: 13px; font-weight: 400; letter-spacing: 0; }
  @media (max-width: 760px) { dl { grid-auto-flow: row; grid-template-columns: 1fr 1fr; gap: 16px 0; flex-basis: 100%; } div { padding: 0 14px; } }
</style>
