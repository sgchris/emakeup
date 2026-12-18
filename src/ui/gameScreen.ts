import type { Doll, Equipped, GameData, SlotId } from '../types';
import { equip, remove } from '../state/equip';
import { carouselEntries, type Entry } from '../state/carousel';
import { computeLayerStack } from '../state/layers';
import { loadEquipped, resetEquipped, saveEquipped, saveLastDoll, type StorageLike } from '../state/storage';
import { createDollView } from './dollView';
import { playBounce, playSparkle } from './effects';
import { createHoldButton } from './holdButton';
import { makeIcon } from './icon';
import { preloadImages } from './preload';
import type { Screen } from './screen';
import { createWindowPanel, type WindowPanel } from './windowPanel';

export function renderGameScreen(root: HTMLElement, ctx: {
  data: GameData; doll: Doll; storage: StorageLike; goHome: () => void;
}): Screen {
  const { doll, storage, goHome } = ctx;
  const categories = ctx.data.categories;

  let equipped: Equipped = loadEquipped(storage, doll, categories);
  saveLastDoll(storage, doll.id);
  saveEquipped(storage, doll.id, equipped);

  const screen = document.createElement('div');
  screen.className = 'game-screen';

  // header
  const header = document.createElement('header');
  header.className = 'header';
  const home = document.createElement('button');
  home.className = 'btn-home pressable';
  home.setAttribute('aria-label', 'Home');
  home.append(makeIcon('assets/icons/home.svg'));
  const reset = createHoldButton({
    icon: 'assets/icons/reset.svg', label: 'Reset', durationMs: 2000,
    onComplete: () => {
      equipped = resetEquipped(storage, doll, categories);
      setOpen(null);
      dollView.update(equipped);
      playBounce(dollView.el);
    },
  });
  reset.classList.add('btn-reset');
  header.append(home, reset);

  // tab area
  const tabArea = document.createElement('div');
  tabArea.className = 'tab-area';
  const stage = document.createElement('div');
  stage.className = 'stage';
  const dollView = createDollView(doll, categories);
  stage.append(dollView.el);
  const left = document.createElement('div');
  left.className = 'tab-column left';
  const right = document.createElement('div');
  right.className = 'tab-column right';
  tabArea.append(stage, left, right);

  const panels = new Map<SlotId, WindowPanel>();
  const tabs = new Map<SlotId, HTMLButtonElement>();
  let openSlot: SlotId | null = null;

  function setOpen(slot: SlotId | null) {
    if (slot === openSlot) return;
    if (openSlot) panels.get(openSlot)?.close();
    if (slot) panels.get(slot)?.open();
    openSlot = slot;
    for (const [id, t] of tabs) t.classList.toggle('active', id === slot);
  }

  function onApply(slot: SlotId, entry: Entry) {
    const next = entry.kind === 'none'
      ? remove(equipped, categories, slot)
      : equip(equipped, doll, categories, entry.item.id);
    if (next === equipped) return;
    equipped = next;
    saveEquipped(storage, doll.id, equipped);
    dollView.update(equipped);
    if (entry.kind === 'item') playSparkle(dollView.el, doll.focus[slot] ?? { x: 0.5, y: 0.5 });
    playBounce(dollView.el);
    panels.get(slot)?.refresh();
    // a dress/top swap can change what other windows show as "worn"
    for (const p of panels.values()) p.refresh();
  }

  for (const cat of categories) {
    const tab = document.createElement('button');
    tab.className = 'tab pressable';
    tab.dataset.slot = cat.id;
    tab.setAttribute('aria-label', cat.name);
    tab.style.setProperty('--tabY', String(cat.tabY));
    tab.append(makeIcon(cat.icon));
    tab.addEventListener('click', () => setOpen(openSlot === cat.id ? null : cat.id));
    (cat.side === 'left' ? left : right).append(tab);
    tabs.set(cat.id, tab);

    const panel = createWindowPanel({
      category: cat,
      entries: carouselEntries(cat, doll),
      getEquipped: () => equipped[cat.id] ?? null,
      onApply: (entry) => onApply(cat.id, entry),
    });
    panels.set(cat.id, panel);
    tabArea.append(panel.el);
  }

  stage.addEventListener('pointerdown', () => setOpen(null));
  home.addEventListener('click', () => { setOpen(null); goHome(); });

  screen.append(header, tabArea);
  root.replaceChildren(screen);

  // loading flow (§7.8)
  let destroyed = false;
  dollView.setLoading(true);
  dollView.update(equipped);
  const basePaths = doll.base.flatMap((b) => b.parts.map((p) => p.src));
  const current = computeLayerStack(doll, categories, equipped).map((l) => l.src);
  void preloadImages([doll.portrait, ...basePaths, ...current]).then(async () => {
    if (destroyed) return;
    dollView.setLoading(false);
    await preloadImages(doll.items.map((i) => i.thumb));
    if (destroyed) return;
    requestAnimationFrame(() => setTimeout(() => {
      if (!destroyed) void preloadImages(doll.items.flatMap((i) => i.parts.map((p) => p.src)));
    }, 0));
  });

  return {
    destroy() {
      destroyed = true;
      root.replaceChildren();
    },
  };
}
