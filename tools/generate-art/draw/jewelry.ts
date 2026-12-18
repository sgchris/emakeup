import { flower, heartPath, num, shape, starPath } from '../svg';
import type { Body } from '../bodies';
import type { DrawFn } from './types';

const RAINBOW = ['#FF6B6B', '#FFB15C', '#FFE066', '#7FD67F', '#7EC8FF', '#B79CFF'];

function chainGeometry(b: Body) {
  const p0: [number, number] = [300 - b.neckHalf - 14, b.shoulder.y - 6];
  const p1: [number, number] = [300, b.shoulder.y + 60];
  const p2: [number, number] = [300 + b.neckHalf + 14, b.shoulder.y - 6];
  const at = (t: number): [number, number] => [
    (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
    (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1],
  ];
  const d = `M ${num(p0[0])} ${num(p0[1])} Q ${num(p1[0])} ${num(p1[1])} ${num(p2[0])} ${num(p2[1])}`;
  return { d, at };
}

export const drawNecklace: DrawFn = (b, item) => {
  const { d, at } = chainGeometry(b);
  const chain = (color: string) => shape('path', { d, fill: 'none', stroke: color, 'stroke-width': 4 });
  const py = b.shoulder.y + 30;
  switch (item.variant) {
    case 'pearls': {
      let m = '';
      for (let i = 0; i <= 10; i++) { const [x, y] = at(i / 10); m += shape('circle', { cx: x, cy: y, r: 7, 'stroke-width': 2.5 }, '#FFFFFF'); }
      return { main: m };
    }
    case 'rainbow-beads': {
      let m = '';
      for (let i = 0; i <= 10; i++) {
        const [x, y] = at(i / 10);
        m += shape('circle', { cx: x, cy: y, r: 7, 'stroke-width': 2.5 }, RAINBOW[i % RAINBOW.length]!);
      }
      return { main: m };
    }
    case 'gold-heart':
      return { main: chain('#E0B040') + shape('path', { d: heartPath(300, py + 4, 30), 'stroke-width': 3 }, '#FFD36B') };
    case 'star':
      return { main: chain('#E0B040') + shape('path', { d: starPath(300, py + 4, 18, 8), 'stroke-width': 3 }, '#FFE066') };
    case 'flower':
      return { main: chain('#3FCB86') + flower(300, py, 8, '#FF9CCB', '#FFE066') };
    default:
      throw new Error(`unknown necklace ${item.id}`);
  }
};

export const drawEarrings: DrawFn = (b, item) => {
  let main = '';
  for (const sx of [-1, 1]) {
    const x = 300 + sx * b.lobe.dx, y = b.lobe.y;
    switch (item.variant) {
      case 'pearl-studs':
        main += shape('circle', { cx: x, cy: y, r: 7, 'stroke-width': 2.5 }, '#FFFFFF');
        break;
      case 'gold-hoops':
        main += shape('circle', { cx: x, cy: y + 14, r: 16, fill: 'none', stroke: '#E0B040', 'stroke-width': 5 });
        break;
      case 'pink-hearts':
        main += shape('circle', { cx: x, cy: y, r: 4, 'stroke-width': 2 }, '#FFE066') +
          shape('path', { d: heartPath(x, y + 18, 22), 'stroke-width': 2.5 }, '#FF6FA5');
        break;
      case 'yellow-stars':
        main += shape('circle', { cx: x, cy: y, r: 4, 'stroke-width': 2 }, '#FFD36B') +
          shape('path', { d: starPath(x, y + 18, 13, 6), 'stroke-width': 2.5 }, '#FFE066');
        break;
      case 'flowers':
        main += flower(x, y, 6, '#FF9CCB', '#FFE066');
        break;
      default:
        throw new Error(`unknown earrings ${item.id}`);
    }
  }
  return { main: main };
};
