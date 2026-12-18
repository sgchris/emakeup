import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { svgDoc } from './svg';
import { BODIES } from './bodies';
import { drawBody, drawUnderwear } from './draw/body';
import { ICONS } from './draw/icons';
import { CATALOG } from './catalog';
import type { DrawFn } from './draw/types';
import { drawHair } from './draw/hair';
import { drawEyeshadow, drawLipstick, drawNails } from './draw/makeup';
import { drawEarrings, drawNecklace } from './draw/jewelry';
import { drawBottom, drawDress, drawTop } from './draw/clothes';
import { drawShoes } from './draw/shoes';
import { dollJson, portraitSvg, thumbSvg } from './compose';

export const DRAWERS: Record<string, DrawFn> = {
  hair: drawHair, eyeshadow: drawEyeshadow, lipstick: drawLipstick, nails: drawNails,
  necklace: drawNecklace, earrings: drawEarrings,
  bottom: drawBottom, top: drawTop, dress: drawDress, shoes: drawShoes,
};


export function generateArt(outRoot: string): number {
  let count = 0;
  const write = (rel: string, content: string) => {
    const full = path.join(outRoot, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
    count++;
  };

  for (const [name, svg] of Object.entries(ICONS)) write(`assets/icons/${name}.svg`, svg);
  for (const b of BODIES) {
    const dir = `assets/dolls/${b.id}`;
    write(`${dir}/body.svg`, svgDoc('0 0 600 1200', 600, 1200, drawBody(b)));
    write(`${dir}/underwear.svg`, svgDoc('0 0 600 1200', 600, 1200, drawUnderwear(b)));
    for (const item of CATALOG) {
      const draw = DRAWERS[item.slot];
      if (!draw) throw new Error(`no drawer for slot ${item.slot}`);
      const drawn = draw(b, item);
      write(`${dir}/thumbs/${item.id}.svg`, thumbSvg(b, item, drawn));
      if (drawn.back !== undefined) {
        write(`${dir}/${item.id}-back.svg`, svgDoc('0 0 600 1200', 600, 1200, drawn.back));
        write(`${dir}/${item.id}-front.svg`, svgDoc('0 0 600 1200', 600, 1200, drawn.main));
      } else {
        write(`${dir}/${item.id}.svg`, svgDoc('0 0 600 1200', 600, 1200, drawn.main));
      }
    }
    write(`${dir}/portrait.svg`, portraitSvg(b));
    write(`data/dolls/${b.id}.json`, JSON.stringify(dollJson(b), null, 2) + '\n');
  }
  return count;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const n = generateArt(path.resolve('public'));
  console.log(`Generated ${n} files`);
}
