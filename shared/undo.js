// Takes back a change by undoing only what it touched, so anything read from a bank since then stays.
(function (root) {
  const text = (v) => JSON.stringify(v), same = (a, b) => text(a) === text(b);
  const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const listed = (v) => Array.isArray(v) && v.every((x) => plain(x) && x.id != null) && new Set(v.map((x) => x.id)).size === v.length;

  // What it takes to get from `b` back to `a`, or null when they're the same.
  function diff(a, b) {
    if (same(a, b)) return null;
    if (plain(a) && plain(b)) {
      const d = {};
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = diff(a[k], b[k]); if (x) d[k] = x; }
      return { how: 'keys', d };
    }
    if (listed(a) && listed(b)) {
      const was = new Map(a.map((x) => [x.id, x])), now = new Map(b.map((x) => [x.id, x])), d = [];
      for (const [id, x] of was) if (now.has(id)) { const y = diff(x, now.get(id)); if (y) d.push([id, y]); }
      const kept = a.filter((x) => now.has(x.id)).map((x) => x.id), moved = !same(kept, b.filter((x) => was.has(x.id)).map((x) => x.id));
      return { how: 'list', d, gone: a.map((x, i) => ({ i, x })).filter(({ x }) => !now.has(x.id)), came: b.filter((x) => !was.has(x.id)).map((x) => x.id), ...(moved && { order: kept }) };
    }
    return { how: 'set', ...(a !== undefined && { was: a }), ...(b !== undefined && { now: b }) };
  }
  // Anything that has changed again since is left as it is now.
  function back(d, cur) {
    if (d.how === 'set') return same(cur, d.now) ? d.was : cur;
    if (d.how === 'keys') {
      if (!plain(cur)) return cur;
      const out = { ...cur };
      for (const [k, x] of Object.entries(d.d)) { const v = back(x, cur[k]); if (v === undefined) delete out[k]; else out[k] = v; }
      return out;
    }
    if (!Array.isArray(cur)) return cur;
    const came = new Set(d.came), changed = new Map(d.d);
    let out = cur.filter((x) => !came.has(x.id)).map((x) => (changed.has(x.id) ? back(changed.get(x.id), x) : x));
    if (d.order) { const at = new Map(d.order.map((id, i) => [id, i])), slots = out.flatMap((x, i) => (at.has(x.id) ? [i] : [])), sorted = slots.map((i) => out[i]).sort((x, y) => at.get(x.id) - at.get(y.id)); out = [...out]; slots.forEach((i, n) => (out[i] = sorted[n])); }
    for (const { i, x } of d.gone) if (!out.some((y) => y.id === x.id)) out.splice(Math.min(i, out.length), 0, x);
    return out;
  }

  // Whether everything a change touched is still as that change left it.
  function clean(d, cur) {
    if (d.how === 'set') return same(cur, d.now);
    if (d.how === 'keys') return plain(cur) && Object.entries(d.d).every(([k, x]) => clean(x, cur[k]));
    if (!Array.isArray(cur)) return false;
    const by = new Map(cur.map((x) => [x.id, x]));
    return d.came.every((id) => by.has(id)) && d.gone.every(({ x }) => !by.has(x.id)) && d.d.every(([id, x]) => by.has(id) && clean(x, by.get(id)));
  }

  // ---- a change from a while ago ----
  const twin = (t) => [t.acc, t.date, t.amount, t.desc].join('|');
  function count(tx) { const n = {}; for (const t of tx || []) n[twin(t)] = (n[twin(t)] || 0) + 1; return n; }
  // How many payments just like each deleted one were left, so one that's been read again since isn't brought back as well.
  function twins(d, after) {
    const gone = d.how === 'keys' && d.d.tx?.how === 'list' ? d.d.tx.gone : []; if (!gone.length) return null;
    const n = count(after.tx), out = {}; for (const { x } of gone) if (n[twin(x)]) out[twin(x)] = n[twin(x)];
    return out;
  }
  // Takes back one change, however old, leaving everything since alone. Throws rather than break something that relies on it.
  // Answers with the new state, and whether all of the change could go back.
  function putBack({ d, twins: left }, cur, tidy = () => {}) {
    let all = clean(d, cur); const now = count(cur.tx); let use = d;
    if (left) {
      // More of them than there were means the bank's page has given it back already.
      const spare = {}, gone = d.d.tx.gone.filter(({ x }) => { const k = twin(x); spare[k] ??= Math.max(0, (now[k] || 0) - (left[k] || 0)); return spare[k] > 0 ? (spare[k]--, false) : true; });
      if (!gone.length && !d.d.tx.d.length) throw new Error('Your bank has given that payment back already, so there is nothing to put back.');
      if (gone.length < d.d.tx.gone.length) all = false;
      use = { ...d, d: { ...d.d, tx: { ...d.d.tx, gone } } };
    }
    const next = JSON.parse(text(back(use, cur))); tidy(next);
    if (!diff(cur, next)) throw new Error('That has been changed again since, so there is nothing to put back.');
    const ids = (s) => { const out = new Set(Object.keys(s.accounts || {})); for (const v of Object.values(s)) if (listed(v)) for (const x of v) out.add(x.id); return out; };
    const kept = ids(next), lost = [...ids(cur)].filter((id) => !kept.has(id)), said = lost.length ? text(next) : '';
    if (lost.some((id) => said.includes(text(id)))) throw new Error('Something added since still uses that, so it was left alone. Remove it on its own page instead.');
    return { state: next, all };
  }

  root.BGUndo = { diff, back, clean, twins, putBack };
  if (typeof module !== 'undefined') module.exports = root.BGUndo;
})(globalThis);