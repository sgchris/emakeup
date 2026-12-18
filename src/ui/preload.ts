/** Warms the browser cache and decodes images. Never rejects; resolves when every image has settled. */
export function preloadImages(srcs: string[]): Promise<void> {
  const unique = [...new Set(srcs)];
  return Promise.all(unique.map((src) => {
    const img = new Image();
    img.src = src;
    return img.decode().catch(() => { /* a missing image is handled by the view */ });
  })).then(() => undefined);
}
