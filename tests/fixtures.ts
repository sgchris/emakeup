import type { Category, Doll } from '../src/types';

const p = (id: string) => `assets/x/${id}.svg`;

export function rawCategories(): any {
  const c = (id: string, side: string, tabY: number, required = false) => ({
    id, name: id, icon: p(id), side, tabY, required,
  });
  return {
    schemaVersion: 1,
    categories: [
      c('hair', 'left', 0.08, true), c('lipstick', 'right', 0.19), c('bottom', 'left', 0.58),
      c('top', 'left', 0.38), c('dress', 'right', 0.5), c('shoes', 'left', 0.86),
    ],
  };
}

export function rawDoll(): any {
  const item = (id: string, slot: string, z: number, excludes: string[] = []) => ({
    id, slot, name: id, thumb: p(`${id}-thumb`), parts: [{ src: p(id), z }], excludes,
  });
  const hair = (id: string) => ({
    id, slot: 'hair', name: id, thumb: p(`${id}-thumb`), excludes: [],
    parts: [{ src: p(`${id}-back`), z: 10 }, { src: p(`${id}-front`), z: 800 }],
  });
  const focus: Record<string, { x: number; y: number }> = {};
  for (const s of ['hair', 'lipstick', 'bottom', 'top', 'dress', 'shoes']) focus[s] = { x: 0.5, y: 0.3 };
  return {
    schemaVersion: 1, id: 'doll-a', name: 'Doll A', portrait: p('portrait'),
    canvas: { width: 600, height: 1200 },
    base: [
      { id: 'body', name: 'Body', removable: false, parts: [{ src: p('body'), z: 100 }] },
      { id: 'underwear', name: 'Underwear', removable: false, parts: [{ src: p('underwear'), z: 110 }] },
    ],
    defaults: { hair: 'hair-a' },
    focus,
    items: [
      hair('hair-a'), hair('hair-b'), item('lipstick-a', 'lipstick', 130), item('bottom-a', 'bottom', 200),
      item('top-a', 'top', 300, ['dress']), item('dress-a', 'dress', 400, ['top']), item('shoes-a', 'shoes', 500),
    ],
  };
}

export function categories(): Category[] { return rawCategories().categories as Category[]; }
export function doll(): Doll { return rawDoll() as Doll; }
