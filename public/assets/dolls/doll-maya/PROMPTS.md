# doll-maya - image generation prompts

New doll for the dress-up game: **Maya**, a Bratz-inspired (original) big-eyed fashion doll with warm caramel skin.
Generate the images below, save them **in this folder** with the exact file names, then tell Claude "the images are ready" and it will slice them, remove the green background, make thumbnails and wire the doll into the game.

## How it works (read once)

1. Generate the **master doll** first (prompt 0). If you do not like her, regenerate until you do - everything else copies her style.
2. For every other prompt, **attach `master-doll.png` to the request** (keep the same chat if the tool allows). The prompts say "the attached image".
3. Every image has a flat **green background (#00FF00)**. Do NOT ask for transparency - generators fake it with a checkerboard. Green is removed later by Claude.
4. Use the highest resolution the tool offers, but keep the aspect ratio. Save as **PNG** (JPG is also OK if PNG is not possible).
5. If a sheet comes out wrong (item in the wrong cell, text/labels, a doll inside it, not green, items cut off) regenerate it; do not try to fix it by hand. See the checklist under each prompt.
6. Tip: if the tool changes the doll's face/body in the sheets, add "keep the exact same art style as the attached image".

## Files you will produce (11)

| # | File | Image size | Done |
|---|------|-----------|------|
| 0 | `master-doll.png` | 1024x1536 (2:3) | [ ] |
| 1 | `sheet-hair.png` | 1536x1024 (3:2), 3x2 grid | [ ] |
| 2 | `sheet-eyeshadow.png` | 1536x1024 (3:2), 3x2 grid | [ ] |
| 3 | `sheet-lipstick.png` | 1536x1024 (3:2), 3x2 grid | [ ] |
| 4 | `sheet-nails.png` | 1536x1024 (3:2), 3x2 grid | [ ] |
| 5 | `sheet-top.png` | 1536x1024 (3:2), 3x2 grid | [ ] |
| 6 | `sheet-bottom.png` | 1536x1024 (3:2), 3x2 grid | [ ] |
| 7 | `sheet-dress.png` | 1536x1024 (3:2), 3x2 grid | [ ] |
| 8 | `sheet-shoes.png` | 1536x1024 (3:2), 3x2 grid | [ ] |
| 9 | `sheet-necklace.png` | 1536x1024 (3:2), 3x2 grid | [ ] |
| 10 | `sheet-earrings.png` | 1536x1024 (3:2), 3x2 grid | [ ] |

Cell order on every sheet: 1 2 3 on the top row, 4 5 on the bottom row, 6 empty.

---

## 0. Master doll -> `master-doll.png`

Paste this (no attachment needed):

```
Create ONE full-body character image of an original fashion-doll girl for a children's dress-up game.

Art style (must be identical in every image of this doll): glossy semi-3D cartoon fashion-doll illustration, smooth soft shading, saturated candy colours, clean crisp edges, small shiny highlights, cute and cheerful, made for a 4-year-old girl. No outlines glow, no blur, no film grain, no realism.

CHARACTER: Bratz-inspired but an ORIGINAL character (do not copy any existing doll or brand). Big head (head about 1/4.5 of the total height), small slim body. Huge almond-shaped brown eyes with long curled lashes and glossy white highlights, thin arched eyebrows, small nose, full glossy natural-pink lips with a gentle happy smile, rosy cheeks, warm caramel-brown skin. Sweet, friendly and age-appropriate - NOT sexy. No eyeshadow, no lipstick colour beyond natural pink, no nail polish, no jewellery.
HEAD: completely BALD, like a doll head before the wig is attached: smooth rounded scalp, ears visible, NO hair, NO headband, NO eyebrows missing (keep eyebrows).
OUTFIT (underwear only, plain colours): a plain WHITE tank top that covers the belly down to the hips, and plain LIGHT-GREY boxer shorts to mid-thigh. Nothing else.
POSE: straight front view, perfectly symmetrical, head level and facing the camera. Standing straight, legs straight and a little apart, BARE feet side by side with toes pointing forward. Arms hanging slightly away from the body (about 15 degrees). Hands open and relaxed, fingers together pointing down, palms toward the thighs.
FRAMING: whole body from top of head to bare feet, nothing cropped; top of head at about 4% from the top edge, soles at about 96%; body centred horizontally.
IMAGE SIZE: 1024 x 1536 px, portrait, ratio exactly 2:3 (if the tool cannot do that exactly, use 2:3 at the highest resolution it allows).
BACKGROUND: one flat solid pure green, hex #00FF00, uniform everywhere. No gradient, no floor, no shadow, no reflection, no vignette, no frame, no text, no watermark. The doll must contain NO green anywhere.
```

**Checklist (regenerate if any fails):** full body visible head to toe; bald (no hair at all); only white tank top + light-grey boxers; front view, symmetrical, arms slightly away from the body; bare feet; solid flat green background; no green on the doll; big beautiful eyes and glossy lips; looks cute and friendly, not sexy.

---

## 1. Hairstyles -> `sheet-hair.png`

Attach `master-doll.png`, then paste:

```
Use the attached image of the doll ONLY as the reference for art style, colour saturation, lighting and the size/proportions of the doll. Create ONE new image: a sheet of exactly 5 different HAIRSTYLES for the doll (hair only, like a wig seen from the front, drawn at the same size as the doll's head).

Art style (must be identical in every image of this doll): glossy semi-3D cartoon fashion-doll illustration, smooth soft shading, saturated candy colours, clean crisp edges, small shiny highlights, cute and cheerful, made for a 4-year-old girl. No outlines glow, no blur, no film grain, no realism.

SHEET LAYOUT (strict):
- Image size 1536 x 1024 px, landscape, ratio exactly 3:2 (if the tool cannot do that, use 3:2 at the highest resolution it allows).
- Imagine an invisible grid: 3 columns x 2 rows = 6 cells, each cell exactly the same size (square). Cells are numbered left to right, top to bottom: row 1 = cells 1, 2, 3; row 2 = cells 4, 5, 6.
- Put item N in cell N for N = 1..5. Cell 6 stays completely empty (just background).
- Each item appears ONCE, centred in its cell, front view, as large as possible while leaving at least 8% empty margin on every side. Items never touch each other, the cell edges or the image edges, and never overlap.
- All 5 items use the same scale and the same viewing angle.
BACKGROUND: one flat solid pure green, hex #00FF00, over the entire sheet including the empty cell. No gradient, no floor, no drop shadow, no grid lines, no borders, no numbers, no labels, no text, no watermark.
NO ITEM may be green (no lime, neon or bright green anywhere); use teal, blue or yellow instead.
CONTENT: only the items - no doll, no mannequin, no hanger, no body parts (unless said below). Any opening where the doll's body would be (neck, sleeves, waist, legs, face) must be empty and show the green background. Cute, cheerful, modest, child-friendly.

THE 5 ITEMS:
1. Long, sleek, straight jet-black hair, side-swept fringe, falling past the shoulders to mid-chest, one tiny pink hair clip.
2. High honey-blonde ponytail swinging out to the doll's right side of the head (image left side is fine for the doll's right), long curtain fringe framing the face, tied with a big pink scrunchie.
3. Big, bouncy, voluminous dark-chocolate curly hair to the shoulders, one pink flower clip on the side.
4. Two long bubblegum-pink pigtails hanging over the shoulders, short fringe, each tied with a yellow bow.
5. Lavender-purple hair in two high space buns on top of the head with a short fringe and a small yellow star clip on each bun, loose strands at the sides.

SPECIAL RULES FOR THIS SHEET:
Each hairstyle is the hair ONLY: no head, no face, no neck, no ears. The area where the face is must be an EMPTY hole showing the green background, bordered by the fringe/hairline, so the doll's face shows through later. Hair is drawn exactly as it would sit on the reference doll's head, same width as that head, with strands falling at the sides/over the shoulders where the style needs it. Glossy highlights on the hair.

OUTPUT: one image only, 3:2 landscape, 3x2 grid, 5 items in cells 1-5, cell 6 empty, flat green #00FF00 background.
```

**Checklist:** exactly 5 items in the right cells; cell 6 empty; green background everywhere; no text/numbers/grid lines/shadows; nothing touching an edge; no doll or body inside; item colours match the list.

---

## 2. Eyeshadow -> `sheet-eyeshadow.png`

Attach `master-doll.png`, then paste:

```
Use the attached image of the doll ONLY as the reference for art style, colour saturation, lighting and the size/proportions of the doll. Create ONE new image: a sheet of exactly 5 different EYESHADOW looks (makeup shapes only).

Art style (must be identical in every image of this doll): glossy semi-3D cartoon fashion-doll illustration, smooth soft shading, saturated candy colours, clean crisp edges, small shiny highlights, cute and cheerful, made for a 4-year-old girl. No outlines glow, no blur, no film grain, no realism.

SHEET LAYOUT (strict):
- Image size 1536 x 1024 px, landscape, ratio exactly 3:2 (if the tool cannot do that, use 3:2 at the highest resolution it allows).
- Imagine an invisible grid: 3 columns x 2 rows = 6 cells, each cell exactly the same size (square). Cells are numbered left to right, top to bottom: row 1 = cells 1, 2, 3; row 2 = cells 4, 5, 6.
- Put item N in cell N for N = 1..5. Cell 6 stays completely empty (just background).
- Each item appears ONCE, centred in its cell, front view, as large as possible while leaving at least 8% empty margin on every side. Items never touch each other, the cell edges or the image edges, and never overlap.
- All 5 items use the same scale and the same viewing angle.
BACKGROUND: one flat solid pure green, hex #00FF00, over the entire sheet including the empty cell. No gradient, no floor, no drop shadow, no grid lines, no borders, no numbers, no labels, no text, no watermark.
NO ITEM may be green (no lime, neon or bright green anywhere); use teal, blue or yellow instead.
CONTENT: only the items - no doll, no mannequin, no hanger, no body parts (unless said below). Any opening where the doll's body would be (neck, sleeves, waist, legs, face) must be empty and show the green background. Cute, cheerful, modest, child-friendly.

THE 5 ITEMS:
1. Baby pink with pearly glitter.
2. Lilac / soft purple with silver glitter.
3. Sky blue with white sparkles.
4. Sunny gold with fine gold glitter.
5. Coral-orange with peach shimmer.

SPECIAL RULES FOR THIS SHEET:
Each item is a PAIR of eyelid-colour shapes (left and right), spaced exactly like the two eyes of the reference doll, the pair together spanning about 85% of the cell width. Each shape is a soft crescent/almond of colour covering the eyelid up to the brow bone, with a soft gradient and a few tiny glitter sparkles. NO eyes, NO lashes, NO eyebrows, NO face, NO skin - only the coloured shapes on the green background. Both shapes are mirror images of each other.

OUTPUT: one image only, 3:2 landscape, 3x2 grid, 5 items in cells 1-5, cell 6 empty, flat green #00FF00 background.
```

**Checklist:** exactly 5 items in the right cells; cell 6 empty; green background everywhere; no text/numbers/grid lines/shadows; nothing touching an edge; no doll or body inside; item colours match the list.

---

## 3. Lipstick -> `sheet-lipstick.png`

Attach `master-doll.png`, then paste:

```
Use the attached image of the doll ONLY as the reference for art style, colour saturation, lighting and the size/proportions of the doll. Create ONE new image: a sheet of exactly 5 different LIPSTICK looks (lips only).

Art style (must be identical in every image of this doll): glossy semi-3D cartoon fashion-doll illustration, smooth soft shading, saturated candy colours, clean crisp edges, small shiny highlights, cute and cheerful, made for a 4-year-old girl. No outlines glow, no blur, no film grain, no realism.

SHEET LAYOUT (strict):
- Image size 1536 x 1024 px, landscape, ratio exactly 3:2 (if the tool cannot do that, use 3:2 at the highest resolution it allows).
- Imagine an invisible grid: 3 columns x 2 rows = 6 cells, each cell exactly the same size (square). Cells are numbered left to right, top to bottom: row 1 = cells 1, 2, 3; row 2 = cells 4, 5, 6.
- Put item N in cell N for N = 1..5. Cell 6 stays completely empty (just background).
- Each item appears ONCE, centred in its cell, front view, as large as possible while leaving at least 8% empty margin on every side. Items never touch each other, the cell edges or the image edges, and never overlap.
- All 5 items use the same scale and the same viewing angle.
BACKGROUND: one flat solid pure green, hex #00FF00, over the entire sheet including the empty cell. No gradient, no floor, no drop shadow, no grid lines, no borders, no numbers, no labels, no text, no watermark.
NO ITEM may be green (no lime, neon or bright green anywhere); use teal, blue or yellow instead.
CONTENT: only the items - no doll, no mannequin, no hanger, no body parts (unless said below). Any opening where the doll's body would be (neck, sleeves, waist, legs, face) must be empty and show the green background. Cute, cheerful, modest, child-friendly.

THE 5 ITEMS:
1. Bubblegum pink, glossy.
2. Classic cherry red, glossy.
3. Coral, glossy with tiny sparkles.
4. Berry / plum, glossy.
5. Peach-nude with a clear shiny gloss and a few gold sparkles.

SPECIAL RULES FOR THIS SHEET:
Each item is ONE pair of lips only (upper and lower lip), front view, gentle happy closed smile, the same shape, thickness and width as the reference doll's mouth, drawn large (about 70% of the cell width), glossy with a bright highlight. NO face, NO skin around it, NO teeth - only the lips on the green background. The lips are the same shape in all 5, only colour and finish differ.

OUTPUT: one image only, 3:2 landscape, 3x2 grid, 5 items in cells 1-5, cell 6 empty, flat green #00FF00 background.
```

**Checklist:** exactly 5 items in the right cells; cell 6 empty; green background everywhere; no text/numbers/grid lines/shadows; nothing touching an edge; no doll or body inside; item colours match the list.

---

## 4. Nail polish (one hand) -> `sheet-nails.png`

Attach `master-doll.png`, then paste:

```
Use the attached image of the doll ONLY as the reference for art style, colour saturation, lighting and the size/proportions of the doll. Create ONE new image: a sheet of exactly 5 different HANDS with painted nails (ONE hand per cell).

Art style (must be identical in every image of this doll): glossy semi-3D cartoon fashion-doll illustration, smooth soft shading, saturated candy colours, clean crisp edges, small shiny highlights, cute and cheerful, made for a 4-year-old girl. No outlines glow, no blur, no film grain, no realism.

SHEET LAYOUT (strict):
- Image size 1536 x 1024 px, landscape, ratio exactly 3:2 (if the tool cannot do that, use 3:2 at the highest resolution it allows).
- Imagine an invisible grid: 3 columns x 2 rows = 6 cells, each cell exactly the same size (square). Cells are numbered left to right, top to bottom: row 1 = cells 1, 2, 3; row 2 = cells 4, 5, 6.
- Put item N in cell N for N = 1..5. Cell 6 stays completely empty (just background).
- Each item appears ONCE, centred in its cell, front view, as large as possible while leaving at least 8% empty margin on every side. Items never touch each other, the cell edges or the image edges, and never overlap.
- All 5 items use the same scale and the same viewing angle.
BACKGROUND: one flat solid pure green, hex #00FF00, over the entire sheet including the empty cell. No gradient, no floor, no drop shadow, no grid lines, no borders, no numbers, no labels, no text, no watermark.
NO ITEM may be green (no lime, neon or bright green anywhere); use teal, blue or yellow instead.
CONTENT: only the items - no doll, no mannequin, no hanger, no body parts (unless said below). Any opening where the doll's body would be (neck, sleeves, waist, legs, face) must be empty and show the green background. Cute, cheerful, modest, child-friendly.

THE 5 ITEMS:
1. Pastel pink nails.
2. Cherry red nails.
3. Lilac nails with fine glitter.
4. Sky-blue nails.
5. Golden-yellow nails with tiny white dots.

SPECIAL RULES FOR THIS SHEET:
Each item is ONE hand only: the doll's hand that appears on the LEFT side of the reference image. Draw it in the exact same pose, same angle, same proportions and EXACTLY the same skin colour as the reference doll's hand (relaxed, fingers together pointing down, palm toward the body), ending at the wrist with a clean straight cut (no arm). Hand height is about 80% of the cell height. The ONLY difference between the 5 hands is the nail polish: neatly painted, glossy, short rounded nails.

OUTPUT: one image only, 3:2 landscape, 3x2 grid, 5 items in cells 1-5, cell 6 empty, flat green #00FF00 background.
```

**Checklist:** exactly 5 items in the right cells; cell 6 empty; green background everywhere; no text/numbers/grid lines/shadows; nothing touching an edge; no doll or body inside; item colours match the list.

---

## 5. Tops -> `sheet-top.png`

Attach `master-doll.png`, then paste:

```
Use the attached image of the doll ONLY as the reference for art style, colour saturation, lighting and the size/proportions of the doll. Create ONE new image: a sheet of exactly 5 different TOPS (shirts) worn by the doll, shown as if worn on an invisible body.

Art style (must be identical in every image of this doll): glossy semi-3D cartoon fashion-doll illustration, smooth soft shading, saturated candy colours, clean crisp edges, small shiny highlights, cute and cheerful, made for a 4-year-old girl. No outlines glow, no blur, no film grain, no realism.

SHEET LAYOUT (strict):
- Image size 1536 x 1024 px, landscape, ratio exactly 3:2 (if the tool cannot do that, use 3:2 at the highest resolution it allows).
- Imagine an invisible grid: 3 columns x 2 rows = 6 cells, each cell exactly the same size (square). Cells are numbered left to right, top to bottom: row 1 = cells 1, 2, 3; row 2 = cells 4, 5, 6.
- Put item N in cell N for N = 1..5. Cell 6 stays completely empty (just background).
- Each item appears ONCE, centred in its cell, front view, as large as possible while leaving at least 8% empty margin on every side. Items never touch each other, the cell edges or the image edges, and never overlap.
- All 5 items use the same scale and the same viewing angle.
BACKGROUND: one flat solid pure green, hex #00FF00, over the entire sheet including the empty cell. No gradient, no floor, no drop shadow, no grid lines, no borders, no numbers, no labels, no text, no watermark.
NO ITEM may be green (no lime, neon or bright green anywhere); use teal, blue or yellow instead.
CONTENT: only the items - no doll, no mannequin, no hanger, no body parts (unless said below). Any opening where the doll's body would be (neck, sleeves, waist, legs, face) must be empty and show the green background. Cute, cheerful, modest, child-friendly.

THE 5 ITEMS:
1. Pink short-sleeve T-shirt with one big sparkly heart on the front.
2. Sunny-yellow T-shirt with a small rainbow on the front.
3. Sky-blue sleeveless top with a little ruffle at the neckline and silver sparkles.
4. White long-sleeve top with pink horizontal stripes.
5. Coral puffy-sleeve blouse with white polka dots and a small bow at the collar.

SPECIAL RULES FOR THIS SHEET:
Draw each top the way it looks when worn, front view, with its natural 3D shape (fabric slightly puffed), at the proportions of the reference doll's torso: shoulder width, sleeve length and hip-length hem matching the doll. The neckline, sleeve openings and bottom opening are EMPTY (green shows through) because the body is invisible. Tops must cover the belly (modest, hem at the hips).

OUTPUT: one image only, 3:2 landscape, 3x2 grid, 5 items in cells 1-5, cell 6 empty, flat green #00FF00 background.
```

**Checklist:** exactly 5 items in the right cells; cell 6 empty; green background everywhere; no text/numbers/grid lines/shadows; nothing touching an edge; no doll or body inside; item colours match the list.

---

## 6. Bottoms -> `sheet-bottom.png`

Attach `master-doll.png`, then paste:

```
Use the attached image of the doll ONLY as the reference for art style, colour saturation, lighting and the size/proportions of the doll. Create ONE new image: a sheet of exactly 5 different BOTTOMS (skirts, trousers, shorts) worn by the doll, shown as if worn on an invisible body.

Art style (must be identical in every image of this doll): glossy semi-3D cartoon fashion-doll illustration, smooth soft shading, saturated candy colours, clean crisp edges, small shiny highlights, cute and cheerful, made for a 4-year-old girl. No outlines glow, no blur, no film grain, no realism.

SHEET LAYOUT (strict):
- Image size 1536 x 1024 px, landscape, ratio exactly 3:2 (if the tool cannot do that, use 3:2 at the highest resolution it allows).
- Imagine an invisible grid: 3 columns x 2 rows = 6 cells, each cell exactly the same size (square). Cells are numbered left to right, top to bottom: row 1 = cells 1, 2, 3; row 2 = cells 4, 5, 6.
- Put item N in cell N for N = 1..5. Cell 6 stays completely empty (just background).
- Each item appears ONCE, centred in its cell, front view, as large as possible while leaving at least 8% empty margin on every side. Items never touch each other, the cell edges or the image edges, and never overlap.
- All 5 items use the same scale and the same viewing angle.
BACKGROUND: one flat solid pure green, hex #00FF00, over the entire sheet including the empty cell. No gradient, no floor, no drop shadow, no grid lines, no borders, no numbers, no labels, no text, no watermark.
NO ITEM may be green (no lime, neon or bright green anywhere); use teal, blue or yellow instead.
CONTENT: only the items - no doll, no mannequin, no hanger, no body parts (unless said below). Any opening where the doll's body would be (neck, sleeves, waist, legs, face) must be empty and show the green background. Cute, cheerful, modest, child-friendly.

THE 5 ITEMS:
1. Blue denim jeans with sparkly pockets.
2. Pink tulle tutu skirt, fluffy, knee length.
3. Purple leggings with silver stars, ankle length.
4. White and sky-blue pleated skirt, knee length.
5. Sunny-yellow shorts with a small white flower pattern, above the knee.

SPECIAL RULES FOR THIS SHEET:
Draw each bottom the way it looks when worn, front view, with its natural 3D shape, proportioned to the reference doll's hips and legs: waistband width equals the doll's waist/hip width, legs/hem at the proper length. The waist opening and the leg openings are EMPTY (green shows through). Modest lengths (no micro-skirts). For trousers/leggings show both legs with a small gap between them.

OUTPUT: one image only, 3:2 landscape, 3x2 grid, 5 items in cells 1-5, cell 6 empty, flat green #00FF00 background.
```

**Checklist:** exactly 5 items in the right cells; cell 6 empty; green background everywhere; no text/numbers/grid lines/shadows; nothing touching an edge; no doll or body inside; item colours match the list.

---

## 7. Dresses -> `sheet-dress.png`

Attach `master-doll.png`, then paste:

```
Use the attached image of the doll ONLY as the reference for art style, colour saturation, lighting and the size/proportions of the doll. Create ONE new image: a sheet of exactly 5 different DRESSES worn by the doll, shown as if worn on an invisible body.

Art style (must be identical in every image of this doll): glossy semi-3D cartoon fashion-doll illustration, smooth soft shading, saturated candy colours, clean crisp edges, small shiny highlights, cute and cheerful, made for a 4-year-old girl. No outlines glow, no blur, no film grain, no realism.

SHEET LAYOUT (strict):
- Image size 1536 x 1024 px, landscape, ratio exactly 3:2 (if the tool cannot do that, use 3:2 at the highest resolution it allows).
- Imagine an invisible grid: 3 columns x 2 rows = 6 cells, each cell exactly the same size (square). Cells are numbered left to right, top to bottom: row 1 = cells 1, 2, 3; row 2 = cells 4, 5, 6.
- Put item N in cell N for N = 1..5. Cell 6 stays completely empty (just background).
- Each item appears ONCE, centred in its cell, front view, as large as possible while leaving at least 8% empty margin on every side. Items never touch each other, the cell edges or the image edges, and never overlap.
- All 5 items use the same scale and the same viewing angle.
BACKGROUND: one flat solid pure green, hex #00FF00, over the entire sheet including the empty cell. No gradient, no floor, no drop shadow, no grid lines, no borders, no numbers, no labels, no text, no watermark.
NO ITEM may be green (no lime, neon or bright green anywhere); use teal, blue or yellow instead.
CONTENT: only the items - no doll, no mannequin, no hanger, no body parts (unless said below). Any opening where the doll's body would be (neck, sleeves, waist, legs, face) must be empty and show the green background. Cute, cheerful, modest, child-friendly.

THE 5 ITEMS:
1. Pink princess ball gown with a sparkly bodice and a big tulle skirt, short puffy sleeves.
2. Rainbow sparkly sundress with thin straps and a flared skirt.
3. Royal-blue party dress with silver sparkles and a little bow at the waist.
4. Red dress with white polka dots, short sleeves, flared skirt.
5. Sunny-yellow sundress with sunflowers and thin straps.

SPECIAL RULES FOR THIS SHEET:
Draw each dress the way it looks when worn, front view, full 3D shape, from the shoulders down to mid-calf at the proportions of the reference doll (shoulder width and waist match the doll). Neckline, arm openings and the hem opening are EMPTY (green shows through). Modest and princess-like. Because dresses are tall, draw them smaller if needed so they fit inside the cell with the margin.

OUTPUT: one image only, 3:2 landscape, 3x2 grid, 5 items in cells 1-5, cell 6 empty, flat green #00FF00 background.
```

**Checklist:** exactly 5 items in the right cells; cell 6 empty; green background everywhere; no text/numbers/grid lines/shadows; nothing touching an edge; no doll or body inside; item colours match the list.

---

## 8. Shoes -> `sheet-shoes.png`

Attach `master-doll.png`, then paste:

```
Use the attached image of the doll ONLY as the reference for art style, colour saturation, lighting and the size/proportions of the doll. Create ONE new image: a sheet of exactly 5 different SHOES, one PAIR per cell.

Art style (must be identical in every image of this doll): glossy semi-3D cartoon fashion-doll illustration, smooth soft shading, saturated candy colours, clean crisp edges, small shiny highlights, cute and cheerful, made for a 4-year-old girl. No outlines glow, no blur, no film grain, no realism.

SHEET LAYOUT (strict):
- Image size 1536 x 1024 px, landscape, ratio exactly 3:2 (if the tool cannot do that, use 3:2 at the highest resolution it allows).
- Imagine an invisible grid: 3 columns x 2 rows = 6 cells, each cell exactly the same size (square). Cells are numbered left to right, top to bottom: row 1 = cells 1, 2, 3; row 2 = cells 4, 5, 6.
- Put item N in cell N for N = 1..5. Cell 6 stays completely empty (just background).
- Each item appears ONCE, centred in its cell, front view, as large as possible while leaving at least 8% empty margin on every side. Items never touch each other, the cell edges or the image edges, and never overlap.
- All 5 items use the same scale and the same viewing angle.
BACKGROUND: one flat solid pure green, hex #00FF00, over the entire sheet including the empty cell. No gradient, no floor, no drop shadow, no grid lines, no borders, no numbers, no labels, no text, no watermark.
NO ITEM may be green (no lime, neon or bright green anywhere); use teal, blue or yellow instead.
CONTENT: only the items - no doll, no mannequin, no hanger, no body parts (unless said below). Any opening where the doll's body would be (neck, sleeves, waist, legs, face) must be empty and show the green background. Cute, cheerful, modest, child-friendly.

THE 5 ITEMS:
1. White sneakers with pink laces and a pink sole.
2. Pink ballet flats with small bows.
3. Red Mary Janes with a strap and shiny buckle.
4. Silver sparkly sandals with a small flower on the strap.
5. Sky-blue rain boots with little yellow ducks.

SPECIAL RULES FOR THIS SHEET:
Each item is a PAIR of shoes (left and right) seen from the front, standing side by side, toes pointing forward, spaced apart exactly like the bare feet of the reference doll (a small gap between them), both at the same size as the doll's feet scaled up so the pair spans about 75% of the cell width. NO feet, NO legs, NO socks showing - only the shoes (boots may have an empty top opening).

OUTPUT: one image only, 3:2 landscape, 3x2 grid, 5 items in cells 1-5, cell 6 empty, flat green #00FF00 background.
```

**Checklist:** exactly 5 items in the right cells; cell 6 empty; green background everywhere; no text/numbers/grid lines/shadows; nothing touching an edge; no doll or body inside; item colours match the list.

---

## 9. Necklaces -> `sheet-necklace.png`

Attach `master-doll.png`, then paste:

```
Use the attached image of the doll ONLY as the reference for art style, colour saturation, lighting and the size/proportions of the doll. Create ONE new image: a sheet of exactly 5 different NECKLACES worn by the doll, shown as if worn on an invisible neck.

Art style (must be identical in every image of this doll): glossy semi-3D cartoon fashion-doll illustration, smooth soft shading, saturated candy colours, clean crisp edges, small shiny highlights, cute and cheerful, made for a 4-year-old girl. No outlines glow, no blur, no film grain, no realism.

SHEET LAYOUT (strict):
- Image size 1536 x 1024 px, landscape, ratio exactly 3:2 (if the tool cannot do that, use 3:2 at the highest resolution it allows).
- Imagine an invisible grid: 3 columns x 2 rows = 6 cells, each cell exactly the same size (square). Cells are numbered left to right, top to bottom: row 1 = cells 1, 2, 3; row 2 = cells 4, 5, 6.
- Put item N in cell N for N = 1..5. Cell 6 stays completely empty (just background).
- Each item appears ONCE, centred in its cell, front view, as large as possible while leaving at least 8% empty margin on every side. Items never touch each other, the cell edges or the image edges, and never overlap.
- All 5 items use the same scale and the same viewing angle.
BACKGROUND: one flat solid pure green, hex #00FF00, over the entire sheet including the empty cell. No gradient, no floor, no drop shadow, no grid lines, no borders, no numbers, no labels, no text, no watermark.
NO ITEM may be green (no lime, neon or bright green anywhere); use teal, blue or yellow instead.
CONTENT: only the items - no doll, no mannequin, no hanger, no body parts (unless said below). Any opening where the doll's body would be (neck, sleeves, waist, legs, face) must be empty and show the green background. Cute, cheerful, modest, child-friendly.

THE 5 ITEMS:
1. Gold chain with a big sparkly heart pendant.
2. Single strand of shiny white pearls.
3. Rainbow bead necklace with big round colourful beads.
4. Silver chain with a big star pendant.
5. Garland of pink and white flowers.

SPECIAL RULES FOR THIS SHEET:
Draw each necklace as it hangs when worn, front view, in the natural U-curve of a necklace on a neck, with the chain/string fully visible and any pendant at the bottom of the curve. The neck area inside the curve is EMPTY (green). Width of the necklace about 80% of the cell width, thick and chunky enough to be seen clearly by a small child.

OUTPUT: one image only, 3:2 landscape, 3x2 grid, 5 items in cells 1-5, cell 6 empty, flat green #00FF00 background.
```

**Checklist:** exactly 5 items in the right cells; cell 6 empty; green background everywhere; no text/numbers/grid lines/shadows; nothing touching an edge; no doll or body inside; item colours match the list.

---

## 10. Earrings -> `sheet-earrings.png`

Attach `master-doll.png`, then paste:

```
Use the attached image of the doll ONLY as the reference for art style, colour saturation, lighting and the size/proportions of the doll. Create ONE new image: a sheet of exactly 5 different EARRINGS (ONE earring per cell).

Art style (must be identical in every image of this doll): glossy semi-3D cartoon fashion-doll illustration, smooth soft shading, saturated candy colours, clean crisp edges, small shiny highlights, cute and cheerful, made for a 4-year-old girl. No outlines glow, no blur, no film grain, no realism.

SHEET LAYOUT (strict):
- Image size 1536 x 1024 px, landscape, ratio exactly 3:2 (if the tool cannot do that, use 3:2 at the highest resolution it allows).
- Imagine an invisible grid: 3 columns x 2 rows = 6 cells, each cell exactly the same size (square). Cells are numbered left to right, top to bottom: row 1 = cells 1, 2, 3; row 2 = cells 4, 5, 6.
- Put item N in cell N for N = 1..5. Cell 6 stays completely empty (just background).
- Each item appears ONCE, centred in its cell, front view, as large as possible while leaving at least 8% empty margin on every side. Items never touch each other, the cell edges or the image edges, and never overlap.
- All 5 items use the same scale and the same viewing angle.
BACKGROUND: one flat solid pure green, hex #00FF00, over the entire sheet including the empty cell. No gradient, no floor, no drop shadow, no grid lines, no borders, no numbers, no labels, no text, no watermark.
NO ITEM may be green (no lime, neon or bright green anywhere); use teal, blue or yellow instead.
CONTENT: only the items - no doll, no mannequin, no hanger, no body parts (unless said below). Any opening where the doll's body would be (neck, sleeves, waist, legs, face) must be empty and show the green background. Cute, cheerful, modest, child-friendly.

THE 5 ITEMS:
1. Big gold hoop earring.
2. Pink heart drop earring.
3. Pearl earring: a pearl stud with a pearl drop below.
4. Yellow star drop earring.
5. White and yellow daisy flower earring.

SPECIAL RULES FOR THIS SHEET:
Each item is ONE single earring only (it will be mirrored for the other ear later), front view, hanging straight down, drawn LARGE: about 70% of the cell height, shiny with highlights. Include the small post/hook at the top. NO ear, NO face, NO skin.

OUTPUT: one image only, 3:2 landscape, 3x2 grid, 5 items in cells 1-5, cell 6 empty, flat green #00FF00 background.
```

**Checklist:** exactly 5 items in the right cells; cell 6 empty; green background everywhere; no text/numbers/grid lines/shadows; nothing touching an edge; no doll or body inside; item colours match the list.

---

## After generating

Put all 11 files in `public/assets/dolls/doll-maya/` and tell Claude. If one sheet keeps failing, send it anyway with a note - Claude can usually fix small problems.

Note: this folder is served with the game, so this file also ends up in `dist/`. It is harmless; delete it before publishing if you prefer.
