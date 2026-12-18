/** A recolourable icon: CSS mask over the image, coloured by `currentColor`. */
export function makeIcon(path: string, className = ''): HTMLSpanElement {
  const el = document.createElement('span');
  el.className = `icon ${className}`.trim();
  el.setAttribute('aria-hidden', 'true');
  // custom-property urls resolve against the stylesheet, so make the path absolute against the page
  el.style.setProperty('--icon', `url("${new URL(path, document.baseURI).href}")`);
  return el;
}
