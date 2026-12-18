#!/usr/bin/env python3
"""Generate a complete new doll in one go: AI images -> game layers -> data -> validation.

1. asks a few questions about the doll's look (skin, body, face, eyes),
2. generates the MASTER doll (bald, bare underwear, front view),
3. generates TRY-ON renders: the doll wearing several items at once (items of different
   categories whose body zones cannot overlap share one render, ~20 renders instead of ~50);
   lipstick/eyeshadow/nail colours are drawn once and recoloured by the slicer.
   Every item is checked by automatic quality gates (qa.py); only items that fail are
   regenerated, in a smaller render.

Prompts: tools/doll-pipeline/PROMPTS.md (generic template, {{PLACEHOLDERS}})
Items:   tools/doll-pipeline/catalog.json
Output:  art-source/doll-<name>/   (master-doll.png, renders/<group>-<hash>.png + _index.json, doll.json)
Then:    slices the renders into game layers (slice_doll.py), writes the doll's data + manifest
         entry, writes contact sheets to .preview/ and runs `npm run validate-data` - all in this one script.

Setup:   pip install -r tools/doll-pipeline/requirements.txt
         copy .env.example to .env (repo root) and put your OPENROUTER_API_KEY in it.
Run:     python tools/doll-pipeline/generate_new_doll.py
Help:    python tools/doll-pipeline/generate_new_doll.py --help

API docs: https://openrouter.ai/docs/guides/overview/multimodal/image-generation
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import slice_doll as slice_module  # noqa: E402
from slice_doll import slice_doll  # noqa: E402
from common import (REPO_ROOT, WORK_DIR, Batch, generated_items, load_catalog, load_index,  # noqa: E402
                    plan_batches, render_name, rois_of, save_index, slugify, validate_catalog)

DEFAULT_PROMPTS = HERE / "PROMPTS.md"
API_URL = "https://openrouter.ai/api/v1/images"
DEFAULT_MODEL = "google/gemini-nano-banana-3"
MAX_HTTP_ATTEMPTS = 3      # network / server errors per generation
MAX_QA_ATTEMPTS = 3        # regenerations when the quality gate rejects an image
REQUEST_TIMEOUT = 300      # seconds; image generation can be slow
ASPECT_RATIO = "2:3"

# ---------------------------------------------------------------------------
# Questions about the doll. Each: (PLACEHOLDER, question, [(label, text put in the prompt)])
# Eye colours deliberately exclude green: the background is chroma-key green.
# ---------------------------------------------------------------------------
QUESTIONS = [
    ("SKIN", "Skin tone", [
        ("Warm caramel (default)", "warm caramel-brown skin"),
        ("Fair porcelain", "fair porcelain skin with a soft pink undertone"),
        ("Light peach", "light peach skin"),
        ("Golden tan", "golden tan skin"),
        ("Olive", "olive skin with a warm undertone"),
        ("Deep brown", "deep rich brown skin"),
    ]),
    ("BODY", "Body size", [
        ("Small and slim (default)", "small slim body"),
        ("Petite and softly rounded", "small, softly rounded body"),
        ("Tall and slim", "slightly taller slim body with long legs"),
        ("Sporty", "small sporty, athletic body"),
    ]),
    ("FACE", "Face type", [
        ("Heart-shaped", "a heart-shaped face"),
        ("Round", "a soft round face"),
        ("Oval", "an oval face"),
        ("Soft square", "a soft, gently square face"),
    ]),
    ("EYES", "Eye colour", [
        ("Brown (default)", "brown"),
        ("Hazel / amber", "hazel-amber"),
        ("Blue", "bright blue"),
        ("Violet", "violet"),
        ("Grey", "silvery grey"),
    ]),
]

PLACEHOLDER = re.compile(r"\{\{([A-Z_]+)\}\}")


@dataclass
class Step:
    number: int            # 0 = master, 1.. = render batches in plan order
    title: str
    filename: str          # master only: file relative to the doll's source folder
    prompt: str
    batch: Batch | None = None     # try-on renders: the items drawn in this render


# ---------------------------------------------------------------------------
# .env handling (tiny parser; avoids needing python-dotenv)
# ---------------------------------------------------------------------------
def load_env(path: Path) -> None:
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8-sig").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        else:  # strip trailing inline comment
            value = re.sub(r"\s+#.*$", "", value)
        os.environ.setdefault(key, value)  # real environment wins over .env


# ---------------------------------------------------------------------------
# PROMPTS.md parsing + placeholder substitution
# ---------------------------------------------------------------------------
def parse_blocks(path: Path) -> dict[str, str]:
    """'## KEY -> note' (or '### KEY') followed by one ``` block  ->  {KEY: block text}."""
    lines = path.read_text(encoding="utf-8").splitlines()
    heading = re.compile(r"^#{2,3}\s+([A-Za-z_:]+)\s*(?:->.*)?$")
    blocks: dict[str, str] = {}
    i = 0
    while i < len(lines):
        m = heading.match(lines[i])
        i += 1
        if not m:
            continue
        while i < len(lines) and not lines[i].startswith("```") and not lines[i].startswith("#"):
            i += 1
        if i >= len(lines) or not lines[i].startswith("```"):
            continue  # a heading without a prompt block (prose section)
        i += 1
        body = []
        while i < len(lines) and not lines[i].startswith("```"):
            body.append(lines[i])
            i += 1
        i += 1
        blocks[m.group(1)] = "\n".join(body).strip()
    for key in ("MASTER", "TRYON", "STYLE", "BACKGROUND", "TRYON_RULES"):
        if key not in blocks:
            raise SystemExit(f"{path}: missing the '{key}' block")
    return blocks


def fill(template: str, values: dict[str, str], where: str) -> str:
    """Replace {{KEY}} (repeatedly: fragments may contain placeholders). Unknown key = error."""
    text = template
    for _ in range(6):
        found = set(PLACEHOLDER.findall(text))
        if not found:
            return text
        unknown = found - set(values)
        if unknown:
            raise SystemExit(f"{where}: unknown placeholder(s) {sorted(unknown)}; "
                             f"known: {sorted(values)}")
        text = PLACEHOLDER.sub(lambda m: values[m.group(1)], text)
    raise SystemExit(f"{where}: placeholders are nested too deeply (loop?)")


def base_values(blocks: dict[str, str], name: str, answers: dict[str, str]) -> dict[str, str]:
    return {"DOLL_NAME": name, **answers,
            "STYLE": blocks["STYLE"], "BACKGROUND": blocks["BACKGROUND"],
            "TRYON_RULES": blocks["TRYON_RULES"]}


def tryon_prompt(blocks: dict[str, str], catalog: dict, name: str, answers: dict[str, str],
                 items: list[dict]) -> str:
    """Prompt for one render that shows `items` (one per category at most) on the master doll."""
    cats = catalog["categories"]
    slots = list(dict.fromkeys(i["slot"] for i in items))
    for slot in slots:
        if f"RULES:{slot}" not in blocks:
            raise SystemExit(f"PROMPTS.md has no 'RULES:{slot}' block")
    listing = "\n".join(f"- {i['slot'].upper()} ({cats[i['slot']]['area']}): {i['name']} - {i['description']}"
                        for i in items)
    values = {**base_values(blocks, name, answers), "ITEMS": listing,
              "ITEM_RULES": "\n\n".join(blocks[f"RULES:{slot}"] for slot in slots)}
    return fill(blocks["TRYON"], values, "TRYON[" + ",".join(i["id"] for i in items) + "]")


def build_steps(blocks: dict[str, str], catalog: dict, name: str, answers: dict[str, str],
                only_ids: set[str] | None = None) -> list[Step]:
    steps = [Step(0, "Master doll", "master-doll.png",
                  fill(blocks["MASTER"], base_values(blocks, name, answers), "MASTER"))]
    for n, batch in enumerate(plan_batches(catalog, only_ids), 1):
        title = f"{batch.group}-{batch.index}: " + ", ".join(i["id"] for i in batch.items)
        steps.append(Step(n, title, "", tryon_prompt(blocks, catalog, name, answers, batch.items), batch))
    return steps


# ---------------------------------------------------------------------------
# Questions
# ---------------------------------------------------------------------------
def ask(question: str, options: list[tuple[str, str]]) -> str:
    print(f"\n{question}:")
    for n, (label, _) in enumerate(options, 1):
        print(f"  {n}) {label}")
    print("  or type your own description")
    while True:
        answer = input("> [1] ").strip()
        if not answer:
            return options[0][1]
        if answer.isdigit() and 1 <= int(answer) <= len(options):
            return options[int(answer) - 1][1]
        if not answer.isdigit():
            return answer
        print(f"  Please enter 1-{len(options)} or a description.")


def ask_name() -> str:
    existing = sorted(p.name for p in WORK_DIR.glob("doll-*") if p.is_dir()) if WORK_DIR.exists() else []
    if existing:
        print("Existing dolls: " + ", ".join(existing))
    while True:
        name = input("Doll's name (e.g. Zoe, Lily): ").strip()
        if slugify(name):
            return name
        print("  Please use letters or digits (a-z, 0-9).")


def default_answers() -> dict[str, str]:
    return {key: opts[0][1] for key, _, opts in QUESTIONS}


def ask_all() -> dict[str, str]:
    print("Describe the doll (press Enter to accept option 1).")
    return {key: ask(q, opts) for key, q, opts in QUESTIONS}


# ---------------------------------------------------------------------------
# OpenRouter call
# ---------------------------------------------------------------------------
def data_url(path: Path) -> str:
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def post_json(api_key: str, payload: dict) -> dict:
    req = urllib.request.Request(
        API_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "X-Title": "emakeup doll generator",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT) as resp:
        return json.loads(resp.read().decode("utf-8"))


def error_text(e: urllib.error.HTTPError) -> str:
    try:
        body = json.loads(e.read().decode("utf-8"))
        msg = body.get("error", {}).get("message") if isinstance(body, dict) else None
        return msg or json.dumps(body)[:500]
    except Exception:
        return e.reason if isinstance(e.reason, str) else str(e)


def generate(api_key: str, model: str, prompt: str, resolution: str,
             reference: Path | None) -> tuple[bytes, dict]:
    payload: dict = {
        "model": model,
        "prompt": prompt,
        "aspect_ratio": ASPECT_RATIO,
        "output_format": "png",
        "response_format": "b64_json",
    }
    if resolution:
        payload["resolution"] = resolution
    if reference is not None:
        payload["input_references"] = [
            {"type": "image_url", "image_url": {"url": data_url(reference)}}
        ]

    last_error = ""
    for attempt in range(1, MAX_HTTP_ATTEMPTS + 1):
        try:
            result = post_json(api_key, payload)
            item = (result.get("data") or [{}])[0]
            if item.get("b64_json"):
                return base64.b64decode(item["b64_json"]), result.get("usage") or {}
            if item.get("url"):
                with urllib.request.urlopen(item["url"], timeout=REQUEST_TIMEOUT) as r:
                    return r.read(), result.get("usage") or {}
            raise RuntimeError(f"Response contained no image: {json.dumps(result)[:500]}")
        except urllib.error.HTTPError as e:
            last_error = f"HTTP {e.code}: {error_text(e)}"
            if e.code not in (408, 429, 500, 502, 503, 504):
                raise RuntimeError(last_error) from None
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            last_error = f"network error: {e}"
        if attempt < MAX_HTTP_ATTEMPTS:
            wait = 5 * attempt
            print(f"    attempt {attempt}/{MAX_HTTP_ATTEMPTS} failed ({last_error}); retrying in {wait}s...")
            time.sleep(wait)
    raise RuntimeError(f"Failed after {MAX_HTTP_ATTEMPTS} attempts: {last_error}")


# ---------------------------------------------------------------------------
# Quality gate (needs Pillow + numpy)
# ---------------------------------------------------------------------------
def check_master_image(path: Path) -> list[str]:
    import qa
    return qa.check_master(path)


def check_items(image_path: Path, master_path: Path, catalog: dict, items: list[dict]) -> dict[str, list[str]]:
    """Quality gate for one try-on render holding several items: {item id: problems ([] = accepted)}."""
    import qa
    from common import Master, extract_slot, prepare
    from PIL import Image
    master = Master(master_path)
    try:
        prep = prepare(Image.open(image_path), master, rois_of(catalog, items))
    except ValueError as e:
        return {i["id"]: [str(e)] for i in items}
    out: dict[str, list[str]] = {}
    for item in items:
        spec = catalog["categories"][item["slot"]]
        out[item["id"]] = qa.check_item(master, extract_slot(prep, master, spec), item["slot"], spec)
    return out


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def parse_only(value: str | None, valid: set[int]) -> set[int] | None:
    if not value:
        return None
    wanted = {int(x) for x in re.split(r"[,\s]+", value.strip()) if x}
    unknown = wanted - valid
    if unknown:
        raise SystemExit(f"--only: unknown step numbers {sorted(unknown)}; valid: 0..{max(valid)}")
    return wanted


def select_item_ids(value: str | None, catalog: dict) -> set[str] | None:
    """--items hair,top-striped,shoes : item ids, category ids or render groups (+ 'master').
    Returns the ids of the DRAWN items to generate (None = all). Recoloured items are derived
    from their base, so selecting one is an error."""
    if not value:
        return None
    cats = catalog["categories"]
    drawn = generated_items(catalog)
    wanted: set[str] = set()
    for token in re.split(r"[,\s]+", value.strip()):
        if not token or token == "master":
            continue
        by_id = [i for i in catalog["items"] if i["id"] == token]
        if by_id and "recolor" in by_id[0]:
            raise SystemExit(f"--items: {token!r} is derived by recolouring {by_id[0]['recolor']['from']!r}; "
                             f"regenerate that base item instead")
        hit = [i["id"] for i in drawn
               if token in (i["id"], i["slot"]) or cats[i["slot"]]["group"] == token]
        if not hit:
            raise SystemExit(f"--items: {token!r} is not 'master', an item id, a category or a render group")
        wanted.update(hit)
    return wanted


def finish(name: str, out_dir: Path, args: argparse.Namespace) -> int:
    """Slice the renders into the game, then validate the game data."""
    if args.no_slice:
        return 0
    print("\n=== Slicing into game layers ===")
    rc = slice_doll(name, src=out_dir if args.out else None, allow_failures=args.allow_failures,
                    preview=not args.no_preview)
    if (slice_module.DATA_DIR / "dolls" / f"doll-{slugify(name)}.json").exists():
        print("\n=== Validating game data (npm run validate-data) ===")
        try:
            v = subprocess.run("npm run validate-data", cwd=REPO_ROOT, shell=True)
            if v.returncode != 0:
                print("Validation failed: see the messages above.", file=sys.stderr)
                rc = rc or v.returncode
        except OSError as e:
            print(f"Could not run npm ({e}); run `npm run validate-data` yourself.")
    if rc == 0:
        print(f"\nDone: doll-{slugify(name)} is in the game. Check the contact sheets in .preview/, then `npm run dev`.")
    else:
        print("\nSome items were skipped (listed above). Redo them with --items <id>, then run again with --slice-only.")
    return rc


def main() -> int:
    ap = argparse.ArgumentParser(description="Generate all images for one doll via OpenRouter.")
    ap.add_argument("--name", help="doll's name (asked interactively if omitted); "
                    "images go to art-source/doll-<name>/")
    ap.add_argument("--prompts", type=Path, default=DEFAULT_PROMPTS, help="prompt template (default: PROMPTS.md next to this script)")
    ap.add_argument("--out", type=Path, default=None, help="output folder (default: art-source/doll-<name>)")
    ap.add_argument("--only", help="comma-separated step numbers (0 = master doll, 1.. = try-on renders; see --dry-run)")
    ap.add_argument("--items", help="comma-separated item ids / category ids / render groups / 'master', e.g. hair,top-striped "
                    "(only these items are drawn, batched as usual)")
    ap.add_argument("--skip-existing", action="store_true", help="do not regenerate items/files that are already accepted")
    ap.add_argument("--no-qa", action="store_true", help="skip the automatic quality gate (not recommended)")
    ap.add_argument("--yes", action="store_true",
                    help="no questions: use default answers and do not pause after the master doll")
    ap.add_argument("--slice-only", action="store_true",
                    help="do not call the API: only slice the existing renders into the game (re-run after tuning)")
    ap.add_argument("--no-slice", action="store_true", help="only generate the images, do not slice them into the game")
    ap.add_argument("--allow-failures", action="store_true",
                    help="slicing: include items that fail the quality gate (for manual review)")
    ap.add_argument("--no-preview", action="store_true", help="do not write the contact sheets to .preview/")
    ap.add_argument("--dry-run", action="store_true", help="print the steps and prompts, do not call the API")
    ap.add_argument("--show-prompts", action="store_true", help="with --dry-run: print the full prompts")
    args = ap.parse_args()

    load_env(REPO_ROOT / ".env")
    api_key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    model = os.environ.get("OPENROUTER_MODEL", "").strip() or DEFAULT_MODEL
    resolution = os.environ.get("OPENROUTER_RESOLUTION", "2K").strip()
    if not api_key and not args.dry_run:
        print("OPENROUTER_API_KEY is missing. Copy .env.example to .env in the repo root "
              "and put your key in it.", file=sys.stderr)
        return 1
    if not args.dry_run and not args.no_qa:
        try:
            import numpy  # noqa: F401
            import PIL  # noqa: F401
        except ImportError:
            print("Pillow and numpy are needed for the quality gate: "
                  "pip install -r tools/doll-pipeline/requirements.txt", file=sys.stderr)
            return 1

    catalog = load_catalog()
    bad = validate_catalog(catalog)
    if bad:
        raise SystemExit("catalog.json problems:\n  - " + "\n  - ".join(bad))
    blocks = parse_blocks(args.prompts)
    name = args.name or ("Doll" if args.dry_run and args.yes else ask_name())
    slug = slugify(name)
    if not slug:
        raise SystemExit(f"Invalid doll name: {name!r}")
    out_dir = args.out or WORK_DIR / f"doll-{slug}"
    master_path = out_dir / "master-doll.png"
    if args.slice_only:
        return finish(name, out_dir, args)

    # Answers only matter for the master prompt; when the master already exists and is not
    # being regenerated, re-use the saved ones (doll.json).
    saved = out_dir / "doll.json"
    only_tokens = set(re.split(r"[,\s]+", (args.only or "").strip())) - {""}
    item_tokens = set(re.split(r"[,\s]+", (args.items or "").strip())) - {""}
    master_requested = not (only_tokens or item_tokens) or "0" in only_tokens or "master" in item_tokens
    if args.yes or args.dry_run:
        answers = default_answers()
    elif not master_requested and saved.exists():
        answers = json.loads(saved.read_text(encoding="utf-8")).get("answers") or default_answers()
    else:
        answers = ask_all()

    only_ids = select_item_ids(args.items, catalog)
    steps = build_steps(blocks, catalog, name, answers, only_ids)
    wanted = parse_only(args.only, {s.number for s in steps})
    todo = [s for s in steps
            if (wanted is None or s.number in wanted) and (not item_tokens or s.number > 0 or "master" in item_tokens)]
    if not todo:
        raise SystemExit("Nothing to do.")

    renders_dir = out_dir / "renders"
    index = load_index(renders_dir)

    def accepted_ok(item: dict) -> bool:
        f = index["accepted"].get(item["id"])
        return bool(f) and (renders_dir / f).exists()

    n_items = sum(len(s.batch.items) for s in todo if s.batch)
    recolored = [i for i in catalog["items"] if "recolor" in i]
    already = [s.filename for s in todo if s.number == 0 and (out_dir / s.filename).exists()]
    already += [i["id"] for s in todo if s.batch for i in s.batch.items if accepted_ok(i)]
    if already and not args.skip_existing and not args.yes and not args.dry_run:
        print(f"\n{out_dir.name} already has {len(already)} of these images/items. "
              f"They will be OVERWRITTEN (use --skip-existing to keep them).")
        if input("Continue? [y/N] ").strip().lower() not in ("y", "yes"):
            return 0
    if not args.dry_run:
        renders_dir.mkdir(parents=True, exist_ok=True)

    print(f"Doll    : {name}")
    print(f"Prompts : {args.prompts}")
    print(f"Output  : {out_dir}")
    print(f"Model   : {model}   resolution: {resolution or '(model default)'}")
    print(f"Steps   : {len(todo)} ({'master + ' if todo[0].number == 0 else ''}"
          f"{sum(1 for s in todo if s.number)} try-on renders holding {n_items} items)")
    if recolored and not item_tokens:
        print(f"Recolour: {len(recolored)} makeup/nail colours are derived from their base item when slicing (not drawn)")
    print("Answers : " + "; ".join(f"{k}={v}" for k, v in answers.items()))

    if not args.dry_run:
        if not any(s.number == 0 for s in todo) and not master_path.exists():
            print(f"\n{master_path} does not exist; include step 0 (it is the reference "
                  f"for every other image).", file=sys.stderr)
            return 1
        if any(s.number == 0 for s in todo) and not args.yes:
            if input("Start generating? [Y/n] ").strip().lower() in ("n", "no"):
                return 0
        saved.parent.mkdir(parents=True, exist_ok=True)
        saved.write_text(json.dumps({"name": name, "answers": answers}, indent=2) + "\n", encoding="utf-8")

    total = len(todo)
    total_cost = 0.0
    failed: list[str] = []
    started = time.time()

    def draw(prompt: str, reference: Path | None, candidate: Path) -> None:
        """Call the API once (with network retries) and write the image to `candidate`."""
        nonlocal total_cost
        t0 = time.time()
        image, usage = generate(api_key, model, prompt, resolution, reference)
        cost = usage.get("cost")
        if isinstance(cost, (int, float)):
            total_cost += cost
        candidate.parent.mkdir(parents=True, exist_ok=True)
        candidate.write_bytes(image)
        print(f"  done in {time.time() - t0:.0f}s ({len(image) // 1024} KB)"
              + (f", cost ${cost:.3f}" if isinstance(cost, (int, float)) else ""))

    for idx, step in enumerate(todo, 1):
        items_txt = "" if not step.batch else f"\n  items: {', '.join(i['id'] for i in step.batch.items)}"
        label = f"[{idx}/{total}] {step.title if step.number == 0 else step.batch.group + '-' + str(step.batch.index)}"

        if args.dry_run:
            print(f"\n{label}{items_txt}\n  (dry run) {len(step.prompt)} chars, {ASPECT_RATIO}, "
                  f"{'no reference' if step.number == 0 else 'reference: master-doll.png'}")
            if args.show_prompts:
                print("  ---\n" + "\n".join("  " + ln for ln in step.prompt.splitlines()) + "\n  ---")
            continue

        if step.number == 0:
            target = out_dir / step.filename
            if args.skip_existing and target.exists():
                print(f"\n{label}\n  skipped (already exists)")
                continue
            ok = False
            for attempt in range(1, MAX_QA_ATTEMPTS + 1):
                print(f"\n{label} -> {step.filename}\n  generating... (attempt {attempt}/{MAX_QA_ATTEMPTS}; this can take a minute)")
                candidate = target.with_suffix(".candidate.png")
                try:
                    draw(step.prompt, None, candidate)
                except RuntimeError as e:
                    print(f"  FAILED: {e}")
                    break
                problems = [] if args.no_qa else check_master_image(candidate)
                if not problems:
                    candidate.replace(target)
                    ok = True
                    break
                print("  REJECTED by quality gate:")
                for p in problems:
                    print(f"    - {p}")
                candidate.replace(target.with_suffix(".rejected.png"))
            if not ok:
                failed.append(step.filename)
                print("  The master doll is required for all other images; stopping.")
                break
            print(f"  OK  saved {target.name}")
            if not args.yes and total > 1:
                print(f"\n  Open {target} and check the master doll (bald, front view, green background).")
                choice = input("  [Enter] continue  /  [r] regenerate  /  [q] quit: ").strip().lower()
                if choice == "q":
                    return 0
                if choice == "r":
                    todo.insert(idx, step)  # run step 0 again right after this one
                    total += 1
            continue

        # --- try-on render holding several items --------------------------------
        index = load_index(renders_dir)
        pending = [i for i in step.batch.items if not (args.skip_existing and accepted_ok(i))]
        if not pending:
            print(f"\n{label}{items_txt}\n  skipped (all items already accepted)")
            continue
        for attempt in range(1, MAX_QA_ATTEMPTS + 1):
            ids = [i["id"] for i in pending]
            fname = render_name(step.batch.group, ids)
            prompt = step.prompt if len(pending) == len(step.batch.items) \
                else tryon_prompt(blocks, catalog, name, answers, pending)
            print(f"\n{label} -> renders/{fname}\n  items: {', '.join(ids)}\n"
                  f"  generating... (attempt {attempt}/{MAX_QA_ATTEMPTS}; this can take a minute)")
            candidate = renders_dir / (fname[:-4] + ".candidate.png")
            try:
                draw(prompt, master_path, candidate)
            except RuntimeError as e:
                print(f"  FAILED: {e}")
                for i in pending:
                    index["problems"][i["id"]] = [str(e)]
                save_index(renders_dir, index)
                break
            results = {i["id"]: [] for i in pending} if args.no_qa \
                else check_items(candidate, master_path, catalog, pending)
            passed = [i for i in pending if not results[i["id"]]]
            rejected = [i for i in pending if results[i["id"]]]
            if passed:
                candidate.replace(renders_dir / fname)
                for k, f in list(index["accepted"].items()):      # items drawn in the file we just replaced
                    if f == fname:
                        del index["accepted"][k]
                index["renders"][fname] = ids
                for i in passed:
                    index["accepted"][i["id"]] = fname
                print("  OK  accepted: " + ", ".join(i["id"] for i in passed))
            else:
                candidate.replace(renders_dir / (fname[:-4] + ".rejected.png"))
            for i in rejected:
                print(f"  REJECTED {i['id']}:")
                for p in results[i["id"]]:
                    print(f"    - {p}")
            for i in pending:
                index["problems"][i["id"]] = results[i["id"]]
            save_index(renders_dir, index)
            pending = rejected      # only what failed is drawn again (a smaller, easier render)
            if not pending:
                break
        failed.extend(i["id"] for i in pending)

    if args.dry_run:
        return 0
    print(f"\nFinished in {time.time() - started:.0f}s. Total cost: ${total_cost:.3f}")
    if failed:
        print("Could not produce an accepted image for: " + ", ".join(failed))
        print("The last rejected attempts are saved as renders/*.rejected.png; re-run just those with "
              "--items <id>.")
        if not args.no_slice:
            print("Slicing what was accepted so far...")
            finish(name, out_dir, args)
        return 1
    print("All images generated.")
    return finish(name, out_dir, args)

if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        print("\nInterrupted.")
        sys.exit(130)
