// Your own order for the menu. Pinned pages come first, and a page that's new since you ordered it goes in its usual place.
export function arrange(list, order = []) {
  const at = new Map(list.map((m) => [m.id, m])), out = order.filter((id) => at.has(id)).map((id) => at.get(id)), known = new Set(out.map((m) => m.id));
  list.forEach((m, i) => { if (known.has(m.id)) return; let k = i - 1; while (k >= 0 && !out.includes(list[k])) k--; out.splice(k < 0 ? 0 : out.indexOf(list[k]) + 1, 0, m); });
  return out;
}
export function ordered(groups, menu) {
  if (!menu) return groups;
  const all = new Map(groups.flatMap((g) => g.modules).map((m) => [m.id, m])), pins = (menu.pins || []).filter((id) => all.has(id) && !all.get(id).fixed), on = new Set(pins);
  return [...(pins.length ? [{ name: 'Pinned', modules: pins.map((id) => all.get(id)) }] : []), ...groups.map((g) => ({ ...g, modules: arrange(g.modules, menu.order).filter((m) => !on.has(m.id)) }))];
}
