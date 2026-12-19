#!/usr/bin/env python3
"""Turn a doll's try-on renders into game layers.

Reads   art-source/doll-<name>/master-doll.png, renders/*.png and renders/_index.json
Writes  public/assets/dolls/doll-<name>/   body.png, portrait.png, <item-id>.png, thumbs/<item-id>.png
        public/data/dolls/doll-<name>.json (+ entry in public/data/manifest.json)

Each item layer is the part of its render that differs from the bare master doll, inside the
item's own body zone (see common.prepare / extract_slot), so it fits the body by construction.
One render may hold several items. Items with a "recolor" entry in catalog.json (lipstick,
eyeshadow, nails) are derived from their base layer by re-tinting it. Items that fail the
quality gate (qa.py) are skipped and reported unless --allow-failures is given.

Not run directly: generate_new_doll.py calls slice_doll() after generating the images
(or on its own with `generate_new_doll.py --name Zoe --slice-only`).
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from PIL import Image  # noqa: E402

import landmarks  # noqa: E402
import qa  # noqa: E402
from common import (CH, CW, DATA_DIR, PUBLIC_DOLLS, REPO_ROOT, WORK_DIR, Master, extract_slot,  # noqa: E402
                    generated_items, load_catalog, load_index, painted_items, prepare, recolor_layer, rois_of, slugify,
                    thumbnail, to_game_layer, validate_catalog)

PREVIEW_DIR = REPO_ROOT / ".preview"


def slice_doll(name: str, src: Path | None = None, allow_failures: bool = False, preview: bool = True) -> int:
    """Slice doll `name` into game layers + data. Returns 0 on success, 1 if items were skipped or it failed."""
    slug = slugify(name)
    doll_id = f"doll-{slug}"
    src = src or WORK_DIR / doll_id
    out = PUBLIC_DOLLS / doll_id
    master_path = src / "master-doll.png"
    if not master_path.exists():
        print(f"{master_path} not found. Generate the doll first (generate_new_doll.py).", file=sys.stderr)
        return 1

    problems = qa.check_master(master_path)
    if problems:
        print("Master doll problems:\n  - " + "\n  - ".join(problems), file=sys.stderr)
        if not allow_failures:
            return 1
    meta = {}
    if (src / "doll.json").exists():
        meta = json.loads((src / "doll.json").read_text(encoding="utf-8"))
    display_name = meta.get("name") or name

    catalog = load_catalog()
    cats = catalog["categories"]
    master = Master(master_path)
    (out / "thumbs").mkdir(parents=True, exist_ok=True)
    body = to_game_layer(master.rgba)
    body.save(out / "body.png")
    body.resize((800, 1200), Image.LANCZOS).save(out / "portrait.png")

    bad = validate_catalog(catalog)
    if bad:
        print("catalog.json problems:\n  - " + "\n  - ".join(bad), file=sys.stderr)
        return 1

    layers: dict[str, Image.Image] = {}       # game layers (1000x1500)
    raw_layers: dict[str, Image.Image] = {}   # master-size layers (kept for recolouring)
    thumbs: dict[str, Image.Image] = {}
    accepted: dict[str, dict] = {}
    skipped: list[str] = []
    index = load_index(src / "renders")

    def render_for(item: dict) -> str | None:
        f = index["accepted"].get(item["id"])
        if f and (src / "renders" / f).exists():
            return f
        if allow_failures:   # fall back to the newest render that was asked to contain it
            for f in reversed(list(index["renders"])):
                if item["id"] in index["renders"][f] and (src / "renders" / f).exists():
                    return f
        return None

    by_file: dict[str, list[dict]] = {}
    for item in generated_items(catalog):
        f = render_for(item)
        if f is None:
            skipped.append(f"{item['id']} (no accepted render)")
        else:
            by_file.setdefault(f, []).append(item)

    def save_item(item: dict, layer: Image.Image, spec: dict) -> None:
        game = to_game_layer(layer)
        game.save(out / f"{item['id']}.png")
        thumb = thumbnail(layer, spec.get("thumb_half"))
        thumb.save(out / "thumbs" / f"{item['id']}.png")
        raw_layers[item["id"]], layers[item["id"]], thumbs[item["id"]] = layer, game, thumb
        accepted[item["id"]] = item

    for fname, items in by_file.items():
        requested_ids = index["renders"].get(fname) or [i["id"] for i in items]
        requested = [i for i in catalog["items"] if i["id"] in requested_ids]
        try:
            prep = prepare(Image.open(src / "renders" / fname), master, rois_of(catalog, requested))
        except ValueError as e:
            skipped.extend(f"{i['id']} ({e})" for i in items)
            continue
        for item in items:
            spec = cats[item["slot"]]
            result = extract_slot(prep, master, spec)
            issues = qa.check_item(master, result, item["slot"], spec)
            if issues and not allow_failures:
                skipped.append(f"{item['id']} ({'; '.join(issues)})")
                continue
            save_item(item, result["layer"], spec)
            r = result["reg"]
            print(f"  ok  {item['id']}  (render {fname}; aligned: scale {r['scale']}, shift {r['dx']:.0f},{r['dy']:.0f})")

    painted = painted_items(catalog)
    if painted:                              # lips / eyelids / nails: painted offline from the master's landmarks
        masks = landmarks.load_masks(master, catalog, src)
        for item in painted:
            pt = item["paint"]
            mask = masks[pt["target"]]
            if not mask.any():
                skipped.append(f"{item['id']} (no {pt['target']} found on the master doll; see {src / 'landmarks'})")
                continue
            layer = landmarks.paint_layer(master, mask, pt["color"], pt["finish"], seed=item["id"])
            save_item(item, layer, cats[item["slot"]])
            print(f"  ok  {item['id']}  (painted {pt['target']} {pt['color']})")

    for item in catalog["items"]:            # recoloured items: re-tint the base item's layer
        rc = item.get("recolor")
        if not rc:
            continue
        if rc["from"] not in raw_layers:
            skipped.append(f"{item['id']} (its base {rc['from']} was not accepted)")
            continue
        save_item(item, recolor_layer(raw_layers[rc["from"]], rc["color"]), cats[item["slot"]])
        print(f"  ok  {item['id']}  (recoloured from {rc['from']} to {rc['color']})")

    if skipped:
        print("\nSKIPPED (not in the game):")
        for s in skipped:
            print("  - " + s)

    hair = [i for i in catalog["items"] if i["slot"] == "hair" and i["id"] in accepted]
    if not hair:
        print("\nNo accepted hair item: a doll must have at least one hairstyle (hair can never be empty).", file=sys.stderr)
        return 1

    items_json = []
    for slot in catalog["order"]:
        for item in catalog["items"]:
            if item["slot"] != slot or item["id"] not in accepted:
                continue
            items_json.append({
                "id": item["id"], "slot": slot, "name": item["name"],
                "thumb": f"assets/dolls/{doll_id}/thumbs/{item['id']}.png",
                "parts": [{"src": f"assets/dolls/{doll_id}/{item['id']}.png", "z": cats[slot]["z"]}],
                "excludes": cats[slot]["excludes"],
            })
    used_slots = {i["slot"] for i in items_json}
    doll = {
        "schemaVersion": 1, "id": doll_id, "name": display_name,
        "portrait": f"assets/dolls/{doll_id}/portrait.png",
        "canvas": {"width": 600, "height": 900},
        "base": [{"id": "body", "name": "Body", "removable": False,
                  "parts": [{"src": f"assets/dolls/{doll_id}/body.png", "z": 100}]}],
        "defaults": {"hair": hair[0]["id"]},
        "focus": {k: {"x": v["focus"][0], "y": v["focus"][1]} for k, v in cats.items() if k in used_slots},
        "items": items_json,
    }
    (DATA_DIR / "dolls").mkdir(parents=True, exist_ok=True)
    (DATA_DIR / "dolls" / f"{doll_id}.json").write_text(json.dumps(doll, indent=2) + "\n", encoding="utf-8")
    man_path = DATA_DIR / "manifest.json"
    man = json.loads(man_path.read_text(encoding="utf-8"))
    if not any(d["id"] == doll_id for d in man["dolls"]):
        man["dolls"].append({"id": doll_id, "file": f"data/dolls/{doll_id}.json"})
        man_path.write_text(json.dumps(man, indent=2) + "\n", encoding="utf-8")
    print(f"\nWrote {len(items_json)} items for {display_name} ({doll_id}).")

    if preview:
        PREVIEW_DIR.mkdir(exist_ok=True)
        bg = (225, 235, 245, 255)
        slots = [s for s in catalog["order"] if s in used_slots]
        for gi in range(0, len(slots), 2):
            ids = [i for i in items_json if i["slot"] in slots[gi:gi + 2]]
            cols = 5
            rows = (len(ids) + cols - 1) // cols
            tw, th = 400, 600
            sheet = Image.new("RGB", (tw * cols, th * rows), bg[:3])
            for n, it in enumerate(ids):
                comp = Image.new("RGBA", (CW, CH), bg)
                comp.alpha_composite(body)
                comp.alpha_composite(layers[it["id"]])
                sheet.paste(comp.convert("RGB").resize((tw, th), Image.LANCZOS), ((n % cols) * tw, (n // cols) * th))
            sheet.save(PREVIEW_DIR / f"{slug}-{gi // 2}.png")
        print(f"Contact sheets written to {PREVIEW_DIR} - check hair symmetry, fit of tops/bottoms/shoes.")
    return 1 if skipped and not allow_failures else 0

