export interface Body {
  id: 'doll-light' | 'doll-tan';
  skin: string; eye: string; hair: string; underwear: string; bow: string;
  head: { cx: number; cy: number; rx: number; ry: number };
  neckHalf: number;
  shoulder: { y: number; half: number }; waist: { y: number; half: number }; hip: { y: number; half: number };
  knee: number; ankle: number; feetBottom: number;
  leg: { offset: number; thighHalf: number; kneeHalf: number; ankleHalf: number };
  arm: { width: number; handDx: number; handY: number; handR: number };
  eyes: { dx: number; y: number; rx: number; ry: number };
  browY: number; noseY: number; mouth: { y: number; half: number };
  ears: { dx: number; y: number; r: number }; lobe: { dx: number; y: number };
}

export const BODIES: Body[] = [
  {
    id: 'doll-light', skin: '#FFE0CC', eye: '#5AA9F0', hair: '#F3C969', underwear: '#FFFFFF', bow: '#FF7EB6',
    head: { cx: 300, cy: 250, rx: 120, ry: 130 }, neckHalf: 26,
    shoulder: { y: 440, half: 85 }, waist: { y: 600, half: 60 }, hip: { y: 720, half: 85 },
    knee: 900, ankle: 1110, feetBottom: 1160,
    leg: { offset: 40, thighHalf: 40, kneeHalf: 28, ankleHalf: 20 },
    arm: { width: 30, handDx: 112, handY: 700, handR: 22 },
    eyes: { dx: 45, y: 265, rx: 24, ry: 30 }, browY: 222, noseY: 300, mouth: { y: 325, half: 22 },
    ears: { dx: 118, y: 270, r: 18 }, lobe: { dx: 116, y: 292 },
  },
  {
    id: 'doll-tan', skin: '#C98B5E', eye: '#6B3E26', hair: '#4A2C1E', underwear: '#C3A6FF', bow: '#FF7EB6',
    head: { cx: 300, cy: 285, rx: 125, ry: 130 }, neckHalf: 30,
    shoulder: { y: 455, half: 100 }, waist: { y: 610, half: 85 }, hip: { y: 730, half: 115 },
    knee: 890, ankle: 1080, feetBottom: 1130,
    leg: { offset: 55, thighHalf: 52, kneeHalf: 34, ankleHalf: 24 },
    arm: { width: 36, handDx: 135, handY: 715, handR: 25 },
    eyes: { dx: 47, y: 300, rx: 26, ry: 30 }, browY: 257, noseY: 335, mouth: { y: 360, half: 24 },
    ears: { dx: 123, y: 305, r: 19 }, lobe: { dx: 121, y: 327 },
  },
];

/** Half-width of the body silhouette at height y (piecewise linear, clamped). */
export function halfWidthAt(b: Body, y: number): number {
  const pts: [number, number][] = [
    [b.shoulder.y, b.shoulder.half], [b.waist.y, b.waist.half], [b.hip.y, b.hip.half],
    [b.knee, b.leg.offset + b.leg.kneeHalf], [b.ankle, b.leg.offset + b.leg.ankleHalf],
  ];
  if (y <= pts[0]![0]) return pts[0]![1];
  for (let i = 1; i < pts.length; i++) {
    const [y0, h0] = pts[i - 1]!;
    const [y1, h1] = pts[i]!;
    if (y <= y1) return h0 + ((h1 - h0) * (y - y0)) / (y1 - y0);
  }
  return pts[pts.length - 1]![1];
}

export const footRx = (b: Body) => (b.id === 'doll-tan' ? 36 : 32);
