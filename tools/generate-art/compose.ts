import { svgDoc, shape } from './svg';
import type { Body } from './bodies';
import { CATALOG, FOCUS, HAIR_Z, SLOT_Z, type CatalogItem } from './catalog';
import type { DrawnItem } from './draw/types';
import { drawBody, drawUnderwear } from './draw/body';
import { drawHair } from './draw/hair';

const CROP: Record<string, (b: Body) => { cx: number; cy: number; size: number }> = {
  hair: (b) => ({ cx: 300, cy: b.head.cy + 20, size: 2 * b.head.rx + 160 }),
  eyeshadow: (b) => ({ cx: 300, cy: b.eyes.y - 10, size: 200 }),
  lipstick: (b) => ({ cx: 300, cy: b.mouth.y, size: 120 }),
  nails: (b) => ({ cx: 300 + b.arm.handDx, cy: b.arm.handY, size: 90 }),
  earrings: (b) => ({ cx: 300 + b.lobe.dx, cy: b.lobe.y + 10, size: 110 }),
  necklace: (b) => ({ cx: 300, cy: b.shoulder.y + 10, size: 220 }),
  top: (b) => ({ cx: 300, cy: (b.shoulder.y + b.hip.y) / 2, size: b.hip.y - b.shoulder.y + 160 }),
  bottom: (b) => ({ cx: 300, cy: (b.waist.y + b.ankle) / 2, size: b.ankle - b.waist.y + 80 }),
  dress: (b) => ({ cx: 300, cy: (b.shoulder.y + b.feetBottom) / 2, size: b.feetBottom - b.shoulder.y + 60 }),
  shoes: (b) => ({ cx: 300, cy: b.feetBottom - 40, size: 260 }),
};

export function thumbSvg(b: Body, item: CatalogItem, drawn: DrawnItem): string {
  const c = CROP[item.slot]!(b);
  const x = c.cx - c.size / 2, y = c.cy - c.size / 2;
  const bg = shape('rect', { x, y, width: c.size, height: c.size, stroke: 'none' }, '#FFEEF7');
  const inner = bg + (drawn.back ?? '') + drawBody(b) + drawUnderwear(b) + drawn.main;
  return svgDoc(`${x} ${y} ${c.size} ${c.size}`, 320, 320, inner);
}

export function portraitSvg(b: Body): string {
  const hair = CATALOG.find((c) => c.id === 'hair-long-straight')!;
  const h = drawHair(b, hair);
  return svgDoc('-150 0 900 1350', 640, 960, (h.back ?? '') + drawBody(b) + drawUnderwear(b) + h.main);
}

export function dollJson(b: Body): object {
  const dir = `assets/dolls/${b.id}`;
  return {
    schemaVersion: 1,
    id: b.id,
    name: b.id === 'doll-light' ? 'Light doll' : 'Tan doll',
    portrait: `${dir}/portrait.svg`,
    canvas: { width: 600, height: 1200 },
    base: [
      { id: 'body', name: 'Body', removable: false, parts: [{ src: `${dir}/body.svg`, z: 100 }] },
      { id: 'underwear', name: 'Underwear', removable: false, parts: [{ src: `${dir}/underwear.svg`, z: 110 }] },
    ],
    defaults: { hair: 'hair-long-straight' },
    focus: FOCUS,
    items: CATALOG.map((c) => ({
      id: c.id,
      slot: c.slot,
      name: c.name,
      thumb: `${dir}/thumbs/${c.id}.svg`,
      parts: c.slot === 'hair'
        ? [{ src: `${dir}/${c.id}-back.svg`, z: HAIR_Z.back }, { src: `${dir}/${c.id}-front.svg`, z: HAIR_Z.front }]
        : [{ src: `${dir}/${c.id}.svg`, z: SLOT_Z[c.slot]! }],
      excludes: c.slot === 'dress' ? ['top'] : c.slot === 'top' ? ['dress'] : [],
    })),
  };
}
