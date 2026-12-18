import type { Category, Doll, GameData } from '../types';
import { formatIssue, validateCategories, validateDoll, validateManifest, type Issue } from './validate';

export type ReadJson = (path: string) => Promise<unknown>;
export interface CollectResult { data: GameData | null; issues: Issue[] }

export { formatIssue };

async function read(readJson: ReadJson, file: string, issues: Issue[]): Promise<{ ok: boolean; raw: unknown }> {
  try {
    return { ok: true, raw: await readJson(file) };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    issues.push({ file, path: '', message: `could not read file (${msg})`, severity: 'fatal' });
    return { ok: false, raw: null };
  }
}

export async function collectGameData(readJson: ReadJson, manifestPath = 'data/manifest.json'): Promise<CollectResult> {
  const issues: Issue[] = [];
  const m = await read(readJson, manifestPath, issues);
  if (!m.ok) return { data: null, issues };
  const manifest = validateManifest(m.raw, manifestPath);
  issues.push(...manifest.issues);
  if (!manifest.value) return { data: null, issues };

  const c = await read(readJson, manifest.value.categories, issues);
  let categories: Category[] | null = null;
  if (c.ok) {
    const v = validateCategories(c.raw, manifest.value.categories);
    issues.push(...v.issues);
    categories = v.value;
  }

  const dolls: Doll[] = [];
  let dollsOk = true;
  for (const entry of manifest.value.dolls) {
    const d = await read(readJson, entry.file, issues);
    if (!d.ok) { dollsOk = false; continue; }
    if (!categories) continue; // cannot validate dolls without categories
    const v = validateDoll(d.raw, entry.file, entry.id, categories);
    issues.push(...v.issues);
    if (v.value) dolls.push(v.value); else dollsOk = false;
  }
  const fatal = issues.some((i) => i.severity === 'fatal');
  if (fatal || !categories || !dollsOk) return { data: null, issues };
  return { data: { categories, dolls }, issues };
}

export function fetchJsonReader(baseUrl: string): ReadJson {
  return async (path) => {
    const res = await fetch(new URL(path, baseUrl), { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };
}
