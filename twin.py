"""Time Twin: which country, in which past year, looks most like a country does today?

The method in five lines:
  1. Seven measures describe a country in a year (see MEASURES).
  2. Measures that grow by multiplying (income, for example) are put on a log scale. Then all are put on one common scale.
  3. The distance between two country-years is the weighted average difference over the seven measures.
  4. The twin is the nearest country-year at least GAP years ago, in another country with a million people or more.
  5. Years of sudden crisis (life expectancy fell by two years or more) are never used as a twin.

`python twin.py` prints every twin. `python twin.py check` tests the method against what really happened.
"""
import csv
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
#            name           weight  log    lowest and highest value that can be true
MEASURES = {"income":      (1.5, True,  50, 500000),
            "life":        (1.0, False, 10, 90),
            "children":    (1.0, False, .4, 10),
            "childdeath":  (0.7, True,  .5, 1000),
            "farm":        (1.0, True,  0, 100),
            "young":       (0.6, False, 5, 60),
            "old":         (0.6, True,  .1, 50)}
NAMES = list(MEASURES)
WEIGHTS = np.array([m[0] for m in MEASURES.values()])
GAP = 15                    # a twin is at least this many years ago
BIG = 1_000_000             # people a country needs to be somebody's twin
SMALL = 100_000             # people a country needs to have a twin
CLOSE, LOOSE = .20, .35     # distance words: under CLOSE is a close twin, over LOOSE is "one of a kind"


def read(path=HERE / "data" / "worldbank.csv") -> dict:
    """{country: {year: {measure: number}}}"""
    out: dict = {}
    with open(path, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            out.setdefault(r["country"], {})[int(r["year"])] = {k: float(v) for k, v in r.items() if k not in ("country", "year") and v not in ("", None)}
    return out


def fill(years: dict, name: str) -> dict:
    """Close gaps of up to 3 years with a straight line, and carry the newest number at most 2 years forward."""
    known = sorted(y for y, v in years.items() if name in v)
    out = {y: years[y][name] for y in known}
    for a, b in zip(known, known[1:]):
        if 1 < b - a <= 4:
            for y in range(a + 1, b):
                out[y] = out[a] + (out[b] - out[a]) * (y - a) / (b - a)
    if known:
        for y in (known[-1] + 1, known[-1] + 2):
            if y <= max(years):
                out[y] = out[known[-1]]
    return out


class World:
    def __init__(self, raw: dict | None = None):
        raw = raw or read()
        self.series, self.rows, self.keys = {}, [], []
        self.people = {c: max((v.get("people", 0) for v in ys.values()), default=0) for c, ys in raw.items()}
        for c, ys in raw.items():
            if self.people[c] < SMALL:
                continue
            s = {n: fill(ys, n) for n in NAMES}
            both = sorted(set.intersection(*(set(v) for v in s.values())))
            if both:
                self.series[c] = s
                for y in both:
                    self.keys.append((c, y))
                    self.rows.append([s[n][y] for n in NAMES])
        self.rows = np.array(self.rows)
        v = self.scale(self.rows)
        big = np.array([self.people[c] >= BIG for c, _ in self.keys])
        self.mean, self.sd = v[big].mean(0), v[big].std(0)
        self.points = (v - self.mean) / self.sd
        self.place = {k: i for i, k in enumerate(self.keys)}
        self.year = np.array([y for _, y in self.keys])
        self.land = np.array([c for c, _ in self.keys])
        calm = np.array([not self.crisis(c, y) for c, y in self.keys])
        self.usable = big & calm
        self.latest = {c: max(y for k, y in self.keys if k == c) for c in self.series}
        newest = max(self.latest.values())
        self.latest = {c: y for c, y in self.latest.items() if y >= newest - 4}

    @staticmethod
    def scale(v):
        v = np.array(v, float)
        for i, (_, log, *_x) in enumerate(MEASURES.values()):
            if log:
                v[..., i] = np.log(np.maximum(v[..., i], .05))
        return v

    def crisis(self, c, y) -> bool:
        life = self.series[c]["life"]
        return life[y] <= max(life.get(k, 0) for k in range(y - 10, y + 1)) - 2

    def twins(self, c: str, year: int | None = None, before: int | None = None, n: int = 5, weights=None) -> list:
        """[(distance, country, year)], nearest first, each country once."""
        year = year or self.latest[c]
        w = WEIGHTS if weights is None else np.asarray(weights)
        d = np.sqrt((((self.points - self.points[self.place[(c, year)]]) ** 2) * w).sum(1) / w.sum())
        ok = self.usable & (self.land != c) & (self.year <= (year - GAP if before is None else before))
        out, seen = [], set()
        for i in np.argsort(np.where(ok, d, np.inf), kind="stable"):
            if not ok[i] or len(out) == n:
                break
            if self.land[i] not in seen:
                seen.add(self.land[i])
                out.append((float(d[i]), str(self.land[i]), int(self.year[i])))
        return out


def word(d: float) -> str:
    return "close" if d < CLOSE else "loose" if d < LOOSE else "alone"


def steady(w: World, times: int = 40) -> tuple:
    """Change every weight by up to 60% again and again. How often does the same twin win, or stay in the top five?"""
    rng, first, five, n = np.random.default_rng(1), 0, 0, 0
    base = {c: w.twins(c)[0][1] for c in w.latest}
    for _ in range(times):
        ww = WEIGHTS * rng.uniform(.4, 1.6, len(WEIGHTS))
        for c in w.latest:
            t = [x[1] for x in w.twins(c, weights=ww)]
            first, five, n = first + (t[0] == base[c]), five + (base[c] in t), n + 1
    return first / n, five / n


def back_test(w: World, name: str, years=range(1990, 2004), ahead: int = 20) -> dict:
    """Stand in a past year, use only what was known then, and guess the next 20 years. Average error of four ways to guess."""
    log, s = MEASURES[name][1], w.series
    val = lambda c, y: (np.log(s[c][name][y]) if log else s[c][name][y]) if y in s[c][name] else None
    err = {"nothing changes": [], "same change as before": [], "everyone changes the same": [], "five nearest twins": []}
    for t in years:
        now = [(c, val(c, t - ahead), val(c, t), val(c, t + ahead)) for c in s if (c, t) in w.place]
        now = [x for x in now if None not in x]
        mean = np.mean([b - a for _, a, b, _ in now])
        for c, a, b, real in now:
            change = [val(k, y + ahead) - val(k, y) for _, k, y in w.twins(c, t, before=t - ahead) if val(k, y + ahead) is not None]
            for way, guess in zip(err, (0, b - a, mean, np.mean(change) if change else 0)):
                err[way].append(abs(real - b - guess))
    return {k: round(float(np.mean(v)), 3) for k, v in err.items()} | {"tests": len(err["nothing changes"])}


if __name__ == "__main__":
    w, name = World(), {k: v["name"] for k, v in json.loads((HERE / "countries.json").read_text(encoding="utf-8")).items()}
    if sys.argv[1:] == ["check"]:
        print("same twin first %.0f%%, still in the top five %.0f%%" % tuple(100 * x for x in steady(w)))
        for m in ("life", "children", "income"):
            print(m, back_test(w, m))
    else:
        for c in sorted(w.latest, key=name.get):
            print(f"{name[c]} {w.latest[c]}: " + ", ".join(f"{name[k]} {y} ({d:.2f})" for d, k, y in w.twins(c, n=3)))
