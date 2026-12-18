export interface CatalogItem { id: string; slot: string; name: string; color: string; variant: string }

export const SLOT_ORDER = ['hair', 'eyeshadow', 'lipstick', 'nails', 'bottom', 'top', 'dress', 'shoes', 'necklace', 'earrings'];

export const SLOT_Z: Record<string, number> = {
  eyeshadow: 120, lipstick: 130, nails: 140, bottom: 200, top: 300, dress: 400, shoes: 500, necklace: 600, earrings: 700,
};
export const HAIR_Z = { back: 10, front: 800 };

const SINGULAR: Record<string, string> = {
  hair: 'Hair', eyeshadow: 'Eyeshadow', lipstick: 'Lipstick', nails: 'Nails', bottom: 'Bottom', top: 'Top',
  dress: 'Dress', shoes: 'Shoes', necklace: 'Necklace', earrings: 'Earrings',
};

function title(variant: string): string {
  return variant.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function make(slot: string, rows: [string, string][]): CatalogItem[] {
  return rows.map(([variant, color]) => ({
    id: `${slot}-${variant}`, slot, color, variant,
    name: `${title(variant)} ${SINGULAR[slot]}`,
  }));
}

export const CATALOG: CatalogItem[] = [
  ...make('hair', [
    ['long-straight', 'natural'], ['ponytail', 'natural'], ['pigtails', 'natural'], ['bob', 'natural'],
    ['two-buns', '#FF8FC7'], ['curly', '#B79CFF'],
  ]),
  ...make('eyeshadow', [
    ['pink', '#FF9CCB'], ['lilac', '#C3A6FF'], ['blue', '#7EC8FF'], ['mint', '#9BE8C8'], ['gold', '#FFD36B'], ['coral', '#FF9A8A'],
  ]),
  ...make('lipstick', [
    ['red', '#E63950'], ['pink', '#FF6FA5'], ['coral', '#FF7F6B'], ['berry', '#A8326E'], ['nude', '#D98C86'], ['magenta', '#D6249F'],
  ]),
  ...make('nails', [
    ['red', '#E63950'], ['pink', '#FF8FC7'], ['blue', '#5AA9F0'], ['silver-glitter', '#D9D9E6'], ['purple', '#9B6BE8'], ['yellow', '#FFD93B'],
  ]),
  ...make('bottom', [
    ['blue-jeans', '#4F7FD1'], ['pink-skirt', '#FF8FC7'], ['denim-shorts', '#6C9BE0'], ['purple-leggings', '#9B6BE8'], ['tutu', '#FFC7DF'],
  ]),
  ...make('top', [
    ['white-tee', '#FFFFFF'], ['pink-heart-tee', '#FF9CCB'], ['striped', '#FFFFFF'], ['yellow-hoodie', '#FFD93B'], ['lilac-cardigan', '#C3A6FF'],
  ]),
  ...make('dress', [
    ['pink-princess', '#FF9CCB'], ['yellow-sundress', '#FFE066'], ['blue-party', '#7EC8FF'], ['red-polka', '#E63950'], ['rainbow', '#8A5BB8'],
  ]),
  ...make('shoes', [
    ['white-sneakers', '#FFFFFF'], ['pink-ballet', '#FFB3D1'], ['red-mary-janes', '#E63950'], ['brown-boots', '#A0673C'], ['silver-sandals', '#D9D9E6'],
  ]),
  ...make('necklace', [
    ['pearls', '#FFFFFF'], ['gold-heart', '#FFD36B'], ['star', '#FFE066'], ['rainbow-beads', '#FFFFFF'], ['flower', '#FF9CCB'],
  ]),
  ...make('earrings', [
    ['pearl-studs', '#FFFFFF'], ['gold-hoops', '#E0B040'], ['pink-hearts', '#FF6FA5'], ['yellow-stars', '#FFE066'], ['flowers', '#FF9CCB'],
  ]),
];

export const FOCUS: Record<string, { x: number; y: number }> = {
  hair: { x: 0.5, y: 0.14 }, eyeshadow: { x: 0.5, y: 0.19 }, lipstick: { x: 0.5, y: 0.24 },
  earrings: { x: 0.5, y: 0.21 }, necklace: { x: 0.5, y: 0.33 }, top: { x: 0.5, y: 0.42 },
  dress: { x: 0.5, y: 0.5 }, bottom: { x: 0.5, y: 0.58 }, nails: { x: 0.5, y: 0.55 }, shoes: { x: 0.5, y: 0.94 },
};
