/** A full-colour UI picture (tab, button). Decorative: the owning button carries the aria-label. */
export function makeImg(path: string, className = ''): HTMLImageElement {
  const el = document.createElement('img');
  el.className = `ui-img ${className}`.trim();
  el.src = path;
  el.alt = '';
  el.draggable = false;
  return el;
}
