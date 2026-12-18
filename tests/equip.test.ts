import { describe, it, expect } from 'vitest';
import { equip, remove, defaultEquipped, normalizeEquipped } from '../src/state/equip';
import { categories, doll } from './fixtures';

const cats = categories();
const d = doll();
const start = () => defaultEquipped(d, cats);

describe('equip', () => {
  it('equip into empty slot', () => {
    expect(equip(start(), d, cats, 'top-a').top).toBe('top-a');
  });
  it('equip replaces item in same slot', () => {
    expect(equip(start(), d, cats, 'hair-b').hair).toBe('hair-b');
  });
  it('dress removes top', () => {
    const s = equip(equip(start(), d, cats, 'top-a'), d, cats, 'dress-a');
    expect(s.top).toBeNull();
    expect(s.dress).toBe('dress-a');
  });
  it('top removes dress', () => {
    const s = equip(equip(start(), d, cats, 'dress-a'), d, cats, 'top-a');
    expect(s.dress).toBeNull();
    expect(s.top).toBe('top-a');
  });
  it('bottom survives dress', () => {
    const s = equip(equip(start(), d, cats, 'bottom-a'), d, cats, 'dress-a');
    expect(s.bottom).toBe('bottom-a');
  });
  it('equipping worn item returns same reference', () => {
    const s = equip(start(), d, cats, 'top-a');
    expect(equip(s, d, cats, 'top-a')).toBe(s);
  });
  it('unknown item returns same reference', () => {
    const s = start();
    expect(equip(s, d, cats, 'nope')).toBe(s);
  });
  it('excludes on a required slot is ignored', () => {
    const weird = { ...d, items: [...d.items, { id: 'weird', slot: 'top', name: 'w', thumb: 't', parts: [{ src: 's', z: 1 }], excludes: ['hair'] }] };
    const s = equip(start(), weird, cats, 'weird');
    expect(s.hair).toBe('hair-a');
    expect(s.top).toBe('weird');
  });
  it('does not mutate its input', () => {
    const s = start();
    const frozen = Object.freeze({ ...s });
    expect(() => equip(frozen, d, cats, 'top-a')).not.toThrow();
  });
  it('remove clears optional slot', () => {
    const s = equip(start(), d, cats, 'top-a');
    expect(remove(s, cats, 'top').top).toBeNull();
  });
  it('remove on required slot returns same reference', () => {
    const s = start();
    expect(remove(s, cats, 'hair')).toBe(s);
  });
  it('remove on already empty slot returns same reference', () => {
    const s = start();
    expect(remove(s, cats, 'top')).toBe(s);
  });
  it('defaultEquipped has every category key', () => {
    expect(start()).toEqual({ hair: 'hair-a', lipstick: null, bottom: null, top: null, dress: null, shoes: null });
  });
});

describe('normalizeEquipped', () => {
  it('undefined stored → defaults', () => {
    expect(normalizeEquipped(undefined, d, cats)).toEqual(start());
  });
  it('key absent → default, key null → empty', () => {
    const withDefault = { ...d, defaults: { ...d.defaults, lipstick: 'lipstick-a' } };
    const r = normalizeEquipped({ lipstick: null }, withDefault, cats);
    expect(r.lipstick).toBeNull();
    expect(r.hair).toBe('hair-a');
    expect(normalizeEquipped({}, withDefault, cats).lipstick).toBe('lipstick-a');
  });
  it('stale item id → default', () => {
    expect(normalizeEquipped({ hair: 'hair-zzz' }, d, cats).hair).toBe('hair-a');
  });
  it('item of wrong slot → default/null', () => {
    expect(normalizeEquipped({ top: 'dress-a' }, d, cats).top).toBeNull();
  });
  it('required slot stored null → default', () => {
    expect(normalizeEquipped({ hair: null }, d, cats).hair).toBe('hair-a');
  });
  it('dress and top both stored → later in category order dropped', () => {
    const r = normalizeEquipped({ top: 'top-a', dress: 'dress-a' }, d, cats);
    expect(r.top).toBe('top-a');
    expect(r.dress).toBeNull();
  });
  it('non-string value treated as stale', () => {
    expect(normalizeEquipped({ hair: 42 }, d, cats).hair).toBe('hair-a');
  });
  it('ignores keys that are not categories', () => {
    expect(normalizeEquipped({ banana: 'x' }, d, cats)).not.toHaveProperty('banana');
  });
});
