<script>
  import { data, go, say } from './store.svelte.js';
  import { pence, pounds } from './format.js';
  let { g = null, saved = () => {} } = $props();
  const choose = $derived([...data.accounts].sort((a, b) => (a.kind === 'everyday') - (b.kind === 'everyday')));

  async function save(e) {
    e.preventDefault();
    const el = e.target, f = new FormData(el), target = pence(f.get('target')), accs = f.getAll('accs'), name = f.get('name').trim();
    if (!name || !(target > 0) || !accs.length) return say('Add a name, a target and at least one account.');
    if (await go('saveGoal', { id: g?.id, name, target, by: f.get('by') || null, accs }, 'Saved')) { if (!g) el.reset(); saved(); }
  }
</script>

<form onsubmit={save}>
  <label>Goal<input name="name" maxlength="60" value={g?.name || ''} placeholder="Australia" style="width:170px" /></label>
  <label>Target<input name="target" inputmode="decimal" value={pounds(g?.target)} style="width:120px" /></label>
  <label>By (optional)<input name="by" type="date" value={g?.by || ''} /></label>
  <fieldset><legend>Accounts that count towards it</legend>{#each choose as a (a.id)}<label class="check"><input type="checkbox" name="accs" value={a.id} checked={!!g?.accs.includes(a.id)} />{a.bank ? `${a.name} (${a.bank})` : a.name}</label>{/each}</fieldset>
  <button class="primary">{g ? 'Save' : 'Add goal'}</button>
</form>
