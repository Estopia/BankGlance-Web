<svelte:options namespace="svg" />
<script>
  // What the pet has on, drawn over its face. A rabbit's ears are in the middle, so its hats sit to one side.
  let { wear = {}, kind = 'cat' } = $props();
  const has = (id) => Object.values(wear).includes(id);
</script>

<g stroke="#1b2031" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
  {#if has('scarf')}<path d="M27 86q33 22 66 0l3 9q-36 24-72 0z" fill="#d6455d" /><path d="M76 98l11-4 6 13-11 3z" fill="#d6455d" /><path d="M41 95l-2 8M58 98v9M74 95l2 8" stroke="#f6c9cf" />{/if}
  {#if has('bow')}<path d="M60 98l-17-8v16zM60 98l17-8v16z" fill="#3b6fd8" /><circle cx="60" cy="98" r="4.5" fill="#24489a" />{/if}
  {#if has('medal')}<path d="M46 92l14 8 14-8" fill="none" stroke="#3b6fd8" stroke-width="5" /><circle cx="60" cy="101" r="8" fill="#f2c230" /><path d="M60 97v8" />{/if}
  {#if has('round')}<g fill="#ffffff55"><circle cx="46" cy="57" r="11" /><circle cx="74" cy="57" r="11" /></g><path d="M57 56q3-3 6 0" fill="none" />{/if}
  {#if has('shades')}<path d="M32 50h25v6q-2 11-12 11T32 56zM63 50h25v6q-3 11-13 11T63 56z" fill="#1b2031" /><path d="M57 52h6" stroke-width="4" /><path d="M38 55l5 5M69 55l5 5" stroke="#9fb0d6" />{/if}
  {#if has('stars')}<path d="M45 44l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1zM75 44l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#f2c230aa" /><path d="M58 54h4" />{/if}
  {#if has('bandana')}<path d="M89 88l9 4-5 8-9-6z" fill="#5d389c" /><path d="M28 87q32 13 64 0L62 111q-2 1-4 0z" fill="#7a4fc0" /><g fill="#fff" stroke="none"><circle cx="46" cy="96" r="1.8" /><circle cx="60" cy="98" r="1.8" /><circle cx="74" cy="96" r="1.8" /><circle cx="53" cy="103" r="1.8" /><circle cx="67" cy="103" r="1.8" /></g>{/if}
  {#if has('woolly')}<path d="M27 86q33 22 66 0l3 9q-36 24-72 0z" fill="#2f7fb8" /><path d="M38 95l11 4-2 15-11-2z" fill="#2f7fb8" /><path d="M52 100l-1-7M66 100l1-7M80 97l2-7" stroke="#e8f4fb" /><path d="M37 107l10 2" stroke="#e8f4fb" />{/if}
  {#if has('goggles')}<path d="M22 52h76v9H22z" fill="#7a5230" /><g fill="#8fd4e8dd"><circle cx="46" cy="57" r="12.5" /><circle cx="74" cy="57" r="12.5" /></g><path d="M39 53l6-5M67 53l6-5" stroke="#fff" />{/if}
  {#if has('sunnies')}<g fill="#f08a24"><circle cx="46" cy="57" r="11.5" /><circle cx="74" cy="57" r="11.5" /></g><path d="M57 56q3-3 6 0" fill="none" /><path d="M40 55l6-5M68 55l6-5" stroke="#ffe0b8" />{/if}
  <g transform={kind === 'rabbit' ? 'translate(26 11) rotate(24 60 28)' : kind === 'dog' ? 'translate(0 1)' : ''}>
    {#if has('party')}<path d="M45 30L60 2l15 28q-15 6-30 0z" fill="#e0599b" /><path d="M54 14l10 5M49 23l20 6" stroke="#ffe08a" stroke-width="3" /><circle cx="60" cy="4" r="4" fill="#ffe08a" />{/if}
    {#if has('beanie')}<path d="M39 30q1-22 21-22t21 22z" fill="#2f9e74" /><path d="M36 27h48v8H36z" fill="#d9f2e6" /><circle cx="60" cy="7" r="5.5" fill="#d9f2e6" />{/if}
    {#if has('flower')}<g fill="#ff9db8"><circle cx="78" cy="22" r="6" /><circle cx="90" cy="22" r="6" /><circle cx="80" cy="33" r="6" /><circle cx="88" cy="33" r="6" /><circle cx="84" cy="16" r="6" /></g><circle cx="84" cy="25" r="5" fill="#ffe08a" />{/if}
    {#if has('cap')}<path d="M41 30q0-20 19-20t19 20z" fill="#3b6fd8" /><path d="M58 30h36q2 5-4 6-14-3-32-1z" fill="#24489a" /><circle cx="60" cy="10" r="2.5" fill="#24489a" />{/if}
    {#if has('top')}<path d="M44 28V4h32v24z" fill="#2b3350" /><path d="M44 20h32v7H44z" fill="#d6455d" /><path d="M34 28h52v5H34z" fill="#2b3350" />{/if}
    {#if has('pirate')}<path d="M30 30q-2-10 10-16Q50 4 60 4t20 10q12 6 10 16-30-10-60 0z" fill="#232a40" /><circle cx="60" cy="15" r="5" fill="#fff" /><path d="M52 23l16-5M52 18l16 5" stroke="#fff" />{/if}
    {#if has('wizard')}<path d="M42 28L64-2l14 30z" fill="#4a3aa8" /><path d="M32 28q28-8 56 0l-3 6q-25-6-50 0z" fill="#4a3aa8" /><path d="M60 11l1.5 3.5 3.5.5-2.5 2.5.5 3.5-3-2-3 2 .5-3.5-2.5-2.5 3.5-.5z" fill="#f2c230" stroke="none" /><circle cx="69" cy="22" r="1.8" fill="#f2c230" stroke="none" />{/if}
    {#if has('blossom')}<path d="M36 30q24-14 50-2" fill="none" stroke="#7a5230" stroke-width="3" /><g fill="#ffb3c9"><circle cx="42" cy="26" r="6" /><circle cx="56" cy="20" r="6.5" /><circle cx="70" cy="21" r="6" /><circle cx="82" cy="27" r="5.5" /></g><g fill="#ffe08a" stroke="none"><circle cx="42" cy="26" r="2" /><circle cx="56" cy="20" r="2" /><circle cx="70" cy="21" r="2" /><circle cx="82" cy="27" r="2" /></g>{/if}
    {#if has('leaf')}<path d="M60 30Q42 26 46 6q20 0 20 16z" fill="#d9772b" /><path d="M60 30Q62 12 82 12q2 16-16 20z" fill="#dba52b" /><path d="M60 30L51 13M62 30l13-13" stroke-width="1.6" />{/if}
    {#if has('witch')}<path d="M44 28L66-2l10 30z" fill="#2b2440" /><path d="M43 23h33v6H43z" fill="#f08a24" /><path d="M30 29q30-7 60 0l-4 5q-26-5-52 0z" fill="#2b2440" />{/if}
    {#if has('santa')}<path d="M40 28Q44 4 64 4q18 2 22 20l-8 2q-4-8-8-8l6 10z" fill="#d6344c" /><path d="M36 26h48v8H36z" fill="#fff" /><circle cx="83" cy="26" r="5.5" fill="#fff" />{/if}
    {#if has('sparkle')}<path d="M45 30L60 2l15 28q-15 6-30 0z" fill="#26356e" /><g fill="#f2c230" stroke="none"><circle cx="58" cy="14" r="2" /><circle cx="64" cy="21" r="2" /><circle cx="54" cy="25" r="2" /></g><circle cx="60" cy="3" r="4" fill="#f2c230" />{/if}
    {#if has('cake')}<path d="M42 32V18h36v14q-18 5-36 0z" fill="#ffd3e0" /><path d="M42 20q4 7 9 0 4 7 9 0 4 7 9 0 5 7 9 0v-4H42z" fill="#fff" /><path d="M60 16V7" stroke="#4a7de0" stroke-width="3.5" /><circle cx="60" cy="3" r="2.8" fill="#f2c230" />{/if}
    {#if has('crown')}<path d="M40 32l-3-22 12 10L60 5l11 15 12-10-3 22z" fill="#f2c230" /><g fill="#d6455d"><circle cx="60" cy="25" r="3" /><circle cx="49" cy="26" r="2.2" /><circle cx="71" cy="26" r="2.2" /></g>{/if}
  </g>
</g>
