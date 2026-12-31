"""Make the website in the folder `site`: one page and one picture for every country, and the numbers the pages use."""
import html
import io
import json
import re
import shutil
import subprocess
import unicodedata
import zipfile
import zlib
from datetime import date

from PIL import Image, ImageDraw, ImageFont

from twin import BIG, CLOSE, GAP, HERE, LOOSE, MEASURES, NAMES, World, word

HOME = "https://nareshkhanal.com.np/time-twin/"
OUT = HERE / "site"
PAPER, INK, SOFT, NOW, THEN = "#EAF1EF", "#12211F", "#4C605C", "#B8135B", "#0A5AA6"


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()).strip("-")


def sentence(name, c, t) -> str:
    d, k, y = t
    if word(d) == "alone":
        return f"{name[c]} is one of a kind. The nearest match is {name[k]} in {y}, and it is not close."
    return f"{name[c]} today looks most like {name[k]} in {y}."


# ---------- pictures ----------

def font(kind, size):
    return ImageFont.truetype(str(HERE / "fonts" / f"{kind}.ttf"), size)


def flag(code, size):
    svg = zipfile.ZipFile(HERE / "flags.zip").read(f"{code}.svg")
    png = subprocess.run(["rsvg-convert", "-w", str(size * 2), "-h", str(size * 2)], input=svg, capture_output=True, check=True).stdout
    return Image.open(io.BytesIO(png)).convert("RGBA").resize((size, size), Image.LANCZOS)


def fit(d, text, size, width):
    while d.textlength(text, font=font("Big", size)) > width:
        size -= 2
    return font("Big", size)


def picture(name, c, t, a, b) -> Image.Image:
    """1200 x 630, the size that Facebook, X and WhatsApp show."""
    dist, k, y = t
    im = Image.new("RGB", (1200, 630), PAPER)
    d = ImageDraw.Draw(im)
    d.rectangle((600, 0, 1200, 630), fill="#DCE8F2")
    for x, code, col, who, when in ((300, c, NOW, name[c], "today"), (900, k, THEN, name[k], f"in {y}")):
        d.ellipse((x - 92, 38, x + 92, 222), fill="white")
        f = flag(code, 168)
        im.paste(f, (x - 84, 46), f)
        d.text((x, 290), who, font=fit(d, who, 66, 540), fill=col, anchor="mm")
        d.text((x, 350), when, font=font("Text", 40), fill=INK, anchor="mm")
    mid = "looks like" if word(dist) != "alone" else "one of a kind"
    w = d.textlength(mid, font=font("Text", 32)) / 2 + 26
    d.rounded_rectangle((600 - w, 102, 600 + w, 158), 28, fill=INK)
    d.text((600, 130), mid, font=font("Text", 32), fill="white", anchor="mm")
    for i, (m, label, form) in enumerate((("income", "income per person", "${:,.0f}"), ("life", "years of life", "{:.0f}"), ("children", "children per woman", "{:.1f}"))):
        yy = 420 + i * 54
        d.text((300, yy), form.format(a[m]), font=font("Big", 40), fill=NOW, anchor="mm")
        d.text((900, yy), form.format(b[m]), font=font("Big", 40), fill=THEN, anchor="mm")
        w = d.textlength(label, font=font("Text", 28)) / 2 + 18
        d.rounded_rectangle((600 - w, yy - 22, 600 + w, yy + 22), 22, fill="white")
        d.text((600, yy), label, font=font("Text", 28), fill=SOFT, anchor="mm")
    d.text((40, 600), "Time Twin", font=font("Big", 30), fill=INK, anchor="lm")
    d.text((600, 600), HOME.split("//")[1].rstrip("/"), font=font("Text", 26), fill=INK, anchor="mm")
    d.text((1160, 600), "Data: World Bank", font=font("Text", 26), fill=SOFT, anchor="rm")
    return im


# ---------- pages ----------

def main() -> None:
    lands = json.loads((HERE / "countries.json").read_text(encoding="utf-8"))
    name, w = {k: v["name"] for k, v in lands.items()}, World()
    shutil.rmtree(OUT, ignore_errors=True)
    (OUT / "flags").mkdir(parents=True)
    zipfile.ZipFile(HERE / "flags.zip").extractall(OUT / "flags")
    for f in ("app.js", "style.css", "big.woff2", "text.woff2", "bold.woff2"):
        shutil.copy(HERE / "web" / f, OUT / f)
    shutil.copy(HERE / "map.json", OUT / "map.json")

    numbers = {}
    for c, s in w.series.items():
        ys = [y for k, y in w.keys if k == c]
        numbers[c] = {"y": ys, "v": [[round(s[n][y], 4) for n in NAMES] for y in ys], "ok": "".join("1" if w.usable[w.place[(c, y)]] else "0" for y in ys)}
        after = sorted(y for y in range(max(ys) + 1, max(ys) + 6) if any(y in s[n] for n in NAMES))
        numbers[c]["more"] = [[y, *(round(s[n][y], 2) if y in s[n] else None for n in NAMES)] for y in after]
    data = {"names": NAMES, "weights": [m[0] for m in MEASURES.values()], "log": [m[1] for m in MEASURES.values()], "mean": w.mean.tolist(), "sd": w.sd.tolist(),
            "gap": GAP, "close": CLOSE, "loose": LOOSE, "numbers": numbers,
            "lands": {c: {"name": name[c], "slug": slug(name[c]), "zones": lands[c]["zones"], "latest": w.latest.get(c)} for c in w.series}}
    (OUT / "data.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    page = (HERE / "web" / "index.html").read_text(encoding="utf-8")
    order = sorted(w.latest, key=lambda c: name[c])
    stamp = f"{zlib.crc32((HERE / 'web' / 'app.js').read_bytes() + (HERE / 'web' / 'style.css').read_bytes()):08x}"
    urls = []
    for c in [None, *order]:
        here = c or "np"
        t = w.twins(here)[0]
        a, b = ({n: w.series[k][n][y] for n in NAMES} for k, y in ((here, w.latest[here]), t[1:]))
        text = sentence(name, here, t)
        folder = OUT / slug(name[c]) if c else OUT
        folder.mkdir(exist_ok=True)
        if c:
            picture(name, c, t, a, b).save(folder / "twin.png", optimize=True)
        url = HOME + (slug(name[c]) + "/" if c else "")
        urls.append(url)
        options = "".join(f'<option value="{k}"{" selected" if k == here else ""}>{html.escape(name[k])}</option>' for k in order)
        swap = {"ROOT": "../" if c else "./", "CODE": c or "", "TITLE": html.escape(text.rstrip(".") if c else "Time Twin: which country's past looks like your country today?"),
                "ABOUT": html.escape((text + " " if c else "") + "Pick a country and find its twin in time: the country and year whose numbers look most like it today. Real data from the World Bank."),
                "URL": url, "PICTURE": HOME + slug(name[here]) + "/twin.png", "SENTENCE": html.escape(text), "OPTIONS": options, "STAMP": stamp,
                "COUNT": str(len(order)), "BIG": f"{BIG:,}", "GAP": str(GAP), "NEWEST": str(max(w.latest.values())), "DATE": f"{date.today():%B %Y}"}
        (folder / "index.html").write_text(re.sub(r"\{\{(\w+)\}\}", lambda m: swap[m[1]], page), encoding="utf-8")
    (OUT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "".join(f"<url><loc>{u}</loc></url>" for u in urls) + "</urlset>\n")
    print(f"{len(order)} countries, {sum(f.stat().st_size for f in OUT.rglob('*') if f.is_file()) / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
