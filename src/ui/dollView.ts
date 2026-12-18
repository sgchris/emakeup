import type { Category, Doll, Equipped } from '../types';
import { computeLayerStack } from '../state/layers';

export interface DollView { el: HTMLDivElement; update(equipped: Equipped): void; setLoading(on: boolean): void }

export function createDollView(doll: Doll, categories: Category[]): DollView {
  const el = document.createElement('div');
  el.className = 'doll';
  el.style.aspectRatio = `${doll.canvas.width} / ${doll.canvas.height}`;

  const placeholder = document.createElement('div');
  placeholder.className = 'doll-placeholder';
  placeholder.innerHTML = '<span class="ph-head"></span><span class="ph-body"></span>';

  const layers = new Map<string, HTMLImageElement>();
  const failed = new Set<string>();

  function update(equipped: Equipped) {
    const stack = computeLayerStack(doll, categories, equipped);
    const wanted = new Set(stack.map((l) => l.key));
    for (const [key, img] of layers) {
      if (!wanted.has(key)) { img.remove(); layers.delete(key); }
    }
    for (const spec of stack) {
      let img = layers.get(spec.key);
      if (!img) {
        if (failed.has(spec.key)) continue;
        img = document.createElement('img');
        img.className = 'layer';
        img.alt = '';
        img.draggable = false;
        img.dataset.item = spec.itemId;
        img.dataset.key = spec.key;
        const key = spec.key;
        img.addEventListener('error', () => {
          failed.add(key);
          layers.get(key)?.remove();
          layers.delete(key);
        });
        img.src = spec.src;
        layers.set(spec.key, img);
        el.append(img);
      }
      img.style.zIndex = String(spec.rank);
    }
  }

  function setLoading(on: boolean) {
    el.classList.toggle('loading', on);
    if (on) el.prepend(placeholder); else placeholder.remove();
  }

  return { el, update, setLoading };
}
