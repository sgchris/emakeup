import { collectGameData, fetchJsonReader } from './data/loader';
import { formatIssue } from './data/validate';
import { getBrowserStorage, saveLastDoll } from './state/storage';
import { parseRoute, playHash } from './router';
import { preloadImages } from './ui/preload';
import { renderSelectScreen } from './ui/selectScreen';
import { renderErrorScreen } from './ui/errorScreen';
import type { Screen } from './ui/screen';
import { createDollView } from './ui/dollView';
import { defaultEquipped } from './state/equip';

async function boot() {
  const app = document.getElementById('app')!;
  // child safety: no context menu, no dragging
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('dragstart', (e) => e.preventDefault());

  const { data, issues } = await collectGameData(fetchJsonReader(document.baseURI));
  for (const i of issues.filter((x) => x.severity === 'recoverable')) console.error(formatIssue(i));
  if (!data) {
    const first = issues.find((i) => i.severity === 'fatal') ?? issues[0];
    renderErrorScreen(app, first ? formatIssue(first) : 'unknown error');
    return;
  }

  const storage = getBrowserStorage();
  void preloadImages(data.dolls.map((d) => d.portrait));

  let current: Screen | null = null;
  const route = () => {
    current?.destroy();
    current = null;
    const r = parseRoute(location.hash);
    if (r.name === 'play') {
      const doll = data.dolls.find((d) => d.id === r.dollId);
      if (!doll) { location.replace('#/'); return; }
      const div = document.createElement('div');
      div.className = 'game-screen';
      const dv = createDollView(doll, data.categories); // temporary: replaced by the real game screen in Task 13
      dv.update(defaultEquipped(doll, data.categories));
      div.append(dv.el);
      app.replaceChildren(div);
      current = { destroy: () => app.replaceChildren() };
      return;
    }
    current = renderSelectScreen(app, data, (id) => { saveLastDoll(storage, id); location.hash = playHash(id); });
  };
  window.addEventListener('hashchange', route);
  route();
}

void boot();
