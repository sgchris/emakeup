import type { Screen } from './screen';

export function renderErrorScreen(root: HTMLElement, firstIssueLine: string): Screen {
  const main = document.createElement('main');
  main.className = 'error-screen';
  const p = document.createElement('p');
  p.textContent = 'Could not load game data. Check the data files.';
  const detail = document.createElement('p');
  detail.className = 'error-detail';
  detail.textContent = firstIssueLine;
  const btn = document.createElement('button');
  btn.className = 'reload';
  btn.textContent = 'Reload';
  btn.addEventListener('click', () => location.reload());
  main.append(p, detail, btn);
  root.replaceChildren(main);
  return { destroy: () => root.replaceChildren() };
}
