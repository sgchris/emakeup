import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { num, darken, smoothClosedPath } from '../tools/generate-art/svg';
import { BODIES, halfWidthAt } from '../tools/generate-art/bodies';
import { generateArt } from '../tools/generate-art/index';

function tmp() { return fs.mkdtempSync(path.join(os.tmpdir(), 'emakeup-art-')); }
function listFiles(dir: string, base = dir): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? listFiles(full, base) : [path.relative(base, full).replaceAll('\\', '/')];
  }).sort();
}

let cache: string | null = null;
function generated(): string {
  if (!cache) { cache = tmp(); generateArt(cache); }
  return cache;
}

describe('svg helpers', () => {
  it('num formats to at most 2 decimals', () => {
    expect(num(1.006)).toBe('1.01');
    expect(num(2)).toBe('2');
    expect(num(2.5)).toBe('2.5');
    expect(num(-0)).toBe('0');
  });
  it('darken multiplies channels', () => {
    expect(darken('#ffffff')).toBe('#bfbfbf');
  });
  it('smoothClosedPath starts with M and ends with Z', () => {
    const d = smoothClosedPath([[0, 0], [10, 0], [10, 10], [0, 10]]);
    expect(d.startsWith('M')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
  });
});

describe('bodies', () => {
  it('BODIES matches the anchor table', () => {
    const tan = BODIES.find((b) => b.id === 'doll-tan')!;
    expect(tan.hip.half).toBe(115);
    expect(tan.feetBottom).toBe(1130);
    expect(BODIES.map((b) => b.id)).toEqual(['doll-light', 'doll-tan']);
  });
  it('halfWidthAt interpolates between waist and hip', () => {
    expect(halfWidthAt(BODIES[0]!, 660)).toBeCloseTo(72.5);
  });
});

describe('generateArt foundation', () => {
  it('writes body, underwear and icons', () => {
    const root = generated();
    for (const id of ['doll-light', 'doll-tan']) {
      for (const f of ['body', 'underwear']) expect(fs.existsSync(path.join(root, `assets/dolls/${id}/${f}.svg`))).toBe(true);
    }
    const body = fs.readFileSync(path.join(root, 'assets/dolls/doll-light/body.svg'), 'utf8');
    expect(body).toContain('viewBox="0 0 600 1200"');
    expect(body.toLowerCase()).toContain('#ffe0cc');
    for (const i of ['hair', 'eyeshadow', 'lipstick', 'nails', 'bottom', 'top', 'dress', 'shoes', 'necklace', 'earrings', 'home', 'reset', 'check', 'arrow-left', 'arrow-right', 'none']) {
      expect(fs.existsSync(path.join(root, `assets/icons/${i}.svg`))).toBe(true);
    }
  });
  it('generateArt is deterministic', () => {
    const a = generated();
    const b = tmp();
    generateArt(b);
    const fa = listFiles(a), fb = listFiles(b);
    expect(fa).toEqual(fb);
    for (const f of fa) expect(fs.readFileSync(path.join(a, f)).equals(fs.readFileSync(path.join(b, f)))).toBe(true);
  });
});

import { CATALOG } from '../tools/generate-art/catalog';

describe('catalog and drawers (hair, makeup, jewelry)', () => {
  const count = (slot: string) => CATALOG.filter((c) => c.slot === slot).length;
  it('CATALOG has 54 items: 6×hair, eyeshadow, lipstick, nails; 5×the rest', () => {
    expect(CATALOG).toHaveLength(54);
    for (const s of ['hair', 'eyeshadow', 'lipstick', 'nails']) expect(count(s)).toBe(6);
    for (const s of ['bottom', 'top', 'dress', 'shoes', 'necklace', 'earrings']) expect(count(s)).toBe(5);
  });
  it('every hair item writes back and front files for both dolls', () => {
    const root = generated();
    for (const b of BODIES) for (const h of CATALOG.filter((c) => c.slot === 'hair')) {
      for (const part of ['back', 'front']) {
        expect(fs.existsSync(path.join(root, `assets/dolls/${b.id}/${h.id}-${part}.svg`))).toBe(true);
      }
    }
  });
  it('natural hair uses the doll hair colour', () => {
    const svg = fs.readFileSync(path.join(generated(), 'assets/dolls/doll-tan/hair-bob-back.svg'), 'utf8');
    expect(svg).toContain('#4a2c1e');
  });
  it('front hair never reaches below head.cy - 20', () => {
    const root = generated();
    for (const b of BODIES) for (const h of CATALOG.filter((c) => c.slot === 'hair')) {
      const svg = fs.readFileSync(path.join(root, `assets/dolls/${b.id}/${h.id}-front.svg`), 'utf8');
      const limit = b.head.cy - 20;
      const ys: number[] = [];
      for (const m of svg.matchAll(/<path [^>]*?d="([^"]+)"/g)) {
        const nums = m[1]!.match(/-?\d+(\.\d+)?/g)!.map(Number);
        for (let i = 1; i < nums.length; i += 2) ys.push(nums[i]!);
      }
      for (const m of svg.matchAll(/<circle [^>]*?cy="([^"]+)" r="([^"]+)"/g)) ys.push(Number(m[1]) + Number(m[2]));
      expect(ys.length).toBeGreaterThan(0);
      for (const y of ys) expect(y, `${b.id} ${h.id}`).toBeLessThanOrEqual(limit);
    }
  });
  it('makeup and jewelry write one file per doll and item', () => {
    const root = generated();
    for (const b of BODIES) for (const c of CATALOG.filter((x) => ['eyeshadow', 'lipstick', 'nails', 'necklace', 'earrings'].includes(x.slot))) {
      expect(fs.existsSync(path.join(root, `assets/dolls/${b.id}/${c.id}.svg`)), c.id).toBe(true);
    }
  });
});

import { validateDoll, validateCategories } from '../src/data/validate';

describe('full generation (clothes, shoes, thumbs, portraits, doll JSON)', () => {
  const dir = (id: string) => path.join(generated(), `assets/dolls/${id}`);
  it('writes 60 part files, 54 thumbs and a portrait per doll', () => {
    for (const b of BODIES) {
      const top = fs.readdirSync(dir(b.id)).filter((f) => f.endsWith('.svg'));
      const itemParts = top.filter((f) => !['body.svg', 'underwear.svg', 'portrait.svg'].includes(f));
      expect(itemParts).toHaveLength(60);
      expect(top).toEqual(expect.arrayContaining(['body.svg', 'underwear.svg', 'portrait.svg']));
      expect(fs.readdirSync(path.join(dir(b.id), 'thumbs'))).toHaveLength(54);
    }
  });
  it('thumbs are square 320 and portrait is 640x960', () => {
    const t = fs.readFileSync(path.join(dir('doll-tan'), 'thumbs/dress-pink-princess.svg'), 'utf8');
    expect(t).toContain('width="320" height="320"');
    const p = fs.readFileSync(path.join(dir('doll-light'), 'portrait.svg'), 'utf8');
    expect(p).toContain('width="640" height="960"');
  });
  it('doll JSON lists 54 items with correct z and excludes', () => {
    const j = JSON.parse(fs.readFileSync(path.join(generated(), 'data/dolls/doll-light.json'), 'utf8'));
    expect(j.items).toHaveLength(54);
    const rainbow = j.items.find((i: any) => i.id === 'dress-rainbow');
    expect(rainbow.excludes).toEqual(['top']);
    expect(rainbow.parts[0].z).toBe(400);
    expect(j.items.find((i: any) => i.id === 'top-striped').excludes).toEqual(['dress']);
    expect(j.items.find((i: any) => i.id === 'hair-curly').parts.map((p: any) => p.z)).toEqual([10, 800]);
    expect(j.items.find((i: any) => i.id === 'dress-pink-princess').name).toBe('Pink Princess Dress');
  });
  it('generated doll JSON passes validateDoll with zero issues', () => {
    const cats = validateCategories(JSON.parse(fs.readFileSync('public/data/categories.json', 'utf8')), 'categories.json').value!;
    for (const b of BODIES) {
      const raw = JSON.parse(fs.readFileSync(path.join(generated(), `data/dolls/${b.id}.json`), 'utf8'));
      const r = validateDoll(raw, `${b.id}.json`, b.id, cats);
      expect(r.issues).toEqual([]);
      expect(r.value?.items).toHaveLength(54);
    }
  });
});
