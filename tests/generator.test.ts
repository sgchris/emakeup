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
