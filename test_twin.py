import copy
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np

import data
import twin

RAW = twin.read()
W = twin.World(RAW)


class Matching(unittest.TestCase):
    def test_every_twin_follows_the_rules(self):
        self.assertGreater(len(W.latest), 160)
        for c, y in W.latest.items():
            t = W.twins(c)
            self.assertEqual(len({k for _, k, _ in t}), 5)
            self.assertEqual([d for d, *_ in t], sorted(d for d, *_ in t))
            for d, k, when in t:
                self.assertNotEqual(k, c)
                self.assertLessEqual(when, y - twin.GAP)
                self.assertGreaterEqual(W.people[k], twin.BIG)
                self.assertFalse(W.crisis(k, when))

    def test_a_perfect_copy_is_found(self):
        raw = copy.deepcopy(RAW)
        y = W.latest["np"]
        for k in range(1975, 1992):                      # no sudden fall in life expectancy, or it counts as a crisis
            raw["fr"][k]["life"] = W.series["np"]["life"][y]
        for n in twin.NAMES:
            raw["fr"][1990][n] = W.series["np"][n][y]
            raw["fr"][1989][n] = raw["fr"][1991][n] = W.series["np"][n][y]
        d, k, when = twin.World(raw).twins("np")[0]
        self.assertEqual(k, "fr")
        self.assertLess(d, 1e-9)

    def test_crisis_years_are_left_out(self):
        self.assertTrue(W.crisis("rw", 1994))
        self.assertFalse(W.crisis("vn", 2004))

    def test_gaps(self):
        years = {y: {} for y in range(2000, 2012)}
        years[2000]["x"], years[2003]["x"], years[2009]["x"] = 1.0, 4.0, 9.0
        got = twin.fill(years, "x")
        self.assertEqual((got[2001], got[2002], got[2010], got[2011]), (2, 3, 9, 9))
        self.assertNotIn(2005, got)                      # six years is too long to guess

    def test_matches_are_steady(self):
        first, five = twin.steady(W, 10)
        self.assertGreater(first, .7)
        self.assertGreater(five, .97)

    def test_what_the_page_says_about_the_future_is_true(self):
        for m in ("life", "children"):
            e = twin.back_test(W, m)
            self.assertLess(e["five nearest twins"], e["everyone changes the same"])
        e = twin.back_test(W, "income")
        self.assertGreater(e["five nearest twins"], e["everyone changes the same"] * .97)


class Update(unittest.TestCase):
    def test_bad_numbers_are_refused(self):
        self.assertEqual(data.problems(RAW, RAW), [])
        wrong = copy.deepcopy(RAW)
        wrong["np"][2020]["life"], wrong["mc"][2025]["income"] = 700, 254669.6
        self.assertEqual(data.problems(wrong, RAW), [])          # one mistake is taken out, the rest is used
        self.assertNotIn("life", wrong["np"][2020])
        self.assertIn("income", wrong["mc"][2025])               # Monaco really is that rich
        for y in range(1980, 2010):
            wrong["np"][y]["life"] = 700
        self.assertTrue(data.problems(wrong, RAW))
        half = {c: copy.deepcopy(RAW[c]) for c in list(RAW)[:90]}
        self.assertTrue(data.problems(half, RAW))

    def test_the_old_file_stays_when_the_world_bank_is_down(self):
        with tempfile.TemporaryDirectory() as d, mock.patch.object(data, "FILE", Path(d) / "x.csv"), mock.patch.object(data, "download", side_effect=ValueError("down")):
            self.assertEqual(data.main(), 0)
            self.assertFalse(data.FILE.exists())

    def test_a_good_download_gives_the_same_twins(self):
        def fake(code, lands):
            m = next(k for k, v in data.CODES.items() if v == code)
            return {(c, y): v[m] for c, ys in RAW.items() for y, v in ys.items() if m in v}
        with tempfile.TemporaryDirectory() as d, mock.patch.object(data, "FILE", Path(d) / "x.csv"), mock.patch.object(data, "download", side_effect=fake):
            data.main()
            again = twin.World(twin.read(data.FILE))
        self.assertTrue(np.allclose(again.points, W.points))
        self.assertEqual(again.twins("np"), W.twins("np"))


if __name__ == "__main__":
    unittest.main()
