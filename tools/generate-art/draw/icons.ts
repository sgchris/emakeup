/** 64x64 icons drawn with currentColor so CSS can recolour them. */
const wrap = (inner: string) =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" ' +
  'fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">' + inner + '</svg>\n';

const solid = 'fill="currentColor"';

function beads(n: number, r: number): string {
  let out = '';
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = (1 - t) * (1 - t) * 10 + 2 * (1 - t) * t * 32 + t * t * 54;
    const y = (1 - t) * (1 - t) * 14 + 2 * (1 - t) * t * 58 + t * t * 14;
    out += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r}" ${solid}/>`;
  }
  return out;
}

export const ICONS: Record<string, string> = {
  hair: wrap(`<path d="M32 32 L9 17 L9 47 Z" ${solid}/><path d="M32 32 L55 17 L55 47 Z" ${solid}/><circle cx="32" cy="32" r="7" ${solid}/>`),
  eyeshadow: wrap(`<path d="M5 36 Q32 12 59 36 Q32 56 5 36 Z"/><circle cx="32" cy="35" r="8" ${solid}/><path d="M14 24 L9 16 M32 17 L32 8 M50 24 L55 16"/>`),
  lipstick: wrap(`<rect x="22" y="32" width="20" height="24" rx="3"/><path d="M24 32 V22 L40 12 V32 Z" ${solid}/><path d="M22 42 H42"/>`),
  nails: wrap(`<rect x="16" y="28" width="32" height="28" rx="9"/><rect x="26" y="19" width="12" height="9"/><rect x="23" y="5" width="18" height="14" rx="3" ${solid}/>`),
  bottom: wrap(`<rect x="17" y="9" width="30" height="9" rx="2" ${solid}/><path d="M20 18 L8 55 H56 L44 18"/>`),
  top: wrap(`<path d="M22 9 L7 17 L13 30 L20 27 V55 H44 V27 L51 30 L57 17 L42 9 Q32 19 22 9 Z"/>`),
  dress: wrap(`<path d="M24 8 H40 L38 28 L54 58 H10 L26 28 Z"/><circle cx="20" cy="11" r="6" ${solid}/><circle cx="44" cy="11" r="6" ${solid}/><path d="M26 28 H38"/>`),
  shoes: wrap(`<path d="M9 14 V40 Q9 48 17 48 H52 Q58 48 58 42 Q58 36 50 35 Q42 33 36 28 Q31 24 27 22 L17 14 Z"/><path d="M9 54 H58"/>`),
  necklace: wrap(beads(7, 5.5)),
  earrings: wrap(`<circle cx="32" cy="40" r="15"/><circle cx="32" cy="11" r="6" ${solid}/><path d="M32 17 V25"/>`),
  home: wrap(`<path d="M6 31 L32 8 L58 31"/><path d="M13 26 V56 H51 V26"/><rect x="26" y="37" width="12" height="19" ${solid}/>`),
  reset: wrap(`<path d="M52 32 A20 20 0 1 1 43 15.4"/><path d="M52 6 L45 18 L33 12 Z" ${solid}/>`),
  check: wrap('<path d="M12 34 L26 48 L52 18" stroke-width="9"/>'),
  'arrow-left': wrap('<path d="M40 10 L18 32 L40 54" stroke-width="7"/>'),
  'arrow-right': wrap('<path d="M24 10 L46 32 L24 54" stroke-width="7"/>'),
  none: wrap('<circle cx="32" cy="32" r="22"/><path d="M16 48 L48 16"/>'),
};
