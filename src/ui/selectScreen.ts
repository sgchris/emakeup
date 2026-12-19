import type { GameData } from '../types';
import type { Screen } from './screen';

export function renderSelectScreen(root: HTMLElement, data: GameData, onPick: (dollId: string) => void): Screen {
  const main = document.createElement('main');
  main.className = 'select-screen';
  for (const doll of data.dolls) {
    const card = document.createElement('button');
    card.className = 'doll-card';
    card.dataset.dollId = doll.id;
    card.setAttribute('aria-label', doll.name);
    const img = document.createElement('img');
    img.src = doll.portrait;
    img.alt = '';
    img.draggable = false;
    const name = document.createElement('span');
    name.className = 'doll-name';
    name.textContent = doll.name;
    card.append(img, name);
    card.addEventListener('click', () => onPick(doll.id));
    main.append(card);
  }
  root.replaceChildren(main);
  return { destroy: () => root.replaceChildren() };
}
