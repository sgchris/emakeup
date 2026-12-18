import type { Category, Doll, Equipped, ItemId, SlotId } from '../types';

export function defaultEquipped(doll: Doll, categories: Category[]): Equipped {
  const out: Equipped = {};
  for (const c of categories) out[c.id] = doll.defaults[c.id] ?? null;
  return out;
}

export function equip(state: Equipped, doll: Doll, categories: Category[], itemId: ItemId): Equipped {
  const item = doll.items.find((i) => i.id === itemId);
  if (!item) return state;
  const next: Equipped = { ...state, [item.slot]: item.id };
  for (const slotId of item.excludes) {
    const cat = categories.find((c) => c.id === slotId);
    if (cat && !cat.required) next[slotId] = null;
  }
  const changed = Object.keys(next).some((k) => next[k] !== state[k]);
  return changed ? next : state;
}

export function remove(state: Equipped, categories: Category[], slotId: SlotId): Equipped {
  const cat = categories.find((c) => c.id === slotId);
  if (!cat || cat.required) return state;
  if ((state[slotId] ?? null) === null) return state;
  return { ...state, [slotId]: null };
}

/** §6.3 steps 2–5: build a safe, conflict-free look from untrusted stored data. */
export function normalizeEquipped(stored: Record<string, unknown> | undefined, doll: Doll, categories: Category[]): Equipped {
  const out: Equipped = {};
  const itemOf = (id: unknown, slot: SlotId) =>
    typeof id === 'string' ? doll.items.find((i) => i.id === id && i.slot === slot) : undefined;

  for (const c of categories) {
    const fallback = doll.defaults[c.id] ?? null;
    if (!stored || !(c.id in stored)) { out[c.id] = fallback; continue; }
    const v = stored[c.id];
    if (v === null) { out[c.id] = c.required ? fallback : null; continue; }
    out[c.id] = itemOf(v, c.id) ? (v as string) : fallback;
  }

  // conflict pass in category order
  const excluded = new Set<SlotId>();
  for (const c of categories) {
    const id = out[c.id];
    if (id === null || id === undefined) continue;
    if (excluded.has(c.id)) { out[c.id] = c.required ? (doll.defaults[c.id] ?? null) : null; continue; }
    const item = doll.items.find((i) => i.id === id);
    item?.excludes.forEach((s) => excluded.add(s));
  }
  return out;
}
