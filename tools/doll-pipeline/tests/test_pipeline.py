"""Tests for the doll pipeline on a synthetic doll (stdlib unittest, needs Pillow + numpy).

Run: python tools/doll-pipeline/tests/test_pipeline.py
"""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from PIL import Image, ImageDraw  # noqa: E402

import qa  # noqa: E402
import copy  # noqa: E402

import numpy as np  # noqa: E402

from common import (GREEN, Master, _affine, extract, extract_slot, generated_items, load_catalog,  # noqa: E402
                    plan_batches, prepare, recolor_layer, render_name, rois_of, thumbnail, validate_catalog)
import generate_new_doll as gen  # noqa: E402
import landmarks  # noqa: E402

W, H = 416, 624
SKIN, WHITE, GREY = (222, 170, 130), (250, 250, 250), (170, 170, 175)
CATS = load_catalog()["categories"]


def make_master() -> Image.Image:
    im = Image.new("RGB", (W, H), GREEN)
    d = ImageDraw.Draw(im)
    d.ellipse((138, 30, 278, 194), fill=SKIN)                 # head (rows 30..194)
    d.rectangle((193, 190, 223, 215), fill=SKIN)              # neck
    d.rectangle((120, 205, 150, 380), fill=SKIN)              # arms
    d.rectangle((266, 205, 296, 380), fill=SKIN)
    d.rectangle((150, 205, 266, 340), fill=WHITE)             # tank top
    d.rectangle((160, 385, 200, 594), fill=SKIN)              # legs
    d.rectangle((216, 385, 256, 594), fill=SKIN)
    d.rectangle((152, 340, 202, 392), fill=GREY)              # boxers
    d.rectangle((214, 340, 264, 392), fill=GREY)
    d.rectangle((150, 554, 205, 594), fill=SKIN)              # feet
    d.rectangle((211, 554, 266, 594), fill=SKIN)
    return im


def render_with(draw_fn, shift=(0, 0), scale=1.0) -> Image.Image:
    im = make_master()
    draw_fn(ImageDraw.Draw(im))
    if shift != (0, 0) or scale != 1.0:
        im = _affine(im, scale, shift[0], shift[1], GREEN)
    return im


class PipelineTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.path = Path(cls.tmp.name) / "master-doll.png"
        make_master().save(cls.path)
        cls.master = Master(cls.path)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def run_item(self, slot, draw_fn, **kw):
        spec = CATS[slot]
        result = extract(render_with(draw_fn, **kw), self.master, spec)
        return result, qa.check_item(self.master, result, slot, spec)

    # -- master ------------------------------------------------------------
    def test_master_ok(self):
        self.assertEqual(qa.check_master(self.path), [])

    def test_master_asymmetric_rejected(self):
        im = make_master()
        ImageDraw.Draw(im).rectangle((296, 205, 370, 300), fill=SKIN)   # extra arm on one side
        p = Path(self.tmp.name) / "asym.png"
        im.save(p)
        self.assertTrue(any("symmetric" in x for x in qa.check_master(p)))

    def test_master_cropped_rejected(self):
        im = Image.new("RGB", (W, H), GREEN)
        ImageDraw.Draw(im).rectangle((150, 0, 266, H - 1), fill=SKIN)
        p = Path(self.tmp.name) / "crop.png"
        im.save(p)
        self.assertTrue(qa.check_master(p))

    # -- extraction + fit --------------------------------------------------
    def test_top_fits_even_when_render_is_shifted_and_scaled(self):
        shirt = lambda d: d.rectangle((140, 205, 276, 345), fill=(240, 90, 150))
        result, problems = self.run_item("top", shirt, shift=(3, -2), scale=1.01)
        self.assertEqual(problems, [])
        # the layer is the shirt only: no head, no legs
        mask = result["mask"]
        self.assertGreater(mask[260:300, 170:250].mean(), 0.95)
        self.assertEqual(mask[:150].sum(), 0)
        self.assertEqual(mask[420:].sum(), 0)

    def test_short_top_rejected(self):
        short = lambda d: d.rectangle((140, 205, 276, 262), fill=(240, 90, 150))
        _, problems = self.run_item("top", short)
        self.assertTrue(any("cover the torso" in p for p in problems), problems)

    def test_white_top_on_white_tank_has_no_holes(self):
        """A white top with pink stripes sits on the white tank top: the white stripes do not
        differ from the master, but they must still belong to the item (fill_white)."""
        def striped(d):
            d.rectangle((140, 205, 276, 345), fill=WHITE)
            for y in range(212, 340, 24):
                d.rectangle((140, y, 276, y + 8), fill=(240, 130, 170))
        result, problems = self.run_item("top", striped)
        self.assertEqual(problems, [])
        self.assertTrue(result["mask"][226:232, 180:240].all(), "white stripe between pink ones must be in the mask")
        self.assertFalse(result["mask"][226:232, 100:112].any(), "the green background must never be filled")

    def test_thin_hoop_earrings_are_not_flagged_green(self):
        """The hole inside a hoop and the antialiased edge are green-ish: that is not 'green on the item'."""
        def hoops(d):
            for cx in (146, 270):
                d.ellipse((cx - 16, 140, cx + 16, 190), outline=(230, 180, 40), width=4)
        _, problems = self.run_item("earrings", hoops)
        self.assertEqual(problems, [])

    def test_flat_shoes_leaving_the_foot_top_bare_are_accepted(self):
        flats = lambda d: (d.rectangle((150, 560, 182, 596), fill=(240, 130, 170)),
                           d.rectangle((234, 560, 266, 596), fill=(240, 130, 170)))
        self.assertEqual(self.run_item("shoes", flats)[1], [])

    def test_nothing_drawn_rejected(self):
        _, problems = self.run_item("top", lambda d: None)
        self.assertTrue(any("nothing was added" in p for p in problems), problems)

    def test_changed_doll_rejected(self):
        def draw(d):
            d.rectangle((140, 205, 276, 345), fill=(240, 90, 150))
            d.rectangle((160, 450, 200, 594), fill=(40, 40, 200))       # leg colour changed far from the item
        _, problems = self.run_item("top", draw)
        self.assertTrue(any("doll itself changed" in p for p in problems), problems)

    def test_bottom_must_cover_underwear(self):
        good = lambda d: d.rectangle((148, 335, 268, 470), fill=(60, 110, 190))
        self.assertEqual(self.run_item("bottom", good)[1], [])
        low = lambda d: d.rectangle((148, 400, 268, 470), fill=(60, 110, 190))   # starts below the boxers' waist
        self.assertTrue(any("cover" in p for p in self.run_item("bottom", low)[1]))

    def test_hair_symmetry(self):
        sym = lambda d: d.ellipse((120, 12, 296, 215), fill=(40, 30, 30))
        self.assertEqual(self.run_item("hair", sym)[1], [])

        def side_ponytail(d):
            sym(d)
            d.rectangle((70, 60, 125, 260), fill=(40, 30, 30))          # ponytail only on the left
        self.assertTrue(any("symmetric" in p for p in self.run_item("hair", side_ponytail)[1]))

    def test_shoes_on_feet_ok_floating_rejected(self):
        on = lambda d: (d.rectangle((146, 556, 209, 598), fill=(200, 40, 40)),
                        d.rectangle((207, 556, 270, 598), fill=(200, 40, 40)))
        self.assertEqual(self.run_item("shoes", on)[1], [])
        floating = lambda d: (d.rectangle((146, 590, 209, 620), fill=(200, 40, 40)),
                              d.rectangle((207, 590, 270, 620), fill=(200, 40, 40)))
        self.assertTrue(self.run_item("shoes", floating)[1])

    def test_green_item_rejected(self):
        green_top = lambda d: d.rectangle((140, 205, 276, 345), fill=(0, 230, 20))
        self.assertTrue(self.run_item("top", green_top)[1])

    # -- several items in ONE render ----------------------------------------
    def run_batch(self, slots_and_draw, **kw):
        """slots_and_draw: {slot: draw_fn}. One render with everything drawn, each slot cut out on its own."""
        cat = load_catalog()
        items = [{"id": f"t-{slot}", "slot": slot} for slot in slots_and_draw]

        def draw_all(d):
            for fn in slots_and_draw.values():
                fn(d)
        prep = prepare(render_with(draw_all, **kw), self.master, rois_of(cat, items))
        out = {}
        for slot in slots_and_draw:
            res = extract_slot(prep, self.master, CATS[slot])
            out[slot] = (res, qa.check_item(self.master, res, slot, CATS[slot]))
        return out

    def test_hair_shoes_nails_share_one_render(self):
        hair = lambda d: d.ellipse((120, 12, 296, 215), fill=(40, 30, 30))
        shoes = lambda d: (d.rectangle((146, 556, 209, 598), fill=(200, 40, 40)),
                           d.rectangle((207, 556, 270, 598), fill=(200, 40, 40)))
        nails = lambda d: (d.rectangle((124, 345, 146, 372), fill=(230, 60, 140)),
                           d.rectangle((270, 345, 292, 372), fill=(230, 60, 140)))
        out = self.run_batch({"hair": hair, "shoes": shoes, "nails": nails}, shift=(2, -2), scale=1.005)
        for slot, (_, problems) in out.items():
            self.assertEqual(problems, [], slot)
        # every item only contains its own pixels
        self.assertEqual(out["hair"][0]["mask"][330:].sum(), 0)
        self.assertEqual(out["shoes"][0]["mask"][:480].sum(), 0)
        self.assertEqual(out["nails"][0]["mask"][:300].sum(), 0)
        self.assertEqual(out["nails"][0]["mask"][420:].sum(), 0)

    def test_top_eyeshadow_lipstick_share_one_render(self):
        top = lambda d: d.rectangle((140, 205, 276, 345), fill=(240, 90, 150))
        shadow = lambda d: (d.rectangle((160, 105, 195, 122), fill=(120, 150, 250)),
                            d.rectangle((222, 105, 257, 122), fill=(120, 150, 250)))
        lips = lambda d: d.rectangle((190, 168, 226, 178), fill=(200, 30, 70))
        out = self.run_batch({"top": top, "eyeshadow": shadow, "lipstick": lips})
        for slot, (_, problems) in out.items():
            self.assertEqual(problems, [], slot)
        self.assertEqual(out["top"][0]["mask"][:200].sum(), 0)
        self.assertEqual(out["lipstick"][0]["mask"][200:].sum(), 0)

    def test_one_item_missing_from_a_batch_is_rejected_alone(self):
        hair = lambda d: d.ellipse((120, 12, 296, 215), fill=(40, 30, 30))
        out = self.run_batch({"hair": hair, "shoes": lambda d: None})
        self.assertEqual(out["hair"][1], [])
        self.assertTrue(any("nothing was added" in p for p in out["shoes"][1]), out["shoes"][1])

    def test_drift_outside_every_zone_rejects_the_whole_batch(self):
        hair = lambda d: d.ellipse((120, 12, 296, 215), fill=(40, 30, 30))
        legs = lambda d: d.rectangle((160, 420, 200, 540), fill=(40, 40, 200))   # nobody asked for this
        out = self.run_batch({"hair": hair, "shoes": legs})
        self.assertTrue(any("doll itself changed" in p for p in out["hair"][1]), out["hair"][1])

    # -- recolouring ---------------------------------------------------------
    def test_recolor_keeps_shape_and_moves_hue(self):
        base = Image.new("RGBA", (60, 40), (0, 0, 0, 0))
        d = ImageDraw.Draw(base)
        d.rectangle((10, 10, 50, 30), fill=(255, 111, 168, 255))      # pink lipstick
        d.rectangle((20, 15, 23, 18), fill=(255, 255, 255, 255))      # sparkle
        blue = recolor_layer(base, "#3060D0")
        self.assertEqual(blue.getchannel("A").tobytes(), base.getchannel("A").tobytes())
        h, s, v = (np.asarray(blue.convert("RGB").crop((30, 20, 48, 28)).convert("HSV"), dtype=float) / 255).mean(axis=(0, 1))
        self.assertTrue(0.55 < h < 0.70, h)                          # blue
        self.assertGreater(blue.getpixel((21, 16))[0], 220)           # sparkle stays white
        nude = recolor_layer(base, "#E3A38F")
        self.assertLess(np.asarray(nude.convert("HSV"))[20, 30, 1], np.asarray(base.convert("HSV"))[20, 30, 1])

    def test_thumbnail_is_square(self):
        result, _ = self.run_item("top", lambda d: d.rectangle((140, 205, 276, 345), fill=(240, 90, 150)))
        t = thumbnail(result["layer"], None)
        self.assertEqual(t.size, (320, 320))


class PromptTest(unittest.TestCase):
    def test_all_prompts_build_without_leftover_placeholders(self):
        blocks = gen.parse_blocks(gen.DEFAULT_PROMPTS)
        catalog = load_catalog()
        steps = gen.build_steps(blocks, catalog, "Zoe", gen.default_answers())
        self.assertEqual(len(steps), len(plan_batches(catalog)) + 1)
        for s in steps:
            self.assertNotIn("{{", s.prompt, s.title)
        self.assertIn("Zoe", steps[0].prompt)
        self.assertIn("warm caramel-brown skin", steps[0].prompt)
        for s in steps[1:]:           # every item of the render is named, with the rules of its category
            for item in s.batch.items:
                self.assertIn(item["name"], s.prompt)
                self.assertIn(gen_rules_first_words(item["slot"]), s.prompt)

    def test_answers_are_substituted(self):
        blocks = gen.parse_blocks(gen.DEFAULT_PROMPTS)
        ans = {"SKIN": "deep rich brown skin", "BODY": "small sporty, athletic body",
               "FACE": "an oval face", "EYES": "bright blue"}
        master = gen.build_steps(blocks, load_catalog(), "Zoe", ans)[0].prompt
        for v in ans.values():
            self.assertIn(v, master)

    def test_unknown_placeholder_is_an_error(self):
        with self.assertRaises(SystemExit):
            gen.fill("hello {{NOPE}}", {"A": "b"}, "test")

    def test_no_one_sided_hair_wording_in_catalog_or_rules(self):
        blocks = gen.parse_blocks(gen.DEFAULT_PROMPTS)
        text = " ".join(i["description"] for i in load_catalog()["items"] if i["slot"] == "hair")
        self.assertNotRegex(text.lower(), r"\bto the (left|right)\b|swinging|side-swept|sideswept")
        self.assertIn("SYMMETRIC", blocks["RULES:hair"])

    def test_every_category_has_rules_and_spec(self):
        blocks = gen.parse_blocks(gen.DEFAULT_PROMPTS)
        catalog = load_catalog()
        for item in catalog["items"]:
            self.assertIn(f"RULES:{item['slot']}", blocks)
            self.assertIn(item["slot"], catalog["categories"])


def gen_rules_first_words(slot: str) -> str:
    blocks = gen.parse_blocks(gen.DEFAULT_PROMPTS)
    return blocks[f"RULES:{slot}"][:40]


class CatalogTest(unittest.TestCase):
    def test_catalog_is_valid(self):
        self.assertEqual(validate_catalog(load_catalog()), [])

    def test_overlapping_zones_in_one_group_are_detected(self):
        cat = copy.deepcopy(load_catalog())
        cat["categories"]["necklace"]["roi"] = [[0.34, 0.30, 0.66, 0.60]]       # now overlaps the bottom's zone
        self.assertTrue(any("overlap" in p for p in validate_catalog(cat)))

    def test_bad_recolor_is_detected(self):
        cat = copy.deepcopy(load_catalog())
        cat["items"].append({"slot": "hair", "id": "hair-x", "name": "x", "description": "x",
                             "recolor": {"from": "top-striped", "color": "#FF0000"}})      # base is another slot
        self.assertTrue(validate_catalog(cat))

    def test_bad_paint_is_detected(self):
        for bad in ({"target": "toes", "color": "#FF0000", "finish": "gloss"},
                    {"target": "lips", "color": "red", "finish": "gloss"},
                    {"target": "lips", "color": "#FF0000", "finish": "matte"}):
            cat = copy.deepcopy(load_catalog())
            next(i for i in cat["items"] if i["id"] == "lipstick-red")["paint"] = bad
            self.assertTrue(validate_catalog(cat), bad)

    def test_batching_draws_every_item_once_and_paints_makeup(self):
        cat = load_catalog()
        batches = plan_batches(cat)
        drawn = [i["id"] for b in batches for i in b.items]
        self.assertEqual(sorted(drawn), sorted(i["id"] for i in generated_items(cat)))
        self.assertEqual(len(drawn), len(set(drawn)))
        self.assertLessEqual(len(batches), 20)
        for b in batches:
            slots = [i["slot"] for i in b.items]
            self.assertEqual(len(slots), len(set(slots)), "one item per category in a render")
        painted = {i["id"] for i in cat["items"] if "paint" in i}
        self.assertTrue(painted and not painted & set(drawn), "lipstick/eyeshadow/nails are painted, never drawn")
        self.assertEqual({i["slot"] for i in cat["items"] if "paint" in i}, {"lipstick", "eyeshadow", "nails"})

    def test_plan_for_selected_items_and_render_names(self):
        cat = load_catalog()
        only = {"hair-long-black", "top-striped"}
        batches = plan_batches(cat, only)
        self.assertEqual(sorted(i["id"] for b in batches for i in b.items), sorted(only))
        self.assertEqual(render_name("hair", ["a", "b"]), render_name("hair", ["b", "a"]))
        self.assertNotEqual(render_name("hair", ["a"]), render_name("hair", ["a", "b"]))


class LandmarksTest(unittest.TestCase):
    """Offline cosmetics on the synthetic doll (lips = pink blob on skin, nails = arm tips)."""

    LIP = (225, 100, 110)

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        im = make_master()
        d = ImageDraw.Draw(im)
        d.ellipse((188, 150, 228, 166), fill=cls.LIP)                       # the mouth
        cls.path = Path(cls.tmp.name) / "master-doll.png"
        im.save(cls.path)
        cls.master = Master(cls.path)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_lips_found_by_colour_and_skin_is_not(self):
        lips = landmarks.detect_lips(self.master, [0.40, 0.19, 0.60, 0.27])
        self.assertGreater(lips[150:166, 188:228].mean(), 0.6)
        self.assertEqual(int(lips[:140].sum()), 0)
        self.assertEqual(int(lips[180:].sum()), 0)

    def test_nails_sit_at_the_fingertips(self):
        nails = landmarks.detect_nails(self.master, [[0.27, 0.50, 0.358, 0.66]])
        ys, xs = np.nonzero(nails)
        self.assertGreater(len(ys), 20)
        self.assertTrue((xs >= 120).all() and (xs <= 150).all(), "inside the arm")
        self.assertGreater(ys.min(), 300, "near the tip, not the wrist")

    def test_paint_keeps_shape_and_uses_the_colour(self):
        lips = landmarks.detect_lips(self.master, [0.40, 0.19, 0.60, 0.27])
        layer = np.asarray(landmarks.paint_layer(self.master, lips, "#2060FF", "gloss"))
        inside = layer[lips & (layer[..., 3] > 200)]
        self.assertGreater(len(inside), 100)
        self.assertGreater(inside[:, 2].mean(), inside[:, 0].mean() * 2, "blue, not the original red")
        self.assertEqual(int(layer[~landmarks.morph(lips, "dilate", 7), 3].max()), 0, "nothing outside the mask")

    def test_shimmer_fades_away_from_the_lash_line(self):
        mask = np.zeros((self.master.h, self.master.w), dtype=bool)
        mask[100:140, 100:200] = True                                        # 'crease' at row 100, 'lashes' at 139
        layer = np.asarray(landmarks.paint_layer(self.master, mask, "#B08EEA", "shimmer", seed="x"))
        self.assertGreater(layer[135:139, 100:200, 3].mean(), layer[101:105, 100:200, 3].mean() * 1.5)

    def test_cached_masks_follow_the_master_file(self):
        cat = load_catalog()
        out = Path(self.tmp.name)
        first = landmarks.load_masks(self.master, cat, out, targets=("lips",))
        mask_file = out / "landmarks" / "lips.png"
        self.assertTrue(mask_file.exists())
        edited = Image.fromarray(np.zeros((self.master.h, self.master.w), dtype=np.uint8))   # a hand-made empty mask
        edited.save(mask_file)
        again = landmarks.load_masks(self.master, cat, out, targets=("lips",))
        self.assertFalse(again["lips"].any(), "a hand-edited mask is kept while the master is unchanged")
        other = Path(self.tmp.name) / "other-master.png"
        make_master().save(other)
        changed = landmarks.load_masks(Master(other), cat, out, targets=("lips",))
        self.assertFalse(changed["lips"].any() and first["lips"].any() is False)


class RetryAndBudgetHelpersTest(unittest.TestCase):
    def test_advice_names_the_actual_failure(self):
        a = qa.advice(["top does not cover the torso (hides only 80% of the white tank top)"])
        self.assertIn("tank-top straps", a)
        self.assertIn("symmetric", qa.advice(["hair is not left/right symmetric (symmetry 0.80 < 0.88)"]))
        self.assertEqual(qa.advice([]), "")
        self.assertEqual(qa.advice(["something unknown"]), "")

    def test_failure_key_groups_repeated_failures(self):
        k1 = qa.failure_key(["top does not cover the torso (hides only 80% of the white tank top)"])
        k2 = qa.failure_key(["dress does not cover torso and hips (hides 70% of the tank top / 99% of the boxers)"])
        self.assertEqual(k1, k2, "same reason in different items = same key (that is what pauses a category)")
        self.assertEqual(qa.failure_key([]), "")

    def test_pilot_draws_one_item_per_drawn_category(self):
        cat = load_catalog()
        ids = gen.pilot_ids(cat)
        drawn_slots = {i["slot"] for i in generated_items(cat)}
        self.assertEqual({i["slot"] for i in cat["items"] if i["id"] in ids}, drawn_slots)
        self.assertEqual(len(ids), len(drawn_slots))
        self.assertLessEqual(len(plan_batches(cat, ids)), 4, "a pilot is a handful of renders, not a full run")

    def test_retry_prompt_carries_feedback_and_zone(self):
        blocks = gen.parse_blocks(gen.DEFAULT_PROMPTS)
        cat = load_catalog()
        item = next(i for i in cat["items"] if i["id"] == "top-striped")
        first = gen.tryon_prompt(blocks, cat, "Zoe", gen.default_answers(), [item])
        retry = gen.tryon_prompt(blocks, cat, "Zoe", gen.default_answers(), [item], "- Striped Top: cover the torso")
        self.assertIn("zone x 0%-100%", first)
        self.assertNotIn("previous attempt", first)
        self.assertIn("previous attempt was rejected", retry)
        self.assertIn("cover the torso", retry)
        self.assertNotIn("{{", retry)


class GeneratorLoopTest(unittest.TestCase):
    """The spend-control logic of generate_new_doll.main(), with a fake API that always returns the bare doll
    (so every item is rejected as 'nothing was added')."""

    def run_main(self, *argv, cost=0.10):
        import contextlib
        import io
        import os
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "doll-test"
            out.mkdir()
            make_master().save(out / "master-doll.png")
            png = (out / "master-doll.png").read_bytes()
            calls = []

            def fake_generate(api_key, model, prompt, resolution, reference):
                calls.append(prompt)
                return png, {"cost": cost}

            real, argv0 = gen.generate, sys.argv
            gen.generate = fake_generate
            os.environ["OPENROUTER_API_KEY"] = "test-key"
            sys.argv = ["generate_new_doll.py", "--name", "Test", "--out", str(out), "--yes", "--no-slice", *argv]
            buf = io.StringIO()
            try:
                with contextlib.redirect_stdout(buf):
                    rc = gen.main()
            finally:
                gen.generate, sys.argv = real, argv0
            return rc, calls, buf.getvalue()

    def test_budget_stops_spending(self):
        rc, calls, text = self.run_main("--items", "top", "--max-cost", "0.25")
        self.assertEqual(len(calls), 2, "0.10 + 0.10 spent; a third render would pass the 0.25 budget")
        self.assertIn("budget $0.25 reached", text)
        self.assertEqual(rc, 1)

    def test_retry_carries_feedback_and_costs_are_reported(self):
        rc, calls, text = self.run_main("--items", "top-striped")
        self.assertEqual(len(calls), gen.MAX_QA_ATTEMPTS)
        self.assertNotIn("previous attempt", calls[0])
        self.assertIn("previous attempt was rejected", calls[1])
        self.assertIn("2 API call(s), total cost: $0.200", text)
        self.assertIn("$0.200 of it on renders where nothing was accepted", text)

    def test_category_with_the_same_failure_over_and_over_is_paused(self):
        rc, calls, text = self.run_main("--items", "top")                   # five tops, each rejected for the same reason
        self.assertEqual(len(calls), gen.BREAKER_LIMIT * gen.MAX_QA_ATTEMPTS,
                         "after 3 items failed the same way the remaining tops are not drawn")
        self.assertIn("skipped", text)
        self.assertEqual(rc, 1)


if __name__ == "__main__":
    unittest.main()
