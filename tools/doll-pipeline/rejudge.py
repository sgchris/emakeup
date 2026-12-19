"""Re-judge renders that are already on disk with the CURRENT quality gate. Costs nothing (no API calls).

Why: the gate is code, and code gets fixed. A render that was rejected yesterday (and cost money) may be
fine today. This walks every renders/*.png (accepted, *.rejected.png, *.candidate.png), recognises which
items each one holds from its file name, runs qa.check_render, prints the numbers and - with rescue -
moves the items that pass now into the accepted set (renders/_index.json), without generating anything.

Run via:  python tools/doll-pipeline/generate_new_doll.py --name Zoe --rejudge [--no-rescue]
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import qa  # noqa: E402
from common import Master, load_index, render_name_lookup, save_index  # noqa: E402

SUFFIXES = (".rejected", ".candidate")


def base_name(path: Path) -> str:
    stem = path.stem
    for suf in SUFFIXES:
        if stem.endswith(suf):
            stem = stem[: -len(suf)]
    return stem + ".png"


def rejudge(out_dir: Path, catalog: dict, rescue: bool = True) -> dict:
    """Returns {"passed": [...], "failed": {item id: [problems]}, "rescued": [...], "unknown": [files]}."""
    renders_dir = out_dir / "renders"
    master_path = out_dir / "master-doll.png"
    if not master_path.exists() or not renders_dir.exists():
        raise SystemExit(f"nothing to re-judge: {master_path} or {renders_dir} is missing")
    master = Master(master_path)
    lookup = render_name_lookup(catalog)
    index = load_index(renders_dir)
    report: dict = {"passed": [], "failed": {}, "rescued": [], "unknown": []}

    def accepted_ok(item_id: str) -> bool:
        f = index["accepted"].get(item_id)
        return bool(f) and (renders_dir / f).exists()

    for path in sorted(renders_dir.glob("*.png")):
        base = base_name(path)
        items = lookup.get(base)
        if not items:
            report["unknown"].append(path.name)
            print(f"{path.name}: not recognised (not a render of this catalog), skipped")
            continue
        results = qa.check_render(path, master, catalog, items)
        print(f"\n{path.name}")
        passed_here = []
        for item in items:
            problems = results[item["id"]]
            if problems:
                report["failed"].setdefault(item["id"], problems)
                print(f"  FAIL {item['id']}")
                for p in problems:
                    print(f"       - {p}")
            else:
                passed_here.append(item)
                report["passed"].append(item["id"])
                state = "already accepted" if accepted_ok(item["id"]) else "passes now"
                print(f"  ok   {item['id']}  ({state})")
        if not rescue:
            continue
        newly = [i for i in passed_here if not accepted_ok(i["id"])]
        if not newly:
            continue
        target = renders_dir / base
        if path != target:
            if target.exists():
                print(f"  (not rescued: {base} already exists and holds other results)")
                continue
            path.replace(target)
        index["renders"][base] = [i["id"] for i in items]
        for item in newly:
            index["accepted"][item["id"]] = base
            index["problems"][item["id"]] = []
            report["rescued"].append(item["id"])
        print(f"  RESCUED -> {base}: " + ", ".join(i["id"] for i in newly))
    for item_id in report["passed"]:
        report["failed"].pop(item_id, None)      # passed in some other render
    if rescue:
        save_index(renders_dir, index)
    done = {i for i, f in index["accepted"].items() if (renders_dir / f).exists()}
    missing = [i["id"] for i in catalog["items"] if "recolor" not in i and i["id"] not in done]
    print(f"\nRe-judged: {len(report['passed'])} item(s) pass, {len(report['failed'])} fail, "
          f"{len(report['rescued'])} rescued.")
    if missing:
        print("Still without an accepted render: " + ", ".join(missing))
    return report
