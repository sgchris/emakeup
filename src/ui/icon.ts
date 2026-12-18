/** A recolourable icon: CSS mask over the image, coloured by `currentColor`. */
export function makeIcon(path: string, className = ''): HTMLSpanElement {
  const el = document.createElement('span');
  el.className = `icon ${className}`.trim();
  el.setAttribute('aria-hidden', 'true');
  el.style.setProperty('--icon', `url("${path}")`);
  return el;
}
