import type { Category, Doll, Item, ItemId } from '../types';

export type Entry = { kind: 'none' } | { kind: 'item'; item: Item };

export function carouselEntries(category: Category, doll: Doll): Entry[] {
  const items: Entry[] = doll.items.filter((i) => i.slot === category.id).map((item) => ({ kind: 'item', item }));
  return category.required ? items : [{ kind: 'none' }, ...items];
}

export function indexOfEquipped(entries: Entry[], equippedId: ItemId | null): number {
  const idx = entries.findIndex((e) => isEntryEquipped(e, equippedId));
  return idx >= 0 ? idx : 0;
}

export function stepIndex(index: number, delta: -1 | 1, length: number): number {
  if (length <= 0) return 0;
  return (index + delta + length) % length;
}

export function isEntryEquipped(entry: Entry, equippedId: ItemId | null): boolean {
  return entry.kind === 'none' ? equippedId === null : entry.item.id === equippedId;
}
