"""Shared image code for the doll pipeline: green keying, registration of a
"try-on" render onto the master doll, and extraction of the worn item.

Idea: every item is generated ON the doll (the master doll is the reference).
The item layer is whatever differs from the bare master doll, so the fit,
the front-only view and the placement are right by construction.

Needs Pillow + numpy (see requirements.txt).
"""
from __future__ import annotations

import colorsys
import hashlib
import json
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parent.parent
CW, CH = 1000, 1500                       # game layer PNG size (2:3)
GREEN = (0, 255, 0)
WORK_DIR = REPO_ROOT / "art-source"       # per-doll sources: master, renders (not served by the game)
PUBLIC_DOLLS = REPO_ROOT / "public" / "assets" / "dolls"
DATA_DIR = REPO_ROOT / "public" / "data"


def load_catalog(path: Path | None = None) -> dict:
    return json.loads((path or HERE / "catalog.json").read_text(encoding="utf-8"))


def slugify(name: str) -> str:
    import re
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


# ---------------------------------------------------------------------------
# Batching: several items of DIFFERENT slots are drawn in one render
# ---------------------------------------------------------------------------
# Every slot belongs to a render group (catalog "categories"[slot]["group"]). The slots of
# one group have pairwise DISJOINT zones (roi), so one render can show e.g. hair + shoes + nails
# and each item is still cut out of its own zone only. Items with a "recolor" entry are not
# drawn at all: they are derived from a base item of the same slot (see recolor_layer).
@dataclass
class Batch:
    group: str
    index: int                                   # 0-based position inside the group
    items: list = field(default_factory=list)    # catalog item dicts, one per slot at most


def generated_items(catalog: dict) -> list[dict]:
    """Items that need an AI render (everything except recoloured and offline-painted ones)."""
    return [i for i in catalog["items"] if "recolor" not in i and "paint" not in i]


def painted_items(catalog: dict) -> list[dict]:
    """Items painted offline from the master doll's landmarks (lips, eyelids, nails): see landmarks.py."""
    return [i for i in catalog["items"] if "paint" in i]


def plan_batches(catalog: dict, only_ids: set[str] | None = None) -> list[Batch]:
    """Group the generated items into renders: the r-th render of a group holds the r-th item of
    each of its slots. `only_ids` restricts the plan to some items (used for re-runs)."""
    cats = catalog["categories"]
    groups: dict[str, list[str]] = {}
    for slot in catalog["order"]:
        groups.setdefault(cats[slot]["group"], []).append(slot)
    batches: list[Batch] = []
    for group, slots in groups.items():
        per_slot = [[i for i in generated_items(catalog)
                     if i["slot"] == s and (only_ids is None or i["id"] in only_ids)] for s in slots]
        for r in range(max((len(x) for x in per_slot), default=0)):
            items = [x[r] for x in per_slot if r < len(x)]
            batches.append(Batch(group, r, items))
    return batches


def render_name(group: str, item_ids: list[str]) -> str:
    """File name (without folder) of the render holding exactly these items."""
    digest = hashlib.sha1(",".join(sorted(item_ids)).encode("utf-8")).hexdigest()[:6]
    return f"{group}-{digest}.png"


def render_name_lookup(catalog: dict) -> dict[str, list[dict]]:
    """{render file name: items} for every item combination plan_batches could ever put in one render
    (one drawn item per slot of a group). Lets us recognise old/rejected/candidate files by their name."""
    import itertools
    cats = catalog["categories"]
    groups: dict[str, list[str]] = {}
    for slot in catalog["order"]:
        groups.setdefault(cats[slot]["group"], []).append(slot)
    drawn = generated_items(catalog)
    found: dict[str, list[dict]] = {}
    for group, slots in groups.items():
        per_slot = [[None] + [i for i in drawn if i["slot"] == s] for s in slots]
        for combo in itertools.product(*per_slot):
            items = [i for i in combo if i]
            if items:
                found[render_name(group, [i["id"] for i in items])] = items
    return found


def rois_of(catalog: dict, items: list[dict]) -> list[list[float]]:
    return [r for i in items for r in catalog["categories"][i["slot"]]["roi"]]


def _rects_overlap(a: list[float], b: list[float]) -> bool:
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def validate_catalog(catalog: dict) -> list[str]:
    """Static checks of catalog.json (used by the tests and by the generator)."""
    problems: list[str] = []
    cats, ids = catalog["categories"], set()
    for slot in catalog["order"]:
        if slot not in cats:
            problems.append(f"slot {slot!r} is in 'order' but has no category")
        elif "group" not in cats[slot] or "area" not in cats[slot]:
            problems.append(f"category {slot!r} needs 'group' and 'area'")
    by_group: dict[str, list[str]] = {}
    for slot in catalog["order"]:
        if slot in cats and "group" in cats[slot]:
            by_group.setdefault(cats[slot]["group"], []).append(slot)
    for group, slots in by_group.items():
        for n, a in enumerate(slots):
            for b in slots[n + 1:]:
                if any(_rects_overlap(ra, rb) for ra in cats[a]["roi"] for rb in cats[b]["roi"]):
                    problems.append(f"group {group!r}: zones of {a!r} and {b!r} overlap, "
                                    "they cannot share one render")
    by_id = {i["id"]: i for i in catalog["items"]}
    for item in catalog["items"]:
        if item["id"] in ids:
            problems.append(f"duplicate item id {item['id']}")
        ids.add(item["id"])
        if item["slot"] not in cats:
            problems.append(f"item {item['id']}: unknown slot {item['slot']!r}")
        pt = item.get("paint")
        if pt:
            if pt.get("target") not in ("lips", "eyelids", "nails"):
                problems.append(f"item {item['id']}: paint.target must be lips, eyelids or nails")
            if pt.get("finish") not in ("gloss", "shimmer"):
                problems.append(f"item {item['id']}: paint.finish must be gloss or shimmer")
            if not (isinstance(pt.get("color"), str) and len(pt["color"]) == 7 and pt["color"][0] == "#"):
                problems.append(f"item {item['id']}: paint.color must look like #RRGGBB")
            if "recolor" in item:
                problems.append(f"item {item['id']}: use either 'paint' or 'recolor', not both")
        rc = item.get("recolor")
        if rc:
            base = by_id.get(rc["from"])
            if base is None or base["slot"] != item["slot"] or "recolor" in base:
                problems.append(f"item {item['id']}: recolor base {rc['from']!r} must be a drawn item of the same slot")
            if not (isinstance(rc.get("color"), str) and len(rc["color"]) == 7 and rc["color"][0] == "#"):
                problems.append(f"item {item['id']}: recolor.color must look like #RRGGBB")
    return problems


# --- render index (art-source/doll-<name>/renders/_index.json) -------------
# {"renders": {file: [item ids requested in it]}, "accepted": {item id: file}, "problems": {item id: [...]},
#  "costs": {file: USD spent on API calls that produced/replaced that file}}
def load_index(renders_dir: Path) -> dict:
    p = renders_dir / "_index.json"
    data = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
    return {"renders": data.get("renders", {}), "accepted": data.get("accepted", {}),
            "problems": data.get("problems", {}), "costs": data.get("costs", {})}


def save_index(renders_dir: Path, index: dict) -> None:
    (renders_dir / "_index.json").write_text(json.dumps(index, indent=1) + "\n", encoding="utf-8")


# ---------------------------------------------------------------------------
# Green keying
# ---------------------------------------------------------------------------
def key_green(im: Image.Image) -> Image.Image:
    """Remove the #00FF00 background (soft edge) and de-spill green fringes."""
    r, g, b = im.convert("RGB").split()
    m = ImageChops.lighter(r, b)
    greenness = ImageChops.subtract(g, m)
    alpha = greenness.point(lambda v: 255 if v <= 25 else (0 if v >= 100 else int(255 * (100 - v) / 75)))
    g2 = ImageChops.darker(g, m)
    out = Image.merge("RGB", (r, g2, b))
    out.putalpha(alpha)
    return out


def trim(im: Image.Image, pad: int = 0) -> Image.Image:
    box = im.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
    if box is None:
        return im
    l, t, r, b = box
    return im.crop((max(0, l - pad), max(0, t - pad), min(im.width, r + pad), min(im.height, b + pad)))


# ---------------------------------------------------------------------------
# Master doll geometry
# ---------------------------------------------------------------------------
class Master:
    """The raw master image plus its silhouette landmarks."""

    def __init__(self, path: Path):
        self.path = path
        self.raw = Image.open(path).convert("RGB")
        self.rgba = key_green(self.raw)
        a = np.asarray(self.rgba.getchannel("A")) > 128
        rows = np.where(a.any(axis=1))[0]
        cols = np.where(a.any(axis=0))[0]
        if rows.size == 0:
            raise ValueError("master doll has no visible doll (is the background green?)")
        self.top, self.bottom = int(rows[0]), int(rows[-1])
        self.left, self.right = int(cols[0]), int(cols[-1])
        self.cx = (self.left + self.right) / 2
        self.w, self.h = self.raw.size

    def row(self, v: float) -> int:
        """Pixel row for a height fraction v (0 = top of head, 1 = soles)."""
        return int(round(self.top + v * (self.bottom - self.top)))

    def _body_pixels(self) -> tuple[np.ndarray, np.ndarray]:
        rgb = np.asarray(self.raw, dtype=np.int16)
        return rgb.min(axis=2), rgb.max(axis=2)

    def tank_mask(self) -> np.ndarray:
        """Pixels of the master's white tank top (near-white, on the body, below the chin)."""
        if not hasattr(self, "_tank"):
            mn, mx = self._body_pixels()
            m = (mn > 205) & (mx - mn < 35) & (np.asarray(self.rgba.getchannel("A")) > 200)
            m[: self.row(0.27)] = False          # below the chin (the eyes' whites are above)
            m[self.row(0.64):] = False
            self._tank = m
        return self._tank

    def boxer_mask(self) -> np.ndarray:
        """Pixels of the master's light-grey boxer shorts (unsaturated mid-grey, on the body, below the waist)."""
        if not hasattr(self, "_boxers"):
            mn, mx = self._body_pixels()
            m = (mn > 110) & (mx < 215) & (mx - mn < 30) & (np.asarray(self.rgba.getchannel("A")) > 200)
            m[: self.row(0.50)] = False
            m[self.row(0.75):] = False
            self._boxers = m
        return self._boxers

    def roi_mask(self, rects: list[list[float]], size: tuple[int, int] | None = None) -> np.ndarray:
        """Boolean mask of the union of rects [x0, v0, x1, v1] (x: canvas fraction, v: doll height fraction)."""
        w, h = self.w, self.h
        m = np.zeros((h, w), dtype=bool)
        for x0, v0, x1, v1 in rects:
            r0, r1 = max(0, self.row(v0)), min(h, self.row(v1) + 1)
            c0, c1 = max(0, int(x0 * w)), min(w, int(x1 * w))
            m[r0:r1, c0:c1] = True
        if size and size != (w, h):
            m = np.asarray(Image.fromarray(m.astype(np.uint8) * 255).resize(size, Image.NEAREST)) > 127
        return m


# ---------------------------------------------------------------------------
# Registration (render -> master pixel grid)
# ---------------------------------------------------------------------------
def _affine(im: Image.Image, s: float, dx: float, dy: float, fill, resample=Image.BICUBIC) -> Image.Image:
    """Scale by s about the image centre, then shift by (dx, dy) pixels."""
    w, h = im.size
    cx, cy = w / 2, h / 2
    coeffs = (1 / s, 0, cx - (cx + dx) / s, 0, 1 / s, cy - (cy + dy) / s)
    return im.transform((w, h), Image.AFFINE, coeffs, resample=resample, fillcolor=fill)


def register(render: Image.Image, master: Master, outside: np.ndarray) -> tuple[Image.Image, dict]:
    """Find scale+shift that best aligns `render` to the master where nothing should have changed
    (`outside` = boolean mask of that area). Returns (aligned RGB render, params).

    Coarse grid search on a 1/8 size copy, then greedy coordinate descent with shrinking
    steps on a 1/2 size copy (sub-pixel), then one bicubic warp at full size."""
    ref_full = master.raw.convert("L")
    mw, mh = ref_full.size
    w_img = Image.fromarray(outside.astype(np.uint8) * 255)
    src_full = render.convert("L")

    def prepare(div):
        sz = (mw // div, mh // div)
        a = np.asarray(ref_full.resize(sz, Image.BILINEAR), dtype=np.float32)
        wt = np.asarray(w_img.resize(sz, Image.NEAREST), dtype=np.float32) / 255.0
        src = src_full.resize(sz, Image.BILINEAR)
        denom = max(float(wt.sum()), 1.0)

        def score(s, dx, dy):
            b = np.asarray(_affine(src, s, dx, dy, 128, Image.BILINEAR), dtype=np.float32)
            return float((np.abs(a - b) * wt).sum() / denom)
        return score

    # coarse: 1/8 size; shifts +-8 px (= +-64 full px) in steps of 2, scale 0.97..1.03
    score = prepare(8)
    best = (1e18, 1.0, 0.0, 0.0)
    for s in np.linspace(0.97, 1.03, 13):
        for dy in range(-8, 9, 2):
            for dx in range(-8, 9, 2):
                sc = score(float(s), dx, dy)
                if sc < best[0]:
                    best = (sc, float(s), float(dx), float(dy))
    _, s, dx, dy = best
    dx, dy = dx * 8 / 2, dy * 8 / 2          # -> pixels at 1/2 size

    # fine: 1/2 size, greedy coordinate descent with shrinking steps
    score = prepare(2)
    cur = score(s, dx, dy)
    steps = [0.004, 3.0, 3.0]
    limits = [0.0003, 0.2, 0.2]
    p = [s, dx, dy]
    while any(st > lim for st, lim in zip(steps, limits)):
        improved = False
        for i in range(3):
            for sign in (1, -1):
                q = list(p)
                q[i] += sign * steps[i]
                sc = score(*q)
                if sc < cur - 1e-4:
                    cur, p, improved = sc, q, True
                    break
        if not improved:
            steps = [st / 2 for st in steps]
    s, dx, dy = p[0], p[1] * 2, p[2] * 2     # shifts back to full-size pixels
    aligned = _affine(render, s, dx, dy, GREEN)
    return aligned, {"scale": round(s, 4), "dx": round(dx, 2), "dy": round(dy, 2), "score": round(cur, 3)}


# ---------------------------------------------------------------------------
# Extraction
# ---------------------------------------------------------------------------
def _fill_holes(mask: np.ndarray) -> np.ndarray:
    """Fill enclosed holes (done at 1/4 size: PIL's flood fill is slow on big images)."""
    h, w = mask.shape
    sw, sh = max(1, w // 4), max(1, h // 4)
    small = Image.fromarray(mask.astype(np.uint8) * 255).resize((sw, sh), Image.BOX).point(lambda v: 255 if v > 60 else 0)
    padded = Image.new("L", (sw + 2, sh + 2), 0)
    padded.paste(small, (1, 1))
    ImageDraw.floodfill(padded, (0, 0), 128)
    pa = np.asarray(padded)[1:-1, 1:-1]
    holes = pa == 0
    holes_full = np.asarray(Image.fromarray(holes.astype(np.uint8) * 255).resize((w, h), Image.NEAREST)) > 127
    return mask | holes_full


def prepare(render: Image.Image, master: Master, rois: list[list[float]]) -> dict:
    """Align a try-on render to the master and compute the difference image.

    `rois` = zones of ALL items drawn in this render; the rest of the picture is what must stay
    unchanged and is used for the alignment. Raises ValueError if the render cannot be used at
    all (wrong aspect ratio)."""
    mw, mh = master.raw.size
    rw, rh = render.size
    if abs(rw / rh - mw / mh) > 0.015:
        raise ValueError(f"render aspect ratio {rw}x{rh} does not match the master {mw}x{mh}")
    render = render.convert("RGB")
    if render.size != (mw, mh):
        render = render.resize((mw, mh), Image.LANCZOS)
    roi_all = master.roi_mask(rois)
    aligned, reg = register(render, master, ~roi_all)
    a = np.asarray(aligned, dtype=np.int16)
    m = np.asarray(master.raw, dtype=np.int16)
    diff = np.abs(a - m).max(axis=2).astype(np.uint8)
    keyed = key_green(aligned)
    return {"aligned": aligned, "reg": reg, "diff": diff, "roi_all": roi_all,
            "keyed_alpha": np.asarray(keyed.getchannel("A")), "keyed": keyed}


def _fill_white_gaps(mask: np.ndarray, aligned: Image.Image, master: Master, roi: np.ndarray) -> np.ndarray:
    """White garment parts (stripes, collars, white skirts) sit on the white tank top, so the
    difference to the master is ~0 there and the mask gets holes. Fill the pixels that are
    white in BOTH the master tank top and the render and lie between two item pixels of the
    same row. (Skin at the neckline, the green between arm and body and the arms are not
    white, so they are never filled.)"""
    al = np.asarray(aligned.convert("RGB"), dtype=np.int16)
    mn, mx = al.min(axis=2), al.max(axis=2)
    white = (mn > 205) & (mx - mn < 35)
    cand = master.tank_mask() & white & roi & ~mask
    left = np.maximum.accumulate(mask, axis=1)
    right = np.maximum.accumulate(mask[:, ::-1], axis=1)[:, ::-1]
    return mask | (cand & left & right)


def extract_slot(prep: dict, master: Master, spec: dict) -> dict:
    """Cut one worn item (its own zone only) out of a prepared render.

    Returns dict(layer=RGBA at master size, mask (bool), aligned (RGB), roi (this item's zone),
    roi_all (zones of everything in the render), diff, reg)."""
    roi = master.roi_mask(spec["roi"])
    mask_img = Image.fromarray(((prep["diff"] > spec["threshold"]) & roi).astype(np.uint8) * 255)
    mask_img = mask_img.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))   # open: drop specks
    mask_img = mask_img.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))   # close: small gaps
    mask = np.asarray(mask_img) > 127
    if spec.get("fill_white"):
        mask = _fill_white_gaps(mask, prep["aligned"], master, roi)
    mask = _fill_holes(mask) & roi & (prep["keyed_alpha"] > 40)
    alpha = Image.fromarray(mask.astype(np.uint8) * 255).filter(ImageFilter.GaussianBlur(1.2))
    alpha = ImageChops.multiply(alpha, prep["keyed"].getchannel("A"))
    layer = prep["keyed"].copy()
    layer.putalpha(alpha)
    return {"layer": layer, "mask": mask, "aligned": prep["aligned"], "roi": roi,
            "roi_all": prep["roi_all"], "diff": prep["diff"], "reg": prep["reg"]}


def extract(render: Image.Image, master: Master, spec: dict) -> dict:
    """Single-item convenience: prepare + extract_slot for a render that shows only this item."""
    return extract_slot(prepare(render, master, spec["roi"]), master, spec)


# ---------------------------------------------------------------------------
# Recolouring (makeup and nails: one drawn base, the other colours are derived)
# ---------------------------------------------------------------------------
def recolor_layer(base: Image.Image, color_hex: str) -> Image.Image:
    """Re-tint an RGBA layer to `color_hex`, keeping its shape, shading, gloss and glitter.

    The layer's average hue/saturation/brightness is moved to the target's: hue is rotated,
    saturation and brightness are scaled (so highlights and white sparkles stay light)."""
    hsv = np.asarray(base.convert("RGB").convert("HSV"), dtype=np.float32)
    alpha = np.asarray(base.getchannel("A"))
    h, s, v = hsv[..., 0] / 255.0, hsv[..., 1] / 255.0, hsv[..., 2] / 255.0
    solid = (alpha > 128) & (s > 0.15)
    if not solid.any():
        solid = alpha > 128
    if not solid.any():
        return base.copy()
    w = s[solid]
    ang = h[solid] * 2 * np.pi          # circular mean of the hue, weighted by saturation
    h0 = (np.arctan2((np.sin(ang) * w).sum(), (np.cos(ang) * w).sum()) / (2 * np.pi)) % 1.0
    s0 = max(float(s[solid].mean()), 0.05)
    v0 = max(float(v[solid].mean()), 0.05)
    r, g, b = (int(color_hex[i:i + 2], 16) / 255.0 for i in (1, 3, 5))
    ht, st, vt = colorsys.rgb_to_hsv(r, g, b)
    s2 = np.clip(s * float(np.clip(st / s0, 0.2, 2.5)), 0, 1)
    vr = float(np.clip(vt / v0, 0.6, 1.5))
    v2 = np.clip(v * (1 + (vr - 1) * np.clip(s * 3.0, 0, 1)), 0, 1)   # white sparkles/highlights keep their brightness
    h2 = (h + (ht - h0)) % 1.0
    out = np.stack([h2 * 255, s2 * 255, v2 * 255], axis=-1).round().astype(np.uint8)
    rgb = Image.fromarray(out, "HSV").convert("RGB")
    rgb.putalpha(base.getchannel("A"))
    return rgb


def to_game_layer(layer: Image.Image) -> Image.Image:
    return layer.resize((CW, CH), Image.LANCZOS)


def thumbnail(layer: Image.Image, half: str | None, size: int = 320) -> Image.Image:
    """Square thumbnail of the item. half='left' keeps only the left half of the doll
    (for pairs: nails, earrings)."""
    im = layer
    if half == "left":
        im = layer.crop((0, 0, layer.width // 2, layer.height))
    im = trim(im)
    w, h = im.size
    side = max(w, h)
    pad = int(side * 0.10)
    canvas = Image.new("RGBA", (side + 2 * pad, side + 2 * pad), (0, 0, 0, 0))
    canvas.paste(im, (pad + (side - w) // 2, pad + (side - h) // 2))
    return canvas.resize((size, size), Image.LANCZOS)
