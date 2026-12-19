import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runValidateData } from '../tools/validate-data';

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'emakeup-validate-'));
  fs.cpSync('public/data', path.join(dir, 'data'), { recursive: true });
  fs.cpSync('public/assets', path.join(dir, 'assets'), { recursive: true });
});
const editDoll = (fn: (d: any) => void) => {
  const p = path.join(dir, 'data/dolls/doll-maya.json');
  const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  fn(d);
  fs.writeFileSync(p, JSON.stringify(d));
};

describe('validate-data CLI', () => {
  it('shipped data passes', async () => {
    const r = await runValidateData(dir);
    expect(r.ok).toBe(true);
    expect(r.lines[0]).toBe('OK: 2 dolls, 10 categories, 100 items');
  });
  it('fails on a missing image file', async () => {
    fs.rmSync(path.join(dir, 'assets/dolls/doll-maya/thumbs/hair-long-black.png'));
    const r = await runValidateData(dir);
    expect(r.ok).toBe(false);
    expect(r.lines.join('\n')).toContain('missing file "assets/dolls/doll-maya/thumbs/hair-long-black.png"');
  });
  it('fails on an item with an unknown slot', async () => {
    editDoll((d) => { d.items[0].slot = 'hat'; });
    const r = await runValidateData(dir);
    expect(r.ok).toBe(false);
    expect(r.lines.join('\n')).toContain('unknown category "hat"');
  });
  it('fails on a duplicate id', async () => {
    editDoll((d) => { d.items[1].id = d.items[0].id; });
    const r = await runValidateData(dir);
    expect(r.ok).toBe(false);
    expect(r.lines.join('\n')).toContain('duplicate id');
  });
  it('fails on a missing manifest', async () => {
    fs.rmSync(path.join(dir, 'data/manifest.json'));
    const r = await runValidateData(dir);
    expect(r.ok).toBe(false);
  });
});
