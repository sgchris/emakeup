import { num, shape } from '../svg';
import type { DrawFn } from './types';

export const drawEyeshadow: DrawFn = (b, item) => {
  const { dx, y: ey, rx, ry } = b.eyes;
  const c = item.color;
  let main = '';
  for (const sx of [-1, 1]) {
    const ex = 300 + sx * dx;
    // control points chosen so the band peaks just above the eye (outer) and on the lid line (inner)
    const outerPeak = ey - ry - 16, innerPeak = ey - ry + 3;
    const cOuter = 2 * outerPeak - (ey - 6), cInner = 2 * innerPeak - (ey - 6);
    const d = `M ${num(ex - rx - 6)} ${num(ey - 6)} Q ${num(ex)} ${num(cOuter)} ${num(ex + rx + 6)} ${num(ey - 6)} ` +
      `Q ${num(ex)} ${num(cInner)} ${num(ex - rx - 6)} ${num(ey - 6)} Z`;
    main += shape('path', { d, opacity: 0.85, 'stroke-width': 3 }, c);
  }
  return { main };
};

export const drawLipstick: DrawFn = (b, item) => {
  const { y, half } = b.mouth;
  const c = item.color;
  const lower = `M ${num(300 - half - 3)} ${num(y)} Q 300 ${num(y + 22)} ${num(300 + half + 3)} ${num(y)} Z`;
  const upper = `M ${num(300 - half - 3)} ${num(y)} Q ${num(300 - half / 2)} ${num(y - 18)} 300 ${num(y - 4)} ` +
    `Q ${num(300 + half / 2)} ${num(y - 18)} ${num(300 + half + 3)} ${num(y)} Z`;
  return { main: shape('path', { d: lower, 'stroke-width': 3 }, c) + shape('path', { d: upper, 'stroke-width': 3 }, c) };
};

export const drawNails: DrawFn = (b, item) => {
  const c = item.color;
  const glitter = item.variant === 'silver-glitter';
  let main = '';
  for (const sx of [-1, 1]) {
    const hx = 300 + sx * b.arm.handDx, hy = b.arm.handY + b.arm.handR - 5;
    for (const d of [-12, -4, 4, 12]) {
      main += shape('ellipse', { cx: hx + d, cy: hy, rx: 4.5, ry: 6, 'stroke-width': 2 }, c);
      if (glitter) main += shape('circle', { cx: hx + d, cy: hy - 1, r: 1.5, fill: '#FFFFFF', stroke: 'none' });
    }
  }
  return { main: main };
};
