import { describe, it, expect } from 'vitest';
import { validateManifest, validateCategories, validateDoll, formatIssue } from '../src/data/validate';
import { rawCategories, rawDoll, categories } from './fixtures';

const cats = () => categories();
const run = (mut?: (d: any) => void, expectedId = 'doll-a') => {
  const d = rawDoll();
  mut?.(d);
  return validateDoll(d, 'data/dolls/doll-a.json', expectedId, cats());
};
const fatal = (r: { issues: any[] }) => r.issues.filter((i) => i.severity === 'fatal');

describe('validator', () => {
  it('accepts valid fixtures with zero issues', () => {
    const m = validateManifest({ schemaVersion: 1, categories: 'data/categories.json', dolls: [{ id: 'doll-a', file: 'data/dolls/doll-a.json' }] }, 'data/manifest.json');
    expect(m.issues).toEqual([]);
    expect(m.value?.dolls).toHaveLength(1);
    const c = validateCategories(rawCategories(), 'data/categories.json');
    expect(c.issues).toEqual([]);
    expect(c.value).toHaveLength(6);
    const d = run();
    expect(d.issues).toEqual([]);
    expect(d.value?.items).toHaveLength(7);
  });

  it('check 1: schemaVersion 2 is fatal', () => {
    const r = run((d) => { d.schemaVersion = 2; });
    expect(r.value).toBeNull();
    expect(r.issues.some((i) => i.path === 'schemaVersion' && i.severity === 'fatal')).toBe(true);
    expect(r.issues.find((i) => i.path === 'schemaVersion')?.message).toBe('expected 1, got 2');
  });

  it('check 2: bad id pattern is fatal', () => {
    const r = run((d) => { d.items[0].id = 'Hair_A'; });
    expect(fatal(r).length).toBeGreaterThan(0);
    expect(r.value).toBeNull();
  });

  it('check 2: duplicate id across items and base is fatal', () => {
    const r = run((d) => { d.items[0].id = 'body'; });
    expect(r.value).toBeNull();
    expect(r.issues.some((i) => i.message.includes('duplicate id "body"'))).toBe(true);
  });

  it('check 2: doll id must equal manifest id', () => {
    const r = run(undefined, 'doll-b');
    expect(r.value).toBeNull();
    expect(r.issues.some((i) => i.path === 'id')).toBe(true);
  });

  it('check 2: duplicate category id is fatal', () => {
    const raw = rawCategories();
    raw.categories[1].id = 'hair';
    const r = validateCategories(raw, 'data/categories.json');
    expect(r.value).toBeNull();
    expect(r.issues.some((i) => i.message.includes('duplicate id "hair"'))).toBe(true);
  });

  it('check 3: unknown slot drops only that item', () => {
    const r = run((d) => { d.items[2].slot = 'hat'; });
    expect(r.value?.items).toHaveLength(6);
    const i = r.issues.find((x) => x.path === 'items[2].slot');
    expect(i?.severity).toBe('recoverable');
    expect(i?.message).toBe('unknown category "hat"');
  });

  it('check 4: excluding a required slot drops the item', () => {
    const r = run((d) => { d.items[4].excludes = ['hair']; });
    expect(r.value?.items.find((i) => i.id === 'top-a')).toBeUndefined();
    expect(r.issues.some((i) => i.severity === 'recoverable' && i.path.startsWith('items[4].excludes'))).toBe(true);
  });

  it('check 4: excluding own slot drops the item', () => {
    const r = run((d) => { d.items[4].excludes = ['top']; });
    expect(r.value?.items.find((i) => i.id === 'top-a')).toBeUndefined();
  });

  it('check 5: missing required default is fatal', () => {
    const r = run((d) => { d.defaults = {}; });
    expect(r.value).toBeNull();
    expect(r.issues.some((i) => i.path === 'defaults.hair' && i.severity === 'fatal')).toBe(true);
  });

  it('check 5: required default pointing at a dropped item is fatal', () => {
    const r = run((d) => { d.items[0].parts = []; });
    expect(r.value).toBeNull();
    expect(r.issues.some((i) => i.path === 'defaults.hair' && i.severity === 'fatal')).toBe(true);
  });

  it('check 6: optional default to missing item removes the default', () => {
    const r = run((d) => { d.defaults.top = 'top-zzz'; });
    expect(r.value).not.toBeNull();
    expect(r.value?.defaults).not.toHaveProperty('top');
    expect(r.issues.some((i) => i.path === 'defaults.top' && i.severity === 'recoverable')).toBe(true);
  });

  it('check 7: item with zero parts is dropped', () => {
    const r = run((d) => { d.items[3].parts = []; });
    expect(r.value?.items.find((i) => i.id === 'bottom-a')).toBeUndefined();
    expect(r.issues.some((i) => i.severity === 'recoverable' && i.path.startsWith('items[3]'))).toBe(true);
  });

  it('check 7: non-integer z drops the item', () => {
    const r = run((d) => { d.items[3].parts[0].z = 1.5; });
    expect(r.value?.items.find((i) => i.id === 'bottom-a')).toBeUndefined();
  });

  it('check 8: base removable true is fatal', () => {
    const r = run((d) => { d.base[0].removable = true; });
    expect(r.value).toBeNull();
    expect(r.issues.some((i) => i.path === 'base[0].removable' && i.severity === 'fatal')).toBe(true);
  });

  it('check 8: slot item with removable key is dropped', () => {
    const r = run((d) => { d.items[3].removable = false; });
    expect(r.value?.items.find((i) => i.id === 'bottom-a')).toBeUndefined();
    expect(r.issues.some((i) => i.path === 'items[3].removable' && i.severity === 'recoverable')).toBe(true);
  });

  it('check 9: missing focus is recoverable and filled with 0.5,0.5', () => {
    const r = run((d) => { delete d.focus.shoes; });
    expect(r.value?.focus.shoes).toEqual({ x: 0.5, y: 0.5 });
    expect(r.issues.some((i) => i.path === 'focus.shoes' && i.severity === 'recoverable')).toBe(true);
  });

  it('check 10: side "top" is fatal', () => {
    const raw = rawCategories(); raw.categories[0].side = 'top';
    const r = validateCategories(raw, 'c.json');
    expect(r.value).toBeNull();
    expect(r.issues.some((i) => i.path === 'categories[0].side')).toBe(true);
  });

  it('check 10: tabY 1.2 is fatal', () => {
    const raw = rawCategories(); raw.categories[0].tabY = 1.2;
    const r = validateCategories(raw, 'c.json');
    expect(r.value).toBeNull();
    expect(r.issues.some((i) => i.path === 'categories[0].tabY')).toBe(true);
  });

  it('check 10: tabs 0.05 apart on one side are fatal', () => {
    const raw = rawCategories(); raw.categories[3].tabY = 0.61; // top next to bottom (0.58)
    const r = validateCategories(raw, 'c.json');
    expect(r.value).toBeNull();
    expect(r.issues.some((i) => i.severity === 'fatal' && i.message.includes('apart'))).toBe(true);
  });

  it('tab spacing of exactly 0.11 passes despite float error', () => {
    const raw = rawCategories();
    raw.categories[1].tabY = 0.19; raw.categories[4].tabY = 0.30; // right side
    const r = validateCategories(raw, 'c.json');
    expect(r.issues).toEqual([]);
  });

  it('formatIssue renders file, path and message', () => {
    expect(formatIssue({ file: 'data/x.json', path: 'items[0].slot', message: 'unknown category "hat"', severity: 'recoverable' }))
      .toBe('data/x.json items[0].slot: unknown category "hat"');
  });

  it('manifest: dolls must be an array of {id,file}', () => {
    const r = validateManifest({ schemaVersion: 1, categories: 'c.json', dolls: [{ id: 'a' }] }, 'm.json');
    expect(r.value).toBeNull();
    expect(r.issues.length).toBeGreaterThan(0);
    const r2 = validateManifest({ schemaVersion: 1, categories: 'c.json', dolls: 'x' }, 'm.json');
    expect(r2.value).toBeNull();
  });

  it('never throws on garbage input', () => {
    for (const g of [null, 5, 'x', [], undefined]) {
      expect(validateManifest(g, 'f').value).toBeNull();
      expect(validateCategories(g, 'f').value).toBeNull();
      expect(validateDoll(g, 'f', 'a', cats()).value).toBeNull();
    }
  });
});
