import { darken, num, shape } from '../svg';
import { footRx, type Body } from '../bodies';
import type { DrawFn } from './types';

const P = (x: number, y: number) => `${num(x)} ${num(y)}`;

export const drawShoes: DrawFn = (b: Body, item) => {
  const c = item.color;
  const fr = footRx(b);
  const fy = b.feetBottom - 18;
  let main = '';
  for (const sx of [-1, 1]) {
    const cx = 300 + sx * b.leg.offset;
    switch (item.variant) {
      case 'white-sneakers': {
        main += shape('ellipse', { cx, cy: fy - 4, rx: fr + 6, ry: 24 }, c);
        main += shape('path', { d: `M ${P(cx - fr - 4, fy + 14)} Q ${P(cx, fy + 26)} ${P(cx + fr + 4, fy + 14)} L ${P(cx + fr + 4, fy + 20)} Q ${P(cx, fy + 32)} ${P(cx - fr - 4, fy + 20)} Z`, 'stroke-width': 3 }, '#E0E0E0');
        for (const dy of [-18, -10, -2]) main += shape('line', { x1: cx - 12, y1: fy + dy, x2: cx + 12, y2: fy + dy, stroke: '#9AA3B5', 'stroke-width': 3 });
        break;
      }
      case 'pink-ballet': {
        for (const k of [-1, 1]) main += shape('line', { x1: cx + k * 12, y1: fy - 14, x2: cx - k * 10, y2: fy - 62, stroke: '#FF8FB8', 'stroke-width': 4 });
        main += shape('ellipse', { cx, cy: fy, rx: fr + 3, ry: 21 }, c);
        main += shape('path', { d: `M ${P(cx - 14, fy - 6)} Q ${P(cx, fy - 14)} ${P(cx + 14, fy - 6)}`, fill: 'none', stroke: darken(c), 'stroke-width': 3 });
        break;
      }
      case 'red-mary-janes': {
        main += shape('ellipse', { cx, cy: fy, rx: fr + 4, ry: 23 }, c);
        main += shape('line', { x1: cx - fr, y1: fy - 14, x2: cx + fr, y2: fy - 14, stroke: darken(c), 'stroke-width': 6 });
        main += shape('circle', { cx, cy: fy - 14, r: 5, 'stroke-width': 2.5 }, '#FFE066');
        break;
      }
      case 'brown-boots': {
        const hw = b.leg.ankleHalf + 14;
        const top = b.ankle - 60, bottom = b.feetBottom - 20;
        const shaft = `M ${P(cx - hw, top)} L ${P(cx + hw, top)} L ${P(cx + hw, bottom)} L ${P(cx - hw, bottom)} Z`;
        const foot = `M ${P(cx - fr - 8, fy)} A ${num(fr + 8)} 24 0 1 0 ${P(cx + fr + 8, fy)} A ${num(fr + 8)} 24 0 1 0 ${P(cx - fr - 8, fy)} Z`;
        const under = [shaft, foot].map((d) => shape('path', { d, stroke: darken(c), 'stroke-width': 10 }, darken(c))).join('');
        const fills = [shaft, foot].map((d) => shape('path', { d, stroke: 'none' }, c)).join('');
        main += under + fills;
        main += shape('rect', { x: cx - hw, y: top, width: 2 * hw, height: 14, stroke: darken(c), 'stroke-width': 3 }, '#C58A5C');
        main += shape('line', { x1: cx - hw + 6, y1: top + 34, x2: cx + hw - 6, y2: top + 34, stroke: darken(c), 'stroke-width': 3, 'stroke-dasharray': '2 8' });
        break;
      }
      case 'silver-sandals': {
        main += shape('ellipse', { cx, cy: b.feetBottom - 6, rx: fr + 2, ry: 8 }, c);
        main += shape('line', { x1: cx - fr + 4, y1: b.feetBottom - 14, x2: cx + 8, y2: b.feetBottom - 34, stroke: darken(c), 'stroke-width': 8 });
        main += shape('line', { x1: cx - fr + 4, y1: b.feetBottom - 14, x2: cx + 8, y2: b.feetBottom - 34, stroke: c, 'stroke-width': 4 });
        main += shape('line', { x1: cx + fr - 4, y1: b.feetBottom - 14, x2: cx - 8, y2: b.feetBottom - 34, stroke: darken(c), 'stroke-width': 8 });
        main += shape('line', { x1: cx + fr - 4, y1: b.feetBottom - 14, x2: cx - 8, y2: b.feetBottom - 34, stroke: c, 'stroke-width': 4 });
        const aw = b.leg.ankleHalf + 4;
        main += shape('line', { x1: cx - aw, y1: b.feetBottom - 42, x2: cx + aw, y2: b.feetBottom - 42, stroke: darken(c), 'stroke-width': 9 });
        main += shape('line', { x1: cx - aw, y1: b.feetBottom - 42, x2: cx + aw, y2: b.feetBottom - 42, stroke: c, 'stroke-width': 5 });
        break;
      }
      default: throw new Error(`unknown shoes ${item.id}`);
    }
  }
  return { main };
};
