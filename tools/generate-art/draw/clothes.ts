import { darken, flower, heartPath, num, shape, smoothClosedPath, starPath } from '../svg';
import { halfWidthAt, type Body } from '../bodies';
import type { DrawFn } from './types';

const P = (x: number, y: number) => `${num(x)} ${num(y)}`;

/** Left edge down, mirrored right edge up (+ optional neckline) → points for smoothClosedPath. */
export function outline(b: Body, fromY: number, toY: number, margin: number, flareAtBottom = 0, neck = false): [number, number][] {
  const anchors = [b.shoulder.y, b.waist.y, b.hip.y, b.knee, b.ankle];
  const ys = [fromY, ...anchors.filter((y) => y > fromY && y < toY), toY];
  const left: [number, number][] = ys.map((y, i) => [300 - (halfWidthAt(b, y) + margin + (i === ys.length - 1 ? flareAtBottom : 0)), y]);
  const right: [number, number][] = [...ys].reverse().map((y, i) => [300 + (halfWidthAt(b, y) + margin + (i === 0 ? flareAtBottom : 0)), y]);
  const pts = [...left, ...right];
  if (neck) {
    const nh = b.neckHalf + 10;
    pts.push([300 + nh, fromY - 6], [300, fromY + 22], [300 - nh, fromY - 6]);
  }
  return pts;
}

function circlePath(cx: number, cy: number, r: number): string {
  return `M ${P(cx - r, cy)} A ${num(r)} ${num(r)} 0 1 0 ${P(cx + r, cy)} A ${num(r)} ${num(r)} 0 1 0 ${P(cx - r, cy)} Z`;
}

/** Sleeve along the arm line: from just above the shoulder, covering `frac` of the arm. */
function sleeve(b: Body, sx: number, frac: number, extra: number): string {
  const sxp = 300 + sx * b.shoulder.half, syp = b.shoulder.y + 10;
  const hx = 300 + sx * b.arm.handDx, hy = b.arm.handY;
  const dx = hx - sxp, dy = hy - syp;
  const len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const px = -uy, py = ux;
  const w = (b.arm.width + extra) / 2;
  const sx0 = sxp - ux * 18, sy0 = syp - uy * 18;
  const tx = sxp + dx * frac, ty = syp + dy * frac;
  return smoothClosedPath([[sx0 + px * w, sy0 + py * w], [tx + px * w, ty + py * w], [tx - px * w, ty - py * w], [sx0 - px * w, sy0 - py * w]]);
}

/**
 * A garment made of several overlapping shapes with ONE unified outline:
 * outlines are drawn as a fat underlay, fills on top, optional clipped pattern overlay.
 */
function garment(id: string, ds: string[], fill: string, overlay = '', outlineColor = darken(fill)): string {
  const under = ds.map((d) => shape('path', { d, stroke: outlineColor, 'stroke-width': 10 }, outlineColor)).join('');
  const fills = ds.map((d) => shape('path', { d, stroke: 'none' }, fill)).join('');
  const clip = overlay
    ? `<clipPath id="clip-${id}">${ds.map((d) => `<path d="${d}"/>`).join('')}</clipPath><g clip-path="url(#clip-${id})">${overlay}</g>`
    : '';
  return under + fills + clip;
}

function legHalf(b: Body, y: number): number {
  const l = b.leg;
  const pts: [number, number][] = [[b.hip.y, l.thighHalf], [b.knee, l.kneeHalf], [b.ankle, l.ankleHalf]];
  if (y <= pts[0]![0]) return pts[0]![1];
  for (let i = 1; i < pts.length; i++) {
    const [y0, h0] = pts[i - 1]!, [y1, h1] = pts[i]!;
    if (y <= y1) return h0 + ((h1 - h0) * (y - y0)) / (y1 - y0);
  }
  return pts[2]![1];
}

function bandRect(x: number, y: number, w: number, h: number, fill: string): string {
  return shape('rect', { x, y, width: w, height: h, stroke: 'none' }, fill);
}

function pants(b: Body, item: { id: string; color: string }, endY: number, margin: number, kind: 'jeans' | 'shorts' | 'leggings'): string {
  const { waist, hip, leg } = b;
  const c = item.color;
  const hipBlock = smoothClosedPath([
    [300 - waist.half - margin - 2, waist.y - 5], [300 - hip.half - margin, hip.y], [300 - 10, hip.y + 38],
    [300 + 10, hip.y + 38], [300 + hip.half + margin, hip.y], [300 + waist.half + margin + 2, waist.y - 5],
  ]);
  const legs: string[] = [];
  for (const sx of [-1, 1]) {
    const cx = 300 + sx * leg.offset;
    const ys = [hip.y - 14, hip.y, ...(endY > b.knee ? [b.knee] : []), endY];
    const half = (y: number) => (kind === 'leggings' ? legHalf(b, y) : Math.max(legHalf(b, y), leg.thighHalf * 0.72));
    const left: [number, number][] = ys.map((y) => [cx - half(y) - margin, y]);
    const right: [number, number][] = [...ys].reverse().map((y) => [cx + half(y) + margin, y]);
    legs.push(smoothClosedPath([...left, ...right]));
  }
  let details = bandRect(300 - waist.half - margin - 2, waist.y - 5, 2 * (waist.half + margin + 2), 14, darken(c, 0.12));
  details += shape('line', { x1: 300, y1: waist.y + 9, x2: 300, y2: hip.y + 20, stroke: darken(c), 'stroke-width': 3 });
  for (const sx of [-1, 1]) {
    const cx = 300 + sx * leg.offset;
    const pts = [hip.y + 30, (hip.y + endY) / 2, endY - 14].map((y) => `${P(cx + sx * (Math.max(legHalf(b, y), kind === 'leggings' ? 0 : leg.thighHalf * 0.72) + margin - 5), y)}`);
    if (kind === 'jeans') details += shape('polyline', { points: pts.join(' '), fill: 'none', stroke: darken(c), 'stroke-width': 3, 'stroke-dasharray': '2 7' });
    if (kind === 'shorts') details += shape('line', { x1: cx - legHalf(b, endY - 12) - margin + 3, y1: endY - 12, x2: cx + legHalf(b, endY - 12) + margin - 3, y2: endY - 12, stroke: darken(c), 'stroke-width': 3 });
  }
  return garment(item.id, [hipBlock, ...legs], c) + details;
}

export const drawBottom: DrawFn = (b, item) => {
  const c = item.color;
  const { waist, hip } = b;
  switch (item.variant) {
    case 'blue-jeans': return { main: pants(b, item, b.ankle - 10, 8, 'jeans') };
    case 'denim-shorts': return { main: pants(b, item, hip.y + 80, 8, 'shorts') };
    case 'purple-leggings': return { main: pants(b, item, b.ankle, 3, 'leggings') };
    case 'pink-skirt': {
      const d = smoothClosedPath(outline(b, waist.y - 5, hip.y + 110, 6, 45));
      const band = bandRect(300 - waist.half - 8, waist.y - 5, 2 * (waist.half + 8), 14, darken(c, 0.12));
      let folds = '';
      for (const dx of [-30, 0, 30]) {
        folds += shape('line', { x1: 300 + dx, y1: waist.y + 14, x2: 300 + dx * 1.9, y2: hip.y + 100, stroke: darken(c), 'stroke-width': 3, opacity: 0.7 });
      }
      return { main: garment(item.id, [d], c) + band + folds };
    }
    case 'tutu': {
      let out = '<g opacity="0.92">';
      const layers: [number, string][] = [[70, '#FFB8D6'], [60, '#FFD0E4'], [50, '#FFE0EE']];
      for (const [extra, col] of layers) {
        const hemY = hip.y + extra;
        const topHalf = waist.half + 8, hemHalf = hip.half + 6 + 80;
        let d = `M ${P(300 - topHalf, waist.y - 5)} L ${P(300 - hemHalf, hemY)} `;
        const n = 8, w = (2 * hemHalf) / n;
        for (let i = 0; i < n; i++) {
          const x0 = 300 - hemHalf + i * w;
          d += `Q ${P(x0 + w / 2, hemY + 26)} ${P(x0 + w, hemY)} `;
        }
        d += `L ${P(300 + topHalf, waist.y - 5)} Z`;
        out += shape('path', { d }, col);
      }
      out += '</g>' + bandRect(300 - waist.half - 8, waist.y - 7, 2 * (waist.half + 8), 14, c);
      return { main: out };
    }
    default: throw new Error(`unknown bottom ${item.id}`);
  }
};

function teeBody(b: Body, id: string, color: string, opts: { toY: number; margin: number; sleeveFrac: number; sleeveExtra: number; neck?: boolean; overlay?: string }): string {
  const torso = smoothClosedPath(outline(b, b.shoulder.y - 6, opts.toY, opts.margin, 0, opts.neck ?? true));
  const ds = [torso, sleeve(b, -1, opts.sleeveFrac, opts.sleeveExtra), sleeve(b, 1, opts.sleeveFrac, opts.sleeveExtra)];
  return garment(id, ds, color, opts.overlay);
}

export const drawTop: DrawFn = (b, item) => {
  const { shoulder, hip } = b;
  const c = item.color;
  const toTee = hip.y - 15;
  switch (item.variant) {
    case 'white-tee':
      return { main: teeBody(b, item.id, c, { toY: toTee, margin: 10, sleeveFrac: 0.35, sleeveExtra: 16 }) };
    case 'pink-heart-tee':
      return {
        main: teeBody(b, item.id, c, { toY: toTee, margin: 10, sleeveFrac: 0.35, sleeveExtra: 16 }) +
          shape('path', { d: heartPath(300, shoulder.y + 75, 44), 'stroke-width': 3 }, '#FF4F8B'),
      };
    case 'striped': {
      let stripes = '';
      for (let y = shoulder.y - 8; y < toTee + 10; y += 28) stripes += bandRect(0, y, 600, 14, '#5AA9F0');
      return { main: teeBody(b, item.id, c, { toY: toTee, margin: 10, sleeveFrac: 0.35, sleeveExtra: 16, overlay: stripes }) };
    }
    case 'yellow-hoodie': {
      const torso = smoothClosedPath(outline(b, shoulder.y - 6, hip.y + 10, 12, 0, false));
      const hood = `M ${P(300 - 58, shoulder.y + 8)} A 58 28 0 0 1 ${P(300 + 58, shoulder.y + 8)} Z`;
      const ds = [torso, sleeve(b, -1, 0.85, 18), sleeve(b, 1, 0.85, 18), hood];
      let out = garment(item.id, ds, c);
      out += shape('ellipse', { cx: 300, cy: shoulder.y - 2, rx: b.neckHalf + 4, ry: 12, 'stroke-width': 3, stroke: darken(c) }, b.skin);
      for (const sx of [-1, 1]) out += shape('line', { x1: 300 + sx * 14, y1: shoulder.y + 8, x2: 300 + sx * 12, y2: shoulder.y + 52, stroke: darken(c), 'stroke-width': 3 });
      const pw = b.waist.half + 6;
      out += shape('path', { d: `M ${P(300 - pw, hip.y - 55)} L ${P(300 + pw, hip.y - 55)} L ${P(300 + pw + 4, hip.y - 5)} L ${P(300 - pw - 4, hip.y - 5)} Z`, fill: 'none', stroke: darken(c), 'stroke-width': 3 });
      return { main: out };
    }
    case 'lilac-cardigan': {
      let out = teeBody(b, item.id, c, { toY: hip.y, margin: 12, sleeveFrac: 0.85, sleeveExtra: 18 });
      out += shape('line', { x1: 300, y1: shoulder.y + 18, x2: 300, y2: hip.y - 4, stroke: darken(c), 'stroke-width': 3 });
      for (const dy of [60, 120, 180]) out += shape('circle', { cx: 300, cy: shoulder.y + dy, r: 6, 'stroke-width': 2.5 }, '#FFFFFF');
      return { main: out };
    }
    default: throw new Error(`unknown top ${item.id}`);
  }
};

export const drawDress: DrawFn = (b, item) => {
  const { shoulder, waist, knee, feetBottom } = b;
  const c = item.color;
  const id = item.id;
  switch (item.variant) {
    case 'pink-princess': {
      const body = smoothClosedPath(outline(b, shoulder.y + 5, feetBottom - 110, 8, 150, true));
      const ds = [body, circlePath(300 - shoulder.half, shoulder.y + 8, 30), circlePath(300 + shoulder.half, shoulder.y + 8, 30)];
      let out = garment(id, ds, c);
      const sw = waist.half + 12;
      out += shape('path', { d: `M ${P(300 - sw, waist.y - 9)} L ${P(300 + sw, waist.y - 9)} L ${P(300 + sw, waist.y + 9)} L ${P(300 - sw, waist.y + 9)} Z`, 'stroke-width': 3 }, '#FF6FA5');
      out += shape('path', { d: heartPath(300, waist.y, 22), 'stroke-width': 2.5 }, '#FFE066');
      return { main: out };
    }
    case 'yellow-sundress': {
      const body = smoothClosedPath(outline(b, shoulder.y + 40, knee, 8, 70));
      const hw = halfWidthAt(b, shoulder.y + 42) + 2;
      const strap = (sx: number) => `M ${P(300 + sx * (hw - 4), shoulder.y + 44)} L ${P(300 + sx * (hw + 6), shoulder.y + 44)} L ${P(300 + sx * (b.neckHalf + 36), shoulder.y - 6)} L ${P(300 + sx * (b.neckHalf + 24), shoulder.y - 6)} Z`;
      let out = garment(id, [body, strap(-1), strap(1)], c);
      out += flower(300 - waist.half + 6, waist.y + 12, 9, '#FF7EB6', '#FFFFFF');
      return { main: out };
    }
    case 'blue-party': {
      const body = smoothClosedPath(outline(b, shoulder.y + 20, knee - 10, 8, 60));
      let sparkles = '';
      for (const y of [waist.y + 60, waist.y + 130, waist.y + 200]) {
        for (const x of [-60, -20, 20, 60]) sparkles += shape('path', { d: starPath(300 + x, y, 10, 4.5), stroke: 'none' }, '#FFFFFF');
      }
      return { main: garment(id, [body], c, sparkles) };
    }
    case 'red-polka': {
      const body = smoothClosedPath(outline(b, shoulder.y + 10, knee, 8, 65, true));
      const ds = [body, circlePath(300 - shoulder.half, shoulder.y + 12, 18), circlePath(300 + shoulder.half, shoulder.y + 12, 18)];
      let dots = '';
      let row = 0;
      for (let y = shoulder.y + 10; y < knee + 20; y += 40, row++) {
        for (let x = (row % 2) * 20; x < 600; x += 40) dots += shape('circle', { cx: x, cy: y, r: 9, stroke: 'none' }, '#FFFFFF');
      }
      return { main: garment(id, ds, c, dots) };
    }
    case 'rainbow': {
      const bandColors = ['#FF6B6B', '#FFB15C', '#FFE066', '#7FD67F', '#7EC8FF', '#B79CFF'];
      const body = smoothClosedPath(outline(b, shoulder.y + 10, knee + 10, 8, 70, true));
      const y0 = shoulder.y - 8, y1 = knee + 14, h = (y1 - y0) / bandColors.length;
      const bands = bandColors.map((col, i) => bandRect(0, y0 + i * h - 0.5, 600, h + 1, col)).join('');
      return { main: garment(id, [body], bandColors[0]!, bands, '#8A5BB8') };
    }
    default: throw new Error(`unknown dress ${item.id}`);
  }
};
