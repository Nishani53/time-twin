"""Download the newest numbers from the World Bank. If anything looks wrong, the old file stays and the page keeps working."""
import csv
import json
import sys
import time
import urllib.request
from pathlib import Path

from twin import HERE, MEASURES, SMALL, World, read

CODES = {"income": "NY.GDP.PCAP.KD", "life": "SP.DYN.LE00.IN", "children": "SP.DYN.TFRT.IN", "childdeath": "SH.DYN.MORT",
         "farm": "NV.AGR.TOTL.ZS", "young": "SP.POP.0014.TO.ZS", "old": "SP.POP.65UP.TO.ZS", "people": "SP.POP.TOTL"}
ROUND = {"income": 1, "childdeath": 1, "children": 3, "people": 0}
FILE = HERE / "data" / "worldbank.csv"


def download(code: str, lands: dict) -> dict:
    out, page = {}, 1
    while True:
        url = f"https://api.worldbank.org/v2/country/all/indicator/{code}?format=json&per_page=20000&page={page}"
        for wait in (5, 20, 60, None):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "time-twin (github.com/Nishani53/time-twin)"}), timeout=120) as r:
                    head, rows = json.loads(r.read())
                break
            except Exception as e:
                if wait is None:
                    raise ValueError(f"{code}: the World Bank did not answer ({e})") from None
                time.sleep(wait)
        for r in rows or []:
            c = lands.get(r["countryiso3code"])
            if c and r["value"] is not None:
                out[(c, int(r["date"]))] = float(r["value"])
        if page >= head["pages"]:
            return out
        page += 1


def problems(new: dict, old: dict) -> list:
    """Reasons not to use the new file."""
    bad = []
    for m, (_, _, low, high) in MEASURES.items():
        n, o = (sum(m in v for ys in d.values() for v in ys.values()) for d in (new, old))
        if n < .97 * o:
            bad.append(f"{m}: only {n} numbers, there were {o}")
        off = [(c, y, v[m]) for c, ys in new.items() for y, v in ys.items() if m in v and not low <= v[m] <= high]
        if off:
            bad.append(f"{m}: impossible numbers, for example {off[0]}")
    if not bad:
        a, b = World(new), World(old)
        if len(a.latest) < len(b.latest) - 5:
            bad.append(f"only {len(a.latest)} countries, there were {len(b.latest)}")
    return bad


def main() -> int:
    lands = {v["iso3"]: k for k, v in json.loads((HERE / "countries.json").read_text(encoding="utf-8")).items()}
    new: dict = {}
    try:
        for m, code in CODES.items():
            for (c, y), v in download(code, lands).items():
                new.setdefault(c, {}).setdefault(y, {})[m] = round(v, ROUND.get(m, 2))
        bad = problems(new, read())
    except Exception as e:
        bad = [str(e)]
    if bad:
        print("::warning::The old numbers stay. " + " | ".join(bad))
        return 0
    with open(FILE, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["country", "year", *CODES])
        for c in sorted(new):
            for y in sorted(new[c]):
                if any(m in new[c][y] for m in MEASURES):
                    w.writerow([c, y, *(int(new[c][y][m]) if m == "people" and m in new[c][y] else new[c][y].get(m, "") for m in CODES)])
    print(f"new numbers for {len(new)} countries")
    return 0


if __name__ == "__main__":
    sys.exit(main())
