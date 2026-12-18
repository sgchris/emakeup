import { darken, num, shape, smoothClosedPath } from '../svg';
import type { Body } from '../bodies';
import type { CatalogItem } from '../catalog';
import type { DrawFn, DrawnItem } from './types';

const hairColor = (b: Body, item: CatalogItem) => (item.color === 'natural' ? b.hair : item.color);

/** Symmetric smooth outline: apex at top, right-hand points (dx from centre, y), bottom centre. */
function symPath(cx: number, apexY: number, right: [number, number][], bottomY: number): string {
  const pts: [number, number][] = [[cx, apexY], ...right.map(([dx, y]) => [cx + dx, y] as [number, number]), [cx, bottomY],
    ...[...right].reverse().map(([dx, y]) => [cx - dx, y] as [number, number])];
  return smoothClosedPath(pts);
}

interface CapOpts {
  /** y of the fringe edge at x (left → right). */
  fringeY: (t: number) => number;
  scallops: number;
  depth: number;
  /** two scallop groups meeting at the centre */
  centrePart?: boolean;
}

/**
 * Front hair cap: crown + sides down to cy-24, with a fringe edge across the forehead.
 * Only M/L/Q/C/Z commands, and nothing below cy-20 (keeps face, ears and earrings visible).
 */
function frontCap(b: Body, o: CapOpts): string {
  const { cx, cy, rx, ry } = b.head;
  const xl = cx - rx - 8, xr = cx + rx + 8, yEnd = cy - 24, top = cy - ry - 14;
  let d = `M ${num(xl)} ${num(yEnd)} C ${num(xl)} ${num(cy - ry * 0.9)} ${num(cx - rx * 0.6)} ${num(top)} ${num(cx)} ${num(top)} ` +
    `C ${num(cx + rx * 0.6)} ${num(top)} ${num(xr)} ${num(cy - ry * 0.9)} ${num(xr)} ${num(yEnd)} `;
  const x0 = xr - 14, x1 = xl + 14;
  d += `L ${num(x0)} ${num(o.fringeY(1))} `;
  const n = o.scallops;
  if (n === 0) {
    d += `L ${num(x1)} ${num(o.fringeY(0))} `;
  } else {
    for (let i = 1; i <= n; i++) {
      const t0 = 1 - (i - 1) / n, t1 = 1 - i / n;
      const xa = x0 + ((x1 - x0) * (i - 1)) / n, xb = x0 + ((x1 - x0) * i) / n;
      const ya = o.fringeY(t0), yb = o.fringeY(t1);
      const peak = o.centrePart && i === n / 2 ? -12 : 0;
      const yEndSeg = yb + peak;
      d += `Q ${num((xa + xb) / 2)} ${num(Math.max(ya, yb) + o.depth)} ${num(xb)} ${num(yEndSeg)} `;
    }
  }
  d += `L ${num(xl)} ${num(yEnd)} Z`;
  return d;
}

const cap = (b: Body, color: string, o: CapOpts) => shape('path', { d: frontCap(b, o) }, color);
const flatFringe = (y: number) => () => y;

function capEllipse(b: Body, color: string, extra: number): string {
  return shape('ellipse', { cx: b.head.cx, cy: b.head.cy, rx: b.head.rx + extra, ry: b.head.ry + extra - 2 }, color);
}

function tie(x: number, y: number): string {
  return shape('circle', { cx: x, cy: y, r: 12, 'stroke-width': 3 }, '#FF7EB6');
}

export const drawHair: DrawFn = (b, item): DrawnItem => {
  const { cx, cy, rx, ry } = b.head;
  const c = hairColor(b, item);
  switch (item.variant) {
    case 'long-straight': {
      const yb = b.shoulder.y + 180;
      return {
        back: shape('path', {
          d: symPath(cx, cy - ry - 34, [[rx + 6, cy - ry + 20], [rx + 22, cy + 10], [rx + 28, b.shoulder.y + 40], [rx + 24, yb - 20], [rx + 2, yb]], yb + 22),
        }, c),
        main: cap(b, c, { fringeY: flatFringe(cy - 50), scallops: 5, depth: 18 }),
      };
    }
    case 'ponytail': {
      const px = cx + rx;
      const tail: [number, number][] = [
        [px - 20, cy - ry + 20], [px + 40, cy - ry + 6], [px + 72, cy - 20], [px + 68, cy + ry * 0.5],
        [px + 52, cy + ry + 70], [px + 26, cy + ry + 124], [px + 6, cy + ry + 60], [px + 14, cy + 20], [px - 2, cy - 40],
      ];
      return {
        back: shape('path', { d: smoothClosedPath(tail) }, c) + capEllipse(b, c, 10),
        main: cap(b, c, { fringeY: (t) => cy - 70 + (1 - t) * 30, scallops: 5, depth: 14 }) + tie(px - 10, cy - ry + 30),
      };
    }
    case 'pigtails': {
      let back = capEllipse(b, c, 10);
      for (const sx of [-1, 1]) {
        back = shape('ellipse', { cx: cx + sx * (rx + 35), cy: cy + 70, rx: 45, ry: 90 }, c) + back;
      }
      return {
        back,
        main: cap(b, c, { fringeY: flatFringe(cy - 50), scallops: 6, depth: 16, centrePart: true }) +
          tie(cx - (rx + 20), cy - 34) + tie(cx + (rx + 20), cy - 34),
      };
    }
    case 'bob': {
      const yb = cy + ry - 10;
      return {
        back: shape('path', {
          d: symPath(cx, cy - ry - 34, [[rx + 6, cy - ry + 20], [rx + 26, cy + 10], [rx + 30, cy + ry * 0.6], [rx + 12, yb - 4]], yb + 12),
        }, c),
        main: cap(b, c, { fringeY: flatFringe(cy - 45), scallops: 0, depth: 0 }),
      };
    }
    case 'two-buns': {
      let main = cap(b, c, { fringeY: flatFringe(cy - 55), scallops: 4, depth: 14 });
      for (const sx of [-1, 1]) {
        const bx = cx + sx * 75, by = cy - ry + 5;
        main = shape('circle', { cx: bx, cy: by, r: 48 }, c) + main;
        main += shape('path', {
          d: `M ${num(bx)} ${num(by - 22)} Q ${num(bx + 26)} ${num(by - 20)} ${num(bx + 22)} ${num(by + 4)} Q ${num(bx + 16)} ${num(by + 24)} ${num(bx - 6)} ${num(by + 20)} Q ${num(bx - 22)} ${num(by + 10)} ${num(bx - 12)} ${num(by - 6)}`,
          fill: 'none', stroke: darken(c), 'stroke-width': 4,
        });
      }
      return { back: capEllipse(b, c, 8), main };
    }
    case 'curly': {
      const ecx = cx, ecy = cy + 40, erx = rx + 30, ery = ry + 70;
      let back = shape('ellipse', { cx: ecx, cy: ecy, rx: erx - 20, ry: ery - 40, fill: c, stroke: 'none' });
      for (let i = 0; i < 14; i++) {
        const a = (i * 2 * Math.PI) / 14;
        const y = Math.min(ecy + ery * Math.sin(a), b.shoulder.y + 120 - 42);
        back += shape('circle', { cx: ecx + erx * Math.cos(a), cy: y, r: 42 }, c);
      }
      back += shape('ellipse', { cx: ecx, cy: ecy, rx: erx - 40, ry: ery - 70, fill: c, stroke: 'none' });
      let main = cap(b, c, { fringeY: flatFringe(cy - 78), scallops: 0, depth: 0 });
      for (let i = 0; i < 6; i++) {
        const t = -1 + (2 * i) / 5;
        const x = cx + t * rx * 0.8;
        const y = cy - 60 - 38 * (1 - t * t);
        main += shape('circle', { cx: x, cy: y, r: 30 }, c);
      }
      return { back, main };
    }
    default:
      throw new Error(`unknown hair ${item.id}`);
  }
};
