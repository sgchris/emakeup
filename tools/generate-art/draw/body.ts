import { darken, shape, smoothClosedPath } from '../svg';
import { footRx, type Body } from '../bodies';

const INK = '#3a2a3a';

export function drawBody(b: Body): string {
  const s = b.skin;
  const edge = darken(s);
  let out = '';

  // 1. arms (outline line first, then skin line on top) + hands
  for (const sx of [-1, 1]) {
    const x1 = 300 + sx * b.shoulder.half, y1 = b.shoulder.y + 10;
    const x2 = 300 + sx * b.arm.handDx, y2 = b.arm.handY;
    out += shape('line', { x1, y1, x2, y2, stroke: edge, 'stroke-width': b.arm.width + 10 });
    out += shape('line', { x1, y1, x2, y2, stroke: s, 'stroke-width': b.arm.width });
  }
  for (const sx of [-1, 1]) {
    out += shape('circle', { cx: 300 + sx * b.arm.handDx, cy: b.arm.handY, r: b.arm.handR }, s);
  }

  // 2. legs and feet
  const l = b.leg;
  const legBottom = b.feetBottom - 30;
  for (const sx of [-1, 1]) {
    const cx = 300 + sx * l.offset;
    const pts: [number, number][] = [
      [cx - l.thighHalf, b.hip.y], [cx - l.kneeHalf, b.knee], [cx - l.ankleHalf, b.ankle], [cx - l.ankleHalf, legBottom],
      [cx + l.ankleHalf, legBottom], [cx + l.ankleHalf, b.ankle], [cx + l.kneeHalf, b.knee], [cx + l.thighHalf, b.hip.y],
    ];
    out += shape('path', { d: smoothClosedPath(pts) }, s);
  }
  for (const sx of [-1, 1]) {
    out += shape('ellipse', { cx: 300 + sx * l.offset, cy: b.feetBottom - 18, rx: footRx(b), ry: 20 }, s);
  }

  // 3. torso
  const sh = b.shoulder, wa = b.waist, hp = b.hip;
  out += shape('path', {
    d: smoothClosedPath([
      [300 - sh.half, sh.y], [300 - wa.half, wa.y], [300 - hp.half, hp.y], [300 - hp.half + 10, hp.y + 40],
      [300 + hp.half - 10, hp.y + 40], [300 + hp.half, hp.y], [300 + wa.half, wa.y], [300 + sh.half, sh.y],
    ]),
  }, s);

  // 4. neck (fill only, side lines so no line crosses the chest)
  const neckTop = b.head.cy + b.head.ry - 30;
  const neckBottom = sh.y + 10;
  out += shape('rect', { x: 300 - b.neckHalf, y: neckTop, width: 2 * b.neckHalf, height: neckBottom - neckTop, stroke: 'none' }, s);
  for (const sx of [-1, 1]) {
    out += shape('line', { x1: 300 + sx * b.neckHalf, y1: neckTop, x2: 300 + sx * b.neckHalf, y2: sh.y + 2, stroke: edge });
  }

  // 5. ears + head
  for (const sx of [-1, 1]) out += shape('circle', { cx: 300 + sx * b.ears.dx, cy: b.ears.y, r: b.ears.r }, s);
  out += shape('ellipse', { cx: b.head.cx, cy: b.head.cy, rx: b.head.rx, ry: b.head.ry }, s);

  // 6. face
  for (const sx of [-1, 1]) {
    out += shape('circle', { cx: 300 + sx * 62, cy: b.eyes.y + 40, r: 18, fill: '#FFB3C1', opacity: 0.5, stroke: 'none' });
  }
  for (const sx of [-1, 1]) {
    const ex = 300 + sx * b.eyes.dx, ey = b.eyes.y;
    out += shape('ellipse', { cx: ex, cy: ey, rx: b.eyes.rx, ry: b.eyes.ry, stroke: INK, 'stroke-width': 3 }, '#FFFFFF');
    out += shape('ellipse', { cx: ex, cy: ey + 2, rx: b.eyes.rx * 0.75, ry: b.eyes.ry * 0.8, fill: b.eye, stroke: 'none' });
    out += shape('circle', { cx: ex, cy: ey + 2, r: b.eyes.rx * 0.35, fill: '#2A1A2A', stroke: 'none' });
    out += shape('circle', { cx: ex - 6, cy: ey - 8, r: 6, fill: '#FFFFFF', stroke: 'none' });
    out += shape('circle', { cx: ex + 6, cy: ey + 6, r: 3, fill: '#FFFFFF', stroke: 'none' });
    out += shape('path', { d: `M ${ex - 20} ${b.browY + 4} Q ${ex} ${b.browY - 6} ${ex + 20} ${b.browY + 4}`, fill: 'none', stroke: '#5A3A6B' });
  }
  out += shape('circle', { cx: 300, cy: b.noseY, r: 4, fill: darken(s, 0.15), stroke: 'none' });
  out += shape('path', {
    d: `M ${300 - b.mouth.half} ${b.mouth.y} Q 300 ${b.mouth.y + 18} ${300 + b.mouth.half} ${b.mouth.y}`,
    fill: 'none', stroke: '#C0506A',
  });
  return out;
}

function bow(x: number, y: number, fill: string): string {
  const d = `M ${x} ${y} L ${x - 11} ${y - 7} L ${x - 11} ${y + 7} Z M ${x} ${y} L ${x + 11} ${y - 7} L ${x + 11} ${y + 7} Z`;
  return shape('path', { d, 'stroke-width': 2.5 }, fill) + shape('circle', { cx: x, cy: y, r: 3.5, 'stroke-width': 2 }, fill);
}

export function drawUnderwear(b: Body): string {
  const u = b.underwear;
  const { hip, shoulder, waist, leg } = b;
  let out = shape('path', {
    d: smoothClosedPath([
      [300 - hip.half + 4, hip.y - 45], [300 + hip.half - 4, hip.y - 45], [300 + leg.offset, hip.y + 38],
      [300, hip.y + 48], [300 - leg.offset, hip.y + 38],
    ]),
  }, u);
  for (const sx of [-1, 1]) {
    out += shape('path', {
      d: smoothClosedPath([
        [300 + sx * 4, shoulder.y + 55], [300 + sx * (shoulder.half - 12), shoulder.y + 55],
        [300 + sx * (waist.half - 6), shoulder.y + 95], [300 + sx * 4, shoulder.y + 100],
      ]),
    }, u);
  }
  out += bow(300, hip.y - 40, b.bow) + bow(300, shoulder.y + 60, b.bow);
  return out;
}
