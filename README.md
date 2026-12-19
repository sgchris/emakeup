# eMakeup

A calm, ad-free, text-free dress-up doll game for small children. A cartoon doll stands in the middle of the
screen; round tabs on both sides open a floating window with a carousel of hair, makeup, clothes, shoes and
jewelry. Tap the green check to put an item on. Everything is saved in the browser.

No ads, no accounts, no analytics, no third-party requests, no links. It runs entirely in the browser.

## Run

```
npm install
npm run dev
```

Open the address Vite prints (usually http://localhost:5173). The game must be served over HTTP(S):
opening `index.html` straight from disk (`file://`) is **not supported** because browsers block `fetch` there.

## Build & deploy

```
npm run build
```

This produces a static `dist/` folder. Copy it to any static web host. It works from the site root or from a
sub-folder (all paths are relative). To try it locally: `npm run preview`.

## Test

```
npm test                          # unit tests (Vitest)
npx playwright install chromium   # once
npm run test:e2e                  # end-to-end smoke tests (builds and serves the app itself)
npm run validate-data             # checks the JSON data and that every referenced image exists
```

## Data layout

All game content lives in `public/` (and therefore in `dist/` after a build) and is loaded at runtime. You can edit
it in the deployed folder and reload the browser - no rebuild needed.

```
public/data/manifest.json          list of dolls (shown in this order on the first screen)
public/data/categories.json        the 10 tabs: id, icon, side (left/right), tabY (0..1), required
public/data/dolls/<id>.json        one file per doll: base layers, defaults, focus points, all items
public/assets/ui/                  tab and button pictures (PNG, sliced from art-source/ui/ by tools/ui-slice/slice_ui.py)
public/assets/icons/               old SVG icons (no longer used by the app; still written by generate-art)
public/assets/dolls/<id>/          layer images, thumbs/ (carousel pictures), portrait
```

All paths inside the JSON files are relative to `public/`. Every JSON file has `"schemaVersion": 1`. Ids are
lowercase kebab-case (`hair-long-straight`).

## Adding an item

1. Draw the layer(s) at 600x1200 (SVG with `viewBox="0 0 600 1200"`, or PNG at 1200x2400), aligned to **that doll's body**.
   Draw a square thumbnail (SVG, or PNG at least 320x320).
2. Put the files under `public/assets/dolls/<dollId>/`.
3. Add an entry to that doll's `items` array: `id`, `slot` (a category id), `name`, `thumb`, `parts` (`src` + `z`),
   and `excludes`. The order of `items` is the order in the carousel.
4. Run `npm run validate-data`, then reload the browser.

## Adding a doll

Create `public/data/dolls/<id>.json` (copy an existing one) with its own art, then add `{ "id": "<id>", "file": "data/dolls/<id>.json" }`
to `manifest.json`. A doll must define `defaults.hair` (hair can never be empty) and a `focus` point for every slot that has items
(where the sparkle appears). Every layer image of a doll must have the doll's `canvas` aspect ratio (600:1200 for the starter dolls).

### Generating a new doll with AI (fit is guaranteed by construction)

Tools live in `tools/doll-pipeline/` (Python, needs `pip install -r tools/doll-pipeline/requirements.txt` and an
`OPENROUTER_API_KEY` in `.env`, see `.env.example`).

Run **one command**: `python tools/doll-pipeline/generate_new_doll.py`. It does everything:

1. Asks for the name and looks (skin, body, face, eyes; they fill the `{{PLACEHOLDERS}}` of the generic template
   `tools/doll-pipeline/PROMPTS.md`), generates the bald **master doll** (and pauses so you can check it), then the
   **try-on renders**: the doll wearing several items at once. To keep the cost down:
   - **Batched slots:** items of *different* categories whose body zones cannot overlap share one render (hair + shoes,
     top alone, bottom + necklace, dress + earrings; the groups and zones are in `catalog.json`, `validate_catalog`
     rejects overlapping zones). Each item is still cut out of its own zone only. Hair, top, dress and necklace all
     overlap each other, so 5 items of each means at least 20 renders: use fewer items per category to spend less.
   - **Painted cosmetics (no AI):** lipstick, eyeshadow and nail colours are *painted offline* from the master doll
     (`landmarks.py`: lips found by colour, eyelids above the lash line, nails at the fingertips, Pillow + numpy only,
     `"paint"` in `catalog.json`). The masks are saved in `art-source/doll-<name>/landmarks/` (white = painted area, edit
     them in any image editor; review with `python tools/doll-pipeline/landmarks.py --name <name>`). Zero API calls.
   - **1K renders:** game layers are 1000x1500, so `OPENROUTER_RESOLUTION=1K` (the default) is enough.
   - **Cheap, informed retries:** every item is checked on its own; an item that fails is drawn again once (2 attempts),
     and the prompt says exactly what was wrong ("the garment must cover the tank-top straps..."). If 3 items of one
     category fail for the same reason, that category is paused instead of burning money on it.
   - **Spend control:** `--max-cost 1.50` stops before the budget is exceeded, `--pilot` draws one item per category
     (4 renders) first so a prompt or gate problem shows up for cents, then `--skip-existing --yes` finishes the doll.
     The cost of every render is kept in `renders/_index.json`; the end of a run reports how much went to renders
     where nothing was accepted.
   - **Rescue instead of redraw:** `--rejudge` re-checks every image on disk (also `*.rejected.png`) with the current
     quality gate and accepts what passes now, so a gate fix never costs a new generation.

   Output goes to `art-source/doll-<name>/` (not served by the game); `renders/_index.json` records which render each
   accepted item comes from. Automatic quality gates (`qa.py`): doll unchanged, flat green background, hair left/right
   symmetric, tops/bottoms/dresses hide the master's tank top / boxers (also the straps), shoes sit on the feet, nothing
   outside an item's zone. White garments on the white tank top are completed automatically (`fill_white`).
2. **Slices** the renders into game layers by subtracting the bare master doll (so garments fit her body and show only
   their outer front surface), paints the lipstick/eyeshadow/nail colours, writes layers + thumbnails to
   `public/assets/dolls/doll-<name>/`, the doll JSON and the manifest entry, and contact sheets to `.preview/`.
3. Runs `npm run validate-data`.

Useful options: `--items hair-purple-buns,shoes` redraws only those items (item ids, categories or render groups);
`--slice-only` re-slices without calling the API (it also repaints the cosmetics); `--rejudge` re-checks images already
on disk for free; `--pilot`, `--max-cost USD`; `--dry-run --show-prompts` prints the prompts without calling the API;
`--no-slice`, `--allow-failures`, `--skip-existing`, `--help` for the rest. Look at the contact sheets in `.preview/`
(hair symmetry, fit of tops/bottoms/shoes), then `npm run dev`.

To add or change items, edit `catalog.json` (ids, names, descriptions, z-order, per-category zones, render group and thresholds) and the
per-category `RULES:<category>` blocks in `PROMPTS.md`. Tests: `python tools/doll-pipeline/tests/test_pipeline.py`.

## Replacing art with PNG

Change the file extension in the JSON (`.svg` to `.png`) and drop the PNG in. PNG parts: 1200x2400. Thumbs: at least 320x320.
Portraits: 2:3, at least 640x960. No code change is needed.

## Layer levels (`z`)

Lower is further back. The game only sorts by `z`; this is the convention the starter content follows:

| z | Layer |
|---|-------|
| 0-99 | behind the body (back hair, starter uses 10) |
| 100 | body (skin, face, eyes, hands) |
| 110 | underwear (base) |
| 120 | eyeshadow |
| 130 | lipstick |
| 140 | nails |
| 200 | bottoms |
| 300 | tops |
| 400 | dresses |
| 500 | shoes |
| 600 | necklaces |
| 700 | earrings |
| 800 | front hair |

## Exclusion rules

An item's `excludes` lists slots that are emptied when the item is put on. In the starter content every dress excludes `top`
and every top excludes `dress`; everything else excludes nothing (a skirt stays on under a dress). A `required` category
(hair) can never be excluded or emptied.

## Warning: the art generator

`npm run generate-art` regenerates the starter SVG art **and overwrites `public/data/dolls/*.json`** so that ids and paths always agree.
If you have edited those files by hand, commit or back them up first and do not re-run the generator without checking the diff.
Re-running it on untouched files produces byte-identical output.

## Saved progress

The current look of each doll is saved in the browser's `localStorage` under the key `emakeup.v1`. To start completely fresh,
clear the site data for the page. In the game itself, press and hold the round arrow (top right) for two seconds to reset the
current doll to its default look.
