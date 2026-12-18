import type { Category, Doll, Equipped } from '../types';
import { defaultEquipped, normalizeEquipped } from './equip';

export const STORAGE_KEY = 'emakeup.v1';

export interface StorageLike { getItem(key: string): string | null; setItem(key: string, value: string): void }
export interface SaveFile {
  schemaVersion: 1;
  lastDollId: string | null;
  dolls: Record<string, { equipped: Record<string, string | null> }>;
}

/** Never throws. Keeps an in-memory copy so the game works even when the backing store fails. */
export function createSafeStorage(backing: StorageLike | null): StorageLike {
  const memory = new Map<string, string>();
  return {
    getItem(key) {
      const m = memory.get(key);
      if (m !== undefined) return m;
      try { return backing ? backing.getItem(key) : null; } catch { return null; }
    },
    setItem(key, value) {
      memory.set(key, value);
      try { backing?.setItem(key, value); } catch { /* private mode / quota: stay in memory */ }
    },
  };
}

export function getBrowserStorage(): StorageLike {
  let backing: StorageLike | null = null;
  try {
    backing = typeof window === 'undefined' ? null : window.localStorage;
  } catch { backing = null; }
  return createSafeStorage(backing);
}

const emptySave = (): SaveFile => ({ schemaVersion: 1, lastDollId: null, dolls: {} });
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function readSave(storage: StorageLike): SaveFile {
  let parsed: unknown;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return emptySave();
    parsed = JSON.parse(raw);
  } catch { return emptySave(); }
  if (!isObj(parsed) || parsed.schemaVersion !== 1) return emptySave();
  const out = emptySave();
  if (typeof parsed.lastDollId === 'string') out.lastDollId = parsed.lastDollId;
  if (isObj(parsed.dolls)) {
    for (const [id, entry] of Object.entries(parsed.dolls)) {
      if (!isObj(entry) || !isObj(entry.equipped)) continue;
      const equipped: Record<string, string | null> = {};
      for (const [slot, v] of Object.entries(entry.equipped)) {
        if (typeof v === 'string' || v === null) equipped[slot] = v;
      }
      out.dolls[id] = { equipped };
    }
  }
  return out;
}

function write(storage: StorageLike, save: SaveFile) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch { /* ignore */ }
}

export function loadEquipped(storage: StorageLike, doll: Doll, categories: Category[]): Equipped {
  return normalizeEquipped(readSave(storage).dolls[doll.id]?.equipped, doll, categories);
}

export function saveEquipped(storage: StorageLike, dollId: string, equipped: Equipped): void {
  const save = readSave(storage);
  save.dolls[dollId] = { equipped: { ...equipped } };
  write(storage, save);
}

export function saveLastDoll(storage: StorageLike, dollId: string): void {
  const save = readSave(storage);
  save.lastDollId = dollId;
  write(storage, save);
}

export function resetEquipped(storage: StorageLike, doll: Doll, categories: Category[]): Equipped {
  const e = defaultEquipped(doll, categories);
  saveEquipped(storage, doll.id, e);
  return e;
}
