#!/usr/bin/env python3
"""Slice the generated UI sheets (green-screen contact sheets) into transparent PNG buttons.

Reads   art-source/ui/sheet-tabs.png      5 x 2 grid: the ten category tabs
        art-source/ui/sheet-buttons.png   4 x 2 grid: home, reset, arrows, apply, applied, none, spare
Writes  public/assets/ui/<name>.png       256 x 256, transparent

Each cell is keyed against the flat green background (soft alpha + colour un-mixing, so the rim and the drop shadow
keep clean edges and no green fringe), cropped to the button and centred in a square.
Docs: docs/ui-redesign-buttons.md.   Usage:  python tools/ui-slice/slice_ui.py [--out DIR]
"""
from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image

REPO = Path(__file__).resolve().parents[2]
SRC = REPO / "art-source" / "ui"
OUT = REPO / "public" / "assets" / "ui"
SIZE = 256
MARGIN = 1.07  # square side = button diameter * MARGIN (leaves room for the soft shadow)

SHEETS = {
    "sheet-tabs.png": (5, 2, [
        "tab-hair", "tab-eyeshadow", "tab-lipstick", "tab-nails", "tab-bottom",
        "tab-top", "tab-dress", "tab-shoes", "tab-necklace", "tab-earrings",
    ]),
    "sheet-buttons.png": (4, 2, [
        "btn-home", "btn-reset", "btn-arrow-left", "btn-arrow-right",
        "btn-apply", "btn-applied", "btn-none", "btn-spare",
    ]),
}


def key_green(rgb: np.ndarray, bg: np.ndarray) -> np.ndarray:
    """RGB (float 0..255) on a green screen -> RGBA uint8. alpha from green dominance, colour un-mixed from the bg."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    bg_dom = bg[1] - max(bg[0], bg[2])
    alpha = 1.0 - (g - np.maximum(r, b)) / bg_dom
    alpha = np.clip((alpha - 0.05) / 0.90, 0.0, 1.0)  # dead zone absorbs the sheet's background noise
    a = np.maximum(alpha, 1e-3)[..., None]
    out = np.clip((rgb - (1.0 - a) * bg) / a, 0, 255)
    # kill any residual green spill on semi-transparent pixels
    out[..., 1] = np.minimum(out[..., 1], np.maximum(out[..., 0], out[..., 2]) + 12 * alpha)
    return np.dstack([out, alpha * 255]).round().astype(np.uint8)


def cut_cell(rgba: np.ndarray) -> Image.Image:
    solid = rgba[..., 3] > 128
    ys, xs = np.where(solid)
    if len(xs) == 0:
        raise ValueError("empty cell")
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    side = int(round(max(x1 - x0, y1 - y0) * MARGIN))
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    left, top = int(round(cx - side / 2)), int(round(cy - side / 2))
    img = Image.fromarray(rgba, "RGBA")
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    square.paste(img.crop((left, top, left + side, top + side)), (0, 0))
    return square.resize((SIZE, SIZE), Image.LANCZOS)


def slice_sheet(path: Path, cols: int, rows: int, names: list[str], out: Path) -> list[Path]:
    rgb = np.asarray(Image.open(path).convert("RGB"), dtype=np.float64)
    h, w = rgb.shape[:2]
    bg = np.median(np.concatenate([rgb[:6].reshape(-1, 3), rgb[-6:].reshape(-1, 3)]), axis=0)
    keyed = key_green(rgb, bg)
    out.mkdir(parents=True, exist_ok=True)
    written = []
    cw, ch = w / cols, h / rows
    for i, name in enumerate(names):
        c, r = i % cols, i // cols
        cell = keyed[int(r * ch):int((r + 1) * ch), int(c * cw):int((c + 1) * cw)]
        dest = out / f"{name}.png"
        cut_cell(cell).save(dest)
        written.append(dest)
    return written


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--src", type=Path, default=SRC)
    ap.add_argument("--out", type=Path, default=OUT)
    args = ap.parse_args()
    for sheet, (cols, rows, names) in SHEETS.items():
        for p in slice_sheet(args.src / sheet, cols, rows, names, args.out):
            print("wrote", p.relative_to(REPO) if p.is_relative_to(REPO) else p)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
