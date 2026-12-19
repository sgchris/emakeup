# Doll image prompts (generic template)

Used by `generate_new_doll.py` for **every** doll. Nothing here is specific to one girl: her looks come from the
script's questions and are substituted into the `{{PLACEHOLDERS}}`.

## How the images are made

1. **Master doll** (`MASTER`): one bald, symmetric, front-view doll in plain underwear on a flat green background.
2. **Try-on renders** (`TRYON`): the master doll is attached as the reference and the generator is asked to return the
   *same image* with the doll wearing the requested items. The slicer then cuts every item out by subtracting the bare
   master doll. Because the items are drawn **on the doll**, they fit her body, show only their outer front surface
   (never an inside/back view), sit exactly where they belong and shoes are on her feet.
   **Batching:** one render shows several items of *different* categories at once (e.g. hair + shoes). Only
   categories whose body zones cannot overlap share a render (`group` and `roi` in `catalog.json`, checked by
   `validate_catalog`), so every item is still cut out of its own zone. Hair, top, dress and necklace zones overlap
   each other, which is why a doll with 5 items per category needs at least 20 renders.
   **Painted, not drawn:** lipstick, eyeshadow and nail colours are never sent to the generator: they are painted
   offline from the master doll (`landmarks.py`, `"paint"` in `catalog.json`).
3. Every render goes through automatic quality gates (`qa.py`): the doll must be unchanged, the background flat green,
   hair left/right symmetric, tops/bottoms/dresses must hide the master's tank top / boxers, shoes must sit on the feet.
   A rejected item is drawn once more with a short instruction describing what was wrong (`qa.advice`); the zone of each
   item is also given to the generator as image percentages (`zone x ..%-..%, y ..%-..%`).

## Placeholders

| Placeholder | Filled from |
|---|---|
| `{{DOLL_NAME}}` | the doll's name |
| `{{SKIN}}` `{{BODY}}` `{{FACE}}` `{{EYES}}` | the script's questions (skin tone, body size, face type, eye colour) |
| `{{ITEMS}}` | bullet list of the items of this render: category, where it goes (`area`), name and description from `catalog.json` |
| `{{ITEM_RULES}}` | the `RULES:<slot>` blocks below of every category present in the render |
| `{{STYLE}}` `{{BACKGROUND}}` `{{TRYON_RULES}}` | the shared fragments below (written once, included everywhere) |

Heading format the script parses: `## KEY -> optional note` followed by one fenced block. A leftover `{{...}}` after
substitution is a hard error.

---

## STYLE

```
Art style (identical in every image of this doll): glossy semi-3D cartoon fashion-doll illustration, smooth soft shading, saturated candy colours, clean crisp edges, small shiny highlights, cute and cheerful, made for a 4-year-old girl. No glow, no blur, no film grain, no realism.
```

## BACKGROUND

```
BACKGROUND: one flat solid pure green, hex #00FF00, uniform everywhere. No gradient, no floor, no shadow, no reflection, no vignette, no frame, no text, no watermark. Neither the doll nor anything she wears may contain any green (no lime, neon or bright green anywhere; use teal, blue or yellow instead).
```

## TRYON_RULES

```
GOLDEN RULE: return the SAME image as the attached reference, with exactly ONE change: the doll now wears the item(s) listed below, and NOTHING else changes.
- Several items may be requested at once: wear ALL of them together, each one only in its own area (never swap or merge areas). If only one item is listed, it is the only change.
- Same canvas size and same framing. The doll stays at exactly the same position and scale: do NOT move, resize, rotate, crop or re-pose her.
- Same face, eyes, eyebrows, skin colour, bald head (unless the item is hair), arms, hands, legs, bare feet, white tank top and light-grey boxer shorts, wherever the item does not cover them. Every pixel the item does not touch stays IDENTICAL to the reference.
- The item is drawn as it really looks WORN on this body, front view: it wraps the doll's real shoulders, chest, waist, hips, legs, feet or head tightly and follows their exact shape and width. Nothing hangs away from the body, nothing floats, nothing is too big or too small.
- Show ONLY the outer visible surface seen from the front. NEVER show the inside, the lining, the back of the garment, a hollow opening, a flat lay-out, a hanger or a mannequin. Where the doll's own body is visible (neck, arms, legs, feet, face) you see HER skin, not the inside of the clothes.
- Perfectly symmetric left/right whenever the item itself is symmetric.
- Modest and child-friendly. Nothing else is added: no extra accessories, no text, no background objects.
```

---

## RULES:hair

```
HAIR RULES: a wig-like hairstyle sitting on the bald scalp, front view. The hairstyle must be STRICTLY SYMMETRIC: the left half is an exact mirror image of the right half (same shape, length, volume and decorations on both sides, centred parting, fringe cut straight). Nothing is swept, tilted or swinging to one side; no one-sided clips or bows (only matching pairs); no asymmetric fringe. The hairline sits on the doll's forehead, the face, eyes, eyebrows and ears stay uncovered and unchanged. Hair strands that fall over the shoulders must follow the doll's shoulders and fall equally on both sides. Glossy highlights on the hair. The hair ends at the chest or shoulder blades at the very longest, never below the waist.
```

## RULES:eyeshadow

```
MAKEUP RULES: eyeshadow only, painted on both upper eyelids up to the brow bone, a soft gradient with a few tiny sparkles, symmetric on both eyes. The eyes, lashes, eyebrows and everything else stay exactly the same.
```

## RULES:lipstick

```
MAKEUP RULES: change ONLY the colour and finish of the lips, exactly inside the existing lip shape (same shape, size and gentle smile). Nothing else on the face changes.
```

## RULES:nails

```
NAIL RULES: neatly painted, glossy, short rounded nails on ALL ten fingers of both hands. The hands, fingers and pose stay exactly the same; only the fingernails change colour.
```

## RULES:bottom

```
BOTTOM RULES: worn on the hips and legs over the grey boxer shorts. The waistband sits at the natural waist, exactly where the boxer waistband is, and completely covers the boxers (no grey boxer showing at the hips or thighs). Seen from the FRONT only: show the outside of the front of the garment, never the inside of the waistband or the back panel. The legs of trousers/leggings/shorts follow the doll's real legs: same width and the same gap between the legs as the bare legs; the garment ends at the described length and the bare feet remain visible. Skirts hang from the waist and cover the boxers. Modest length (no micro-skirts, at least mid-thigh). The tank top stays as it is unless a top is described.
```

## RULES:top

```
TOP RULES: worn over the torso, replacing the white tank top (the tank top must not be visible any more; the grey boxers stay). It fits the doll's real shoulders, chest and waist, covers the belly and ends at the hips (hem at or below the old tank-top hem, never shorter). Round neckline shows the doll's neck and collarbone skin, NOT the inside back of the garment. Sleeves, if any, lie along the doll's arms and follow the arm pose; a sleeveless top leaves the arms bare. The doll's arms and hands stay exactly the same.
```

## RULES:dress

```
DRESS RULES: worn instead of the white tank top AND the boxer shorts: it fits the doll's real shoulders and waist, covers the whole torso and hips, and the skirt falls from the waist to the described length (no grey boxer or white tank visible anywhere). Neckline shows the doll's skin, never the inside of the dress; sleeves/straps follow the doll's arms. Modest and princess-like. Legs below the hem and the bare feet remain exactly as in the reference. Front view, outside surface only.
```

## RULES:shoes

```
SHOE RULES: both shoes are worn on the doll's bare feet, exactly where her feet are (same position, same size, toes pointing forward, side by side with the same gap). Draw only the outside of the shoes as seen from the front when worn: the upper, laces/straps/bows and the sole edge. Do NOT show the inside of the shoe, the insole, the heel counter or a top-down view; the foot opening is hidden by the doll's ankle/leg. Boots follow the doll's legs and end at the described height. Shoes must not be bigger than the doll's feet by more than a thin edge and must stand on the same ground line as her soles. Her legs, bare skin above the shoes and everything else stay exactly the same.
```

## RULES:necklace

```
NECKLACE RULES: worn around the doll's neck, hanging in the natural U-curve over her collarbone and upper chest, lying ON the doll and her white tank top. The chain/string is fully visible, the pendant at the bottom of the curve, no lower than the middle of her chest (well above the waist). Chunky and clear enough for a small child to see. Nothing else changes.
```

## RULES:earrings

```
EARRING RULES: one earring in each ear, hanging from the earlobe, never longer than the jawline (they must not reach her shoulders), a matching pair (the right one is the mirror image of the left one). Front view, shiny with highlights. Her ears, face and hair-free head stay exactly the same.
```

---

## MASTER -> master-doll.png

Pasted by the script with the answers substituted (no attachment needed):

```
Create ONE full-body character image of an original fashion-doll girl named {{DOLL_NAME}} for a children's dress-up game.

{{STYLE}}

CHARACTER: Bratz-inspired but an ORIGINAL character (do not copy any existing doll or brand). Big head (head about 1/4.5 of the total height), {{BODY}}. Huge almond-shaped {{EYES}} eyes with long curled lashes and glossy white highlights, thin arched eyebrows, {{FACE}}, small nose, full glossy natural-pink lips with a gentle happy smile, rosy cheeks, {{SKIN}}. Sweet, friendly and age-appropriate - NOT sexy. No eyeshadow, no lipstick colour beyond natural pink, no nail polish, no jewellery.
HEAD: completely BALD, like a doll head before the wig is attached: smooth rounded scalp, ears visible, NO hair, NO headband. Keep the eyebrows.
OUTFIT (underwear only, plain colours): a plain WHITE tank top that covers the belly down to the hips, and plain LIGHT-GREY boxer shorts to mid-thigh. Nothing else.
POSE: straight front view, perfectly symmetrical (the left half is a mirror image of the right half), head level and facing the camera. Standing straight, legs straight and a little apart with a clear gap between them, BARE feet side by side with toes pointing forward. Arms hanging slightly away from the body (about 15 degrees), identical on both sides. Hands open and relaxed, fingers together pointing down, palms toward the thighs.
FRAMING: whole body from top of head to bare feet, nothing cropped; top of head at about 4% from the top edge, soles at about 96%; body centred horizontally.
IMAGE SIZE: portrait, ratio exactly 2:3 (if the tool cannot do that exactly, use 2:3 at the highest resolution it allows).

{{BACKGROUND}}
```

**Checklist (checked automatically, but look at it too):** full body visible head to toe; bald; only white tank top + light-grey boxers; front view, symmetrical; bare feet; flat green background; no green on the doll; big beautiful eyes and glossy lips; cute and friendly, not sexy.

---

## TRYON -> renders/<item-id>.png

Run once per render batch with `master-doll.png` attached (`{{ITEMS}}` has one line per item):

```
The attached image is the reference doll {{DOLL_NAME}}. Create ONE new image of her wearing ALL of the following, each in its own place and nothing else:
{{ITEMS}}

{{TRYON_RULES}}

{{ITEM_RULES}}

{{STYLE}}

{{BACKGROUND}}
OUTPUT: one image, same size and ratio as the reference, the same doll in exactly the same place, wearing only the listed item(s).
```
