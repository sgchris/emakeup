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

from common import Master

DRIFT_MAX_FRACTION = 0.03     # share of body pixels outside the item area that may differ
DRIFT_MAX_MEAN = 9.0          # mean channel difference there
SYMMETRY_MIN = 0.88           # hair: IoU of the hair mask with its mirror image
COVERAGE_MIN = 0.93           # garment must cover the torso / hip band
FOOT_COVERAGE_MIN = 0.55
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


def _coverage(mask_s: np.ndarray, master: Master, v0: float, v1: float, half_width: float) -> float:
    """Share of the band (doll height v0..v1, centre +- half_width canvas widths) covered by the item."""
    H, W = mask_s.shape
    r0, r1 = master.row(v0) // 4, master.row(v1) // 4 + 1
    c0, c1 = int((master.cx / master.w - half_width) * W), int((master.cx / master.w + half_width) * W)
    band = mask_s[r0:r1, c0:c1]
    return float(band.mean()) if band.size else 0.0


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

    # 2. no green on the item
    green_on_item = (_green_pixels(keyed_a) & mask).sum() / max(int(mask.sum()), 1)
    if green_on_item > 0.01:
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
        c = _coverage(mask_s, master, 0.37, 0.50, 0.11)
        if c < COVERAGE_MIN:
            problems.append(f"top does not cover the torso (covers {c:.0%})")
    elif kind == "dress":
        c1 = _coverage(mask_s, master, 0.37, 0.50, 0.11)
        c2 = _coverage(mask_s, master, 0.58, 0.64, 0.11)
        if min(c1, c2) < COVERAGE_MIN:
            problems.append(f"dress does not cover torso and hips (covers {c1:.0%} / {c2:.0%})")
    elif kind == "bottom":
        c = _coverage(mask_s, master, 0.58, 0.64, 0.11)
        if c < COVERAGE_MIN:
            problems.append(f"bottom does not cover the underwear/hips (covers {c:.0%})")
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
