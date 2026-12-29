<script>
  // What's in the air over the town. It's only for show, so it's hidden from screen readers, and it stays still with reduced motion.
  let { season } = $props();
  const many = (n) => Array.from({ length: n }, (_, i) => ({ i, x: (i * 61.8 + 4) % 100, y: (i * 37 + 9) % 88, t: 9 + ((i * 7) % 8), size: 0.7 + ((i * 13) % 7) / 10 }));
</script>

<div class="sky {season.id} {season.day || ''}" aria-hidden="true">
  {#if season.id === 'summer'}<svg class="sun" viewBox="0 0 60 60" width="60" height="60"><circle cx="30" cy="30" r="13" /><path d="M30 5v8M30 47v8M5 30h8M47 30h8M12 12l6 6M42 42l6 6M48 12l-6 6M18 42l-6 6" /></svg>
  {:else}{#each many(26) as f (f.i)}<i style:left="{f.x}%" style:top="{f.y}%" style:--t="{f.t}s" style:--w="-{(f.y / 100) * f.t}s" style:scale={f.size}></i>{/each}{/if}
  {#if season.day === 'halloween'}{#each many(7) as f (f.i)}<svg class="bat" style:left="{f.x}%" style:top="{f.y / 2.4}%" viewBox="0 0 40 18" width="34" height="16"><path d="M20 6l2-3 1 4q8-6 16-3-6 2-6 8-5-3-8 0-3 2-5 5-2-3-5-5-3-3-8 0 0-6-6-8 8-3 16 3l1-4z" /></svg>{/each}
  {:else if season.day === 'christmas'}<div class="lights">{#each { length: 60 } as _, i}<b class="c{i % 4}"></b>{/each}</div>
  {:else if season.day === 'birthday'}<div class="flags">{#each { length: 60 } as _, i}<b class="c{i % 4}"></b>{/each}</div>
  {:else if season.day === 'hogmanay'}{#each many(8) as f (f.i)}<svg class="bang c{f.i % 4}" style:left="{f.x}%" style:top="{f.y / 2}%" style:--w="{f.i * 0.4}s" viewBox="0 0 40 40" width="46" height="46"><path d="M20 14V3M20 26v11M14 20H3M26 20h11M16 16 8 8M24 24l8 8M24 16l8-8M16 24l-8 8" /></svg>{/each}{/if}
</div>

<style>
  .sky { position: absolute; inset: 0; overflow: hidden; pointer-events: none; } i { position: absolute; width: 8px; height: 8px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 1px #b9c6e033; } .spring i { width: 10px; height: 8px; border-radius: 80% 0 80% 0; background: #ffa9c4; box-shadow: none; } .autumn i { width: 12px; height: 9px; border-radius: 0 90% 0 90%; background: #d9772b; box-shadow: none; } .autumn i:nth-child(3n) { background: #b8452c; } .autumn i:nth-child(3n + 1) { background: #dba52b; }
  .sun { position: absolute; right: 22px; top: 8px; fill: #f7c531; stroke: #f7c531; stroke-width: 4; stroke-linecap: round; } .bat { position: absolute; fill: #6b4fa0; } .bang { position: absolute; fill: none; stroke-width: 3; stroke-linecap: round; }
  .lights, .flags { position: absolute; left: 0; top: 0; display: flex; gap: 28px; border-top: 2px solid var(--soft); } b { flex: none; } .lights b { width: 9px; height: 13px; border-radius: 40% 40% 50% 50%; } .flags b { width: 20px; height: 18px; clip-path: polygon(0 0, 100% 0, 50% 100%); } .c0 { background: #e0475f; stroke: #e0475f; } .c1 { background: #f2c230; stroke: #f2c230; } .c2 { background: #2fa877; stroke: #2fa877; } .c3 { background: #4a7de0; stroke: #4a7de0; } .bang { background: none; }
  @media (prefers-reduced-motion: no-preference) {
    i { animation: fall var(--t) linear var(--w) infinite; } @keyframes fall { from { top: -8%; translate: 0 0; rotate: 0deg; } 50% { translate: 14px 0; } to { top: 104%; translate: 0 0; rotate: 220deg; } }
    .bang { animation: bang 2.6s ease-out var(--w) 4; } @keyframes bang { from { scale: 0.2; opacity: 0; } 40% { scale: 1; opacity: 1; } 75% { scale: 1.1; opacity: 0; } to { scale: 1; opacity: 1; } }
  }
</style>
