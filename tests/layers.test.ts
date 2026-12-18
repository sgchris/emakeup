import { describe, it, expect } from 'vitest';
import { computeLayerStack } from '../src/state/layers';
import { categories, doll } from './fixtures';

const cats = categories();

describe('computeLayerStack', () => {
  it('sample look orders hair back < body < underwear < bottom < top < dress < shoes < hair front', () => {
    const eq = { hair: 'hair-b', lipstick: null, bottom: 'bottom-a', top: 'top-a', dress: 'dress-a', shoes: 'shoes-a' };
    const stack = computeLayerStack(doll(), cats, eq);
    expect(stack.map((l) => l.itemId)).toEqual(['hair-b', 'body', 'underwear', 'bottom-a', 'top-a', 'dress-a', 'shoes-a', 'hair-b']);
    expect(stack.map((l) => l.rank)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(stack[0]!.key).toBe('hair-b#0');
    expect(stack[7]!.key).toBe('hair-b#1');
  });
  it('ties: base before slot item, then category order, then part order', () => {
    const d = doll();
    d.items.find((i) => i.id === 'lipstick-a')!.parts[0]!.z = 110;
    const stack = computeLayerStack(d, cats, { hair: 'hair-a', lipstick: 'lipstick-a' });
    const ids = stack.map((l) => l.itemId);
    expect(ids.indexOf('underwear')).toBeLessThan(ids.indexOf('lipstick-a'));
  });
  it('ties between slots use category order', () => {
    const d = doll();
    d.items.find((i) => i.id === 'dress-a')!.parts[0]!.z = 300; // same z as top
    const stack = computeLayerStack(d, cats, { top: 'top-a', dress: 'dress-a' });
    const ids = stack.map((l) => l.itemId);
    expect(ids.indexOf('top-a')).toBeLessThan(ids.indexOf('dress-a'));
  });
  it('skips unknown equipped ids and null slots', () => {
    const stack = computeLayerStack(doll(), cats, { hair: 'nope', top: null });
    expect(stack.map((l) => l.itemId)).toEqual(['body', 'underwear']);
  });
});
