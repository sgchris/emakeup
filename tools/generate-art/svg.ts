/** Small deterministic SVG helpers. No Date, no Math.random. */

export function num(n: number): string {
  const r = Math.round(n * 100) / 100;
  return r === 0 ? '0' : String(r);
}

export function darken(hex: string, factor = 0.25): string {
  const h = hex.replace('#', '');
  const ch = [0, 2, 4].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - factor)));
  return '#' + ch.map((c) => c.toString(16).padStart(2, '0')).join('');
}

export function svgDoc(viewBox: string, width: number, height: number, inner: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}">` +
    `<g stroke-linejoin="round" stroke-linecap="round" stroke-width="5">${inner}</g></svg>\n`;
}

type Tag = 'path' | 'ellipse' | 'circle' | 'rect' | 'line' | 'polyline';

function attrValue(v: string | number): string {
  if (typeof v === 'number') return num(v);
  return v.startsWith('#') ? v.toLowerCase() : v;
}

/** One SVG element. When `fill` is given and attrs has no `stroke`, adds fill + stroke = darken(fill). */
export function shape(tag: Tag, attrs: Record<string, string | number>, fill?: string): string {
  const parts: string[] = Object.entries(attrs).map(([k, v]) => `${k}="${attrValue(v)}"`);
  if (fill !== undefined) {
    parts.push(`fill="${attrValue(fill)}"`);
    if (!('stroke' in attrs) && fill.startsWith('#')) parts.push(`stroke="${darken(fill)}"`);
  }
  return `<${tag} ${parts.join(' ')}/>`;
}

export function smoothClosedPath(points: [number, number][]): string {
  const n = points.length;
  const mid = (a: [number, number], b: [number, number]) => `${num((a[0] + b[0]) / 2)} ${num((a[1] + b[1]) / 2)}`;
  let d = `M ${mid(points[0]!, points[1 % n]!)}`;
  for (let i = 1; i <= n; i++) {
    const p = points[i % n]!;
    const next = points[(i + 1) % n]!;
    d += ` Q ${num(p[0])} ${num(p[1])} ${mid(p, next)}`;
  }
  return d + ' Z';
}

export function starPath(cx: number, cy: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${num(cx + r * Math.cos(a))} ${num(cy + r * Math.sin(a))}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

export function heartPath(cx: number, cy: number, size: number): string {
  const w = size;
  const p = (dx: number, dy: number) => `${num(cx + dx * w)} ${num(cy + dy * w)}`;
  return `M ${p(0, 0.4)} C ${p(-0.55, 0)} ${p(-0.5, -0.45)} ${p(-0.25, -0.42)} ` +
    `C ${p(-0.1, -0.4)} ${p(0, -0.3)} ${p(0, -0.2)} ` +
    `C ${p(0, -0.3)} ${p(0.1, -0.4)} ${p(0.25, -0.42)} ` +
    `C ${p(0.5, -0.45)} ${p(0.55, 0)} ${p(0, 0.4)} Z`;
}

export function flower(cx: number, cy: number, r: number, petal: string, centre: string): string {
  let out = '';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    out += shape('circle', { cx: cx + r * Math.cos(a), cy: cy + r * Math.sin(a), r, 'stroke-width': 2.5 }, petal);
  }
  return out + shape('circle', { cx, cy, r: r * 0.8, 'stroke-width': 2.5 }, centre);
}
