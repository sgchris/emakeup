export type SlotId = string;
export type ItemId = string;
export interface Part { src: string; z: number }
export interface Category { id: SlotId; name: string; icon: string; side: 'left' | 'right'; tabY: number; required: boolean }
export interface BaseItem { id: ItemId; name: string; removable: false; parts: Part[] }
export interface Item { id: ItemId; slot: SlotId; name: string; thumb: string; parts: Part[]; excludes: SlotId[] }
export interface FocusPoint { x: number; y: number }
export interface Doll {
  schemaVersion: 1; id: string; name: string; portrait: string;
  canvas: { width: number; height: number };
  base: BaseItem[]; defaults: Record<SlotId, ItemId>; focus: Record<SlotId, FocusPoint>; items: Item[];
}
export interface ManifestDoll { id: string; file: string }
export interface Manifest { schemaVersion: 1; categories: string; dolls: ManifestDoll[] }
export type Equipped = Record<SlotId, ItemId | null>;
export interface GameData { categories: Category[]; dolls: Doll[] }   // dolls in manifest order
