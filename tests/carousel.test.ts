import { describe, it, expect } from 'vitest';
import { carouselEntries, indexOfEquipped, stepIndex, isEntryEquipped } from '../src/state/carousel';
import { categories, doll } from './fixtures';

const cats = categories();
const cat = (id: string) => cats.find((c) => c.id === id)!;
const d = doll();

describe('carousel', () => {
  it('optional category starts with NONE', () => {
    const e = carouselEntries(cat('top'), d);
    expect(e.map((x) => (x.kind === 'none' ? 'none' : x.item.id))).toEqual(['none', 'top-a']);
  });
  it('required category has no NONE', () => {
    const e = carouselEntries(cat('hair'), d);
    expect(e.map((x) => (x.kind === 'none' ? 'none' : x.item.id))).toEqual(['hair-a', 'hair-b']);
  });
  it('indexOfEquipped: null → NONE index, id → its index, unknown → 0', () => {
    const e = carouselEntries(cat('top'), d);
    expect(indexOfEquipped(e, null)).toBe(0);
    expect(indexOfEquipped(e, 'top-a')).toBe(1);
    expect(indexOfEquipped(e, 'zzz')).toBe(0);
    const h = carouselEntries(cat('hair'), d);
    expect(indexOfEquipped(h, 'hair-b')).toBe(1);
    expect(indexOfEquipped(h, null)).toBe(0);
  });
  it('stepIndex wraps forward and backward', () => {
    expect(stepIndex(2, 1, 3)).toBe(0);
    expect(stepIndex(0, -1, 3)).toBe(2);
    expect(stepIndex(1, 1, 3)).toBe(2);
  });
  it('isEntryEquipped for none and items', () => {
    const e = carouselEntries(cat('top'), d);
    expect(isEntryEquipped(e[0]!, null)).toBe(true);
    expect(isEntryEquipped(e[0]!, 'top-a')).toBe(false);
    expect(isEntryEquipped(e[1]!, 'top-a')).toBe(true);
    expect(isEntryEquipped(e[1]!, null)).toBe(false);
  });
});
