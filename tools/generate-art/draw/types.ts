import type { Body } from '../bodies';
import type { CatalogItem } from '../catalog';

export interface DrawnItem { back?: string; main: string }
export type DrawFn = (b: Body, item: CatalogItem) => DrawnItem;
