import type { Category, ItemId } from '../types';
import { indexOfEquipped, isEntryEquipped, stepIndex, type Entry } from '../state/carousel';
import { makeImg } from './icon';
import { prefersReducedMotion } from './effects';

export interface WindowPanel { el: HTMLDivElement; open(): void; close(): void; refresh(): void; isOpen(): boolean }

const MAX_DOTS = 12;

export function createWindowPanel(opts: {
  category: Category;
  entries: Entry[];
  getEquipped: () => ItemId | null;
  onApply: (entry: Entry) => void;
}): WindowPanel {
  const { category, entries, getEquipped, onApply } = opts;
  let index = 0;

  const el = document.createElement('div');
  el.className = `window ${category.side}`;
  el.dataset.slot = category.id;
  el.style.setProperty('--tabY', String(category.tabY));

  const prev = document.createElement('button');
  prev.className = 'arrow prev pressable';
  prev.setAttribute('aria-label', 'Previous');
  prev.append(makeImg('assets/ui/btn-arrow-left.png'));

  const preview = document.createElement('div');
  preview.className = 'preview';
  preview.setAttribute('role', 'img');

  const next = document.createElement('button');
  next.className = 'arrow next pressable';
  next.setAttribute('aria-label', 'Next');
  next.append(makeImg('assets/ui/btn-arrow-right.png'));

  const arrows = document.createElement('div');
  arrows.className = 'arrows';
  arrows.append(prev, next);

  const dots = document.createElement('div');
  dots.className = 'dots';
  dots.hidden = entries.length > MAX_DOTS;
  const dotEls = entries.map(() => {
    const d = document.createElement('span');
    d.className = 'dot';
    dots.append(d);
    return d;
  });

  const apply = document.createElement('button');
  apply.className = 'apply pressable';
  apply.setAttribute('aria-label', 'Put on');
  const applyImg = makeImg('assets/ui/btn-apply.png');
  apply.append(applyImg);

  el.append(preview, arrows, dots, apply);

  function render(direction: -1 | 0 | 1) {
    const entry = entries[index];
    if (!entry) return;
    preview.replaceChildren();
    if (entry.kind === 'none') {
      const none = document.createElement('div');
      none.className = 'none-entry';
      none.append(makeImg('assets/ui/btn-none.png'));
      preview.append(none);
      preview.setAttribute('aria-label', 'None');
    } else {
      const img = document.createElement('img');
      img.src = entry.item.thumb;
      img.alt = '';
      img.draggable = false;
      preview.append(img);
      preview.setAttribute('aria-label', entry.item.name);
    }
    paintState(entry);
    if (direction !== 0 && !prefersReducedMotion()) {
      preview.animate(
        [{ transform: `translateX(${direction * 24}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 150 },
      );
    }
  }

  function paintState(entry: Entry) {
    const done = isEntryEquipped(entry, getEquipped());
    apply.classList.toggle('done', done);
    applyImg.src = done ? 'assets/ui/btn-applied.png' : 'assets/ui/btn-apply.png';
    dotEls.forEach((d, i) => d.classList.toggle('current', i === index));
  }

  function step(delta: -1 | 1) {
    index = stepIndex(index, delta, entries.length);
    render(delta);
  }

  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));

  let downX: number | null = null;
  preview.addEventListener('pointerdown', (e) => { downX = e.clientX; });
  preview.addEventListener('pointerup', (e) => {
    if (downX === null) return;
    const dx = e.clientX - downX;
    downX = null;
    if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
  });
  preview.addEventListener('pointercancel', () => { downX = null; });

  apply.addEventListener('click', () => {
    const entry = entries[index];
    if (!entry || isEntryEquipped(entry, getEquipped())) return;
    onApply(entry);
    render(0);
  });

  return {
    el,
    open() {
      index = indexOfEquipped(entries, getEquipped());
      render(0);
      el.classList.add('open');
    },
    close() { el.classList.remove('open'); },
    refresh() {
      const entry = entries[index];
      if (entry) paintState(entry);
    },
    isOpen: () => el.classList.contains('open'),
  };
}
