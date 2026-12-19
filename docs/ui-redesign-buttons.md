# eMakeup — Buttons & Tabs Redesign (UI art brief + NanoBanana3 prompts)

Status: **implemented**. The art was generated from these prompts, sliced with `tools/ui-slice/slice_ui.py` and is in use
(`public/assets/ui/`). Two deviations from the first draft: the header is 96 px tall (88 px buttons need it) so the tab area
is 624 px at the 1024 × 720 minimum, and the active tab scales 1.08 (not 1.12) so its ring does not touch the screen edge.
Source sheets are kept in `art-source/ui/`.

Audience: a 4.5-year-old. Every control is a picture; there is no text in the child flow (spec §1.5, §8).

---

## 1. What is wrong today

| Element | Now | Problem for a 4.5-year-old |
|---|---|---|
| Category tab | 60 × 60 px white circle, 36 px one-colour icon | Too small to hit reliably; all ten tabs look identical, so only the tiny glyph tells them apart. |
| Tab icon | Monochrome SVG, drawn with a CSS mask (`currentColor`) | Flat line-art. It does not match the glossy 3D doll art, so the UI feels like a different app. |
| Active tab | Pink fill, icon turned white | Weak signal; the child cannot see which window is open from across the screen. |
| Window | 260 × 440 px, 32 px header icon, 56 px arrows, 160 px preview | Arrows are small; the preview is small compared with the doll; the header icon repeats the tab. |
| Apply (V) | 72 px green circle, check mark | Acceptable size, but "done" is only a darker green. A child cannot tell "done" from "not yet". |
| NONE entry | Dashed pink circle with a glyph | Reads as "empty button", not as "take it off". |
| Home / Reset | 64 px white circles, mono icons | Smaller than they should be; they look unrelated to the tabs. |

Root causes:
1. All sizes are set for an adult mouse pointer, not a child's finger (the spec numbers are 60–72 px).
2. Icons are masks, so they cannot carry colour, shading or highlights.
3. Colour is not used to identify categories.

---

## 2. New design system

### 2.1 Sizes (old → new), design minimum 1024 × 768

| Element | Old | New | Notes |
|---|---|---|---|
| Tab (category button) | 60 px | **112 px** | Art fills the whole button. Displayed at 112 px; exported at 256 px for sharp screens. |
| Tab column width | 96 px | **128 px** | Holds the 112 px tab with 8 px margin. |
| Active tab | scale 1.0, pink fill | **scale 1.08**, white ring, soft glow | Also shows a small bounce on tap (disabled under reduced motion). |
| Window | 260 × 440 px | **216 × 540 px** | Width is limited by the doll: at 1024 px the doll begins at x ≈ 354 px, and 128 + 216 = 344 px. |
| Window header icon | 32 px | **removed** | The tab the child just pressed already shows the category. |
| Preview card | 160 × 160 px | **184 × 184 px** | Rounded card, the picture fills it. |
| Arrows | 56 × 56 px | **84 × 84 px** | Placed on either side of the preview (see 3.2). |
| Apply (V) | 72 px | **104 px** | The biggest button in the window, so it is the obvious next target. |
| Apply "done" | darker green | **separate picture** (star-ring V) | See 2.4. |
| NONE picture | dashed circle | **picture** (see 2.4) | |
| Home / Reset | 64 px | **88 px** | Same candy style as the tabs. Header grows 72 → 96 px so they do not touch the top tabs. |
| Position dots | 12 px | 14 px | Optional; can be hidden if the sheet is too busy. |

Vertical fit at the 1024 × 720 minimum (header 96 px, tab area H = 624 px):
- Five tabs per side, centre spacing ≥ 0.20 H = 125 px, which leaves ≥ 13 px between tab edges.
- The window (540 px) fits inside the tab area minimum (648 px); its vertical position is still clamped as in spec §7.3.

### 2.2 Tab positions (replaces `tabY` in `categories.json`)

Each side has five tabs at least 0.20 apart. The old values (e.g. 0.08 and 0.19 on the left) would overlap at 112 px.

| Side | Category (id) | Old tabY | New tabY |
|---|---|---|---|
| left | hair | 0.08 | **0.10** |
| left | eyeshadow | 0.19 | **0.30** |
| left | top | 0.38 | **0.50** |
| left | bottom | 0.58 | **0.70** |
| left | shoes | 0.86 | **0.90** |
| right | earrings | 0.08 | **0.10** |
| right | lipstick | 0.19 | **0.30** |
| right | necklace | 0.30 | **0.50** |
| right | dress | 0.50 | **0.70** |
| right | nails | 0.72 | **0.90** |

Check (H = 624): 0.10 × 624 = 62 px, so the top edge is 6 px from the top of the tab area. 0.90 × 624 = 562 px, so the bottom edge is 618 px, inside 624 px.

### 2.3 Category colours (one per tab, used in the tab art)

Each tab is a round candy disc in its own colour, so the child can learn the rooms by colour as well as by picture.

| id | Object in the tab | Disc colour (hex) |
|---|---|---|
| hair | pink hair bow with a brush | #FF7EB6 (pink) |
| eyeshadow | eye with lashes and a sparkle | #B79CFF (lilac) |
| lipstick | lipstick tube | #FF5E6C (coral red) |
| nails | nail-polish bottle | #FFD93D (sunny yellow) |
| bottom | pleated skirt | #5AA9FF (sky blue) |
| top | t-shirt | #FF9A3D (orange) |
| dress | party dress | #E14BA8 (magenta) |
| shoes | shiny shoe | #C98A5B (caramel) |
| necklace | pearl necklace with a heart | #F5B82E (gold) |
| earrings | hoop earring with a star | #4FD1E8 (aqua) |

Green is not used anywhere in the art (it is the chroma-key colour, see 5.1).

### 2.4 States

| Thing | Look |
|---|---|
| Tab, idle | Candy disc with white rim, soft drop shadow. |
| Tab, active | Disc scales to 1.08, white outer ring, soft glow (CSS only, no extra art). |
| V, not yet applied | Teal candy disc (#3FA7FF), big white check mark (art). Teal instead of green so it does not clash with the #00FF00 chroma key. |
| V, already on the doll ("done") | Art **V-done**: a gold disc with a white star and a small sparkle ring. Tapping does nothing. |
| NONE | Art **none**: a white disc with a dashed pink ring and an empty lilac bubble or tiny empty hanger in the centre. No words, no crossed-out symbol that might read as "no". |

---

## 3. Layout at 1024 × 768

### 3.1 Game screen

```
+-------------------------------------------------------------------+
| (home 88)                  header 96 px                 (reset 88) |
+--------+----------------------------------------------+-----------+
| tab    |                                              | tab       |
| column |               DOLL STAGE                     | column    |
| 128 px |             (doll centred)                   | 128 px    |
| 5 tabs |                                              | 5 tabs    |
+--------+----------------------------------------------+-----------+
```

### 3.2 Window (216 × 540 px), top to bottom

The arrows cannot sit beside the 184 px card inside a 216 px window (84 + 184 + 84 > 216), so they go **below** the card:

```
+----------------------+
|                      |  16 px
|     [ card 184 ]     |  item picture
|                      |  16 px
|  ( ◀ 84 )   ( ▶ 84 ) |  arrows in a row, 16 px gap (the child's main control)
|                      |  16 px
|     ● ○ ○ ○ ○ ○       |  dots, 14 px (hidden if more than 12 entries)
|                      |  16 px
|      ( V 104 )       |  apply button
|                      |  16 px
+----------------------+
```

---

## 4. Asset list

All files are PNG with a transparent background (the sheets are chroma-keyed, see section 5).
Folder: `public/assets/ui/`.

| File | Size exported | Used for |
|---|---|---|
| `tab-hair.png` | 256 × 256 | hair tab |
| `tab-eyeshadow.png` | 256 × 256 | eyeshadow tab |
| `tab-lipstick.png` | 256 × 256 | lipstick tab |
| `tab-nails.png` | 256 × 256 | nails tab |
| `tab-bottom.png` | 256 × 256 | bottoms tab |
| `tab-top.png` | 256 × 256 | tops tab |
| `tab-dress.png` | 256 × 256 | dresses tab |
| `tab-shoes.png` | 256 × 256 | shoes tab |
| `tab-necklace.png` | 256 × 256 | necklaces tab |
| `tab-earrings.png` | 256 × 256 | earrings tab |
| `btn-home.png` | 256 × 256 | home button |
| `btn-reset.png` | 256 × 256 | reset button (ring is drawn in code on top) |
| `btn-arrow-left.png` | 256 × 256 | previous item |
| `btn-arrow-right.png` | 256 × 256 | next item |
| `btn-apply.png` | 256 × 256 | put on (V) |
| `btn-applied.png` | 256 × 256 | already on the doll |
| `btn-none.png` | 256 × 256 | "take it off" entry |
| `btn-spare.png` | 256 × 256 | spare (heart badge, reserved; can be left out) |

---

## 5. Art rules and prompts

### 5.1 Shared rules (paste with every sheet)

These match `tools/doll-pipeline/PROMPTS.md`, so the buttons and the dolls share one art style.

**Style (identical everywhere):**
> glossy semi-3D cartoon illustration, smooth soft shading, saturated candy colours, clean crisp edges,
> small shiny white highlights, cute and cheerful, made for a 4-year-old girl. No glow, no blur, no film grain,
> no realism, no outlines thicker than 2 px.

**Background:**
> one flat solid pure green, hex #00FF00, uniform everywhere. No gradient, no floor, no shadow on the background,
> no frame, no text, no watermark. Nothing in the art may be green (use teal, blue or yellow instead).

**Sheet layout rules:**
- The image is divided into an exact grid of equal cells (see each sheet). Every object is centred in its cell and
  fully inside it, with at least 12 % of the cell empty around it.
- No object, shadow or highlight crosses a cell edge.
- Same light direction everywhere: from the top-left, soft shadow to the bottom-right.
- No text, numbers, letters, arrows of text, watermarks or signatures anywhere.
- Each object is the same visual size class (see each sheet).

### 5.2 Sheet A — the 10 category tabs (one image)

**Grid:** 5 columns × 2 rows, cells 512 × 512 px, image 2560 × 1280 px (2 : 1).

**Cell map (left to right, top to bottom):**

| Row | Col 1 | Col 2 | Col 3 | Col 4 | Col 5 |
|---|---|---|---|---|---|
| 1 | hair | eyeshadow | lipstick | nails | bottom |
| 2 | top | dress | shoes | necklace | earrings |

**Prompt (copy into NanoBanana3):**

```
Create ONE image, 2:1 aspect ratio (2560 × 1280 px), as a grid of 5 columns and 2 rows of exactly equal square cells.
Each cell contains ONE round glossy candy button, centred, about 80 % of the cell width. Each button is a flat round disc
with a thick soft white rim and a gentle drop shadow below it. The disc colour is given per cell below.
Inside each disc, one cute cartoon object, large and clear, filling about 60 % of the disc. Object style: glossy, shiny
highlights, soft shading, cute, for a 4-year-old.

Cells (row by row, left to right):
1. Disc colour #FF7EB6 (pink). Object: a pink hair bow with a small hairbrush.
2. Disc colour #B79CFF (lilac). Object: a single open eye with long lashes and one small sparkle.
3. Disc colour #FF5E6C (coral red). Object: a lipstick tube with the lid off, showing a red lipstick.
4. Disc colour #FFD93D (sunny yellow). Object: a nail-polish bottle with a brush.
5. Disc colour #5AA9FF (sky blue). Object: a pleated skirt.
6. Disc colour #FF9A3D (orange). Object: a t-shirt, short sleeves, front view.
7. Disc colour #E14BA8 (magenta). Object: a party dress with a bow at the waist, front view.
8. Disc colour #C98A5B (caramel). Object: one shiny shoe, side view, with a small heel.
9. Disc colour #F5B82E (gold). Object: a pearl necklace with a small heart pendant.
10. Disc colour #4FD1E8 (aqua). Object: one hoop earring with a small star charm.

RULES: the background is flat pure green #00FF00 everywhere, outside the discs. Nothing inside the art may be green.
No text, no letters, no numbers. Objects are front view unless stated. Same size class for all ten objects.
Same glossy candy style as a fashion doll toy.
```

**Slicing:** crop into 10 cells of 512 × 512 px, chroma-key `#00FF00` to transparent, trim to the disc with 8 px margin,
then resize to 256 × 256. Save as `tab-<id>.png` using the cell map above.

**Negative notes:** if a disc is cut off at a cell edge, regenerate that cell only (section 5.5). If the rim looks grey,
ask for "bright white rim".

### 5.3 Sheet B — the 8 UI buttons (one image)

**Grid:** 4 columns × 2 rows, cells 512 × 512 px, image 2048 × 1024 px (2 : 1).

**Cell map:**

| Row | Col 1 | Col 2 | Col 3 | Col 4 |
|---|---|---|---|---|
| 1 | home | reset | arrow-left | arrow-right |
| 2 | apply (V) | applied | none | spare |

**Prompt:**

```
Create ONE image, 2:1 aspect ratio (2048 × 1024 px), as a grid of 4 columns and 2 rows of exactly equal square cells.
Each cell contains ONE button or picture, centred, about 80 % of the cell width. Glossy candy style, white rim and
soft drop shadow for round buttons. Same light direction everywhere.

Cells (row by row, left to right):
1. HOME: a round white candy button with a pink (#FF7EB6) cute little house with a heart in the door.
2. RESET: a round white candy button with a lilac (#B79CFF) circular arrow, like a loop, with a small sparkle.
   Leave the outer 10 % of the disc empty; the game draws a progress ring on top.
3. ARROW LEFT: a round soft pink (#FFD1E6) button with a big white chunky left-pointing arrow, rounded ends.
4. ARROW RIGHT: a round soft pink (#FFD1E6) button with a big white chunky right-pointing arrow, rounded ends.
5. APPLY (put on): a round candy button in bright teal-blue (#3FA7FF) with a huge white check mark,
   thick and rounded, with two small sparkles. The check mark is the hero.
6. APPLIED (already on the doll): a round gold (#F5B82E) candy button with a big white star at the centre and a ring of
   small sparkles around it. It must look like "done, well done" and not like a button to press.
7. NONE (take it off): a round white candy button with a soft pink dashed inner ring and, in the centre, an empty
   pastel bubble or a tiny empty hanger in lilac (#B79CFF). No crossed-out symbol, no red, no text.
8. SPARE: a pink (#FF7EB6) heart badge, simple and round, no text.

RULES: the background is flat pure green #00FF00 outside the buttons. Nothing inside the art may be green.
No text, no letters, no numbers. No shadows crossing cells. The arrows and the check are the largest shapes in their
cells; the house and the reset glyph are medium size.
```

**Slicing:** same as 5.2, cells 512 × 512, key out green, trim with 8 px margin, resize to 256 × 256.
Save as `btn-home.png`, `btn-reset.png`, `btn-arrow-left.png`, `btn-arrow-right.png`, `btn-apply.png`,
`btn-applied.png`, `btn-none.png`, `btn-spare.png`.

### 5.4 Sheet C (optional) — window panel and preview frame

Only if the plain CSS window looks too flat after Sheets A and B are in place. Skip for the first version.

**Grid:** 2 columns × 1 row, image 1024 × 512 px.

```
Create ONE image, 2:1 aspect ratio (1024 × 512 px), as 2 cells side by side, each 512 × 512 px.
Cell 1: a soft white rounded-square card (about 90 % of the cell) with a thick pastel pink (#FFD1E6) rim and a soft
inner glow, empty inside. It will hold a picture, so keep the middle plain white. Flat front view.
Cell 2: a round soft white pedestal, like a small stage under a doll, seen slightly from above, very light lilac (#E8D9FF)
tones, with a soft shadow. Plain, no objects.
Shared style and background rules as above. No text.
```

### 5.5 Fallback: regenerate one item

If one cell in a sheet is wrong, regenerate that one button alone with this anchor line, then slice it to 256 × 256:

```
Single round glossy candy button, centred on a flat pure green #00FF00 background, 1:1 square image, 1024 × 1024 px.
Style: glossy semi-3D cartoon, saturated candy colours, soft shading, shiny white highlights, cute, for a 4-year-old.
White rim, soft drop shadow. [ITEM DESCRIPTION FROM THE SHEET CELL]. Nothing green in the art. No text.
```

---

## 6. Quality checklist (before slicing and before using in the game)

- [ ] Every cell is the same size and the object is fully inside it.
- [ ] No green (`#00FF00` or near-green) remains after chroma-key, except the background.
- [ ] The ten tab colours from 2.3 are clearly different from each other when shown side by side.
- [ ] The active-tab look (scale + ring, CSS) is still readable against each disc colour.
- [ ] "Applied" and "apply" are obviously different at a glance (gold star vs teal check).
- [ ] NONE does not look like "no / forbidden".
- [ ] No text or letters anywhere.
- [ ] PNGs are transparent around the discs and buttons; no white box around the edge.
- [ ] Viewed at 112 px on screen (not only at full size): every object is still recognisable.

---

## 7. Slicing (simple method)

Until a script exists, the simplest path is:
1. Open the sheet in Photopea (free, in browser) or GIMP.
2. Magic-wand the `#00FF00` background, delete it (or use Colour to Alpha with `#00FF00`).
3. Use Image → Crop to the grid cell and export each cell, or use a grid guide at 512 px.
4. Trim each cell to the button with an 8 px margin and resize to 256 × 256.

Follow-up option (not built yet): `tools/ui-slice/slice_ui.py`, modelled on `tools/doll-pipeline/slice_doll.py`:
it takes a sheet PNG and a cell map, chroma-keys `#00FF00`, crops, trims and writes the files to `public/assets/ui/`.

---

## 8. Follow-up code changes (after the art is approved)

Not part of this document's delivery; listed so the work can be scoped.

1. **CSS (`src/styles.css`)** — change sizes per section 2.1: `.tab` 112 px, `.tab-column` 128 px, `.window` 216 × 540 px,
   `.preview` 184 px, `.arrow` 84 px, `.apply` 104 px, `.btn-home/.btn-reset` 88 px. Active tab: `transform: scale(1.08)` + white ring.
2. **Tab art:** replace the mask icon in `gameScreen.ts` (`makeIcon(cat.icon)`) with an `<img>` for tabs
   (`assets/ui/tab-<id>.png`). Keep `makeIcon` for nothing else only if no other icon remains.
3. **Window (`windowPanel.ts`):** remove the header icon; arrows move below the preview; add the new `<img>` buttons for
   arrows, apply, applied and none. Apply is teal (#3FA7FF) instead of the spec's green (spec §7.4 and the `--green`
   palette entry in spec §7.x need updating to match).
4. **Data:** `public/data/categories.json` — `icon` becomes the new tab PNG path, `tabY` updated per 2.2.
   `src/data/validate.ts` checks for `tabY` spacing ≥ 0.20 on each side (currently 0.11).
5. **Header:** `home`/`reset` use the new PNGs; `reset` keeps the code-drawn progress ring on top.
6. **Spec update:** `spec.md` §7.2, §7.3, §7.4, §7.6 and §10.1/§10.5 change to the numbers above; the minimum tab spacing
   changes from 0.11 to 0.20.
7. **Tests:** `tests/e2e/smoke.spec.ts` selectors are unchanged (they use `data-slot` and `aria-label`), but the
   `tab-column` width assertions need updating. Add a unit check that the new tab spacing is ≥ 0.20.
8. **Reduced motion:** the tab bounce and the window slide stay disabled under `prefers-reduced-motion`
   (spec §8, already in the stylesheet).

---

## 9. Open questions for the owner

1. Tab colours (2.3): keep, or do you want different ones?
2. Sheet C (window panel frame): skip for the first version, or generate it now?
3. Should the tabs keep a small coloured dot / sparkle when they are active, or is the scale + ring enough?
4. Device: design minimum stays 1024 × 768 (chosen as "not sure / several devices"). If you later know it is an iPad
   (≥ 1180 px wide), the tab column could go to 144 px and the window to 240 px wide.
