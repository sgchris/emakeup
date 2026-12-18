# eMakeup — Dress-Up Doll Game: Specification

Version 1.0 (MVP). Language of this document: English. Status: awaiting owner approval.

---

## 1. Purpose and scope

### 1.1 Why this exists
The owner's daughter (4.5 years old) loves dress-up / makeup / hairstyle / nails / shoes games on a tablet. Existing apps show an ad every few seconds and are unusable for a small child. This project is a **calm, ad-free, text-free, offline-capable-in-spirit browser game** where a child dresses a cartoon doll.

### 1.2 What the product is
A client-side-only web app. A cartoon doll stands in the middle of the screen. Vertical rows of round tabs on the left and right edges each represent one clothing/makeup category. Tapping a tab slides in a floating window with a carousel of that category's items. The child browses with arrows and taps a "V" button to put the shown item on the doll. Choices persist in `localStorage`.

### 1.3 Goals
- G1. Zero ads, zero network calls to third parties, zero accounts, zero analytics.
- G2. A 4.5-year-old can use it with no reading: all UI is icons and pictures.
- G3. Two dolls in MVP (different skin tone, eye colour, body shape), each with its own complete item set.
- G4. 10 item categories (section 10).
- G5. All content (dolls, categories, items, image files) lives in data files and image files **outside the program code**, so the owner can add/change items by editing JSON and dropping in images, without rebuilding.
- G6. Layer system with per-item z-order, per-item exclusion rules, and non-removable base items (underwear).
- G7. Mixed art pipeline: engine accepts SVG and PNG layers interchangeably; the MVP ships with generated SVG art.

### 1.4 Non-goals (MVP)
- No sound or music (explicitly deferred by the owner).
- No responsive/mobile layout. Minimum design width is 1024 px; below that the page scrolls (section 7.1).
- No backend, login, cloud sync, sharing, screenshots/export, in-app purchases.
- No PWA / service worker / offline install.
- No localisation (there is no visible text).
- No drag-and-drop, no free positioning/resizing of items, no colour picker.
- No more than the two dolls and ten categories listed here.
- No in-app editor for data files.

### 1.5 Anti-goals (failure even if it technically works)
- Any element that can navigate away from the game, open a link, show an ad/prompt/popup, or ask for permissions.
- Any state where a child tap can leave the doll in a broken or half-drawn state.
- Any visible text, error dialog, or loading spinner with words in the child-facing flow.
- A bald doll (see hair rule, section 5.4).

---

## 2. Technical decisions (made by the spec author; owner may override)

| # | Decision | Reason |
|---|----------|--------|
| T1 | Language: **TypeScript** (strict mode). No UI framework. | Small app; plain DOM is enough and keeps the bundle tiny. |
| T2 | Build tool: **Vite**. Output is a static site (`dist/`). | Fast dev server, static output deployable anywhere. |
| T3 | Data files are plain JSON under `public/data/`, fetched at runtime with `fetch()`. They are **not** bundled. | Satisfies G5: edit JSON/images in the deployed folder with no rebuild. |
| T4 | Images are files under `public/assets/`, referenced by relative path from JSON. | Same reason. |
| T5 | Unit tests: **Vitest**. End-to-end smoke test: **Playwright** (Chromium only). | Standard, cheap. |
| T6 | Routing: hash-based (`#/` and `#/play/<dollId>`). | Works on any static host with no server config. |
| T7 | Layer rendering: stacked absolutely-positioned `<img>` elements inside one container (not canvas). | Works for both SVG and PNG; trivial z-order; crisp scaling. |
| T8 | The app must be served over HTTP(S) (`npm run dev`, `npm run preview`, or any static host). Opening `index.html` via `file://` is **not supported** (browsers block `fetch` there). | Consequence of T3. |
| T9 | Supported browsers: latest 2 major versions of Chrome, Edge, Firefox, Safari (desktop), Safari on iPadOS, Chrome on Android tablets. | |
| T10 | Starter art is produced by a build-time Node script (`tools/generate-art`) that writes SVG files into `public/assets/`. The generated files are committed; the script is the way to regenerate them. | Satisfies "mixed" art decision: engine is format-agnostic, SVG is the starter set. |

---

## 3. Repository layout

```
emakeup/
  spec.md
  package.json
  tsconfig.json
  vite.config.ts
  index.html
  src/
    main.ts                 // bootstrap, router
    types.ts                // TS types mirroring the JSON schemas (section 4)
    data/loader.ts          // fetch + validate manifest/categories/dolls
    data/validate.ts        // schema validation (shared with tools/validate-data)
    state/equip.ts          // pure equip/remove/conflict logic (section 5)
    state/storage.ts        // localStorage read/write/migrate (section 6)
    ui/selectScreen.ts      // doll selection screen
    ui/gameScreen.ts        // doll stage, tabs, header buttons
    ui/dollView.ts          // layer stack rendering (section 8)
    ui/windowPanel.ts       // floating window + carousel
    ui/holdButton.ts        // press-and-hold reset button
    ui/effects.ts           // sparkle + bounce animations
    styles.css
  public/
    data/
      manifest.json
      categories.json
      dolls/doll-light.json
      dolls/doll-tan.json
    assets/
      icons/                // category tab icons, UI icons
      dolls/doll-light/...  // portrait, body, underwear, item parts, item thumbs
      dolls/doll-tan/...
  tools/
    generate-art/           // SVG generator (section 9)
    validate-data.ts        // CLI data validator (section 11)
  tests/
    equip.test.ts
    storage.test.ts
    validate.test.ts
    e2e/smoke.spec.ts
```

npm scripts: `dev`, `build`, `preview`, `test` (Vitest), `test:e2e` (Playwright), `validate-data`, `generate-art`.

---

## 4. Data model (JSON files)

All paths inside JSON are **relative to `public/`** (e.g. `"assets/icons/hair.svg"`). All JSON files carry `"schemaVersion": 1`. IDs are lowercase kebab-case strings, unique within their scope, matching `^[a-z0-9]+(-[a-z0-9]+)*$`.

### 4.1 `data/manifest.json`
```json
{
  "schemaVersion": 1,
  "categories": "data/categories.json",
  "dolls": [
    { "id": "doll-light", "file": "data/dolls/doll-light.json" },
    { "id": "doll-tan",   "file": "data/dolls/doll-tan.json" }
  ]
}
```
Dolls are shown on the selection screen in array order.

### 4.2 `data/categories.json`
Defines the tabs. Shared by all dolls.
```json
{
  "schemaVersion": 1,
  "categories": [
    { "id": "hair", "name": "Hair", "icon": "assets/icons/hair.svg",
      "side": "left", "tabY": 0.08, "required": true }
  ]
}
```
| Field | Type | Meaning |
|-------|------|---------|
| `id` | string | The **slot** id. Items reference it via `slot`. |
| `name` | string | Human-readable (English). Used only for `aria-label`/authoring. Never visibly rendered. |
| `icon` | path | Icon shown on the tab. |
| `side` | `"left"` \| `"right"` | Which edge column holds the tab, and from which side the window slides in. |
| `tabY` | number 0..1 | Vertical centre of the tab as a fraction of the tab area height (section 7.2). |
| `required` | boolean | If `true`, the slot can never be empty: no "none" entry in the carousel, and the doll must define a default (section 4.3 `defaults`). Default `false`. |

Array order = **category order**, used as a tie-breaker (section 8.2) and for conflict resolution (section 6.3).

### 4.3 `data/dolls/<id>.json`
```json
{
  "schemaVersion": 1,
  "id": "doll-light",
  "name": "Light doll",
  "portrait": "assets/dolls/doll-light/portrait.svg",
  "canvas": { "width": 600, "height": 1200 },
  "base": [
    { "id": "body", "name": "Body", "removable": false,
      "parts": [ { "src": "assets/dolls/doll-light/body.svg", "z": 100 } ] },
    { "id": "underwear", "name": "Underwear", "removable": false,
      "parts": [ { "src": "assets/dolls/doll-light/underwear.svg", "z": 110 } ] }
  ],
  "defaults": { "hair": "hair-long-straight" },
  "focus": { "hair": { "x": 0.5, "y": 0.14 } },
  "items": [
    { "id": "hair-long-straight", "slot": "hair", "name": "Long straight hair",
      "thumb": "assets/dolls/doll-light/thumbs/hair-long-straight.svg",
      "parts": [
        { "src": "assets/dolls/doll-light/hair-long-straight-back.svg",  "z": 10  },
        { "src": "assets/dolls/doll-light/hair-long-straight-front.svg", "z": 800 }
      ],
      "excludes": [] }
  ]
}
```

| Field | Meaning |
|-------|---------|
| `id`, `name` | Doll id (must equal the manifest id) and an English name (authoring only). |
| `portrait` | Picture for the selection screen card (shows the doll in default look; head-to-toe or head-and-shoulders, author's choice). |
| `canvas` | Pixel size of **every** layer image of this doll. All layers of one doll MUST have exactly this aspect ratio and are positioned at the canvas origin. Alignment is baked into the art; the engine never offsets, scales, or rotates individual layers. MVP value: 600 × 1200. |
| `base` | Items always worn, never shown in any window. Each has `removable: false` (required to be `false`; there is no UI to remove them). Contains the body (skin, face, eyes) and underwear (panties + bra). |
| `defaults` | Map `slot → itemId` of the items worn when the doll is first opened or reset. Slots not listed start empty. Every category with `required: true` MUST have an entry. |
| `focus` | Map `slot → {x,y}` (fractions of canvas width/height). The point where the sparkle effect is centred when an item of that slot is applied (section 7.7). Required for every slot that has items. |
| `items` | The doll's own, complete item list (every doll has its own list and its own art, because bodies differ). Order = carousel order. |

**Item fields**

| Field | Type | Meaning |
|-------|------|---------|
| `id` | string | Unique within the doll file (across `items` and `base`). |
| `slot` | string | Must match a category `id`. (Not present on `base` items.) |
| `name` | string | English, authoring/`aria-label` only. |
| `thumb` | path | Picture shown in the carousel (square image, any format). Separate from `parts` because parts are full-body-canvas layers. Not present on `base` items. |
| `parts` | array (≥1) | Layer images. Each part: `src` (path, SVG or PNG) and `z` (integer layer level). One item may have several parts at different levels (e.g. long hair: back part behind the body, front part above everything). |
| `excludes` | string[] | Slots that must be emptied when this item is equipped (section 5.2). Default `[]`. |
| `removable` | boolean | **Only on `base` items**; MUST be `false`. Not allowed on slot items (removal of slot items is governed by the category's `required`). |

### 4.4 Layer (`z`) levels convention
`z` is an integer. Lower = further back. The engine only sorts by `z`; the ranges below are the convention that the MVP data follows and all new content should follow:

| Range / value | Layer |
|---------------|-------|
| 0–99 | Behind the body (back hair) — MVP uses 10 |
| 100 | Body (skin, face, eyes, hands) |
| 110 | Underwear (base) |
| 120 | Eyeshadow |
| 130 | Lipstick |
| 140 | Nails |
| 200 | Bottoms (pants, skirts, shorts, leggings, tutu) |
| 300 | Tops |
| 400 | Dresses |
| 500 | Shoes (above bottoms and dresses, so boots can sit over trousers) |
| 600 | Necklaces |
| 700 | Earrings |
| 800 | Front hair |

---

## 5. Rules engine (`src/state/equip.ts`, pure functions, no DOM)

### 5.1 State
```ts
type Equipped = Record<SlotId, ItemId | null>;   // one entry per category
```
An entry is `null` when the slot is empty. A doll's render set = all `base` items + the item for each non-null slot.

### 5.2 `equip(state, doll, itemId) → Equipped`
1. Look up the item; unknown id → return state unchanged.
2. Set `state[item.slot] = item.id`.
3. For every `slotId` in `item.excludes`: if that slot's category is not `required`, set `state[slotId] = null`. (If it is required, leave it — data validation forbids excluding a required slot, section 11.)
4. Return the new state (immutable update).

Equipping the already-equipped item is a no-op.

### 5.3 `remove(state, categories, slotId) → Equipped`
If the category is `required` → return state unchanged. Otherwise set `state[slotId] = null`.

### 5.4 Required slot (hair)
`hair` is `required: true`. Its carousel has no "none" entry. Each doll's `defaults.hair` is a plain natural-colour hairstyle. A doll therefore can never be bald. Resetting restores `defaults`.

### 5.5 MVP exclusion rules (in data)
- Every **dress** item: `"excludes": ["top"]`.
- Every **top** item: `"excludes": ["dress"]`.
- Bottoms do **not** exclude anything; a bottom stays on under a dress (the dress is drawn above it by `z`).
- Shoes exclude nothing. Everything else excludes nothing.
Rationale: wearing a dress takes the top off, wearing a top takes the dress off; trousers/skirts can remain underneath a dress.

### 5.6 Conflict normalisation on load
Defined in section 6.3.

---

## 6. Persistence (`src/state/storage.ts`)

### 6.1 Storage key and shape
Single `localStorage` key: `emakeup.v1`.
```json
{
  "schemaVersion": 1,
  "lastDollId": "doll-light",
  "dolls": {
    "doll-light": { "equipped": { "hair": "hair-ponytail", "top": null, "dress": "dress-pink-princess" } }
  }
}
```
- A slot **key present with `null`** = the child explicitly removed it.
- A slot **key absent** = never touched → use the doll's default for that slot (or empty if no default).

### 6.2 When to write
Immediately (synchronously) after every equip, remove, reset, and when entering a doll (updates `lastDollId`). No debouncing.

### 6.3 Loading and sanitising
On entering a doll screen:
1. Read and `JSON.parse` the key inside try/catch. Missing, unparsable, wrong type, or `schemaVersion` ≠ 1 → treat as empty state (do not crash; overwrite on next save).
2. Build the initial `Equipped` for every category: stored value if the key is present; else `defaults[slot] ?? null`.
3. For each slot: if the stored item id does not exist in the doll's `items`, or its `slot` differs from the slot → replace with the default for that slot (or `null`).
4. If a `required` slot ends up `null` → set to its default.
5. Conflict normalisation: iterate categories in `categories.json` order; keep a set of "excluded-by-kept-items" slots; for each non-null slot, if it is already in that set, set it to `null` (or default if `required`); otherwise add its item's `excludes` to the set. Result: no worn item is excluded by another worn item.
6. `localStorage` unavailable or write throws (private mode, quota): the game keeps working in memory for the session; no message is shown.

`lastDollId` is only informational in MVP (the app always starts on the selection screen); it is saved for future use.

### 6.4 Reset
"Reset" replaces the current doll's stored entry with defaults: every slot = `defaults[slot] ?? null`.

---

## 7. UI specification

### 7.1 Global
- Page `min-width: 1024px; min-height: 720px`. If the viewport is smaller, the page shows normal horizontal and vertical scrollbars (`overflow: auto` on `html`/`body`). No other adaptation.
- Pastel background gradient, 180° (top→bottom): `#FFE3F1` → `#E8D9FF`. Static, no animation.
- No visible text anywhere in the child flow. All buttons are icons. Items have `aria-label` from their `name`.
- Child-safety: no `<a>` elements, no `target=_blank`, no `window.open`, no context menu (`contextmenu` event prevented), `user-select: none`, `-webkit-touch-callout: none`, `touch-action: manipulation` (no double-tap zoom), images `draggable=false`. Back/forward browser navigation within hash routes is permitted.
- Minimum touch target of every interactive control: **56 × 56 px**.
- `prefers-reduced-motion: reduce` → disable bounce and sparkle, shorten window transition to 0 ms (instant).
- Colour palette (CSS variables): `--pink: #FF7EB6`, `--pink-light: #FFD1E6`, `--lilac: #B79CFF`, `--green: #3FCB86`, `--white: #FFFFFF`, `--ink: #5A3A6B` (outlines/icons).

### 7.2 Game screen layout (viewport ≥ 1024 × 720)
```
+--------------------------------------------------------------+
| [home]                 header (height 72px)           [reset] |
+--------+------------------------------------------+----------+
| left   |                                          | right    |
| tabs   |               DOLL STAGE                 | tabs     |
| column |            (doll centred)                | column   |
| 96px   |                                          | 96px     |
+--------+------------------------------------------+----------+
```
- **Header:** height 72 px, full width. `home` icon button (64×64) at left (16 px from edge); `reset` hold-button (64×64) at right (16 px from edge).
- **Tab area:** everything below the header; height `H = viewportHeight − 72` (min 648). Left and right **tab columns** are 96 px wide, full tab-area height, over the background (no panel fill).
- **Tab:** 60 × 60 px circle, white fill, 4 px `--pink-light` border, the category icon (36 × 36) centred. A tab's vertical centre is at `tabY × H` from the top of the tab area, horizontally centred in its column. **Active** tab: fill `--pink`, border `--pink`, icon turned white (use a CSS filter or a second icon colour; the icon SVGs use `currentColor`). Tap feedback: scale 0.92 for 100 ms.
- **Doll stage:** the middle region. The doll container has the doll's canvas aspect ratio (600:1200 = 1:2), height `H − 16 px`, centred horizontally, 8 px below the header. At the minimum viewport (1024×720): doll height 632, width 316.
- Tab positions per category are defined in `categories.json` (section 10.1). Minimum vertical spacing between tab centres on the same side is 0.11 (≥ 71 px at the minimum height), so tabs never overlap.

### 7.3 Floating window
- Size: **260 px wide × 440 px tall**, white fill `#FFFFFF` at 96% opacity, 24 px corner radius, 4 px `--pink-light` border, soft shadow (`0 8px 24px rgba(90,58,107,.25)`).
- Position: horizontally adjacent to the tab column on the tab's side: left side → `left: 96px`; right side → `right: 96px`. Vertically: `top = clamp(tabCenterY − 220, 16, H − 440 − 16)` within the tab area. (So the shoes window sits low, the hair window high.)
- Stacked above the doll (z-index above doll, below header).
- **Opening/closing animation:** closed state = translated 340 px toward its own screen edge (left window: `translateX(-340px)`, right window: `translateX(+340px)`) and `opacity: 0`; open state = `translateX(0)`, `opacity: 1`. Transition 300 ms, `cubic-bezier(.2,.8,.2,1)` for opening; 250 ms `ease-in` for closing. Closed windows have `visibility: hidden` after the transition and `pointer-events: none`.
- **Only one window is open at a time.**
  - Tap a closed tab → that tab becomes active; the currently open window (if any) starts closing at the same moment as the new one starts opening (simultaneous, not sequential).
  - Tap the active tab again → its window closes; no tab is active.
  - Tap on the doll stage background or the doll → the open window closes.
  - Rapid taps: the state machine always converges on the last tapped tab; animations interrupt gracefully (CSS transitions reverse from the current position).
- Windows may be created once per category and reused (DOM stays mounted; only classes change) to keep interactions instant.

### 7.4 Window contents (top to bottom, all centred)
```
+------------------------+
|        [cat icon]      |  32px icon, decorative
|                        |
|  <     +--------+    > |  arrows 56x56; preview 160x160
|        | thumb  |      |
|        +--------+      |
|        o o ● o o       |  position dots (max 12 shown; see below)
|                        |
|         ( V )          |  72x72 green circle button
+------------------------+
```
- **Carousel entries** for a category = `[NONE?] + items of that slot in file order`. The NONE entry exists only if the category is **not** `required`. NONE is rendered as a white circle with a pink dashed border and a "forbidden/empty" glyph (no text).
- **Initial index** whenever a window opens = the index of the currently equipped item in this list (NONE entry if the slot is empty).
- **Arrows:** left/right arrows move one entry; the list **wraps around** (after the last comes the first). Content swaps with a 150 ms horizontal slide+fade. Arrow tap feedback as for tabs.
- Swipe left/right on the preview also moves (nice-to-have; arrows are the required mechanism).
- **Dots:** one dot per entry; the current is filled `--pink`, others `--pink-light`. If the list has more than 12 entries (including the NONE entry), the dots row is hidden. (The MVP maximum is 7 entries.)
- **V button:** green circle (`--green`) with a white check mark.
  - If the shown entry is **already equipped** (or is NONE and the slot is already empty): the V is rendered in a "done" state — filled with a darker green plus a thin white ring, and tapping it does nothing.
  - Otherwise tapping applies it: `equip(...)` for an item, `remove(...)` for NONE. The doll updates immediately, state is saved (section 6.2), the effects of section 7.7 play. The window **stays open** (the child may keep browsing).
  - After applying, the V button switches to the "done" state.
- Browsing with arrows **never** changes the doll. Only the V does. (Per owner: the item appears on the doll only after V.)
- When the window is closed and reopened, the carousel returns to the equipped entry (initial index rule).

### 7.5 Selection screen (`#/`)
- Centred horizontally and vertically: one card per doll, in manifest order, side by side, gap 48 px.
- Card: 320 × 440 px, white, 32 px radius, 6 px `--pink-light` border, the doll's `portrait` image inside (contain-fit with 16 px padding). Hover/tap: scale 1.04 / 0.97.
- Tap card → navigate to `#/play/<dollId>` and save `lastDollId`.
- No title, no text.

### 7.6 Header buttons (game screen)
- **Home:** house icon, 64×64 white circle. Tap → `#/` (selection screen). Closes any window first. Saves nothing extra (state already saved).
- **Reset (press-and-hold):** circular-arrow icon, 64×64 white circle. A single tap does nothing but shows a hint: the icon wiggles for 300 ms. Pressing and **holding for 2000 ms** (pointerdown → pointerup/leave/cancel aborts) fills a pink ring around the button clockwise during the hold; on completion: reset the doll (section 6.4), close any window, play the bounce effect. Releasing early cancels and empties the ring.

### 7.7 Feedback effects (`ui/effects.ts`)
Played after a successful apply (V tapped on a non-equipped entry), including NONE (bounce only for NONE; no sparkle):
- **Sparkle:** 8 small star shapes (CSS-animated absolutely positioned elements, colours `#FFE066`, `#FF7EB6`, `#B79CFF`) burst outward from the slot's `focus` point on the doll container, travel 40–80 px, fade out over 600 ms. Elements are removed from the DOM when done.
- **Bounce:** the doll container scales `scaleY` 1 → 0.97 → 1.03 → 1 and translates up 6 px at the peak over 400 ms.
- Effects never block input.

### 7.8 Loading
On entering a doll: preload (via `Image.decode()` / `new Image()`) the doll's `portrait`, all `base` parts, default-look parts, all thumbs of all items, and then — after first paint, in background — all remaining item parts. The doll stage shows a soft pulsing silhouette placeholder (CSS shape, no text) until the base + stored-look parts are loaded. Interactions that need an image not yet loaded are not blocked; the `<img>` simply appears when ready.

### 7.9 Error screen (adult-facing only)
If `manifest.json`/`categories.json`/a doll file fails to fetch or fails validation (section 11), show a plain centred message in English ("Could not load game data. Check the data files." plus the first error line from the validator) and a reload button. This is the only place visible text exists. A **single bad item** in a doll file (validation error scoped to that item) is skipped and logged with `console.error`, the rest of the game continues.

---

## 8. Rendering (`ui/dollView.ts`)

### 8.1 DOM
```html
<div class="doll" style="aspect-ratio: 600 / 1200">
  <img class="layer" src="…" style="z-index: 10"  data-item="hair-long-straight">
  <img class="layer" src="…" style="z-index: 100" data-item="body">
  …
</div>
```
`.doll { position: relative }`, `.layer { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none }`. The container itself receives pointer events (tap on doll closes the window).

### 8.2 Layer order
Render set = `base` items + equipped items. Collect all their parts, sort ascending by `z`; ties broken by: (a) base before slot items, (b) category order, (c) part order in the file. Apply the resulting rank as CSS `z-index` (the sorted index), not the raw `z`.

### 8.3 Updates
On state change, diff the layer set: add `<img>` for new parts, remove `<img>` for parts no longer worn, re-apply `z-index` ranks. Do not recreate unchanged images (avoids flicker).

---

## 9. Art specification and generator

### 9.1 Engine rules (apply to any art, SVG or PNG)
- Every part image is a full-canvas transparent layer, `canvas.width × canvas.height` aspect ratio (600×1200). PNG parts should be exactly 1200×2400 px (2×) for crispness; SVG parts use `viewBox="0 0 600 1200"`.
- Thumbs: square, SVG or PNG; PNG thumbs ≥ 320×320 px.
- Portraits: 2:3 portrait aspect; PNG ≥ 640×960.
- The engine treats `.svg` and `.png` identically (plain `<img src>`).

### 9.2 Visual style (starter SVG set)
Cute chibi-cartoon: large head (~22% of total height), small hands/feet, simple facial features (large round eyes with highlights, small nose dot, small smile). Flat colour fills with at most one lighter highlight shape per object; **outline** on every shape: stroke 5 (in 600-wide user units), colour = a darker shade of the fill, `stroke-linejoin: round`, `stroke-linecap: round`. Pastel/saturated candy palette. No gradients except simple two-stop highlights. No text. Items must look clearly distinct from each other at 160 px.

### 9.3 Body anchor geometry (in the 600×1200 canvas; indicative, the generator's `bodies.ts` is authoritative and both bodies MUST keep all clothing aligned to it)
| Anchor | Doll 1 (`doll-light`) | Doll 2 (`doll-tan`) |
|--------|----------------------|---------------------|
| Head centre | (300, 250) | (300, 285) |
| Head radii (rx, ry) | (120, 130) | (125, 130) |
| Shoulder line y / half-width | 440 / 85 | 455 / 100 |
| Waist y / half-width | 600 / 60 | 610 / 85 |
| Hip y / half-width | 720 / 85 | 730 / 115 |
| Knee y | 900 | 890 |
| Feet bottom y | 1160 | 1130 |
Doll 1 is slimmer and taller; doll 2 has softer, fuller proportions and is slightly shorter. Both are barefoot in underwear when no items are worn.

### 9.4 Doll appearance
| | Doll 1 `doll-light` | Doll 2 `doll-tan` |
|-|---------------------|-------------------|
| Skin | light, `#FFE0CC` | warm tan (Latina), `#C98B5E` |
| Eyes | blue, `#5AA9F0` | brown, `#6B3E26` |
| Natural hair colour | golden blonde `#F3C969` | dark brown `#4A2C1E` |
| Underwear | white panties and bra with small pink bows | same design in lilac |

### 9.5 Generator (`tools/generate-art`)
- Inputs: `bodies.ts` (anchors above), `catalog.ts` (the item list of section 10 with colours and style parameters), template functions per category that draw SVG given a body anchor set and a colour.
- Outputs: all files under `public/assets/dolls/<id>/` (body, underwear, portrait, item parts, thumbs) and `public/assets/icons/` (10 category icons + home, reset, check, arrows, forbidden/NONE glyph), plus the two doll JSON files under `public/data/dolls/` (so IDs/paths always agree). Deterministic: running it twice yields byte-identical files.
- Category and UI icons use `fill="currentColor"` / `stroke="currentColor"` so CSS can recolour them.
- Because it writes the doll JSON, after the owner edits JSON by hand the generator must **not** be re-run without checking (documented in `README` section). Regenerating is optional.
- The owner may replace any generated SVG with a PNG: change the `src` extension in the JSON, drop the file in. No code change.

### 9.6 Adding content later (documented in README)
1. Draw the layer(s) at 600×1200 (or 1200×2400 PNG) aligned to that doll's body; draw a square thumb.
2. Put files under `public/assets/dolls/<id>/`.
3. Add an entry to the doll's `items` array (id, slot, name, thumb, parts, excludes).
4. Run `npm run validate-data`; reload the browser.
New doll: add `data/dolls/<id>.json` and a manifest entry.

---

## 10. Content catalog (MVP)

### 10.1 Categories and tabs
Tab area height `H` fractions. Left column (top→bottom) and right column (top→bottom):

| id | name | side | tabY | required |
|----|------|------|------|----------|
| `hair` | Hair | left | 0.08 | true |
| `eyeshadow` | Eyeshadow | left | 0.19 | false |
| `top` | Tops | left | 0.38 | false |
| `bottom` | Bottoms | left | 0.58 | false |
| `shoes` | Shoes | left | 0.86 | false |
| `earrings` | Earrings | right | 0.08 | false |
| `lipstick` | Lipstick | right | 0.19 | false |
| `necklace` | Necklaces | right | 0.30 | false |
| `dress` | Dresses | right | 0.50 | false |
| `nails` | Nails | right | 0.72 | false |

Category array order in `categories.json` (used for ties and conflicts): hair, eyeshadow, lipstick, nails, bottom, top, dress, shoes, necklace, earrings.

### 10.2 Items (each doll gets all of these, with its own art; item ids are identical across dolls)

**z per slot:** hair back 10 / hair front 800; eyeshadow 120; lipstick 130; nails 140; bottom 200; top 300; dress 400; shoes 500; necklace 600; earrings 700.
**excludes:** dress items → `["top"]`; top items → `["dress"]`; all others → `[]`.

| Slot (count) | Items (id suffix → description) |
|--------------|---------------------------------|
| hair (6) | `hair-long-straight` (default, natural colour) · `hair-ponytail` (natural) · `hair-pigtails` (natural) · `hair-bob` (natural) · `hair-two-buns` (pink `#FF8FC7`) · `hair-curly` (lilac `#B79CFF`) |
| eyeshadow (6) | `eyeshadow-pink` `#FF9CCB` · `eyeshadow-lilac` `#C3A6FF` · `eyeshadow-blue` `#7EC8FF` · `eyeshadow-mint` `#9BE8C8` · `eyeshadow-gold` `#FFD36B` · `eyeshadow-coral` `#FF9A8A` |
| lipstick (6) | `lipstick-red` `#E63950` · `lipstick-pink` `#FF6FA5` · `lipstick-coral` `#FF7F6B` · `lipstick-berry` `#A8326E` · `lipstick-nude` `#D98C86` · `lipstick-magenta` `#D6249F` |
| nails (6) | `nails-red` `#E63950` · `nails-pink` `#FF8FC7` · `nails-blue` `#5AA9F0` · `nails-silver-glitter` (silver with sparkle dots) · `nails-purple` `#9B6BE8` · `nails-yellow` `#FFD93B` |
| bottom (5) | `bottom-blue-jeans` · `bottom-pink-skirt` · `bottom-denim-shorts` · `bottom-purple-leggings` · `bottom-tutu` (pale pink, tulle layers) |
| top (5) | `top-white-tee` · `top-pink-heart-tee` · `top-striped` (blue/white) · `top-yellow-hoodie` · `top-lilac-cardigan` |
| dress (5) | `dress-pink-princess` (long, flared) · `dress-yellow-sundress` (knee length) · `dress-blue-party` (sparkly, knee) · `dress-red-polka` (red with white dots) · `dress-rainbow` (striped) |
| shoes (5) | `shoes-white-sneakers` · `shoes-pink-ballet` · `shoes-red-mary-janes` · `shoes-brown-boots` (ankle-height, sit over trousers) · `shoes-silver-sandals` |
| necklace (5) | `necklace-pearls` · `necklace-gold-heart` · `necklace-star` · `necklace-rainbow-beads` · `necklace-flower` |
| earrings (5) | `earrings-pearl-studs` · `earrings-gold-hoops` · `earrings-pink-hearts` · `earrings-yellow-stars` · `earrings-flowers` |

Total per doll: hair 6 + eyeshadow 6 + lipstick 6 + nails 6 + bottom 5 + top 5 + dress 5 + shoes 5 + necklace 5 + earrings 5 = **54 items per doll** (108 in total for two dolls).

### 10.3 Default look (`defaults`, both dolls)
`{ "hair": "hair-long-straight" }` — everything else empty: the doll starts in underwear with her natural long hair.

### 10.4 Focus points (`focus`, as fractions of canvas, same for both dolls)
hair (0.50, 0.14) · eyeshadow (0.50, 0.19) · lipstick (0.50, 0.24) · earrings (0.50, 0.21) · necklace (0.50, 0.33) · top (0.50, 0.42) · dress (0.50, 0.50) · bottom (0.50, 0.58) · nails (0.50, 0.55) · shoes (0.50, 0.94).

### 10.5 Icons (tab icons)
`hair` — hair brush or bow; `eyeshadow` — eye with lashes; `lipstick` — lipstick tube; `nails` — nail-polish bottle; `bottom` — skirt; `top` — t-shirt; `dress` — dress; `shoes` — shoe; `necklace` — pearl necklace; `earrings` — a single hoop earring.

---

## 11. Validation and error handling

### 11.1 Validator (`src/data/validate.ts`, used at runtime and by `npm run validate-data`)
Checks (each failure has a precise message with file path and field):
1. `schemaVersion === 1` in every file.
2. IDs match the id pattern; ids unique (categories; items+base per doll); manifest doll ids equal the doll file `id`.
3. Every item `slot` exists in `categories.json`.
4. Every `excludes` entry is an existing category id, is not the item's own slot, and is **not** a `required` category.
5. Every required category has a `defaults` entry in each doll, and that default item exists and has the right `slot`.
6. Every `defaults` entry references an existing item of the matching slot.
7. Every non-base item has `thumb` and ≥1 `parts`; each part has a string `src` and an integer `z`.
8. Every `base` item has `removable === false`; slot items do not contain `removable`.
9. `focus` has an entry for every slot that has ≥1 item.
10. `categories[].side` ∈ {left,right}; `tabY` ∈ [0,1]; on each side, tab centres are ≥ 0.11 apart.
11. CLI only (`validate-data`): every referenced file path exists under `public/`.

### 11.2 Runtime behaviour
- Failures in checks 1–2, 5 or a missing manifest/categories/doll file → error screen (section 7.9).
- Failures scoped to one item (checks 3, 4, 6–8 for that item) → the item is dropped, `console.error` logs it; if it breaks a default, that slot falls back to empty (and if required, the doll is unloadable → error screen).
- A missing **image** file at runtime: the `<img>` fires `error`; the layer is removed silently; the app continues.

---

## 12. Testing

### 12.1 Unit (Vitest)
- `equip`: equip into empty slot; replace in same slot; dress removes top; top removes dress; bottom survives dress; equip already-worn item no-op; unknown item no-op; `excludes` on required slot ignored.
- `remove`: optional slot cleared; required slot unchanged.
- `storage`: missing key; corrupt JSON; wrong `schemaVersion`; stale item id → default; key absent → default vs key `null` → empty; conflict normalisation (dress+top both stored → later-in-category-order dropped); write failure does not throw.
- `validate`: one test per check in 11.1; the shipped MVP data passes with zero errors.
- Layer ordering: sorted order matches section 8.2 for a sample look (hair back < body < underwear < bottom < top < dress < shoes < necklace < earrings < hair front).

### 12.2 End-to-end smoke (Playwright, Chromium, viewport 1280×800)
1. Open `/` → two doll cards visible; tap first → doll screen.
2. All 10 tabs visible; 5 on each side.
3. Tap `hair` tab → window opens; tap right arrow; tap V → doll's hair layer `src` changes; reload page, enter doll → same hair.
4. Tap `dress` tab → apply a dress; then tap `top` tab → apply a top → dress layer gone; top layer present.
5. Tap `lipstick` tab, apply, then in the same window navigate to the NONE entry and tap V → lipstick layer removed. Hair window has no NONE entry.
6. Open window A, tap tab B → exactly one window has the `open` class.
7. Hold reset 2.1 s → doll returns to default look.
8. Home button → selection screen; viewport 800×600 → page has scrollbars (document scroll size > viewport).
9. No requests to origins other than the app's own (assert on `page.on('request')`).

### 12.3 Manual checklist (owner, on a real tablet)
Open from tablet browser; every tap target comfortably tappable; window motion smooth; no accidental text selection / zoom / long-press menus; nothing navigates away.

---

## 13. Acceptance criteria (definition of done)
- AC1. `npm run build` produces a static `dist/` that works when served from any static host (including a sub-path, so Vite `base: './'`).
- AC2. Two dolls selectable; each has 10 tabs and 54 items; each item visibly changes the doll when applied and is visibly distinct.
- AC3. All behaviours in sections 5, 6 and 7 hold, covered by the tests in section 12 (unit tests pass, e2e passes).
- AC4. Editing a JSON file or replacing an SVG with a PNG under `dist/` (no rebuild) and reloading changes the game accordingly.
- AC5. Zero third-party network requests; zero console errors in a normal session.
- AC6. `npm run validate-data` passes on shipped data and fails with a clear message when an item references a missing slot, a missing file, or duplicates an id.
- AC7. README documents: running, building, deploying, adding items, adding a doll, the z-level convention, and the "do not re-run the generator after hand-editing JSON" warning.

---

## 14. Possible later versions (informational, not in scope)
Sound with a mute toggle; responsive layout for phones; more dolls and categories; accessories such as hats or bags; background scenes; saving/exporting a look as an image; installable PWA; per-item colour variants through a tint parameter.
