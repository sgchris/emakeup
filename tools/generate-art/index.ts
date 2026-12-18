import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { svgDoc } from './svg';
import { BODIES } from './bodies';
import { drawBody, drawUnderwear } from './draw/body';
import { ICONS } from './draw/icons';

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
  }
  return count;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const n = generateArt(path.resolve('public'));
  console.log(`Generated ${n} files`);
}
