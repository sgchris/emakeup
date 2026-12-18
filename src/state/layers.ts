import type { Category, Doll, Equipped, ItemId } from '../types';

export interface LayerSpec { key: string; itemId: ItemId; src: string; rank: number }

interface Candidate { itemId: ItemId; src: string; z: number; group: number; order: number; partIndex: number }

/** §8.2: sort all parts by z; ties: base first, then category order, then part order. */
export function computeLayerStack(doll: Doll, categories: Category[], equipped: Equipped): LayerSpec[] {
  const list: Candidate[] = [];
  doll.base.forEach((b, bi) => b.parts.forEach((p, pi) =>
    list.push({ itemId: b.id, src: p.src, z: p.z, group: 0, order: bi, partIndex: pi })));
  categories.forEach((c, ci) => {
    const id = equipped[c.id];
    if (!id) return;
    const item = doll.items.find((i) => i.id === id);
    if (!item) return;
    item.parts.forEach((p, pi) => list.push({ itemId: item.id, src: p.src, z: p.z, group: 1, order: ci, partIndex: pi }));
  });
  list.sort((a, b) => a.z - b.z || a.group - b.group || a.order - b.order || a.partIndex - b.partIndex);
  return list.map((c, rank) => ({ key: `${c.itemId}#${c.partIndex}`, itemId: c.itemId, src: c.src, rank }));
}
