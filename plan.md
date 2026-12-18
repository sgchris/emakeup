# eMakeup Dress-Up Doll Game — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the ad-free, text-free, client-side dress-up doll web game described in `spec.md` (2 dolls, 10 categories, 54 items per doll, generated SVG art, `localStorage` persistence).

**Architecture:** Plain TypeScript + DOM, bundled by Vite into a static `dist/`. Game content (JSON + images) lives in `public/` and is fetched at runtime, never bundled. All rules (equip, persistence, layer order, carousel, routing, validation) are pure modules under `src/state/` and `src/data/` with Vitest unit tests; UI modules under `src/ui/` are thin and verified with Playwright. Starter art is produced by a deterministic Node generator (`tools/generate-art`) whose output is committed.

**Tech Stack:** TypeScript (strict), Vite, Vitest, Playwright (Chromium), tsx (runs TS tools in Node), Node ≥ 20.

**Spec:** `spec.md` (repo root). Read it alongside this plan; section numbers below (e.g. "§6.3") refer to it. Where the plan and spec disagree, the plan's decisions win only where the spec is silent; otherwise the spec wins.

## Global Constraints

- TypeScript `strict: true`; no UI framework; no runtime dependencies (devDependencies only).
- No network requests to any origin but the app's own; no `<a>` elements, no `target=_blank`, no `window.open`.
- No visible text anywhere except the error screen (§7.9). Every interactive control has an `aria-label`.
- Every interactive control ≥ 56 × 56 px.
- All JSON paths are relative to `public/`; every JSON file has `"schemaVersion": 1`.
- ID pattern: `^[a-z0-9]+(-[a-z0-9]+)*$`.
- `localStorage` key: `emakeup.v1`.
- Doll canvas: 600 × 1200; SVG parts use `viewBox="0 0 600 1200"`.
- Palette CSS variables: `--pink: #FF7EB6`, `--pink-light: #FFD1E6`, `--lilac: #B79CFF`, `--green: #3FCB86`, `--white: #FFFFFF`, `--ink: #5A3A6B`. Background: `linear-gradient(180deg, #FFE3F1, #E8D9FF)`.
- Vite `base: './'`. Hash routes only: `#/` and `#/play/<dollId>`.
- Generator output must be byte-identical across runs (no `Date`, no `Math.random`, numbers formatted by one helper).
- Platform note: the owner is on Windows. All npm scripts must work under both `cmd`/PowerShell and bash (no `rm -rf`, no env-var prefixes in scripts).

## Review Focus

These are inputs the spec implies but its test list does not exercise; each has a test in the owning task.

1. **Owner edits a JSON file in `dist/` and reloads, but the browser serves the cached copy** (AC4). Expected: the edit shows. → Task 9 test `fetchJsonReader requests with cache: 'no-cache'`.
2. **Floating-point tab spacing**: right column has `0.19 → 0.30` (difference `0.10999…`). Expected: shipped categories pass check 10. → Task 2 test `tab spacing of exactly 0.11 passes despite float error`.
3. **`localStorage` getter itself throws** (Safari private mode / disabled storage throws `SecurityError` on `window.localStorage`). Expected: game works, choices persist across screens within the session. → Task 4 tests `getBrowserStorage returns working memory storage when localStorage access throws` and `quota error on write keeps value in memory`.
4. **Unknown doll in the URL** (`#/play/nope`, e.g. after the owner renames a doll). Expected: selection screen, not a blank page. → Task 5 router test + Task 10 e2e `unknown doll id redirects to selection`.
5. **Zero console errors in a normal session** (AC5): browsers request `/favicon.ico` and log a 404 error. Expected: no errors. → Task 10 adds `<link rel="icon" href="data:,">`; Task 14 e2e `normal session logs no console errors`. Also: **reset released early** must not reset → Task 12 e2e `releasing reset before 2 s keeps the look`.

---

## File Structure

```
emakeup/
  spec.md, plan.md, README.md
  package.json, package-lock.json, tsconfig.json, vite.config.ts, playwright.config.ts, .gitignore
  index.html                     // #app root, favicon data URL, styles + main.ts
  src/
    main.ts                      // bootstrap: load data, global child-safety listeners, router → screens
    types.ts                     // JSON schema types + Equipped, GameData
    router.ts                    // parseRoute (pure)
    data/validate.ts             // validators, Issue type, formatIssue (pure)
    data/loader.ts               // collectGameData(readJson), fetchJsonReader(baseUrl)
    state/equip.ts               // equip, remove, defaultEquipped, normalizeEquipped (pure)
    state/storage.ts             // safe storage wrapper, read/write save file
    state/layers.ts              // computeLayerStack (pure, §8.2)
    state/carousel.ts            // carousel entries/index logic (pure, §7.4)
    ui/preload.ts                // preloadImages
    ui/selectScreen.ts
    ui/gameScreen.ts
    ui/dollView.ts
    ui/windowPanel.ts
    ui/holdButton.ts
    ui/effects.ts
    ui/errorScreen.ts
    styles.css
  public/
    data/manifest.json, data/categories.json        // hand-written (Task 6)
    data/dolls/doll-light.json, doll-tan.json        // generated
    assets/icons/*.svg                               // generated
    assets/dolls/<dollId>/*.svg, thumbs/*.svg        // generated
  tools/
    validate-data.ts             // CLI; exports runValidateData(publicDir)
    generate-art/index.ts        // CLI; exports generateArt(outRoot)
    generate-art/svg.ts          // num(), darken(), svgDoc(), smoothClosedPath(), star(), heart(), flower()
    generate-art/bodies.ts       // Body type + two bodies
    generate-art/catalog.ts      // CatalogItem list, SLOT_Z, ITEM_COLORS
    generate-art/draw/body.ts    // body, underwear
    generate-art/draw/hair.ts
    generate-art/draw/makeup.ts  // eyeshadow, lipstick, nails
    generate-art/draw/clothes.ts // bottom, top, dress (+ shared outline helpers)
    generate-art/draw/shoes.ts
    generate-art/draw/jewelry.ts // necklace, earrings
    generate-art/draw/icons.ts
    generate-art/compose.ts      // thumbs, portrait, doll JSON
  tests/
    fixtures.ts                  // shared test data builders
    equip.test.ts, storage.test.ts, validate.test.ts, layers.test.ts,
    carousel.test.ts, router.test.ts, loader.test.ts,
    validateCli.test.ts, generator.test.ts
    e2e/smoke.spec.ts
```

Two pure modules beyond spec §3 (`state/layers.ts`, `state/carousel.ts`) plus `router.ts`, `ui/preload.ts`, `ui/errorScreen.ts` exist so that logic is unit-testable in Node without a DOM.

---

## Shared Types (Task 2 creates them; every later task uses these exact names)

```ts
// src/types.ts
export type SlotId = string;
export type ItemId = string;
export interface Part { src: string; z: number }
export interface Category { id: SlotId; name: string; icon: string; side: 'left' | 'right'; tabY: number; required: boolean }
export interface BaseItem { id: ItemId; name: string; removable: false; parts: Part[] }
export interface Item { id: ItemId; slot: SlotId; name: string; thumb: string; parts: Part[]; excludes: SlotId[] }
export interface FocusPoint { x: number; y: number }
export interface Doll {
  schemaVersion: 1; id: string; name: string; portrait: string;
  canvas: { width: number; height: number };
  base: BaseItem[]; defaults: Record<SlotId, ItemId>; focus: Record<SlotId, FocusPoint>; items: Item[];
}
export interface ManifestDoll { id: string; file: string }
export interface Manifest { schemaVersion: 1; categories: string; dolls: ManifestDoll[] }
export type Equipped = Record<SlotId, ItemId | null>;
export interface GameData { categories: Category[]; dolls: Doll[] }   // dolls in manifest order
```

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `index.html` (stub), `src/main.ts` (stub), `tests/sanity.test.ts`

**Interfaces:** Produces npm scripts used by every later task.

- [ ] **Step 1: Initialise git and npm**

```bash
git init
npm init -y
npm i -D typescript vite vitest @playwright/test tsx @types/node
```
Use whatever versions npm resolves today; the committed `package-lock.json` pins them.

- [ ] **Step 2: Write `package.json` fields**

`"type": "module"`, `"private": true`, `"engines": { "node": ">=20" }`, and scripts exactly:

```json
{
  "dev": "vite",
  "build": "tsc --noEmit && vite build",
  "preview": "vite preview",
  "test": "vitest run",
  "test:e2e": "playwright test",
  "validate-data": "tsx tools/validate-data.ts",
  "generate-art": "tsx tools/generate-art/index.ts"
}
```

- [ ] **Step 3: Write config files**

- `tsconfig.json`: `target ES2022`, `module ESNext`, `moduleResolution bundler`, `lib ["ES2022","DOM","DOM.Iterable"]`, `types ["node"]`, `strict true`, `noUncheckedIndexedAccess true`, `noEmit true`, `skipLibCheck true`, `allowImportingTsExtensions false`, `include ["src","tools","tests","vite.config.ts","playwright.config.ts"]`.
- `vite.config.ts`: `defineConfig` from `vitest/config` with `base: './'`, `test: { include: ['tests/**/*.test.ts'], environment: 'node' }`.
- `.gitignore`: `node_modules/`, `dist/`, `test-results/`, `playwright-report/`, `.vite/`.
- `index.html` stub: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>eMakeup</title></head><body><div id="app"></div><script type="module" src="./src/main.ts"></script></body></html>` (Task 10 completes it).
- `src/main.ts`: `export {};`

- [ ] **Step 4: Sanity test**

`tests/sanity.test.ts`: `it('runs', () => expect(1 + 1).toBe(2))`.
Run: `npm test` → 1 passed. Run: `npm run build` → creates `dist/index.html`, exit 0.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: scaffold Vite + TypeScript + Vitest project"
```

---

### Task 2: Types and data validator (§4, §11.1 checks 1–10)

**Files:**
- Create: `src/types.ts` (content in "Shared Types" above), `src/data/validate.ts`, `tests/fixtures.ts`
- Test: `tests/validate.test.ts`

**Interfaces:**
- Produces (in `src/data/validate.ts`):

```ts
export const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export type Severity = 'fatal' | 'recoverable';
export interface Issue { file: string; path: string; message: string; severity: Severity }
export function formatIssue(i: Issue): string;                 // `${file} ${path}: ${message}`
export function validateManifest(raw: unknown, file: string): { value: Manifest | null; issues: Issue[] };
export function validateCategories(raw: unknown, file: string): { value: Category[] | null; issues: Issue[] };
export function validateDoll(raw: unknown, file: string, expectedId: string, categories: Category[]):
  { value: Doll | null; issues: Issue[] };
```

- Produces (in `tests/fixtures.ts`): `rawCategories(): any` (6 categories: `hair` required left 0.08, `lipstick` right 0.19, `bottom` left 0.58, `top` left 0.38, `dress` right 0.50, `shoes` left 0.86 — in that array order), `rawDoll(): any` (id `doll-a`, canvas 600×1200, base `body` z100 + `underwear` z110, defaults `{hair:'hair-a'}`, focus for every slot, items in this order: `hair-a`, `hair-b` (slot hair, parts back z10 + front z800), `lipstick-a` z130, `bottom-a` z200, `top-a` z300 excludes `["dress"]`, `dress-a` z400 excludes `["top"]`, `shoes-a` z500), `categories(): Category[]` and `doll(): Doll` (the validated versions). All paths `assets/x/<id>.svg`.

**Rules the validator applies** (value `null` ⇔ at least one fatal issue for that file):

| Check | What | Severity / effect |
|---|---|---|
| 1 | `schemaVersion === 1` (each file) | fatal |
| 2 | ids match `ID_PATTERN`; category ids unique; ids unique across doll `items`+`base`; doll `id === expectedId` | fatal |
| 3 | item `slot` is a category id | recoverable: item dropped |
| 4 | each `excludes` entry is a category id, ≠ own slot, not a `required` category | recoverable: item dropped |
| 5 | every required category has a `defaults` entry naming a (surviving) item of that slot | fatal |
| 6 | every `defaults` entry names a surviving item with matching slot | recoverable: default entry removed (if the slot is required, check 5 then fires as fatal) |
| 7 | slot items: string `thumb`, `parts` array length ≥ 1, each part `src` string and `Number.isInteger(z)` | recoverable: item dropped |
| 8 | base items: `removable === false` and valid `parts` (as 7) | fatal; slot item containing a `removable` key | recoverable: item dropped |
| 9 | `focus` entry `{x,y}` numbers in [0,1] for every slot with ≥ 1 surviving item | recoverable: missing/invalid entry replaced with `{x:0.5,y:0.5}` |
| 10 | `side ∈ {left,right}`; `tabY ∈ [0,1]`; per side, sorted tab centres differ by `≥ 0.11 - 1e-9` | fatal |
| — | structural: root not an object, `name`/`icon`/`portrait` not strings, `canvas.width/height` not positive integers, `items`/`base`/`categories`/`dolls` not arrays, `defaults`/`focus` not objects, `excludes` not a string array, manifest `categories`/`dolls[].file` not strings | fatal (except inside one item → recoverable, item dropped) |

Defaults: category `required` absent → `false`; item `excludes` absent → `[]`. Paths in `Issue.path` use JS-like notation: `items[3].slot`, `categories[0].tabY`, `defaults.hair`. Messages are lowercase English, e.g. `unknown category "hat"`, `duplicate id "hair-a"`, `expected 1, got 2`.

Order of work inside `validateDoll`: structural + checks 1, 2, 8(base) → per-item checks 3, 4, 7, 8(item) (drop failing items) → check 6 on survivors → check 5 → check 9.

- [ ] **Step 1: Write failing tests in `tests/validate.test.ts`**

One `it` per row, each mutating a fresh fixture and asserting on `issues`/`value`:

```ts
it('accepts valid fixtures with zero issues')                     // all three validators, issues == []
it('check 1: schemaVersion 2 is fatal')                           // doll value null, issue.path 'schemaVersion'
it('check 2: bad id pattern is fatal')                            // items[0].id = 'Hair_A'
it('check 2: duplicate id across items and base is fatal')        // items[0].id = 'body'; message contains 'duplicate id "body"'
it('check 2: doll id must equal manifest id')                     // expectedId 'doll-b'
it('check 2: duplicate category id is fatal')
it('check 3: unknown slot drops only that item')                  // value.items has 6, severity recoverable
it('check 4: excluding a required slot drops the item')
it('check 4: excluding own slot drops the item')
it('check 5: missing required default is fatal')
it('check 5: required default pointing at a dropped item is fatal')
it('check 6: optional default to missing item removes the default') // value.defaults has no 'top'
it('check 7: item with zero parts is dropped')
it('check 7: non-integer z drops the item')                       // z: 1.5
it('check 8: base removable true is fatal')
it('check 8: slot item with removable key is dropped')
it('check 9: missing focus is recoverable and filled with 0.5,0.5')
it('check 10: side "top" is fatal')
it('check 10: tabY 1.2 is fatal')
it('check 10: tabs 0.05 apart on one side are fatal')
it('tab spacing of exactly 0.11 passes despite float error')      // right side tabY 0.19 and 0.30 → no issues
it('formatIssue renders file, path and message')                  // 'data/x.json items[0].slot: unknown category "hat"'
it('manifest: dolls must be an array of {id,file}')
```

- [ ] **Step 2:** Run `npx vitest run tests/validate.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement `src/types.ts` and `src/data/validate.ts` per the table. Validators never throw on any `unknown` input (use small type-guard helpers `isObject`, `isString`, `isInt`).
- [ ] **Step 4:** Run `npx vitest run tests/validate.test.ts` → all pass.
- [ ] **Step 5: Commit** — `git add src tests && git commit -m "feat: data types and validator"`

---

### Task 3: Rules engine (§5, §6.3 steps 2–5, §6.4)

**Files:**
- Create: `src/state/equip.ts`
- Test: `tests/equip.test.ts`

**Interfaces:**
- Consumes: `Equipped`, `Doll`, `Category`, `ItemId`, `SlotId` from `src/types.ts`; fixtures `doll()`, `categories()`.
- Produces:

```ts
export function equip(state: Equipped, doll: Doll, categories: Category[], itemId: ItemId): Equipped;
export function remove(state: Equipped, categories: Category[], slotId: SlotId): Equipped;
export function defaultEquipped(doll: Doll, categories: Category[]): Equipped;   // every category key; defaults[slot] ?? null
export function normalizeEquipped(stored: Record<string, unknown> | undefined, doll: Doll, categories: Category[]): Equipped;
```

All return new objects (never mutate input); when nothing changes they return the same reference as `state` (so callers can test `next === state` to mean "no-op"). `equip` follows §5.2 exactly (excludes on a required slot ignored). `normalizeEquipped` follows §6.3 steps 2–5: key present → use value only if it is a string naming an item of that slot, else default; key present with `null` → `null` (unless required → default); key absent → default; then the conflict pass in category order (a slot excluded by an earlier kept item becomes `null`, or its default if required). Keys in `stored` that are not category ids are ignored.

- [ ] **Step 1: Write failing tests** (`tests/equip.test.ts`):

```ts
it('equip into empty slot')                 // top-a → state.top === 'top-a'
it('equip replaces item in same slot')      // hair-a → hair-b
it('dress removes top')                     // top-a then dress-a → top null, dress 'dress-a'
it('top removes dress')
it('bottom survives dress')                 // bottom-a, dress-a → bottom 'bottom-a'
it('equipping worn item returns same reference')
it('unknown item returns same reference')
it('excludes on a required slot is ignored') // add item {id:'weird',slot:'top',excludes:['hair']} directly to doll → hair unchanged
it('remove clears optional slot')
it('remove on required slot returns same reference')
it('defaultEquipped has every category key')  // {hair:'hair-a', lipstick:null, bottom:null, top:null, dress:null, shoes:null}
it('normalize: undefined stored → defaults')
it('normalize: key absent → default, key null → empty')   // stored {lipstick:null} on a doll with defaults.lipstick='lipstick-a' → lipstick null; hair from default
it('normalize: stale item id → default')                  // hair:'hair-zzz' → 'hair-a'
it('normalize: item of wrong slot → default/null')        // top:'dress-a' → null
it('normalize: required slot stored null → default')
it('normalize: dress and top both stored → later in category order dropped') // fixture order has top before dress → dress null
it('normalize: non-string value treated as stale')        // hair: 42 → 'hair-a'
```

- [ ] **Step 2:** `npx vitest run tests/equip.test.ts` → FAIL.
- [ ] **Step 3:** Implement the four functions in `src/state/equip.ts`.
- [ ] **Step 4:** `npx vitest run tests/equip.test.ts` → PASS.
- [ ] **Step 5: Commit** — `git commit -am "feat: equip/remove/normalize rules"` (add the new files first).

---

### Task 4: Persistence (§6)

**Files:**
- Create: `src/state/storage.ts`
- Test: `tests/storage.test.ts`

**Interfaces:**
- Consumes: `normalizeEquipped`, `defaultEquipped` (Task 3).
- Produces:

```ts
export const STORAGE_KEY = 'emakeup.v1';
export interface StorageLike { getItem(key: string): string | null; setItem(key: string, value: string): void }
export interface SaveFile { schemaVersion: 1; lastDollId: string | null; dolls: Record<string, { equipped: Record<string, string | null> }> }
export function createSafeStorage(backing: StorageLike | null): StorageLike;
export function getBrowserStorage(): StorageLike;      // createSafeStorage(window.localStorage) or createSafeStorage(null) if the getter throws / window undefined
export function readSave(storage: StorageLike): SaveFile;
export function loadEquipped(storage: StorageLike, doll: Doll, categories: Category[]): Equipped;
export function saveEquipped(storage: StorageLike, dollId: string, equipped: Equipped): void;
export function saveLastDoll(storage: StorageLike, dollId: string): void;
export function resetEquipped(storage: StorageLike, doll: Doll, categories: Category[]): Equipped;
```

Behaviour decisions:
- `createSafeStorage` keeps an in-memory `Map`. `setItem` writes to the map, then tries `backing.setItem` inside try/catch (errors swallowed). `getItem` returns the map value if present, else tries `backing.getItem` in try/catch (error → `null`). Neither method ever throws. This satisfies §6.3.6 *and* keeps the session's choices when going Home and back.
- `readSave`: parse inside try/catch. Result is an empty save `{schemaVersion:1,lastDollId:null,dolls:{}}` when: key missing, JSON invalid, root not an object, `schemaVersion !== 1`. Otherwise keep `lastDollId` if string else `null`; keep each `dolls[id]` whose `equipped` is a plain object, copying only values that are `string` or `null` (others omitted = "absent").
- `saveEquipped`: `readSave`, set `dolls[dollId] = { equipped: {...equipped} }`, write `JSON.stringify`. Writes every category key (null for empty).
- `saveLastDoll`: `readSave`, set `lastDollId`, write.
- `resetEquipped`: `defaultEquipped`, `saveEquipped`, return it.
- `loadEquipped`: `normalizeEquipped(readSave(storage).dolls[doll.id]?.equipped, doll, categories)` (does not write).

- [ ] **Step 1: Write failing tests** using a `MapStorage` test double (class with a `Map`) and a `ThrowingStorage` whose methods throw `new Error('QuotaExceededError')`:

```ts
it('missing key → defaults')
it('corrupt JSON → defaults and next save overwrites')   // setItem(KEY,'{oops'); saveEquipped; JSON.parse(getItem(KEY)).schemaVersion === 1
it('wrong schemaVersion → defaults')
it('stale item id → default')
it('absent key uses default; stored null stays empty')
it('dress+top both stored → later in category order dropped')
it('saveEquipped round-trips through loadEquipped')
it('saveLastDoll keeps equipped entries')
it('resetEquipped stores defaults')
it('quota error on write keeps value in memory')         // createSafeStorage(new ThrowingStorage()): save then load returns saved look, no throw
it('getBrowserStorage returns working memory storage when localStorage access throws')
  // vi.stubGlobal('window', { get localStorage() { throw new Error('SecurityError') } }); expect(() => saveLastDoll(getBrowserStorage(), 'x')).not.toThrow()
```

- [ ] **Step 2:** Run `npx vitest run tests/storage.test.ts` → FAIL.
- [ ] **Step 3:** Implement `src/state/storage.ts`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat: localStorage persistence with safe fallback"`

---

### Task 5: Layer order, carousel and router (pure)

**Files:**
- Create: `src/state/layers.ts`, `src/state/carousel.ts`, `src/router.ts`
- Test: `tests/layers.test.ts`, `tests/carousel.test.ts`, `tests/router.test.ts`

**Interfaces:**

```ts
// src/state/layers.ts
export interface LayerSpec { key: string; itemId: ItemId; src: string; rank: number }   // key = `${itemId}#${partIndex}`
export function computeLayerStack(doll: Doll, categories: Category[], equipped: Equipped): LayerSpec[];
// Sorted ascending; rank = position (0..n-1). Sort keys: z asc, then base(0) before slot(1),
// then category index (base: index in doll.base), then part index. Equipped ids not found in doll.items are skipped.

// src/state/carousel.ts
export type Entry = { kind: 'none' } | { kind: 'item'; item: Item };
export function carouselEntries(category: Category, doll: Doll): Entry[];   // NONE first iff !required, then doll.items with slot === category.id, file order
export function indexOfEquipped(entries: Entry[], equippedId: ItemId | null): number;  // NONE index when null; matching item; otherwise 0
export function stepIndex(index: number, delta: -1 | 1, length: number): number;      // wraps both directions
export function isEntryEquipped(entry: Entry, equippedId: ItemId | null): boolean;    // none ⇔ null; item ⇔ id match

// src/router.ts
export type Route = { name: 'select' } | { name: 'play'; dollId: string };
export function parseRoute(hash: string): Route;   // '#/play/<id>' with id matching ID_PATTERN → play; everything else → select
export function playHash(dollId: string): string;  // '#/play/' + dollId
```

- [ ] **Step 1: Failing tests**

`layers.test.ts`:
```ts
it('sample look orders hair back < body < underwear < bottom < top < dress < shoes < hair front')
  // equipped hair-b, bottom-a, top-a, dress-a, shoes-a (bypass equip rules) → itemIds in order:
  // ['hair-b','body','underwear','bottom-a','top-a','dress-a','shoes-a','hair-b']; ranks 0..7; keys 'hair-b#0' … 'hair-b#1'
it('ties: base before slot item, then category order, then part order')  // give lipstick-a z=110 → underwear before lipstick-a
it('skips unknown equipped ids')
```
`carousel.test.ts`:
```ts
it('optional category starts with NONE')     // top → [none, top-a]
it('required category has no NONE')          // hair → [hair-a, hair-b]
it('indexOfEquipped: null → NONE index, id → its index, unknown → 0')
it('stepIndex wraps forward and backward')   // stepIndex(2,1,3)===0; stepIndex(0,-1,3)===2
it('isEntryEquipped for none and items')
```
`router.test.ts`:
```ts
it('empty, "#" and "#/" → select')
it('#/play/doll-light → play doll-light')
it('#/play/ and #/play/Bad_Id and #/other → select')
it('playHash builds the hash')
```
- [ ] **Step 2:** Run `npx vitest run tests/layers.test.ts tests/carousel.test.ts tests/router.test.ts` → FAIL.
- [ ] **Step 3:** Implement the three modules.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat: layer ordering, carousel logic, router"`

---

### Task 6: Art generator foundation — helpers, bodies, base art, icons, hand-written data

**Files:**
- Create: `public/data/manifest.json`, `public/data/categories.json`, `tools/generate-art/svg.ts`, `tools/generate-art/bodies.ts`, `tools/generate-art/catalog.ts`, `tools/generate-art/draw/body.ts`, `tools/generate-art/draw/icons.ts`, `tools/generate-art/index.ts`
- Test: `tests/generator.test.ts`

**Hand-written data (exact):**
- `manifest.json`: as in spec §4.1.
- `categories.json`: `schemaVersion 1`; array in this order: hair, eyeshadow, lipstick, nails, bottom, top, dress, shoes, necklace, earrings; each with `name`, `side`, `tabY`, `required` from §10.1 (`required: true` only on hair, all others `false` explicitly), `icon: "assets/icons/<id>.svg"`.

**Interfaces:**

```ts
// svg.ts
export function num(n: number): string;                         // round to 2 decimals, no trailing zeros, '-0' → '0'
export function darken(hex: string, factor?: number): string;   // each RGB channel * (1 - factor), factor default 0.25, '#rrggbb' lowercase
export function svgDoc(viewBox: string, width: number, height: number, inner: string): string;
  // `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}">` +
  // `<g stroke-linejoin="round" stroke-linecap="round" stroke-width="5">${inner}</g></svg>\n`
export function shape(tag: 'path'|'ellipse'|'circle'|'rect'|'line'|'polyline', attrs: Record<string, string | number>, fill?: string): string;
  // when fill given and attrs has no stroke: adds fill and stroke=darken(fill); numbers through num(); attribute order = insertion order
export function smoothClosedPath(points: [number, number][]): string;
  // 'M mid(p0,p1) Q p1 mid(p1,p2) Q p2 … Z' (quadratic midpoint smoothing, closed)
export function starPath(cx: number, cy: number, outer: number, inner: number): string;  // 5 points, first point straight up
export function heartPath(cx: number, cy: number, size: number): string;                // size = total width
export function flower(cx: number, cy: number, r: number, petal: string, centre: string): string; // 5 petal circles r at distance r, centre circle r*0.8

// bodies.ts
export interface Body {
  id: 'doll-light' | 'doll-tan';
  skin: string; eye: string; hair: string; underwear: string; bow: string;
  head: { cx: number; cy: number; rx: number; ry: number };
  neckHalf: number;
  shoulder: { y: number; half: number }; waist: { y: number; half: number }; hip: { y: number; half: number };
  knee: number; ankle: number; feetBottom: number;
  leg: { offset: number; thighHalf: number; kneeHalf: number; ankleHalf: number };   // leg centre x = 300 ± offset
  arm: { width: number; handDx: number; handY: number; handR: number };              // hand centre (300 ± handDx, handY)
  eyes: { dx: number; y: number; rx: number; ry: number };
  browY: number; noseY: number; mouth: { y: number; half: number };
  ears: { dx: number; y: number; r: number }; lobe: { dx: number; y: number };
}
export const BODIES: Body[];   // [dollLight, dollTan]
export function halfWidthAt(b: Body, y: number): number;
  // piecewise-linear over (shoulder.y, shoulder.half), (waist.y, waist.half), (hip.y, hip.half),
  // (knee, leg.offset+leg.kneeHalf), (ankle, leg.offset+leg.ankleHalf); clamped outside the range

// catalog.ts
export interface CatalogItem { id: string; slot: string; name: string; color: string; variant: string }
export const SLOT_ORDER: string[];         // the categories.json order
export const SLOT_Z: Record<string, number>;   // eyeshadow 120, lipstick 130, nails 140, bottom 200, top 300, dress 400, shoes 500, necklace 600, earrings 700; hair handled specially (10/800)
export const CATALOG: CatalogItem[];       // 54 entries, grouped by SLOT_ORDER, within a slot in §10.2 table order
export const FOCUS: Record<string, { x: number; y: number }>;  // §10.4

// index.ts
export function generateArt(outRoot: string): void;   // writes into outRoot/assets/... and outRoot/data/dolls/...; creates directories
// CLI guard: if run directly → generateArt(path.resolve('public')) and print 'Generated N files'
```

**Body values (authoritative):**

| field | doll-light | doll-tan |
|---|---|---|
| skin / eye / hair | `#FFE0CC` / `#5AA9F0` / `#F3C969` | `#C98B5E` / `#6B3E26` / `#4A2C1E` |
| underwear / bow | `#FFFFFF` / `#FF7EB6` | `#C3A6FF` / `#FF7EB6` |
| head cx,cy,rx,ry | 300,250,120,130 | 300,285,125,130 |
| neckHalf | 26 | 30 |
| shoulder y/half | 440/85 | 455/100 |
| waist y/half | 600/60 | 610/85 |
| hip y/half | 720/85 | 730/115 |
| knee / ankle / feetBottom | 900 / 1110 / 1160 | 890 / 1080 / 1130 |
| leg offset, thighHalf, kneeHalf, ankleHalf | 40, 40, 28, 20 | 55, 52, 34, 24 |
| arm width, handDx, handY, handR | 30, 112, 700, 22 | 36, 135, 715, 25 |
| eyes dx,y,rx,ry | 45, 265, 24, 30 | 47, 300, 26, 30 |
| browY / noseY | 222 / 300 | 257 / 335 |
| mouth y/half | 325/22 | 360/24 |
| ears dx,y,r / lobe dx,y | 118,270,18 / 116,292 | 123,305,19 / 121,327 |

**Body drawing (`draw/body.ts`, `drawBody(b): string`, `drawUnderwear(b): string`)**, back to front, all strokes `darken(fill)` unless stated:
1. Arms: per side a `line` from (300±shoulder.half, shoulder.y+10) to the hand centre, drawn twice: first `stroke=darken(skin)` width `arm.width+10`, then `stroke=skin` width `arm.width`. Hands: circle r `handR` at hand centre, skin fill.
2. Legs: per side a closed smooth path through (cx∓thighHalf, hip.y), (cx∓kneeHalf, knee), (cx∓ankleHalf, ankle), then mirrored back up, where cx = 300 ± leg.offset. Feet: ellipse at (cx, feetBottom − 18), rx 32 (doll-tan 36), ry 20.
3. Torso: `smoothClosedPath` through (300−shoulder.half, shoulder.y), (300−waist.half, waist.y), (300−hip.half, hip.y), (300−hip.half+10, hip.y+40), (300+hip.half−10, hip.y+40), (300+hip.half, hip.y), (300+waist.half, waist.y), (300+shoulder.half, shoulder.y).
4. Neck: rect x `300−neckHalf`, y `head.cy+head.ry−30`, width `2·neckHalf`, height to `shoulder.y+10`.
5. Ears: circles at (300±ears.dx, ears.y) r ears.r. Head: ellipse.
6. Face: cheeks circles r 18 at (300±62, eyes.y+40) fill `#FFB3C1` opacity 0.5 no stroke; eyes: ellipse rx/ry fill `#FFFFFF` stroke `#3A2A3A`, iris ellipse (0.75·rx, 0.8·ry) fill `eye` no stroke, pupil circle r 0.35·rx fill `#2A1A2A`, highlights white circles r 6 at (−6,−8) and r 3 at (+6,+6) from eye centre; brows: path quadratic arc width 40 centred on each eye at browY, stroke `#5A3A6B` width 5 fill none; nose: circle r 4 at (300, noseY) fill `darken(skin, 0.15)` no stroke; mouth: path `M 300−half,y Q 300,y+18 300+half,y` stroke `#C0506A` fill none.
- Underwear: panties = smoothClosedPath (300−hip.half+4, hip.y−45), (300+hip.half−4, hip.y−45), (300+leg.offset, hip.y+38), (300, hip.y+48), (300−leg.offset, hip.y+38); bra = two closed paths, one per side, triangle-ish rounded through (300∓4, shoulder.y+55), (300∓shoulder.half+12, shoulder.y+55), (300∓waist.half+6, shoulder.y+95), (300∓4, shoulder.y+100); bows = two small triangle pairs (width 22) at (300, hip.y−40) and (300, shoulder.y+60) fill `bow`.

**Icons (`draw/icons.ts`, `ICONS: Record<string, string>` of full SVG docs, viewBox `0 0 64 64`, width/height 64, all shapes `stroke="currentColor"` stroke-width 4 and `fill="currentColor"` or `fill="none"`):**
`hair` bow (two triangles + centre knot), `eyeshadow` almond eye outline + 3 lashes, `lipstick` tube body rect + slanted tip, `nails` bottle with brush cap, `bottom` A-line skirt with waistband, `top` t-shirt, `dress` dress with flared skirt, `shoes` ballet-flat side view, `necklace` U-curve of 7 bead circles, `earrings` single hoop with stud, `home` house, `reset` circular arrow (≈300° arc with arrowhead), `check` check mark polyline, `arrow-left` / `arrow-right` chevrons, `none` circle with diagonal slash. Output files: `assets/icons/<name>.svg`.

- [ ] **Step 1: Failing tests** (`tests/generator.test.ts`):

```ts
it('num formats to at most 2 decimals')            // num(1.006)==='1.01'; num(2)==='2'; num(2.5)==='2.5'; num(-0)==='0'
it('darken multiplies channels')                    // darken('#ffffff')==='#bfbfbf'
it('smoothClosedPath starts with M and ends with Z')
it('BODIES matches the anchor table')               // spot-check doll-tan hip half 115, feetBottom 1130
it('halfWidthAt interpolates between waist and hip') // doll-light y 660 → 72.5
it('generateArt writes body, underwear and icons')  // temp dir (fs.mkdtempSync(os.tmpdir())); files exist; body.svg contains 'viewBox="0 0 600 1200"' and '#ffe0cc' (case-insensitive)
it('generateArt is deterministic')                   // run twice into two temp dirs, compare every file byte-for-byte (recursive listing sorted)
```
- [ ] **Step 2:** `npx vitest run tests/generator.test.ts` → FAIL.
- [ ] **Step 3:** Implement the files. In this task `generateArt` writes `body.svg`, `underwear.svg` per doll and all icons; Tasks 7–8 extend it.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(art): generator foundation, bodies, icons, category data"`

---

### Task 7: Generator — hair, makeup, jewelry

**Files:**
- Create: `tools/generate-art/draw/hair.ts`, `tools/generate-art/draw/makeup.ts`, `tools/generate-art/draw/jewelry.ts`
- Modify: `tools/generate-art/index.ts`, `tools/generate-art/catalog.ts`
- Test: `tests/generator.test.ts`

**Interfaces:**
- Produces a single draw contract used by Tasks 7–8:

```ts
export interface DrawnItem { back?: string; main: string }   // inner SVG markup; back only for hair
export type DrawFn = (b: Body, item: CatalogItem) => DrawnItem;
// hair.ts: drawHair; makeup.ts: drawEyeshadow, drawLipstick, drawNails; jewelry.ts: drawNecklace, drawEarrings
```
- `index.ts` keeps a `DRAWERS: Record<slot, DrawFn>` map (Task 8 adds the rest) and writes, per doll and item: hair → `assets/dolls/<doll>/<id>-back.svg` and `<id>-front.svg`; every other item → `assets/dolls/<doll>/<id>.svg`.

**Hair rule (keeps earrings and face visible):** the **back** part (z 10) holds all long hair; the **front** part (z 800) holds only bangs/top cap and adornments, and never extends below `head.cy − 20` (so ears, earrings and the face stay visible). Colour: `color` field; natural styles use `b.hair`. Let `h = b.head`.

| id | color / variant | back (z 10) | front (z 800) |
|---|---|---|---|
| hair-long-straight | natural | smooth path: top of head arc (h.rx+22 wide) down both sides to y = shoulder.y+180, bottom edge gently curved | cap: smooth path from (cx−h.rx−8, cy−24) over the crown (top at cy−h.ry−14) to (cx+h.rx+8, cy−10), lower edge a fringe with 5 scallops at y cy−50 |
| hair-ponytail | natural | cap ellipse (h.rx+10, h.ry+8) + ponytail: smooth path from (cx+h.rx−20, cy−h.ry+20) curving out to x cx+h.rx+60 and down to y cy+h.ry+120 | cap like long-straight but fringe swept: lowest point at left (cy−40), highest at right (cy−70); hair tie circle r 12 `#FF7EB6` at (cx+h.rx−10, cy−h.ry+30) |
| hair-pigtails | natural | cap ellipse + two bunches: ellipses rx 45 ry 90 at (cx ± (h.rx+35), cy+70) | cap with centre part (two scallop groups meeting at cx); two ties circles r 12 `#FF7EB6` at (cx ± (h.rx+20), cy−34) |
| hair-bob | natural | rounded shape from crown to y = cy+h.ry−10, width h.rx+28 each side | straight blunt fringe at y cy−45 |
| hair-two-buns | `#FF8FC7` | cap ellipse (h.rx+8, h.ry+6) | cap with short fringe at cy−55, plus two buns: circles r 48 at (cx ± 75, cy−h.ry+5) with a spiral stroke line inside each |
| hair-curly | `#B79CFF` | cloud: 14 circles r 42 placed on an ellipse (h.rx+30, h.ry+70) centred (cx, cy+40), lower half only reaching y ≤ shoulder.y+120 | fringe of 6 circles r 30 along the hairline at cy−h.ry+30…cy−55 |

**Makeup and jewelry recipes:**

| slot | shape | items → colour |
|---|---|---|
| eyeshadow (z120) | per eye, crescent: outer arc from (ex−rx−6, ey−6) via (ex, ey−ry−22) to (ex+rx+6, ey−6), inner arc back along the eye top (ex, ey−ry+4); fill colour opacity 0.85, stroke `darken(c)` width 3 | pink `#FF9CCB`, lilac `#C3A6FF`, blue `#7EC8FF`, mint `#9BE8C8`, gold `#FFD36B`, coral `#FF9A8A` |
| lipstick (z130) | upper lip: path from (300−half−3, y) up to two bumps at (300±half/2, y−9) dipping at (300, y−4) back to (300+half+3, y); lower lip: path (300−half−3, y) Q (300, y+22) (300+half+3, y); fill colour, stroke darken | red `#E63950`, pink `#FF6FA5`, coral `#FF7F6B`, berry `#A8326E`, nude `#D98C86`, magenta `#D6249F` |
| nails (z140) | per hand 4 ellipses rx 4.5 ry 6 at (handX + d, handY + handR − 5) for d ∈ {−12,−4,4,12}; `nails-silver-glitter` fill `#D9D9E6` plus one white circle r 1.5 on each nail | red `#E63950`, pink `#FF8FC7`, blue `#5AA9F0`, silver-glitter `#D9D9E6`, purple `#9B6BE8`, yellow `#FFD93B` |
| necklace (z600) | chain: path `M 300−neckHalf−14, shoulder.y−6 Q 300, shoulder.y+60 300+neckHalf+14, shoulder.y−6`, stroke colour width 4, fill none; pendant at (300, shoulder.y+30) | pearls: no chain, 11 circles r 7 `#FFFFFF` evenly along the curve (t = i/10); gold-heart: chain `#E0B040`, heart size 30 `#FFD36B`; star: chain `#E0B040`, star outer 18 inner 8 `#FFE066`; rainbow-beads: 11 circles r 7 cycling `#FF6B6B #FFB15C #FFE066 #7FD67F #7EC8FF #B79CFF`; flower: chain `#3FCB86`, flower r 8 petals `#FF9CCB` centre `#FFE066` |
| earrings (z700) | both sides at lobe (300 ± lobe.dx, lobe.y) | pearl-studs: circle r 7 `#FFFFFF`; gold-hoops: circle r 16 centred (x, lobe.y+14) fill none stroke `#E0B040` width 5; pink-hearts: stud r 4 + heart size 22 `#FF6FA5` centred lobe.y+18; yellow-stars: stud + star 13/6 `#FFE066` at lobe.y+18; flowers: flower r 6 `#FF9CCB`/`#FFE066` at lobe |

The `CATALOG.color` field holds the colour named above (hair: `b.hair` sentinel `"natural"` for natural styles); `variant` holds the id suffix (e.g. `"silver-glitter"`).

- [ ] **Step 1: Failing tests** (append):

```ts
it('CATALOG has 54 items: 6×hair, eyeshadow, lipstick, nails; 5×the rest')
it('every hair item writes back and front files for both dolls')
it('natural hair uses the doll hair colour')        // doll-tan hair-bob-back.svg contains '#4a2c1e'
it('front hair never reaches below head.cy - 20')  // for every hair item and both dolls: parse the y numbers of the front file's shapes (path coords, cy+r of circles); every y ≤ head.cy − 20
it('makeup and jewelry write one file per doll and item')
```
(Colours in SVG output are lowercase hex — `shape()` lowercases every colour it writes.)
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement drawers and wire them in `index.ts`.
- [ ] **Step 4:** Run `npx vitest run tests/generator.test.ts` → PASS, including the determinism test.
- [ ] **Step 5: Commit** — `git commit -m "feat(art): hair, makeup and jewelry drawers"`

---

### Task 8: Generator — clothes, shoes, thumbs, portraits, doll JSON; commit generated art

**Files:**
- Create: `tools/generate-art/draw/clothes.ts`, `tools/generate-art/draw/shoes.ts`, `tools/generate-art/compose.ts`
- Modify: `tools/generate-art/index.ts`
- Generate: everything under `public/assets/` and `public/data/dolls/`
- Test: `tests/generator.test.ts`

**Interfaces:**
- `clothes.ts`: `drawBottom`, `drawTop`, `drawDress` (DrawFn); helper `outline(b, fromY, toY, margin, flareAtBottom = 0): [number,number][]` = left edge points at the anchor ys between fromY and toY (inclusive, plus fromY/toY themselves) using `halfWidthAt + margin` (bottom point gets `+ flareAtBottom`), then the mirrored right edge bottom-up; fed to `smoothClosedPath`. Patterned items use `<clipPath id="clip-<itemId>">` containing the silhouette, then pattern shapes inside `<g clip-path="url(#clip-<itemId>)">`, then the silhouette again with `fill="none"` for the outline.
- `shoes.ts`: `drawShoes` (DrawFn), drawn on both feet (foot ellipse centre (300 ± leg.offset, feetBottom − 18)).
- `compose.ts`:

```ts
export function thumbSvg(b: Body, item: CatalogItem, drawn: DrawnItem): string;
export function portraitSvg(b: Body): string;
export function dollJson(b: Body): object;    // the doll JSON object (spec §4.3 shape)
```

**Clothing recipes** (fill = colour, stroke = darken(colour)):

| id | recipe |
|---|---|
| bottom-blue-jeans `#4F7FD1` | pants: waistband from y waist.y−5; body down to crotch (300, hip.y+35); each leg = outline of that leg from hip.y to ankle−10 with margin 8; a seam line per leg `darken` width 3 |
| bottom-pink-skirt `#FF8FC7` | outline(waist.y−5 → hip.y+110, margin 6, flare 45) |
| bottom-denim-shorts `#6C9BE0` | pants as jeans but legs end at hip.y+80; cuff line |
| bottom-purple-leggings `#9B6BE8` | pants as jeans, margin 3, legs to ankle |
| bottom-tutu `#FFC7DF` | 3 stacked scalloped layers (8 scallops each) from waist.y−5 to hip.y+50, +60, +70, hem flare 80; group opacity 0.9 |
| top-white-tee `#FFFFFF` | torso outline(shoulder.y−6 → hip.y−15, margin 10); short sleeves: per side smooth quad from shoulder point covering the first 35 % of the arm line, width arm.width+16; neckline arc fill skin-free (stroke only) |
| top-pink-heart-tee `#FF9CCB` | as white tee + heart size 44 `#FF4F8B` at (300, shoulder.y+75) |
| top-striped `#FFFFFF` | as white tee; clipped horizontal stripes `#5AA9F0` height 14 every 28 px |
| top-yellow-hoodie `#FFD93B` | torso to hip.y+10 margin 12; sleeves to 85 % of arm; hood: half-ellipse rx 55 ry 30 behind neck at shoulder.y−10; pocket rect width 2·waist.half, height 50 at hip.y−60; two string lines |
| top-lilac-cardigan `#C3A6FF` | torso to hip.y, margin 12; sleeves to 85 %; centre line stroke darken; 3 white buttons r 6 at x 300, y shoulder.y+60/+120/+180 |
| dress-pink-princess `#FF9CCB` | bodice outline(shoulder.y+5 → waist.y, margin 8) + skirt from waist.y to feetBottom−110 with flare hip.half+150 (use outline margin 8 and flare 150); puff sleeves: circles r 30 at shoulder points; sash rect height 18 at waist `#FF6FA5` |
| dress-yellow-sundress `#FFE066` | bodice from shoulder.y+40, two straps (width 10) to shoulder; skirt to knee, flare 70; flower r 9 `#FF7EB6`/`#FFFFFF` at left waist |
| dress-blue-party `#7EC8FF` | bodice from shoulder.y+20; skirt to knee−10, flare 60; 12 white sparkles (stars 7/3) on a fixed grid: x ∈ {−60,−20,20,60}+300, y ∈ {waist.y+60, waist.y+130, waist.y+200} clipped |
| dress-red-polka `#E63950` | bodice from shoulder.y+10 with cap sleeves r 18; skirt to knee, flare 65; white dots r 9 on a 40 px grid (offset every other row by 20) clipped |
| dress-rainbow | stroke `#8A5BB8`; bodice from shoulder.y+10; skirt to knee+10, flare 70; clipped horizontal bands of equal height from shoulder.y to knee+10 in `#FF6B6B #FFB15C #FFE066 #7FD67F #7EC8FF #B79CFF` |
| shoes-white-sneakers `#FFFFFF` | shoe = ellipse rx 38 ry 24 at foot centre shifted up 4; sole rect height 8 `#E0E0E0` at bottom; 3 lace lines |
| shoes-pink-ballet `#FFB3D1` | slim shoe rx 34 ry 18; ribbons: two crossing lines up to ankle−40 |
| shoes-red-mary-janes `#E63950` | shoe rx 36 ry 22; strap line across at feetBottom−34, buckle circle r 4 `#FFE066` |
| shoes-brown-boots `#A0673C` | per foot: boot shaft rect from ankle−60 to feetBottom−20, width 2·(ankleHalf+14) centred on leg; foot ellipse rx 40 ry 24 |
| shoes-silver-sandals `#D9D9E6` | sole ellipse rx 34 ry 8 at feetBottom−6; two straps (lines width 6) over the foot and one around the ankle |

**Thumbs (`thumbSvg`)**: square, width/height 320, viewBox = square crop centred on the slot's crop point with the slot's size (table). Content = the doll's own art in z order: hair back (hair items only), `drawBody`, `drawUnderwear`, the item `main` (or hair front). Crops (canvas units):

| slot | centre | size |
|---|---|---|
| hair | (300, head.cy+20) | 2·head.rx+160 |
| eyeshadow | (300, eyes.y−10) | 200 |
| lipstick | (300, mouth.y) | 120 |
| nails | (300+arm.handDx, arm.handY) | 90 |
| earrings | (300+lobe.dx, lobe.y+10) | 110 |
| necklace | (300, shoulder.y+10) | 220 |
| top | (300, (shoulder.y+hip.y)/2) | hip.y−shoulder.y+160 |
| bottom | (300, (waist.y+ankle)/2) | ankle−waist.y+80 |
| dress | (300, (shoulder.y+feetBottom)/2) | feetBottom−shoulder.y+60 |
| shoes | (300, feetBottom−40) | 260 |

**Portrait (`portraitSvg`)**: viewBox `-150 0 900 1350`, width 640, height 960 (2:3); content = default hair back, body, underwear, default hair front.

**Doll JSON (`dollJson`)**: keys in this order: `schemaVersion`, `id`, `name` (`"Light doll"` / `"Tan doll"`), `portrait`, `canvas {width:600,height:1200}`, `base` (body z100, underwear z110, `removable:false`), `defaults {hair:"hair-long-straight"}`, `focus` (= `FOCUS`), `items` (CATALOG order; hair parts `[back z10, front z800]`; `excludes`: dress → `["top"]`, top → `["dress"]`, else `[]`). Written with `JSON.stringify(obj, null, 2) + '\n'` to `data/dolls/<id>.json`. Item `name`: title-cased words of the id without the slot prefix, e.g. `"Pink Princess Dress"` — rule: words of variant in title case + `" " +` singular slot word (Hair, Eyeshadow, Lipstick, Nails, Bottom, Top, Dress, Shoes, Necklace, Earrings).

- [ ] **Step 1: Failing tests** (append):

```ts
it('writes 54 parts files (+6 extra hair) , 54 thumbs and a portrait per doll')   // per doll: 60 part svgs, 54 thumbs, portrait, body, underwear
it('thumbs are square 320 and portrait is 640x960')
it('doll JSON lists 54 items with correct z and excludes')     // dress-rainbow excludes ['top'], z 400; hair-curly parts z [10,800]
it('generated doll JSON passes validateDoll with zero issues')  // read categories from public/data/categories.json
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `clothes.ts`, `shoes.ts`, `compose.ts`; wire thumbs, portrait and doll JSON into `generateArt`.
- [ ] **Step 4:** Run `npx vitest run tests/generator.test.ts` → PASS.
- [ ] **Step 5: Generate and eyeball** — `npm run generate-art` → prints `Generated <N> files`. Open three files in a browser to check alignment (e.g. `public/assets/dolls/doll-tan/thumbs/dress-pink-princess.svg`, `.../portrait.svg`, `.../bottom-blue-jeans.svg`). Fix geometry if a garment visibly misses the body.
- [ ] **Step 6: Commit** — `git add tools tests public && git commit -m "feat(art): clothes, shoes, thumbs, portraits, doll JSON; generated starter art"`

---

### Task 9: Data loader and `validate-data` CLI (§11.1 check 11, §11.2)

**Files:**
- Create: `src/data/loader.ts`, `tools/validate-data.ts`
- Test: `tests/loader.test.ts`, `tests/validateCli.test.ts`

**Interfaces:**

```ts
// src/data/loader.ts
export type ReadJson = (path: string) => Promise<unknown>;      // path relative to public/
export interface CollectResult { data: GameData | null; issues: Issue[] }
export function collectGameData(readJson: ReadJson, manifestPath?: string /* 'data/manifest.json' */): Promise<CollectResult>;
export function fetchJsonReader(baseUrl: string): ReadJson;
  // fetch(new URL(path, baseUrl), { cache: 'no-cache' }); !res.ok → throw Error(`HTTP ${status}`); return res.json()

// tools/validate-data.ts
export function runValidateData(publicDir: string): Promise<{ ok: boolean; lines: string[] }>;
```

`collectGameData`: read manifest → `validateManifest`; read categories → `validateCategories`; read each doll → `validateDoll(raw, file, manifestId, categories)`. A `readJson` rejection becomes a fatal issue `{file: path, path: '', message: 'could not read file (<error message>)'}`. `data` is `null` iff any issue is fatal; otherwise `{ categories, dolls }` in manifest order. Recoverable issues stay in `issues` (the browser logs them with `console.error(formatIssue(i))` — done in Task 10).

`runValidateData(publicDir)`: `readJson` = `fs.promises.readFile(path.join(publicDir, p), 'utf8')` + `JSON.parse`; then, if `data` is non-null, check every referenced path (category icons, doll portraits, base parts, item thumbs, item parts) with `fs.existsSync(path.join(publicDir, p))`; each missing one adds a fatal issue with message `missing file "<p>"` and path like `items[4].parts[1].src`. `lines` = all issues formatted; `ok` = no issues at all (recoverable issues also fail the CLI). On success `lines = ['OK: <d> dolls, <c> categories, <n> items']`. CLI main: print lines (to stderr when not ok), `process.exitCode = ok ? 0 : 1`.

- [ ] **Step 1: Failing tests**

`loader.test.ts` (fake `ReadJson` over an in-memory object built from fixtures):
```ts
it('returns data for valid inputs')
it('missing doll file is fatal with "could not read file"')
it('recoverable item issue keeps data and reports the issue')
it('fetchJsonReader requests with cache: no-cache')   // vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({}) }))); assert 2nd arg
it('fetchJsonReader throws on HTTP 404')
```
`validateCli.test.ts` (copy `public/data` and `public/assets` into a temp dir with `fs.cpSync(..., {recursive:true})` per test):
```ts
it('shipped data passes')                       // ok true, lines[0] === 'OK: 2 dolls, 10 categories, 108 items'
it('fails on a missing image file')             // delete one thumb → line contains 'missing file'
it('fails on an item with an unknown slot')     // edit doll-light items[0].slot = 'hat' → 'unknown category "hat"'
it('fails on a duplicate id')                   // items[1].id = items[0].id → 'duplicate id'
```
- [ ] **Step 2:** Run `npx vitest run tests/loader.test.ts tests/validateCli.test.ts` → FAIL.
- [ ] **Step 3:** Implement both files (CLI guard: `if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)`).
- [ ] **Step 4:** Run → PASS. Run `npm run validate-data` → prints `OK: 2 dolls, 10 categories, 108 items`, exit 0.
- [ ] **Step 5: Commit** — `git commit -m "feat: data loader and validate-data CLI"`

---

### Task 10: App shell — global styles, bootstrap, router, selection and error screens; Playwright setup

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/smoke.spec.ts`, `src/styles.css`, `src/ui/selectScreen.ts`, `src/ui/errorScreen.ts`, `src/ui/preload.ts`
- Modify: `index.html`, `src/main.ts`

**Interfaces:**

```ts
export interface Screen { destroy(): void }
// src/ui/selectScreen.ts
export function renderSelectScreen(root: HTMLElement, data: GameData, onPick: (dollId: string) => void): Screen;
// src/ui/errorScreen.ts
export function renderErrorScreen(root: HTMLElement, firstIssueLine: string): Screen;
// src/ui/preload.ts
export function preloadImages(srcs: string[]): Promise<void>;   // new Image(); src; img.decode().catch(() => {}); resolves when all settle; de-duplicates
// src/main.ts (not exported): boot()
```

Decisions:
- `index.html` head: `<meta charset="utf-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`, `<title>eMakeup</title>`, `<link rel="icon" href="data:,">`, `<link rel="stylesheet" href="./src/styles.css">`. Body: `<div id="app"></div>` + module script.
- `boot()`: install `document.addEventListener('contextmenu', e => e.preventDefault())` and `'dragstart'` likewise; `collectGameData(fetchJsonReader(document.baseURI))`; log each recoverable issue with `console.error(formatIssue(i))`; on `data === null` → `renderErrorScreen(app, formatIssue(firstFatal))`. Else create `storage = getBrowserStorage()`, preload all portraits, then `route()` on load and on `hashchange`: destroy the current screen; `parseRoute(location.hash)`; play with an unknown doll id → `location.replace('#/')` and return; select → `renderSelectScreen(app, data, id => { saveLastDoll(storage, id); location.hash = playHash(id) })`; play → `renderGameScreen(...)` (Task 13; until then render an empty `div.game-screen`).
- Selection DOM: `main.select-screen` (flex, centred both axes, gap 48 px, full viewport min 1024×720) containing per doll `button.doll-card[data-doll-id][aria-label=<doll.name>]` (320×440, white, radius 32, border 6 px `--pink-light`, padding 16, `img` contain-fit, `draggable=false`, `alt=""`). `:hover` scale 1.04, `:active` scale 0.97, transition 120 ms.
- Error DOM: `main.error-screen` centred column: `p` "Could not load game data. Check the data files.", `p.error-detail` = the issue line, `button.reload` "Reload" → `location.reload()`. Font: system-ui 18px, colour `--ink`.
- Global CSS (`styles.css`): the palette variables on `:root`; `html, body { margin:0; min-width:1024px; min-height:720px; overflow:auto; background: linear-gradient(180deg,#FFE3F1,#E8D9FF) fixed; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; touch-action:manipulation; -webkit-tap-highlight-color: transparent }`; `button { border:0; padding:0; background:none; cursor:pointer; font:inherit }`; `img { -webkit-user-drag:none }`; `@media (prefers-reduced-motion: reduce)` block (populated by later tasks). Icons are shown with CSS masks: `.icon { display:block; background-color: currentColor; -webkit-mask: var(--icon) center / contain no-repeat; mask: var(--icon) center / contain no-repeat }`, and code sets `el.style.setProperty('--icon', \`url("${path}")\`)`. This recolours SVG or PNG icons without inlining (spec §7.2 "use a CSS filter or a second icon colour" — mask is the chosen mechanism).
- `playwright.config.ts`: `testDir 'tests/e2e'`, `use: { baseURL: 'http://localhost:4173', viewport: { width: 1280, height: 800 } }`, projects `[{ name: 'chromium', use: devices['Desktop Chrome'] }]` (keep the 1280×800 viewport), `webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI, timeout: 120_000 }`. Before first run: `npx playwright install chromium`.
- In `smoke.spec.ts` every test starts with `await page.goto('/'); await page.evaluate(() => localStorage.clear()); await page.goto('/#/')`.

- [ ] **Step 1: Failing e2e tests**

```ts
test('1: selection shows two doll cards and opens the doll', ...)   // expect .doll-card count 2; click first; expect URL to end '#/play/doll-light'; expect .game-screen visible
test('unknown doll id redirects to selection', ...)                 // goto '/#/play/nope' → .doll-card count 2, URL ends '#/'
test('selection screen has no visible text', ...)                   // await expect(page.locator('main')).toHaveText('') — innerText of select screen is empty
test('error screen on broken data', ...)                            // page.route('**/data/categories.json', r => r.fulfill({ body: '{', contentType:'application/json' })); goto '/' → .error-screen contains 'Could not load game data' and a .reload button
```
- [ ] **Step 2:** Run `npx playwright install chromium` then `npm run test:e2e` → FAIL.
- [ ] **Step 3:** Implement the files above.
- [ ] **Step 4:** Run `npm run test:e2e` → these 4 pass. Run `npm test` → still green.
- [ ] **Step 5: Commit** — `git commit -m "feat(ui): app shell, selection and error screens, e2e setup"`

---

### Task 11: Doll view and effects (§8, §7.7, §7.8)

**Files:**
- Create: `src/ui/dollView.ts`, `src/ui/effects.ts`
- Modify: `src/styles.css`, `src/main.ts` (temporary play route renders a stage with the doll view so e2e can see it; Task 13 replaces it)
- Test: `tests/e2e/smoke.spec.ts`

**Interfaces:**

```ts
// dollView.ts
export interface DollView { el: HTMLDivElement; update(equipped: Equipped): void; setLoading(on: boolean): void }
export function createDollView(doll: Doll, categories: Category[]): DollView;
// effects.ts
export function prefersReducedMotion(): boolean;                  // matchMedia('(prefers-reduced-motion: reduce)').matches
export function playSparkle(dollEl: HTMLElement, focus: FocusPoint): void;
export function playBounce(dollEl: HTMLElement): void;
```

Decisions:
- DOM: `div.doll` with inline `aspect-ratio: <w> / <h>`, containing `div.doll-placeholder` (only while loading) and `img.layer` elements with `data-item`, `data-key` (LayerSpec.key), `alt=""`, `draggable=false`, inline `z-index` = rank.
- `update` uses `computeLayerStack`; keeps a `Map<key, HTMLImageElement>`; adds missing keys, removes stale ones, re-applies `z-index` on all; never touches unchanged images. Each new `img` gets an `error` listener that removes it and records the key in a `failed: Set<string>`; `update` never re-adds failed keys (§11.2).
- `setLoading(true)` adds class `loading` (CSS: `.doll.loading .layer { visibility:hidden }`) and shows the placeholder; `setLoading(false)` removes both.
- Placeholder CSS: absolutely centred lilac (`--lilac` at 35 % opacity) silhouette: a circle (40 % of width, top 8 %) + rounded rectangle body (50 % width, from 30 % to 92 % height), keyframe `pulse` opacity 0.35→0.7→0.35 over 1.2 s infinite; no pulse under reduced motion.
- Sparkle: if reduced motion → return. Create 8 `span.sparkle` elements inside `.doll` (`position:absolute; width:16px; height:16px; z-index: 9999; pointer-events:none; clip-path: polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)`), positioned at `left: focus.x*100%`, `top: focus.y*100%` with `translate(-50%,-50%)`; element i: colour `['#FFE066','#FF7EB6','#B79CFF'][i % 3]`, angle `i·45°`, distance `[40, 60, 80][i % 3]` px. Animate with `el.animate([{transform: translate(-50%,-50%) scale(.6), opacity:1}, {transform: translate(calc(-50% + dx), calc(-50% + dy)) scale(1), opacity:0}], {duration:600, easing:'ease-out'})`; `onfinish` removes the element.
- Bounce: if reduced motion → return. `dollEl.animate([{transform:'none'}, {transform:'translateY(0) scaleY(0.97)', offset:0.25}, {transform:'translateY(-6px) scaleY(1.03)', offset:0.6}, {transform:'none'}], {duration:400, easing:'ease-in-out'})` with `transform-origin: 50% 100%` set in CSS on `.doll`.
- Loading flow (implemented in Task 13 using these): `setLoading(true)`; `update(equipped)`; `await preloadImages([...base parts, ...current layer srcs])`; `setLoading(false)`; preload all thumbs; then `requestAnimationFrame(() => setTimeout(() => preloadImages(all remaining item parts), 0))`.

- [ ] **Step 1: Failing e2e test**

```ts
test('doll renders default look in layer order', ...)
  // open doll-light; wait for .doll:not(.loading); collect data-item of img.layer sorted by z-index:
  // ['hair-long-straight','body','underwear','hair-long-straight']
test('missing layer image is removed silently', ...)
  // page.route('**/hair-long-straight-front.svg', r => r.fulfill({ status: 404 })); open doll; expect 3 layers; no page error
```
- [ ] **Step 2:** Run `npm run test:e2e` → FAIL.
- [ ] **Step 3:** Implement `dollView.ts`, `effects.ts`, CSS, and the temporary play rendering.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(ui): layered doll view, loading placeholder, effects"`

---

### Task 12: Floating window panel and hold button (§7.3, §7.4, §7.6 reset)

**Files:**
- Create: `src/ui/windowPanel.ts`, `src/ui/holdButton.ts`
- Modify: `src/styles.css`
- Test: `tests/e2e/smoke.spec.ts` (tests become green in Task 13, which mounts these)

**Interfaces:**

```ts
// windowPanel.ts
export interface WindowPanel { el: HTMLDivElement; open(): void; close(): void; refresh(): void; isOpen(): boolean }
export function createWindowPanel(opts: {
  category: Category;
  entries: Entry[];                         // carouselEntries(category, doll)
  getEquipped: () => ItemId | null;         // current equipped id for this slot
  onApply: (entry: Entry) => void;          // called only when the shown entry is not already equipped
}): WindowPanel;
// holdButton.ts
export function createHoldButton(opts: { icon: string; label: string; durationMs: number; onComplete: () => void }): HTMLButtonElement;
```

Window decisions:
- Root: `div.window.left|right[data-slot=<id>]`, inline `--tabY: <tabY>`. Positioned absolutely inside the tab area: `width:260px; height:440px; box-sizing:border-box; top: clamp(16px, calc(var(--tabY) * 100% - 220px), calc(100% - 456px))`; `.left { left:96px }`, `.right { right:96px }`; background `rgba(255,255,255,.96)`, radius 24, border 4 px `--pink-light`, shadow `0 8px 24px rgba(90,58,107,.25)`; `z-index: 20`; flex column, `align-items:center`, `justify-content:space-evenly`, padding 16.
- Closed (default): `.left { transform: translateX(-340px) }`, `.right { transform: translateX(340px) }`, `opacity:0; visibility:hidden; pointer-events:none; transition: transform 250ms ease-in, opacity 250ms ease-in, visibility 0s linear 250ms`. `.open`: `transform:translateX(0); opacity:1; visibility:visible; pointer-events:auto; transition: transform 300ms cubic-bezier(.2,.8,.2,1), opacity 300ms cubic-bezier(.2,.8,.2,1), visibility 0s`. Reduced motion: `transition: none` for both.
- Contents in order: `span.icon.window-icon` (32×32, colour `--pink`, the category icon, `aria-hidden`); `div.carousel` row: `button.arrow.prev[aria-label=Previous]` (56×56 circle `--pink-light`, inner `.icon` 28×28 `arrow-left`, colour `--ink`), `div.preview` (160×160, radius 24, background white), `button.arrow.next[aria-label=Next]`; `div.dots` with one `span.dot` per entry (12×12 circles, gap 8; `.current` `--pink`, others `--pink-light`; the whole row `hidden` when entries > 12); `button.apply[aria-label=Put on]` 72×72 circle `--green`, inner `.icon` 40×40 `check` white; `.apply.done` background `#2E9E66` and `box-shadow: inset 0 0 0 3px #FFFFFF`.
- Preview content: item entry → `img` (`src=thumb`, `alt=""`, `draggable=false`, 100 % size, contain), `aria-label` on `.preview` = item name; NONE entry → `div.none-entry` (white circle 120×120, `3px dashed var(--pink)` border) holding `.icon` 64×64 `none` coloured `--pink`, `aria-label` "None".
- Index: `open()` sets index = `indexOfEquipped(entries, getEquipped())`, renders, adds `.open`. `close()` removes `.open`. Arrows: `stepIndex`, re-render, play `preview.animate([{transform:'translateX(±24px)',opacity:0},{transform:'none',opacity:1}],{duration:150})` (sign = direction; skipped under reduced motion). Swipe: on `.preview` `pointerdown` record x; `pointerup` with |dx| > 40 → step (dx < 0 → next). `refresh()` re-renders the current entry's done state and dots without changing the index. Apply click: if `isEntryEquipped(entry, getEquipped())` → nothing; else `onApply(entry)` then `refresh()`.
- Tap feedback shared class `.pressable:active { transform: scale(.92) }` with `transition: transform 100ms` (tabs, arrows, apply, header buttons). Tabs compose with their centring transform — see Task 13.

Hold-button decisions:
- `button.hold[aria-label=<label>]` 64×64 white circle; children: `.icon` 36×36 (colour `--ink`) and an inline `svg.ring` (viewBox `0 0 64 64`, absolutely covering the button, rotated −90°) with `circle cx=32 cy=32 r=29 fill=none stroke=#FF7EB6 stroke-width=5 pathLength=100 stroke-dasharray=100 stroke-dashoffset=100`.
- `pointerdown`: `preventDefault()`; set ring transition `stroke-dashoffset <durationMs>ms linear` and dashoffset 0; start `setTimeout(complete, durationMs)`.
- `pointerup` / `pointerleave` / `pointercancel` before completion: clear timeout; ring transition `none`, dashoffset 100; add class `wiggle` for 300 ms (keyframes rotate −12°/12°/−8°/0 on `.icon`; skipped under reduced motion).
- complete: reset ring instantly, call `onComplete()` only if `button.isConnected` (the screen may have been destroyed mid-hold). A completed press ignores its following `pointerup`.

- [ ] **Step 1: Write e2e tests (fail until Task 13 mounts the panel)**

```ts
test('3: hair window applies a new hair and it persists across reload', ...)
  // open doll-light; click .tab[data-slot=hair]; expect .window[data-slot=hair].open; record src of img.layer[data-item^="hair-"] (first);
  // click .window.open .arrow.next; click .window.open .apply; expect that src to change and data-item 'hair-ponytail';
  // expect .apply to have class done; page.reload(); expect img.layer[data-item="hair-ponytail"] count 2
test('5: lipstick can be removed with NONE; hair has no NONE', ...)
  // lipstick tab → .arrow.next (index 1 = first lipstick) → .apply → expect img.layer[data-item="lipstick-red"];
  // .arrow.prev → expect .preview .none-entry; .apply → lipstick layer gone;
  // hair tab → loop 6 times .arrow.next asserting no .none-entry ever visible
test('7: holding reset 2.1 s restores the default look', ...)
  // apply a dress first; hover .hold; mouse.down(); waitForTimeout(2100); mouse.up();
  // expect layer data-items == ['hair-long-straight','body','underwear','hair-long-straight'] (z-sorted)
test('releasing reset before 2 s keeps the look', ...)
  // apply a dress; mouse.down(); wait 1000; mouse.up(); expect dress layer still present
```
- [ ] **Step 2:** Implement `windowPanel.ts`, `holdButton.ts` and CSS.
- [ ] **Step 3:** `npm run build` → exit 0 (type-check). E2e for these tests runs in Task 13.
- [ ] **Step 4: Commit** — `git commit -m "feat(ui): floating carousel window and hold-to-reset button"`

---

### Task 13: Game screen wiring (§7.2, §7.3 state machine, §7.6, §6.2)

**Files:**
- Create: `src/ui/gameScreen.ts`
- Modify: `src/main.ts`, `src/styles.css`
- Test: `tests/e2e/smoke.spec.ts`

**Interfaces:**

```ts
export function renderGameScreen(root: HTMLElement, ctx: {
  data: GameData; doll: Doll; storage: StorageLike; goHome: () => void;
}): Screen;
```
`main.ts` passes `goHome: () => { location.hash = '#/' }`.

Layout DOM and CSS:

```
div.game-screen                       (position:relative; min-height:720px; height:100vh)
  header.header                       (height:72px; position:relative; z-index:30)
    button.btn-home.pressable[aria-label=Home]   (64×64 white circle, absolute left:16px top:4px, .icon 36×36 home, colour --ink)
    button.hold.btn-reset[aria-label=Reset]      (absolute right:16px top:4px)
  div.tab-area                        (position:relative; height: max(648px, calc(100vh - 72px)))
    div.stage                         (absolute inset:0; z-index:0)
      div.doll                        (height: calc(100% - 16px); margin: 8px auto 0; aspect-ratio from canvas)
    div.tab-column.left / .right      (absolute top:0 bottom:0 width:96px; left:0 / right:0; z-index:10; pointer-events:none)
      button.tab.pressable[data-slot][aria-label=<category name>]  (pointer-events:auto)
    div.window × 10                   (z-index:20, created once, mounted always)
```
Tab CSS: `position:absolute; left:50%; top: calc(var(--tabY) * 100%); width:60px; height:60px; margin:-30px 0 0 -30px; border-radius:50%; background:#fff; border:4px solid var(--pink-light); box-sizing:border-box; display:grid; place-items:center; color: var(--ink)`; `.tab::before { content:''; position:absolute; inset:-2px }` (keeps a ≥ 56 px hit area — the 60 px circle already satisfies it); `.tab.active { background: var(--pink); border-color: var(--pink); color: #fff }`; inner `.icon` 36×36. Using negative margins instead of `translate` lets `.pressable:active { transform: scale(.92) }` work unchanged.

Behaviour:
- On create: `equipped = loadEquipped(storage, doll, categories)`; `saveLastDoll(storage, doll.id)`; `saveEquipped(storage, doll.id, equipped)` (writes the normalised look; §6.2 "when entering a doll"); loading flow from Task 11.
- `openSlot: SlotId | null`. `selectTab(slot)`: if `slot === openSlot` → close it, `openSlot = null`; else close the current panel (if any) and open the new one in the same tick, set `openSlot`. Active class follows `openSlot`. Because transitions are class-driven, rapid taps converge on the last tapped tab and reverse mid-flight.
- `.stage` `pointerdown` → close the open panel (`openSlot = null`).
- `onApply(entry)`: `next = entry.kind === 'none' ? remove(equipped, categories, slot) : equip(equipped, doll, categories, entry.item.id)`; if `next === equipped` return; `equipped = next`; `saveEquipped`; `dollView.update(equipped)`; if item → `playSparkle(dollView.el, doll.focus[slot] ?? {x:.5,y:.5})`; always `playBounce(dollView.el)`; `panel.refresh()`.
- Home click: close panel, `goHome()`.
- Reset `onComplete`: `equipped = resetEquipped(storage, doll, categories)`; close panel; `dollView.update`; `playBounce`.
- `destroy()`: `root.replaceChildren()`. All listeners live on elements inside the screen, so nothing else needs removing; a pending hold timer is harmless because the hold button checks `isConnected` (Task 12).

- [ ] **Step 1: Add failing e2e tests**

```ts
test('2: ten tabs, five on each side', ...)          // .tab-column.left .tab count 5; .right count 5; all visible
test('4: a top takes off the dress', ...)             // dress tab → next → apply → img.layer[data-item^="dress-"] present; top tab → next → apply → no dress layer, top layer present
test('6: only one window is open at a time', ...)    // click hair tab, then lipstick tab → locator('.window.open') count 1 with data-slot lipstick
test('rapid tab taps converge on the last tab', ...) // click hair, eyeshadow, hair, nails with no waits → after 400 ms exactly one .window.open, data-slot nails; .tab.active only nails
test('tapping the active tab or the doll closes the window', ...)
test('8: home returns to selection; small viewport scrolls', ...)
  // click .btn-home → .doll-card visible; setViewportSize 800x600; evaluate scrollWidth > innerWidth && scrollHeight > innerHeight
```
- [ ] **Step 2:** Run `npm run test:e2e` → new tests and Task 12's tests FAIL.
- [ ] **Step 3:** Implement `gameScreen.ts`; replace the temporary play rendering in `main.ts`.
- [ ] **Step 4:** Run `npm run test:e2e` → all e2e tests so far PASS. Run `npm test` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat(ui): game screen with tabs, windows, header buttons"`

---

### Task 14: Network isolation, console cleanliness, child-safety checks

**Files:**
- Modify: `tests/e2e/smoke.spec.ts` (and fix any code the tests expose)

- [ ] **Step 1: Add tests**

```ts
test('9: no requests to other origins', ...)
  // page.on('request') collects urls; full session: select doll, open 3 windows, apply 2 items, reset hold, home;
  // every url either starts with 'http://localhost:4173/' or 'data:'
test('normal session logs no console errors', ...)
  // page.on('console', m => m.type() === 'error' && errors.push(m.text())); page.on('pageerror', ...); same session; expect errors []
test('child safety: no links, context menu prevented, images not draggable', ...)
  // count('a') === 0 on both screens; dispatch contextmenu on .doll → defaultPrevented true (evaluate new MouseEvent + dispatchEvent return false);
  // every img has draggable="false"
test('interactive controls are at least 56x56', ...)
  // for each of .tab, .arrow, .apply, .btn-home, .btn-reset, .doll-card: boundingBox width/height >= 56
test('both dolls load with 54 items each', ...)
  // for each card: open, open every tab, count dots + NONE → totals per doll 54 items
```
- [ ] **Step 2:** Run `npm run test:e2e` → fix whatever fails (expected candidates: a missing `draggable=false`, a stray request).
- [ ] **Step 3:** Run `npm run test:e2e` and `npm test` → all PASS.
- [ ] **Step 4: Commit** — `git commit -m "test: e2e isolation, console and child-safety checks"`

---

### Task 15: README and acceptance pass (§13)

**Files:**
- Create: `README.md`

README sections (English, concise): **Run** (`npm install`, `npm run dev`; `file://` not supported), **Build & deploy** (`npm run build`, copy `dist/` to any static host; works in a sub-folder), **Test** (`npm test`, `npx playwright install chromium`, `npm run test:e2e`), **Data layout** (manifest, categories, doll files; paths relative to `public/` — or to `dist/` after build), **Adding an item** (§9.6 steps 1–4), **Adding a doll** (doll JSON + manifest entry; must define `defaults.hair`; focus points), **Replacing art with PNG** (change extension in JSON; PNG parts 1200×2400, thumbs ≥ 320², portraits ≥ 640×960), **Layer levels** (the §4.4 table), **Exclusion rules** (§5.5), **Warning**: "`npm run generate-art` overwrites `public/data/dolls/*.json` and generated SVGs. If you edited those by hand, commit or back them up first and do not re-run the generator without checking the diff.", **Saved progress** (key `emakeup.v1`; clear site data to reset everything).

- [ ] **Step 1: Write `README.md`.**
- [ ] **Step 2: AC1 check** — `npm run build`; confirm `dist/index.html` references assets only with `./` paths: `grep -n 'src="/\|href="/' dist/index.html` → no matches.
- [ ] **Step 3: AC4 check (manual)** — `npm run preview`; open `http://localhost:4173/#/play/doll-light`; edit `dist/data/dolls/doll-light.json` changing `hair-ponytail`'s thumb to `assets/dolls/doll-light/thumbs/hair-bob.svg`; reload → the hair window shows the bob thumb in position 2. Revert the edit (rebuild).
- [ ] **Step 4: Full verification** — `npm run validate-data` (OK line), `npm test` (all pass), `npm run test:e2e` (all pass), `npm run build` (exit 0). Then run `npm run generate-art` and `git status` → no changes (determinism of committed art).
- [ ] **Step 5: Commit** — `git add README.md && git commit -m "docs: README with content authoring guide"`

---

## Spec coverage map

| Spec | Task |
|---|---|
| §2 T1–T10, §3 layout, npm scripts | 1, 9, 10 |
| §4 data model, §11.1 checks 1–10 | 2 |
| §11.1 check 11, AC6 | 9 |
| §5 rules, §6.3 normalisation, §6.4 | 3 |
| §6 persistence | 4, 13 |
| §8.2 layer order, §7.4 carousel logic, T6 routing | 5 |
| §9, §10 art, catalog, icons, defaults, focus | 6, 7, 8 |
| §7.1 global, §7.5 selection, §7.9 error screen | 10 |
| §7.7 effects, §7.8 loading, §8.1/8.3 rendering, §11.2 missing image | 11 |
| §7.3/7.4 window, §7.6 reset hold | 12, 13 |
| §7.2 layout, §7.6 home | 13 |
| §12.1 unit tests | 2, 3, 4, 5, 6–9 |
| §12.2 e2e 1–9 | 10, 12, 13, 14 |
| §12.3 manual tablet checklist | owner, after Task 15 |
| AC1–AC7 | 15 (with 9, 13, 14) |
