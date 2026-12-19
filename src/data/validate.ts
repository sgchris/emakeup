import type { BaseItem, Category, Doll, FocusPoint, Item, Manifest, ManifestDoll, Part } from '../types';

export const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export type Severity = 'fatal' | 'recoverable';
export interface Issue { file: string; path: string; message: string; severity: Severity }

export function formatIssue(i: Issue): string {
  return `${i.file} ${i.path}: ${i.message}`;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const describe = (v: unknown): string => (typeof v === 'string' ? JSON.stringify(v) : String(v));

class Collector {
  issues: Issue[] = [];
  constructor(readonly file: string) {}
  fatal(path: string, message: string) { this.issues.push({ file: this.file, path, message, severity: 'fatal' }); }
  soft(path: string, message: string) { this.issues.push({ file: this.file, path, message, severity: 'recoverable' }); }
  get hasFatal() { return this.issues.some((i) => i.severity === 'fatal'); }
}

function checkSchema(c: Collector, raw: Record<string, unknown>) {
  if (raw.schemaVersion !== 1) c.fatal('schemaVersion', `expected 1, got ${describe(raw.schemaVersion)}`);
}

function checkId(c: Collector, path: string, id: unknown): id is string {
  if (!isString(id) || !ID_PATTERN.test(id)) {
    c.fatal(path, `invalid id ${describe(id)} (use lowercase letters, digits and dashes)`);
    return false;
  }
  return true;
}

export function validateManifest(raw: unknown, file: string): { value: Manifest | null; issues: Issue[] } {
  const c = new Collector(file);
  if (!isObject(raw)) { c.fatal('', 'root must be an object'); return { value: null, issues: c.issues }; }
  checkSchema(c, raw);
  if (!isString(raw.categories)) c.fatal('categories', 'must be a string path');
  const dolls: ManifestDoll[] = [];
  if (!Array.isArray(raw.dolls)) c.fatal('dolls', 'must be an array');
  else {
    const seen = new Set<string>();
    raw.dolls.forEach((d, i) => {
      if (!isObject(d)) { c.fatal(`dolls[${i}]`, 'must be an object'); return; }
      const idOk = checkId(c, `dolls[${i}].id`, d.id);
      if (!isString(d.file)) c.fatal(`dolls[${i}].file`, 'must be a string path');
      if (idOk && seen.has(d.id as string)) c.fatal(`dolls[${i}].id`, `duplicate id "${d.id}"`);
      if (idOk) seen.add(d.id as string);
      if (idOk && isString(d.file)) dolls.push({ id: d.id as string, file: d.file });
    });
  }
  if (c.hasFatal) return { value: null, issues: c.issues };
  return { value: { schemaVersion: 1, categories: raw.categories as string, dolls }, issues: c.issues };
}

const MIN_TAB_GAP = 0.2; // 112 px tabs on a 624 px tab area

export function validateCategories(raw: unknown, file: string): { value: Category[] | null; issues: Issue[] } {
  const c = new Collector(file);
  if (!isObject(raw)) { c.fatal('', 'root must be an object'); return { value: null, issues: c.issues }; }
  checkSchema(c, raw);
  const out: Category[] = [];
  if (!Array.isArray(raw.categories)) c.fatal('categories', 'must be an array');
  else {
    const seen = new Set<string>();
    raw.categories.forEach((r, i) => {
      const p = `categories[${i}]`;
      if (!isObject(r)) { c.fatal(p, 'must be an object'); return; }
      const idOk = checkId(c, `${p}.id`, r.id);
      if (idOk) {
        if (seen.has(r.id as string)) c.fatal(`${p}.id`, `duplicate id "${r.id}"`);
        seen.add(r.id as string);
      }
      if (!isString(r.name)) c.fatal(`${p}.name`, 'must be a string');
      if (!isString(r.icon)) c.fatal(`${p}.icon`, 'must be a string path');
      if (r.side !== 'left' && r.side !== 'right') c.fatal(`${p}.side`, `must be "left" or "right", got ${describe(r.side)}`);
      if (!isNum(r.tabY) || r.tabY < 0 || r.tabY > 1) c.fatal(`${p}.tabY`, `must be a number between 0 and 1, got ${describe(r.tabY)}`);
      if (r.required !== undefined && typeof r.required !== 'boolean') c.fatal(`${p}.required`, 'must be true or false');
      if (idOk && isString(r.name) && isString(r.icon) && (r.side === 'left' || r.side === 'right') && isNum(r.tabY)) {
        out.push({ id: r.id as string, name: r.name, icon: r.icon, side: r.side, tabY: r.tabY, required: r.required === true });
      }
    });
    // check 10: spacing per side
    for (const side of ['left', 'right'] as const) {
      const tabs = out.filter((x) => x.side === side).sort((a, b) => a.tabY - b.tabY);
      for (let k = 1; k < tabs.length; k++) {
        const a = tabs[k - 1]!, b = tabs[k]!;
        const gap = b.tabY - a.tabY;
        if (gap < MIN_TAB_GAP - 1e-9) {
          c.fatal('categories', `tabs "${a.id}" and "${b.id}" are only ${Math.round(gap * 1000) / 1000} apart (minimum ${MIN_TAB_GAP})`);
        }
      }
    }
  }
  if (c.hasFatal) return { value: null, issues: c.issues };
  return { value: out, issues: c.issues };
}

/** Validates a parts array. Returns parts or null, reporting errors through `report`. */
function checkParts(raw: unknown, path: string, report: (p: string, m: string) => void): Part[] | null {
  if (!Array.isArray(raw) || raw.length < 1) { report(path, 'must be an array with at least one part'); return null; }
  const parts: Part[] = [];
  let ok = true;
  raw.forEach((r, i) => {
    if (!isObject(r)) { report(`${path}[${i}]`, 'must be an object'); ok = false; return; }
    if (!isString(r.src)) { report(`${path}[${i}].src`, 'must be a string path'); ok = false; }
    if (!isInt(r.z)) { report(`${path}[${i}].z`, `must be an integer, got ${describe(r.z)}`); ok = false; }
    if (isString(r.src) && isInt(r.z)) parts.push({ src: r.src, z: r.z });
  });
  return ok ? parts : null;
}

export function validateDoll(raw: unknown, file: string, expectedId: string, categories: Category[]):
  { value: Doll | null; issues: Issue[] } {
  const c = new Collector(file);
  if (!isObject(raw)) { c.fatal('', 'root must be an object'); return { value: null, issues: c.issues }; }
  checkSchema(c, raw);
  if (checkId(c, 'id', raw.id) && raw.id !== expectedId) c.fatal('id', `expected "${expectedId}", got "${raw.id}"`);
  if (!isString(raw.name)) c.fatal('name', 'must be a string');
  if (!isString(raw.portrait)) c.fatal('portrait', 'must be a string path');
  const cv = raw.canvas;
  if (!isObject(cv) || !isInt(cv.width) || !isInt(cv.height) || cv.width <= 0 || cv.height <= 0) {
    c.fatal('canvas', 'width and height must be positive integers');
  }
  const catById = new Map(categories.map((x) => [x.id, x]));
  const ids = new Set<string>();
  const claimId = (path: string, id: string) => {
    if (ids.has(id)) c.fatal(path, `duplicate id "${id}"`);
    ids.add(id);
  };

  // base
  const base: BaseItem[] = [];
  if (!Array.isArray(raw.base)) c.fatal('base', 'must be an array');
  else {
    raw.base.forEach((r, i) => {
      const p = `base[${i}]`;
      if (!isObject(r)) { c.fatal(p, 'must be an object'); return; }
      if (checkId(c, `${p}.id`, r.id)) claimId(`${p}.id`, r.id);
      if (!isString(r.name)) c.fatal(`${p}.name`, 'must be a string');
      if (r.removable !== false) c.fatal(`${p}.removable`, 'must be false');
      const parts = checkParts(r.parts, `${p}.parts`, (pp, m) => c.fatal(pp, m));
      if (isString(r.id) && isString(r.name) && r.removable === false && parts) {
        base.push({ id: r.id, name: r.name, removable: false, parts });
      }
    });
  }

  // items
  const items: Item[] = [];
  if (!Array.isArray(raw.items)) c.fatal('items', 'must be an array');
  else {
    raw.items.forEach((r, i) => {
      const p = `items[${i}]`;
      if (!isObject(r)) { c.soft(p, 'must be an object; item dropped'); return; }
      const idOk = checkId(c, `${p}.id`, r.id);
      if (idOk) claimId(`${p}.id`, r.id as string);
      let ok = true;
      const drop = (path: string, msg: string) => { c.soft(path, msg); ok = false; };
      if (!isString(r.slot)) drop(`${p}.slot`, 'must be a string');
      else if (!catById.has(r.slot)) drop(`${p}.slot`, `unknown category "${r.slot}"`);
      if (!isString(r.name)) drop(`${p}.name`, 'must be a string');
      if (!isString(r.thumb)) drop(`${p}.thumb`, 'must be a string path');
      const parts = checkParts(r.parts, `${p}.parts`, drop);
      if ('removable' in r) drop(`${p}.removable`, 'is only allowed on base items');
      let excludes: string[] = [];
      if (r.excludes !== undefined) {
        if (!Array.isArray(r.excludes) || !r.excludes.every(isString)) drop(`${p}.excludes`, 'must be an array of category ids');
        else {
          excludes = r.excludes as string[];
          excludes.forEach((e, k) => {
            const ep = `${p}.excludes[${k}]`;
            const cat = catById.get(e);
            if (!cat) drop(ep, `unknown category "${e}"`);
            else if (e === r.slot) drop(ep, `item cannot exclude its own category "${e}"`);
            else if (cat.required) drop(ep, `cannot exclude required category "${e}"`);
          });
        }
      }
      if (ok && idOk && parts) {
        items.push({ id: r.id as string, slot: r.slot as string, name: r.name as string, thumb: r.thumb as string, parts, excludes });
      }
    });
  }

  // defaults
  const defaults: Record<string, string> = {};
  if (!isObject(raw.defaults)) c.fatal('defaults', 'must be an object');
  else {
    for (const [slot, itemId] of Object.entries(raw.defaults)) {
      const it = items.find((x) => x.id === itemId);
      if (!it) c.soft(`defaults.${slot}`, `unknown item ${describe(itemId)}; default removed`);
      else if (it.slot !== slot) c.soft(`defaults.${slot}`, `item "${it.id}" belongs to "${it.slot}", not "${slot}"; default removed`);
      else defaults[slot] = it.id;
    }
  }
  if (isObject(raw.defaults)) {
    for (const cat of categories) {
      if (cat.required && !(cat.id in defaults)) c.fatal(`defaults.${cat.id}`, `required category "${cat.id}" needs a valid default item`);
    }
  }

  // focus
  const focus: Record<string, FocusPoint> = {};
  if (!isObject(raw.focus)) c.fatal('focus', 'must be an object');
  else {
    const slotsWithItems = new Set(items.map((x) => x.slot));
    for (const cat of categories) {
      if (!slotsWithItems.has(cat.id)) continue;
      const f = raw.focus[cat.id];
      const valid = isObject(f) && isNum(f.x) && isNum(f.y) && f.x >= 0 && f.x <= 1 && f.y >= 0 && f.y <= 1;
      if (valid) focus[cat.id] = { x: f.x as number, y: f.y as number };
      else { c.soft(`focus.${cat.id}`, 'missing or invalid focus point; using 0.5, 0.5'); focus[cat.id] = { x: 0.5, y: 0.5 }; }
    }
  }

  if (c.hasFatal) return { value: null, issues: c.issues };
  const canvas = raw.canvas as { width: number; height: number };
  return {
    value: {
      schemaVersion: 1, id: raw.id as string, name: raw.name as string, portrait: raw.portrait as string,
      canvas: { width: canvas.width, height: canvas.height }, base, defaults, focus, items,
    },
    issues: c.issues,
  };
}
