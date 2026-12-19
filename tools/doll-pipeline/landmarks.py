"""Offline cosmetics: find lips, eyelids and fingernails on the MASTER doll and paint them in any colour.

Why not AI: these areas are tiny (nails are ~10 px), the generator often cannot draw them and every failed try
costs money. The master doll already shows exactly where they are, so we detect them from its pixels
(colour + geometry, Pillow + numpy only) and paint them with the master's own shading. Zero API calls, always
the same shape, every colour consistent.

detect_lips / detect_eyelids / detect_nails(master, window) -> boolean mask (master size), review with
    python tools/doll-pipeline/landmarks.py --name Zoe [--refresh]
which writes art-source/doll-<name>/landmarks/<target>.png (white = painted area; edit them in any image editor,
they are kept until the master doll changes) and .preview/<name>-landmarks.png (the areas tinted on the master).
paint_layer(master, mask, colour, finish, ...)                -> RGBA layer at master size
"""
from __future__ import annotations

import hashlib
import json
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from common import Master

REF_H = 2162           # doll height (px) the pixel constants below were tuned on (a 2K master); they scale with the doll
LID_BAND = 0.32        # eyelid height as a fraction of the eye height (lash line up to the crease)
MIN_LIPS = 0.00004     # smallest plausible mouth, as a fraction of doll_height squared (~190 px at 2K)
MIN_HAND = 0.0004      # smallest plausible hand blob, as a fraction of doll_height squared
NAIL_LEN = 0.0085      # nail length as a fraction of the doll height
NAIL_W = 0.0058        # nail width
TIP_GAP = 0.0075       # fingertips are at least this far apart (fraction of the doll height)
TIP_MIN_FRACTION = 0.45  # a tip is at least this share of the farthest distance from the wrist
NAIL_SEARCH = 1.7      # radius (in tip gaps) of the finger body that the nail is centred on
TIP_REACH = 0.010      # a tip is the farthest point within this radius of the outline (fraction of the doll height)
MIN_LID_PX = 600       # smaller eyelid blobs are noise
CORE_OPEN_PX = 9       # opening size that removes single lashes but keeps the thick lash line
SMOOTH_PX = 25         # window (px) for smoothing the lash line

# ---------------------------------------------------------------------------
# tiny image helpers (no scipy / OpenCV on purpose)
# ---------------------------------------------------------------------------
def px(master: Master, ref: float, *, odd: bool = False, minimum: int = 1) -> int:
    """A length tuned on the 2K reference master, scaled to this master's doll height."""
    n = max(minimum, int(round(ref * (master.bottom - master.top) / REF_H)))
    return n | 1 if odd else n


def hsv_arrays(master: Master) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """(hue in degrees 0..360, saturation 0..1, value 0..1) of the master."""
    hsv = np.asarray(master.raw.convert("HSV"), dtype=np.float32)
    return hsv[..., 0] * 360.0 / 255.0, hsv[..., 1] / 255.0, hsv[..., 2] / 255.0


def components(mask: np.ndarray, min_size: int = 1) -> list[np.ndarray]:
    """4-connected components of a boolean mask, largest first (each as a boolean mask)."""
    h, w = mask.shape
    seen = np.zeros_like(mask, dtype=bool)
    out: list[tuple[int, np.ndarray]] = []
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys.tolist(), xs.tolist()):
        if seen[y0, x0]:
            continue
        comp = []
        q = deque([(y0, x0)])
        seen[y0, x0] = True
        while q:
            y, x = q.popleft()
            comp.append((y, x))
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    q.append((ny, nx))
        if len(comp) >= min_size:
            m = np.zeros_like(mask, dtype=bool)
            cy, cx = zip(*comp)
            m[list(cy), list(cx)] = True
            out.append((len(comp), m))
    out.sort(key=lambda t: -t[0])
    return [m for _, m in out]


def morph(mask: np.ndarray, op: str, size: int) -> np.ndarray:
    """'open' / 'close' / 'dilate' / 'erode' with a square kernel of `size` px (odd)."""
    img = Image.fromarray(mask.astype(np.uint8) * 255)
    grow, shrink = ImageFilter.MaxFilter(size), ImageFilter.MinFilter(size)
    seq = {"open": (shrink, grow), "close": (grow, shrink), "dilate": (grow,), "erode": (shrink,)}[op]
    for f in seq:
        img = img.filter(f)
    return np.asarray(img) > 127


def fill_holes(mask: np.ndarray) -> np.ndarray:
    """Fill enclosed holes (flood the outside from the border, everything not reached is inside)."""
    h, w = mask.shape
    outside = np.zeros((h, w), dtype=bool)
    q = deque()
    for y in (0, h - 1):
        for x in range(w):
            if not mask[y, x] and not outside[y, x]:
                outside[y, x] = True
                q.append((y, x))
    for x in (0, w - 1):
        for y in range(h):
            if not mask[y, x] and not outside[y, x]:
                outside[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not mask[ny, nx] and not outside[ny, nx]:
                outside[ny, nx] = True
                q.append((ny, nx))
    return ~outside


def window_box(master: Master, rect: list[float]) -> tuple[int, int, int, int]:
    """Pixel box (x0, y0, x1, y1) of [x0, v0, x1, v1] (x: canvas fraction, v: doll height fraction)."""
    x0, v0, x1, v1 = rect
    return (max(0, int(x0 * master.w)), max(0, master.row(v0)),
            min(master.w, int(x1 * master.w)), min(master.h, master.row(v1) + 1))


def _in_box(shape: tuple[int, int], box: tuple[int, int, int, int]) -> np.ndarray:
    m = np.zeros(shape, dtype=bool)
    m[box[1]:box[3], box[0]:box[2]] = True
    return m


# ---------------------------------------------------------------------------
# detectors
# ---------------------------------------------------------------------------
def detect_lips(master: Master, rect: list[float]) -> np.ndarray:
    """Lips = the pink/red part of the mouth area. Skin is orange (hue ~20-30), lips are pink-red (hue ~0-10),
    so a hue/saturation test inside the search window finds them; the biggest blob is the mouth."""
    hue, sat, val = hsv_arrays(master)
    win = _in_box(hue.shape, window_box(master, rect))
    body = np.asarray(master.rgba.getchannel("A")) > 200
    pink = ((hue < 11) | (hue > 345)) & (sat > 0.30) & (val > 0.45) & win & body
    pink = morph(pink, "close", px(master, 5, odd=True, minimum=3))
    blobs = components(pink, min_size=max(20, int(MIN_LIPS * (master.bottom - master.top) ** 2)))
    if not blobs:
        return np.zeros_like(pink)
    lips = fill_holes(blobs[0])               # gloss highlights inside the lips are part of the lips
    return morph(lips, "open", px(master, 3, odd=True, minimum=3))


def detect_eyelids(master: Master, rect: list[float]) -> np.ndarray:
    """Eyelids = the skin just above each eye's upper lash line, up to the brow, for both eyes.

    Eyes are found as the two biggest 'dark or white' blobs (lashes, iris, sclera) left and right of the
    centre line; per column, a band of skin pixels above the blob's top edge is the eyelid."""
    hue, sat, val = hsv_arrays(master)
    win = _in_box(hue.shape, window_box(master, rect))
    body = np.asarray(master.rgba.getchannel("A")) > 200
    dark = (val < 0.66) & win & body
    sclera = (sat < 0.12) & (val > 0.88) & win & body
    eye_px = morph(dark | sclera, "close", px(master, 5, odd=True, minimum=3))
    # the thick lash line, iris and sclera survive an opening; the thin single lashes that stick up over the lid do not
    core_px = morph(eye_px, "open", px(master, CORE_OPEN_PX, odd=True, minimum=3))
    skin = (hue > 9) & (hue < 42) & (sat > 0.12) & (sat < 0.62) & (val > 0.82) & body
    cx = int(round(master.cx))
    out = np.zeros_like(eye_px)
    for side in (slice(0, cx), slice(cx, master.w)):
        half = np.zeros_like(core_px)
        half[:, side] = core_px[:, side]
        blobs = components(half, min_size=max(50, int(800 * (px(master, 100) / 100) ** 2)))
        if not blobs:
            continue
        eye = blobs[0]
        ys, xs = np.nonzero(eye)
        eye_h = int(ys.max() - ys.min() + 1)
        x_lo, x_hi = int(xs.min()), int(xs.max())
        band = max(px(master, 8, minimum=3), int(LID_BAND * eye_h))
        # lash line = top edge of the eye per column, smoothed
        tops = np.array([int(np.nonzero(eye[:, x])[0].min()) if eye[:, x].any() else -1
                         for x in range(x_lo, x_hi + 1)])
        valid = tops >= 0
        if not valid.any():
            continue
        tops = np.where(valid, tops, int(np.median(tops[valid])))
        k = px(master, SMOOTH_PX, odd=True, minimum=3)
        pad = np.pad(tops, k // 2, mode="edge")
        smooth = np.array([int(np.median(pad[i:i + k])) for i in range(tops.size)])
        for i, x in enumerate(range(x_lo, x_hi + 1)):
            top = int(smooth[i])
            out[max(0, top - band):top, x] = True
    out &= skin                                   # lashes and brows are not skin: they stay visible on top
    out = morph(out, "close", px(master, 7, odd=True, minimum=3))
    out = morph(out, "open", px(master, 5, odd=True, minimum=3))
    keep = np.zeros_like(out)
    for blob in components(out, min_size=max(30, int(MIN_LID_PX * (px(master, 100) / 100) ** 2))):
        keep |= blob                              # stray specks (e.g. near the inner corner) are dropped
    return keep


def detect_nails(master: Master, rects: list[list[float]]) -> np.ndarray:
    """Fingernails = small ovals at the fingertips of each hand (rects = one search window per hand).

    The master's fingers are folded and drawn without nails, so there is nothing to detect by colour: instead the
    hand's outline is searched for its tips (boundary points farthest from the wrist, at least a finger apart),
    and a nail-sized oval is placed just inside each tip, along the finger direction."""
    doll_h = master.bottom - master.top
    nail_len, nail_w = NAIL_LEN * doll_h, NAIL_W * doll_h
    min_gap = max(6, int(TIP_GAP * doll_h))
    alpha = np.asarray(master.rgba.getchannel("A")) > 128
    out = np.zeros(alpha.shape, dtype=bool)
    for rect in rects:
        win = _in_box(alpha.shape, window_box(master, rect))
        blobs = components(alpha & win, min_size=int(MIN_HAND * doll_h * doll_h))
        if not blobs:
            continue
        hand = blobs[0]
        ys, xs = np.nonzero(hand)
        top = int(ys.min())
        ax, ay = float(xs[ys <= top + 2].mean()), float(top)          # where the arm enters the window
        edge = hand & ~morph(hand, "erode", px(master, 3, odd=True, minimum=3))
        ey, ex = np.nonzero(edge)
        dist = np.hypot(ex - ax, ey - ay)
        dmax = float(dist.max())
        # a fingertip is a LOCAL maximum of the distance from the wrist along the outline: points on a finger's
        # edge always have a farther neighbour (toward the tip), the tip itself has none within `reach`
        reach = TIP_REACH * doll_h
        cand = []
        for k in np.argsort(-dist).tolist():
            if dist[k] < TIP_MIN_FRACTION * dmax:
                break
            near = (np.hypot(ex - ex[k], ey - ey[k]) <= reach)
            if dist[k] >= dist[near].max() and all(
                    np.hypot(ex[k] - tx, ey[k] - ty) >= min_gap for tx, ty in cand):
                cand.append((float(ex[k]), float(ey[k])))
        tips = cand[:5]
        inner = morph(hand, "erode", px(master, 5, odd=True, minimum=3))   # keep paint off the dark outline
        yy, xx = np.mgrid[0:alpha.shape[0], 0:alpha.shape[1]]
        for tx, ty in tips:
            near = inner & ((yy - ty) ** 2 + (xx - tx) ** 2 < (NAIL_SEARCH * min_gap) ** 2)
            if not near.any():
                continue
            ny, nx = np.nonzero(near)
            cx, cy = float(nx.mean()), float(ny.mean())                # on the finger's axis, just inside the tip
            norm = float(np.hypot(cx - tx, cy - ty)) or 1.0
            ux, uy = (cx - tx) / norm, (cy - ty) / norm                # along the finger, pointing to the hand
            u = (xx - cx) * ux + (yy - cy) * uy
            v = -(xx - cx) * uy + (yy - cy) * ux
            out |= ((u / (nail_len / 2)) ** 2 + (v / (nail_w / 2)) ** 2 <= 1.0) & inner
    return out


# ---------------------------------------------------------------------------
# painting
# ---------------------------------------------------------------------------
TARGETS = ("lips", "eyelids", "nails")
FINISHES = ("gloss", "shimmer")


def _luma(master: Master) -> np.ndarray:
    rgb = np.asarray(master.raw, dtype=np.float32) / 255.0
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def paint_layer(master: Master, mask: np.ndarray, color_hex: str, finish: str = "gloss",
                seed: str = "") -> Image.Image:
    """RGBA layer (master size) that paints `mask` in `color_hex`.

    The colour is applied the way make-up works: the master's own shading (form, shadow, gloss highlights) is
    kept - the target colour is scaled by the master's brightness relative to the mask average, and bright
    highlights are pushed towards white. 'shimmer' (eyeshadow) additionally fades the colour out away from the
    lash line and adds a few sparkles. Edges are feathered by ~1 px."""
    if finish not in FINISHES:
        raise ValueError(f"unknown finish {finish!r}; use one of {FINISHES}")
    h, w = mask.shape
    if not mask.any():
        return Image.new("RGBA", (w, h), (0, 0, 0, 0))
    lum = _luma(master)
    base = float(np.clip(lum[mask].mean(), 0.2, 0.95))
    target = np.array([int(color_hex[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32)
    shade = np.clip(lum / base, 0.6, 1.3)[..., None]
    rgb = np.clip(target[None, None, :] * shade, 0, 255)
    hi = np.clip((lum - 1.12 * base) / 0.25, 0.0, 1.0)[..., None] * 0.6      # gloss highlights stay bright
    rgb = rgb * (1 - hi) + 255.0 * hi
    alpha = np.asarray(Image.fromarray(mask.astype(np.uint8) * 255).filter(ImageFilter.GaussianBlur(1.0)),
                       dtype=np.float32) / 255.0
    alpha *= 0.93
    if finish == "shimmer":
        top = np.full(w, -1, dtype=np.int32)
        bot = np.full(w, -1, dtype=np.int32)
        for x in np.nonzero(mask.any(axis=0))[0]:
            rows = np.nonzero(mask[:, x])[0]
            top[x], bot[x] = rows[0], rows[-1]
        yy = np.arange(h, dtype=np.float32)[:, None]
        span = np.maximum(bot - top, 1).astype(np.float32)[None, :]
        t = np.clip((yy - top[None, :].astype(np.float32)) / span, 0, 1)     # 0 at the crease, 1 at the lash line
        alpha *= (0.35 + 0.65 * t ** 0.8) * mask
        rng = np.random.default_rng(int(hashlib.sha1((seed or color_hex).encode()).hexdigest()[:8], 16))
        sparks = (rng.random((h, w)) < 0.006) & mask
        sparks = np.asarray(Image.fromarray(sparks.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3)),
                            dtype=np.float32)[..., None] / 255.0
        rgb = rgb * (1 - sparks) + 255.0 * sparks
        alpha = np.maximum(alpha, sparks[..., 0] * 0.9 * mask)
    out = np.dstack([rgb, alpha * 255.0]).round().astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def detect_all(master: Master, catalog: dict) -> dict[str, np.ndarray]:
    """Run the three detectors with the search windows from catalog.json (categories lipstick/eyeshadow/nails)."""
    cats = catalog["categories"]
    return {
        "lips": detect_lips(master, cats["lipstick"]["roi"][0]),
        "eyelids": detect_eyelids(master, cats["eyeshadow"]["roi"][0]),
        "nails": detect_nails(master, cats["nails"]["roi"]),
    }


def load_masks(master: Master, catalog: dict, out_dir: Path, *, refresh: bool = False,
               targets: tuple[str, ...] = TARGETS) -> dict[str, np.ndarray]:
    """Landmark masks of a doll, cached in art-source/doll-<name>/landmarks/<target>.png (white = painted area).

    The cache is reused as long as the master doll file is unchanged, so a mask you corrected by hand in an
    image editor is kept; regenerate the master (or pass refresh) and they are detected again."""
    folder = out_dir / "landmarks"
    meta_path = folder / "_meta.json"
    digest = hashlib.sha1(master.path.read_bytes()).hexdigest()
    fresh = (not refresh and meta_path.exists()
             and json.loads(meta_path.read_text(encoding="utf-8")).get("master_sha1") == digest)
    masks: dict[str, np.ndarray] = {}
    need = [t for t in targets if not (fresh and (folder / f"{t}.png").exists())]
    detected = detect_all(master, catalog) if need else {}
    folder.mkdir(parents=True, exist_ok=True)
    for t in targets:
        f = folder / f"{t}.png"
        if t in need:
            masks[t] = detected[t]
            Image.fromarray(masks[t].astype(np.uint8) * 255).save(f)
        else:
            masks[t] = np.asarray(Image.open(f).convert("L").resize(master.raw.size, Image.NEAREST)) > 127
    meta_path.write_text(json.dumps({"master_sha1": digest}, indent=1) + "\n", encoding="utf-8")
    return masks


def main() -> int:
    import argparse

    from common import PUBLIC_DOLLS, REPO_ROOT, WORK_DIR, load_catalog, slugify  # noqa: F401
    ap = argparse.ArgumentParser(description="Detect lips, eyelids and nails on a doll's master image (offline).")
    ap.add_argument("--name", required=True, help="doll's name (art-source/doll-<name>/)")
    ap.add_argument("--refresh", action="store_true", help="detect again even if landmarks/ is up to date")
    args = ap.parse_args()
    out_dir = WORK_DIR / f"doll-{slugify(args.name)}"
    master = Master(out_dir / "master-doll.png")
    masks = load_masks(master, load_catalog(), out_dir, refresh=args.refresh)
    img = np.asarray(master.raw).copy()
    for target, color in zip(TARGETS, ((0, 90, 255), (255, 0, 255), (255, 140, 0))):
        m = masks[target]
        img[m] = (img[m] * 0.35 + np.array(color) * 0.65).astype(np.uint8)
        print(f"{target:8s}: {int(m.sum())} px in {len(components(m))} blob(s)" + ("   <-- NOT FOUND" if not m.any() else ""))
    preview = REPO_ROOT / ".preview"
    preview.mkdir(exist_ok=True)
    Image.fromarray(img).save(preview / f"{slugify(args.name)}-landmarks.png")
    print(f"masks: {out_dir / 'landmarks'}\npreview: {preview / (slugify(args.name) + '-landmarks.png')}")
    return 0


if __name__ == "__main__":
    import sys
    sys.exit(main())
