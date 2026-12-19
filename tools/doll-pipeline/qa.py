"""Automatic quality gates for generated doll images.

check_master(path)               -> list of problems with the master doll
check_item(master, result, slot, spec) -> list of problems with one extracted item
(a render may hold several items; each is checked on its own, see common.extract_slot)
An empty list means the image is accepted. Thresholds are deliberately strict:
a rejected render is simply generated again.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from common import Master, extract_slot, prepare, rois_of

DRIFT_MAX_FRACTION = 0.03     # share of body pixels outside the item area that may differ
DRIFT_MAX_MEAN = 9.0          # mean channel difference there
SYMMETRY_MIN = 0.88           # hair: IoU of the hair mask with its mirror image
COVERAGE_MIN = 0.90           # share of the master's tank top / boxers that the garment must hide
FOOT_COVERAGE_MIN = 0.40      # a flat shoe leaves the top of the foot bare, so this is deliberately low
GREEN_MAX_FRACTION = 0.01     # share of the item's INTERIOR pixels that may be green
GREEN_MIN_PIXELS = 40         # ...and at least this many (tiny items have mostly edge pixels)
MIN_ITEM_PIXELS = 0.0004      # item area as a fraction of the canvas, below this = nothing was drawn


def _small(a: np.ndarray, div: int = 4) -> np.ndarray:
    h, w = a.shape[:2]
    img = Image.fromarray(a.astype(np.uint8) * 255 if a.dtype == bool else a)
    return np.asarray(img.resize((w // div, h // div), Image.BOX))


def _green_pixels(rgb: np.ndarray) -> np.ndarray:
    r, g, b = (rgb[..., i].astype(np.int16) for i in range(3))
    return (g - np.maximum(r, b)) > 60


# ---------------------------------------------------------------------------
def check_master(path: Path) -> list[str]:
    problems: list[str] = []
    try:
        m = Master(path)
    except Exception as e:  # noqa: BLE001
        return [f"cannot read master doll: {e}"]
    if abs(m.w / m.h - 2 / 3) > 0.015:
        problems.append(f"master is {m.w}x{m.h}, must be 2:3 portrait")
    alpha = np.asarray(m.rgba.getchannel("A"))
    border = max(2, int(min(m.w, m.h) * 0.01))
    edge = np.concatenate([alpha[:border].ravel(), alpha[-border:].ravel(),
                           alpha[:, :border].ravel(), alpha[:, -border:].ravel()])
    if (edge > 128).any():
        problems.append("doll touches the image edge (or the background is not flat green)")
    if m.top < 0.015 * m.h or m.bottom > 0.985 * m.h:
        problems.append("doll is cropped: head or feet too close to the image edge")
    if (m.bottom - m.top) < 0.80 * m.h:
        problems.append("doll is too small in the frame (should fill about 90% of the height)")
    if abs(m.cx - m.w / 2) > 0.03 * m.w:
        problems.append("doll is not horizontally centred")
    sil = alpha > 128
    flipped = sil[:, ::-1]
    shift = int(round(2 * m.cx - (m.w - 1)))
    flipped = np.roll(flipped, -shift, axis=1)
    inter = (sil & flipped).sum()
    union = max(int((sil | flipped).sum()), 1)
    if inter / union < 0.85:
        problems.append(f"doll silhouette is not symmetric (IoU {inter / union:.2f}); arms/legs must mirror each other")
    return problems


# ---------------------------------------------------------------------------
def drift_stats(master: Master, result: dict) -> tuple[float, float] | None:
    """(share of body pixels outside the zones of ALL items in the render that differ, mean
    difference) or None."""
    sz = (master.w // 4, master.h // 4)
    a4 = np.asarray(result["aligned"].resize(sz, Image.BOX), dtype=np.int16)
    m4 = np.asarray(master.raw.resize(sz, Image.BOX), dtype=np.int16)
    d4 = np.abs(a4 - m4).max(axis=2)
    roi4 = np.asarray(Image.fromarray(result["roi_all"].astype(np.uint8) * 255).resize(sz, Image.NEAREST)) > 127
    grow = np.asarray(Image.fromarray(roi4.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(9))) > 127
    body = np.asarray(master.rgba.getchannel("A").resize(sz, Image.BOX)) > 250
    core = np.asarray(Image.fromarray(body.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(5))) > 127
    check = core & ~grow
    if not check.any():
        return None
    d = d4[check]
    return float((d > 40).mean()), float(d.mean())


def _coverage(mask_s: np.ndarray, region: np.ndarray) -> float:
    """Share of `region` (a full-size boolean mask, e.g. the master's tank top) hidden by the item."""
    reg_s = _small(region) > 127
    n = int(reg_s.sum())
    return float((mask_s & reg_s).sum() / n) if n else 1.0


def check_item(master: Master, result: dict, slot: str, spec: dict) -> list[str]:
    problems: list[str] = []
    mask = result["mask"]
    mask_s = _small(mask) > 127
    H, W = mask_s.shape

    # 0. something was drawn
    if mask.mean() < MIN_ITEM_PIXELS:
        return ["nothing was added to the doll (the item is missing or too faint)"]

    # 1. the background must still be flat green
    aligned = np.asarray(result["aligned"])
    keyed_a = np.asarray(Image.fromarray(aligned).convert("RGB"))
    bord = max(3, int(master.w * 0.02))
    frame = np.zeros(master.raw.size[::-1], dtype=bool)
    frame[:bord] = frame[-bord:] = True
    frame[:, :bord] = frame[:, -bord:] = True
    # (aligned render may have fill green at the edge after the shift: that is fine, it is green)
    not_green = ~(_green_pixels(keyed_a) | (np.abs(keyed_a.astype(int) - np.array([0, 255, 0])).max(axis=2) < 60))
    if (not_green & frame).mean() > 0.01:
        problems.append("background is not flat green near the edges (shadow, text, floor or frame added)")

    # 2. no green on the item. Only the INTERIOR counts: the antialiased edge of any item is
    #    blended with the green background, which is normal and is removed by the despill.
    interior = np.asarray(Image.fromarray(mask.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(5))) > 127
    n_in = int(interior.sum())
    n_green = int((_green_pixels(keyed_a) & interior).sum())
    if n_green >= GREEN_MIN_PIXELS and n_green / max(n_in, 1) > GREEN_MAX_FRACTION:
        problems.append("item contains green (it would be removed with the background)")

    # 3. nothing else changed: compare the doll outside the item area (at 1/4 size, so thin
    #    outline strokes and resampling noise do not count, only real drift)
    drift = drift_stats(master, result)
    if drift is not None:
        frac, mean = drift
        if frac > DRIFT_MAX_FRACTION or mean > DRIFT_MAX_MEAN:
            problems.append(f"the doll itself changed (pose/face/body drift: {frac:.1%} of pixels differ) or an "
                            "item reaches outside its allowed zone - the render must keep the doll pixel-identical")

    # 4. category-specific fit checks
    kind = spec.get("check", "none")
    if kind == "hair":
        cxs = master.cx / master.w * W
        shift = int(round(2 * cxs - (W - 1)))
        mir = np.roll(mask_s[:, ::-1], -shift, axis=1)
        union = max(int((mask_s | mir).sum()), 1)
        iou = (mask_s & mir).sum() / union
        if iou < SYMMETRY_MIN:
            problems.append(f"hair is not left/right symmetric (symmetry {iou:.2f} < {SYMMETRY_MIN})")
    elif kind == "top":
        c = _coverage(mask_s, master.tank_mask())
        if c < COVERAGE_MIN:
            problems.append(f"top does not cover the torso (hides only {c:.0%} of the white tank top)")
    elif kind == "dress":
        c1 = _coverage(mask_s, master.tank_mask())
        c2 = _coverage(mask_s, master.boxer_mask())
        if min(c1, c2) < COVERAGE_MIN:
            problems.append(f"dress does not cover torso and hips (hides {c1:.0%} of the tank top / {c2:.0%} of the boxers)")
    elif kind == "bottom":
        c = _coverage(mask_s, master.boxer_mask())
        if c < COVERAGE_MIN:
            problems.append(f"bottom does not cover the underwear/hips (hides only {c:.0%} of the boxer shorts)")
    elif kind == "shoes":
        sil = np.asarray(_small(np.asarray(master.rgba.getchannel("A")) > 128)) > 127
        feet = sil.copy()
        feet[: master.row(0.93) // 4] = False
        cx = int(master.cx / master.w * W)
        for name, sl in (("left", slice(0, cx)), ("right", slice(cx, W))):
            f = np.zeros_like(feet)
            f[:, sl] = feet[:, sl]
            n = int(f.sum())
            if n == 0:
                continue
            cov = (mask_s & f).sum() / n
            if cov < FOOT_COVERAGE_MIN:
                problems.append(f"{name} shoe does not sit on the {name} foot (covers {cov:.0%} of the foot)")
        rows = np.where(mask_s.any(axis=1))[0]
        cols = np.where(mask_s.any(axis=0))[0]
        feet_cols = np.where(feet.any(axis=0))[0]
        if rows.size and rows[-1] > (master.bottom // 4) + 0.02 * H:
            problems.append("shoes hang below the feet")
        if rows.size and rows[-1] < (master.bottom // 4) - 0.03 * H:
            problems.append("shoes end above the soles of the feet")
        if cols.size and feet_cols.size and (cols[0] < feet_cols[0] - 0.06 * W or cols[-1] > feet_cols[-1] + 0.06 * W):
            problems.append("shoes are wider than the doll's feet")
    return problems


def check_render(image_path: Path, master: Master, catalog: dict, items: list[dict]) -> dict[str, list[str]]:
    """Quality gate for one try-on render holding several items: {item id: problems ([] = accepted)}."""
    try:
        prep = prepare(Image.open(image_path), master, rois_of(catalog, items))
    except ValueError as e:
        return {i["id"]: [str(e)] for i in items}
    out: dict[str, list[str]] = {}
    for item in items:
        spec = catalog["categories"][item["slot"]]
        out[item["id"]] = check_item(master, extract_slot(prep, master, spec), item["slot"], spec)
    return out


# ---------------------------------------------------------------------------
# What to tell the generator after a rejection (used for the retry prompt) and how to group failures
# ---------------------------------------------------------------------------
_ADVICE = (
    ("cover", "failure: the garment must completely cover the torso and hips - no white tank top, grey boxers or "
              "tank-top straps may remain visible anywhere (also not at the shoulders). Fit it to the doll's real body."),
    ("symmetric", "failure: the item was not left/right symmetric. The left half must be an exact mirror image of the right half."),
    ("doll itself changed", "failure: something other than the item changed. Keep the doll, her face, pose, body and "
                            "framing pixel-identical to the reference; draw ONLY the item."),
    ("background", "failure: the background was not perfectly flat green. Use exactly #00FF00 everywhere, no shadow, floor or text."),
    ("nothing was added", "failure: the item was missing or too faint. Draw it clearly, boldly and fully visible."),
    ("green", "failure: the item contained green. Use no green at all on the item."),
    ("shoe", "failure: the shoes were not placed on the doll's feet. Put them exactly on her bare feet, same size and ground line."),
    ("aspect ratio", "failure: wrong image shape. Return exactly the same canvas size and 2:3 ratio as the reference."),
)


def failure_key(problems: list[str]) -> str:
    """A short stable name for the main reason an item was rejected ('' = accepted); used to spot repeated failures."""
    for p in problems:
        low = p.lower()
        for needle, _ in _ADVICE:
            if needle in low:
                return needle
        return low[:30]
    return ""


def advice(problems: list[str]) -> str:
    """One-paragraph instruction for the generator that addresses the reasons in `problems`."""
    seen, out = set(), []
    for p in problems:
        low = p.lower()
        for needle, text in _ADVICE:
            if needle in low and needle not in seen:
                seen.add(needle)
                out.append(text)
                break
    return " ".join(out)
