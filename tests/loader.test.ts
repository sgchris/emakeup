import { describe, it, expect, vi, afterEach } from 'vitest';
import { collectGameData, fetchJsonReader } from '../src/data/loader';
import { rawCategories, rawDoll } from './fixtures';

function files(mutate?: (f: Record<string, any>) => void) {
  const f: Record<string, any> = {
    'data/manifest.json': { schemaVersion: 1, categories: 'data/categories.json', dolls: [{ id: 'doll-a', file: 'data/dolls/doll-a.json' }] },
    'data/categories.json': rawCategories(),
    'data/dolls/doll-a.json': rawDoll(),
  };
  mutate?.(f);
  return async (p: string) => {
    if (!(p in f)) throw new Error('HTTP 404');
    return f[p];
  };
}
afterEach(() => vi.unstubAllGlobals());

describe('collectGameData', () => {
  it('returns data for valid inputs', async () => {
    const r = await collectGameData(files());
    expect(r.issues).toEqual([]);
    expect(r.data?.dolls.map((d) => d.id)).toEqual(['doll-a']);
    expect(r.data?.categories).toHaveLength(6);
  });
  it('missing doll file is fatal with "could not read file"', async () => {
    const r = await collectGameData(files((f) => { delete f['data/dolls/doll-a.json']; }));
    expect(r.data).toBeNull();
    expect(r.issues[0]?.severity).toBe('fatal');
    expect(r.issues[0]?.message).toContain('could not read file');
  });
  it('recoverable item issue keeps data and reports the issue', async () => {
    const r = await collectGameData(files((f) => { f['data/dolls/doll-a.json'].items[2].slot = 'hat'; }));
    expect(r.data?.dolls[0]?.items).toHaveLength(6);
    expect(r.issues.some((i) => i.severity === 'recoverable')).toBe(true);
  });
  it('missing manifest is fatal', async () => {
    const r = await collectGameData(files((f) => { delete f['data/manifest.json']; }));
    expect(r.data).toBeNull();
    expect(r.issues[0]?.message).toContain('could not read file');
  });
  it('invalid categories are fatal', async () => {
    const r = await collectGameData(files((f) => { f['data/categories.json'].categories[0].side = 'middle'; }));
    expect(r.data).toBeNull();
  });
});

describe('fetchJsonReader', () => {
  it("requests with cache: 'no-cache'", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
    vi.stubGlobal('fetch', fetchMock);
    await fetchJsonReader('http://localhost/app/')('data/x.json');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toBe('http://localhost/app/data/x.json');
    expect(init.cache).toBe('no-cache');
  });
  it('throws on HTTP 404', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}) })));
    await expect(fetchJsonReader('http://localhost/')('data/x.json')).rejects.toThrow('HTTP 404');
  });
});
