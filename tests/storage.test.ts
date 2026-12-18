import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  STORAGE_KEY, createSafeStorage, getBrowserStorage, readSave, loadEquipped,
  saveEquipped, saveLastDoll, resetEquipped, type StorageLike,
} from '../src/state/storage';
import { categories, doll } from './fixtures';

class MapStorage implements StorageLike {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
}
class ThrowingStorage implements StorageLike {
  getItem(): string | null { throw new Error('QuotaExceededError'); }
  setItem(): void { throw new Error('QuotaExceededError'); }
}

const cats = categories();
const d = doll();
afterEach(() => vi.unstubAllGlobals());

describe('storage', () => {
  it('missing key → defaults', () => {
    expect(loadEquipped(new MapStorage(), d, cats).hair).toBe('hair-a');
  });
  it('corrupt JSON → defaults and next save overwrites', () => {
    const s = new MapStorage();
    s.setItem(STORAGE_KEY, '{oops');
    expect(loadEquipped(s, d, cats).hair).toBe('hair-a');
    saveEquipped(s, d.id, loadEquipped(s, d, cats));
    expect(JSON.parse(s.getItem(STORAGE_KEY)!).schemaVersion).toBe(1);
  });
  it('wrong schemaVersion → defaults', () => {
    const s = new MapStorage();
    s.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 2, lastDollId: null, dolls: { 'doll-a': { equipped: { hair: 'hair-b' } } } }));
    expect(loadEquipped(s, d, cats).hair).toBe('hair-a');
  });
  it('root of wrong type → empty save', () => {
    const s = new MapStorage();
    s.setItem(STORAGE_KEY, '[1,2]');
    expect(readSave(s)).toEqual({ schemaVersion: 1, lastDollId: null, dolls: {} });
  });
  it('stale item id → default', () => {
    const s = new MapStorage();
    s.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, lastDollId: null, dolls: { 'doll-a': { equipped: { hair: 'gone', top: 'ghost' } } } }));
    const e = loadEquipped(s, d, cats);
    expect(e.hair).toBe('hair-a');
    expect(e.top).toBeNull();
  });
  it('absent key uses default; stored null stays empty', () => {
    const withDefault = { ...d, defaults: { ...d.defaults, lipstick: 'lipstick-a' } };
    const s = new MapStorage();
    expect(loadEquipped(s, withDefault, cats).lipstick).toBe('lipstick-a');
    s.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, lastDollId: null, dolls: { 'doll-a': { equipped: { lipstick: null } } } }));
    expect(loadEquipped(s, withDefault, cats).lipstick).toBeNull();
  });
  it('dress+top both stored → later in category order dropped', () => {
    const s = new MapStorage();
    s.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, lastDollId: null, dolls: { 'doll-a': { equipped: { top: 'top-a', dress: 'dress-a' } } } }));
    const e = loadEquipped(s, d, cats);
    expect(e.top).toBe('top-a');
    expect(e.dress).toBeNull();
  });
  it('saveEquipped round-trips through loadEquipped', () => {
    const s = new MapStorage();
    const look = { hair: 'hair-b', lipstick: 'lipstick-a', bottom: null, top: null, dress: 'dress-a', shoes: null };
    saveEquipped(s, d.id, look);
    expect(loadEquipped(s, d, cats)).toEqual(look);
  });
  it('saveLastDoll keeps equipped entries', () => {
    const s = new MapStorage();
    saveEquipped(s, d.id, { ...resetEquipped(s, d, cats), hair: 'hair-b' });
    saveLastDoll(s, d.id);
    const save = readSave(s);
    expect(save.lastDollId).toBe('doll-a');
    expect(save.dolls['doll-a']?.equipped.hair).toBe('hair-b');
  });
  it('resetEquipped stores defaults', () => {
    const s = new MapStorage();
    saveEquipped(s, d.id, { hair: 'hair-b', lipstick: 'lipstick-a', bottom: null, top: null, dress: null, shoes: 'shoes-a' });
    const r = resetEquipped(s, d, cats);
    expect(r).toEqual({ hair: 'hair-a', lipstick: null, bottom: null, top: null, dress: null, shoes: null });
    expect(loadEquipped(s, d, cats)).toEqual(r);
  });
  it('drops non string/null values when reading', () => {
    const s = new MapStorage();
    s.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, lastDollId: 5, dolls: { 'doll-a': { equipped: { hair: 7, top: 'top-a' } } } }));
    const save = readSave(s);
    expect(save.lastDollId).toBeNull();
    expect(save.dolls['doll-a']?.equipped).toEqual({ top: 'top-a' });
  });
  it('quota error on write keeps value in memory', () => {
    const s = createSafeStorage(new ThrowingStorage());
    const look = { hair: 'hair-b', lipstick: null, bottom: null, top: 'top-a', dress: null, shoes: null };
    expect(() => saveEquipped(s, d.id, look)).not.toThrow();
    expect(loadEquipped(s, d, cats)).toEqual(look);
  });
  it('getBrowserStorage returns working memory storage when localStorage access throws', () => {
    vi.stubGlobal('window', { get localStorage() { throw new Error('SecurityError'); } });
    const s = getBrowserStorage();
    expect(() => saveLastDoll(s, 'x')).not.toThrow();
    expect(readSave(s).lastDollId).toBe('x');
  });
  it('getBrowserStorage works without window', () => {
    const s = getBrowserStorage();
    expect(() => saveLastDoll(s, 'y')).not.toThrow();
  });
});
