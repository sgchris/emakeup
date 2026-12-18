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
public/assets/icons/               tab and button icons (SVG drawn with currentColor)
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
