import { ID_PATTERN } from './data/validate';

export type Route = { name: 'select' } | { name: 'play'; dollId: string };

export function parseRoute(hash: string): Route {
  const m = /^#\/play\/([^/]+)$/.exec(hash);
  if (m && ID_PATTERN.test(m[1]!)) return { name: 'play', dollId: m[1]! };
  return { name: 'select' };
}

export function playHash(dollId: string): string {
  return '#/play/' + dollId;
}
