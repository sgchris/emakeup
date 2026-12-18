import { describe, it, expect } from 'vitest';
import { parseRoute, playHash } from '../src/router';

describe('router', () => {
  it('empty, "#" and "#/" → select', () => {
    for (const h of ['', '#', '#/']) expect(parseRoute(h)).toEqual({ name: 'select' });
  });
  it('#/play/doll-light → play doll-light', () => {
    expect(parseRoute('#/play/doll-light')).toEqual({ name: 'play', dollId: 'doll-light' });
  });
  it('#/play/ and #/play/Bad_Id and #/other → select', () => {
    for (const h of ['#/play/', '#/play/Bad_Id', '#/other', '#/play/a/b']) expect(parseRoute(h)).toEqual({ name: 'select' });
  });
  it('playHash builds the hash', () => {
    expect(playHash('doll-tan')).toBe('#/play/doll-tan');
  });
});
