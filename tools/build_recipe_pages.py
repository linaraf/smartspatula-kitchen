#!/usr/bin/env python3
"""Build one page per recipe from the cards in index.html.

index.html stays the single source of truth: edit or add a recipe card there,
then run this from the project folder:

    python3 tools/build_recipe_pages.py

It (re)writes recipes/<slug>.html, images/covers/<slug>.jpg (share images),
sitemap.xml, the designed cover + title link on every card, and the curated
rows on the homepage. Safe to run repeatedly.

Every recipe gets a pencil-and-watercolour illustration, drawn by
tools/illustrations/sketch.js (dish type + colours per recipe live in
tools/illustrations/dishes.py). Drawing them needs Node + Playwright; without
them the existing images in images/illustrations/ are kept.

Your own photo: save it as images/own/<slug>.jpg (or .webp/.png) and rebuild;
it replaces the illustration everywhere.

Unsplash photos: listed in images/unsplash/picks.json. Per Unsplash's API
guidelines they are shown from Unsplash's servers (hotlinked) and credited
with links to the photographer and Unsplash wherever they appear.
Order of preference: your photo > original photo (images/original) > Unsplash photo > illustration.
"""
import html as H
import json
import os
import re
import sys
import unicodedata
import subprocess
import tempfile
import shutil

BASE_URL = "https://linaraf.github.io/smartspatula-kitchen/"  # change if you use your own domain
SITE = "Smartspatula Kitchen"
FONTS = ("https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,400..800"
         "&amp;family=Figtree:ital,wght@0,400..700;1,400&amp;family=DM+Mono:wght@400;500&amp;display=swap")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, "index.html")
OUT = os.path.join(ROOT, "recipes")

DIET_LABEL = {"glutenfree": "Gluten-free", "dairyfree": "Dairy-free", "vegetarian": "Vegetarian", "vegan": "Vegan"}
DIET_SCHEMA = {"glutenfree": "https://schema.org/GlutenFreeDiet", "vegetarian": "https://schema.org/VegetarianDiet",
               "vegan": "https://schema.org/VeganDiet"}
CAT_LABEL = {"breakfast": "Breakfast", "mains": "Mains", "soups": "Soups", "snacks": "Snacks",
             "desserts": "Desserts", "drinks": "Drinks"}
WORDNUM = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "eight": 8, "ten": 10, "twelve": 12}
FRAC = {"¼": .25, "½": .5, "¾": .75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": .125}


def slugify(title):
    # Same rule as js/kitchen-tools.js so favorites/planner keys match.
    plain = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain.lower()).strip("-")


TONES = {"breakfast": "mustard", "mains": "tomato", "soups": "herb", "snacks": "tangerine",
         "desserts": "berry", "drinks": "ocean"}
TONE_RGB = {  # (background, text) for the share images
    "mustard": ((244, 196, 48), (59, 42, 0)), "tomato": ((217, 71, 43), (255, 243, 238)),
    "herb": ((47, 107, 79), (240, 255, 246)), "tangerine": ((242, 140, 56), (58, 26, 0)),
    "berry": ((242, 167, 195), (74, 14, 37)), "ocean": ((46, 90, 172), (238, 244, 255)),
    "ruling": ((250, 246, 240), (34, 18, 26)),
}
OWN_DIR = os.path.join(ROOT, "images", "own")
ART_DIR = os.path.join(ROOT, "images", "illustrations")
TINT_RGB = {"mustard": (252, 240, 200), "tomato": (250, 222, 212), "herb": (218, 236, 224), "tangerine": (252, 228, 206),
            "berry": (252, 226, 236), "ocean": (220, 230, 248), "ruling": (246, 241, 232)}
COVER_DIR = os.path.join(ROOT, "images", "covers")


UNSPLASH = {}
if os.path.exists(os.path.join(ROOT, "images", "unsplash", "picks.json")):
    UNSPLASH = json.load(open(os.path.join(ROOT, "images", "unsplash", "picks.json"), encoding="utf-8"))
UTM = "utm_source=smartspatula_kitchen&utm_medium=referral"


def unsplash_src(u, w=800, h=600):
    return u["raw"] + ("&" if "?" in u["raw"] else "?") + f"w={w}&h={h}&fit=crop&crop=entropy&auto=format&q=75"


def with_utm(url):
    return url + ("&" if "?" in url else "?") + UTM


LIC_DIR = os.path.join(ROOT, "images", "licensed")
CREDITS = {}
if os.path.exists(os.path.join(LIC_DIR, "credits.json")):
    CREDITS = json.load(open(os.path.join(LIC_DIR, "credits.json"), encoding="utf-8"))


def own_photo(slug):
    """Your own photo wins; then an openly licensed photo listed in images/licensed/credits.json."""
    for folder in ("own", "original"):  # your own photos first, then the site's original photos
        for ext in ("webp", "jpg", "jpeg", "png"):
            if os.path.exists(os.path.join(ROOT, "images", folder, f"{slug}.{ext}")):
                return f"images/{folder}/{slug}.{ext}"
    if slug in CREDITS and os.path.exists(os.path.join(LIC_DIR, CREDITS[slug]["file"])):
        return "images/licensed/" + CREDITS[slug]["file"]
    return None


LICENSE_NAMES = {"cc0": "CC0", "pdm": "Public Domain Mark", "by": "CC BY"}


def credit_html(r, prefix=""):
    """Attribution line for a third-party photo (empty for your own photos and illustrations)."""
    u = r.get("unsplash") if not r["photo"] else None
    if u:
        e = lambda x: H.escape(x or "", quote=True)
        return (f'<p class="photo-credit">Photo by <a href="{e(with_utm(u["photographer_page"]))}" target="_blank" rel="noopener">{e(u["photographer"])}</a>'
                f' on <a href="{e(with_utm(u["page"]))}" target="_blank" rel="noopener">Unsplash</a>.</p>')
    c = CREDITS.get(r["slug"]) if (r["photo"] or "").startswith("images/licensed/") else None
    if not c:
        return ""
    e = lambda x: H.escape(x or "", quote=True)
    lic = LICENSE_NAMES.get(c["license"], c["license"].upper()) + (" " + c["license_version"] if c.get("license_version") and c["license"] == "by" else "")
    who = f'<a href="{e(c.get("creator_url"))}" rel="nofollow noopener" target="_blank">{e(c["creator"])}</a>' if c.get("creator_url") else e(c.get("creator") or "unknown")
    return (f'<p class="photo-credit">Photo: <a href="{e(c["source_url"])}" rel="nofollow noopener" target="_blank">{e(c.get("title") or "untitled")}</a>'
            f' by {who}, <a href="{e(c["license_url"])}" rel="license noopener" target="_blank">{e(lic)}</a>. Resized and cropped.</p>')


def cover_html(r, prefix="", tag="span", link=True):
    """Your photo, an Unsplash photo (with its required credit), an illustration or a designed cover."""
    e = lambda x: H.escape(x, quote=True)
    u = r.get("unsplash") if not r["photo"] else None
    if u:
        alt = u.get("alt") or r["title"]
        who = e(u["photographer"])
        if link:
            tagline = (f'<a class="photo-tag" href="{e(with_utm(u["photographer_page"]))}" target="_blank" rel="noopener">{who}</a>'
                       f'<a class="photo-tag photo-tag-src" href="{e(with_utm("https://unsplash.com/"))}" target="_blank" rel="noopener">Unsplash</a>')
        else:
            tagline = f'<span class="photo-tag">{who} / Unsplash</span>'
        fb = (prefix + r["art"]) if r.get("art") else ""
        onerr = (f' onerror="this.onerror=null;this.src=\'{e(fb)}\';this.className=\'cover-fallback\';'
                 f'this.parentNode.classList.add(\'is-fallback\')"') if fb else ""
        return (f'<{tag} class="photo-wrap"><img class="own-photo" src="{e(unsplash_src(u))}" alt="{e(alt)}" loading="lazy"{onerr} />'
                f'<span class="photo-tags">{tagline}</span></{tag}>')
    if r["photo"]:
        return f'<img class="own-photo" src="{prefix}{r["photo"]}" alt="{e(r["title"])}" loading="lazy" />'
    stamp = '<span class="cover-stamp">Ruling</span>' if r["tone"] == "ruling" else ""
    if r.get("art"):
        return (f'<{tag} class="cover has-art" data-tone="{r["tone"]}">'
                f'<span class="cover-tape">{e(r["label"])}</span>{stamp}'
                f'<img class="cover-art" src="{prefix}{r["art"]}" alt="{e("Drawing of " + r["title"])}" loading="lazy" />'
                f'</{tag}>')
    return (f'<{tag} class="cover" data-tone="{r["tone"]}" data-pattern="{r["pattern"]}">'
            f'<span class="cover-tape">{e(r["label"])}</span>{stamp}'
            f'<span class="cover-title">{e(r["title"])}</span></{tag}>')


def text(fragment):
    return H.unescape(re.sub(r"<[^>]+>", "", fragment)).strip()


def num(tok):
    tok = tok.strip()
    if tok in FRAC:
        return FRAC[tok]
    m = re.match(r"^(\d+(?:\.\d+)?)([¼½¾⅓⅔⅛])?$", tok)
    if m:
        return float(m.group(1)) + (FRAC[m.group(2)] if m.group(2) else 0)
    return None


def total_minutes(quick):
    """'Bake 15 min + chill 3 hrs' -> 195. Ranges use the upper end. None if no times."""
    total, found = 0.0, False
    for m in re.finditer(r"(\d+(?:\.\d+)?[¼½¾]?|[¼½¾])(?:\s*[–-]\s*(\d+(?:\.\d+)?[¼½¾]?))?\s*(hours?|hrs?|h\b|minutes?|mins?)", quick):
        v = num(m.group(2) or m.group(1))
        if v is None:
            continue
        found = True
        total += v * 60 if m.group(3).startswith("h") else v
    return int(round(total)) if found else None


def iso_duration(minutes):
    h, m = divmod(minutes, 60)
    return "PT" + (f"{h}H" if h else "") + (f"{m}M" if m or not h else "")


def yield_of(quick):
    """Returns (label, base number or None)."""
    m = re.search(r"(Serves|Makes)\s+([^·]+)", quick)
    if not m:
        return None, None
    label = (m.group(1) + " " + m.group(2)).strip()
    first = re.match(r"(?:about\s+)?(\d+|one|two|three|four|five|six|eight|ten|twelve)\b", m.group(2).strip(), re.I)
    base = None
    if first:
        w = first.group(1).lower()
        base = int(w) if w.isdigit() else WORDNUM.get(w)
    return label, base


def parse_card(card):
    attr = lambda n: (re.search(n + r'="([^"]*)"', card) or [None, ""])[1]
    title = text(re.search(r"<h2>(.*?)</h2>", card, re.S).group(1))
    quick = text(re.search(r'class="quick-info">(.*?)</p>', card, re.S).group(1)).lstrip("⏱ ").strip()
    hook = text(re.search(r'class="hook">(.*?)</p>', card, re.S).group(1))
    meta = text(re.search(r'class="meta">(.*?)</p>', card, re.S).group(1))
    body = re.search(r'<div class="recipe" hidden>(.*)</div>\s*</div>\s*</article>', card, re.S).group(1)
    nut = re.search(r'<div class="nutrition">.*?class="nutri-line">(.*?)</p>.*?</div>', body, re.S)
    nutrition = text(nut.group(1)) if nut else ""
    note = re.search(r'class="nutri-note">(.*?)</p>', body, re.S)
    nutri_note = text(note.group(1)) if note else ""
    body_main = re.sub(r'\s*<div class="nutrition">.*?</div>', "", body, count=1, flags=re.S)
    tips_m = re.search(r'\s*<div class="tips">(.*?)</div>', body_main, re.S)
    tips = tips_m.group(1).strip() if tips_m else ""
    body_main = body_main.replace(tips_m.group(0), "") if tips_m else body_main
    # Split into ingredient part (before Method) and method part
    split = re.split(r"<h3>Method</h3>", body_main, maxsplit=1)
    ing_html, method_html = (split[0], split[1]) if len(split) == 2 else (body_main, "")
    if not method_html:  # no explicit Method heading: method is the <ol>(s)
        ols = re.findall(r"<ol>.*?</ol>", body_main, re.S)
        method_html = "\n".join(ols)
        ing_html = re.sub(r"<ol>.*?</ol>", "", body_main, flags=re.S)
    ing_html = re.sub(r"\s*<h3>Ingredients</h3>", "", ing_html, count=1).strip()
    slug = slugify(title)
    cat = (attr("data-category").split() or [""])[0]
    low = title.lower().replace("’", "'")
    ruling = "court's ruling" in low
    first = quick.split("·")[0].strip()
    label = ("The Court" if ruling else CAT_LABEL.get(cat, "Recipe")) + " · " + first
    likes = attr("data-likes")
    return {
        "title": title, "slug": slug, "photo": own_photo(slug), "label": label, "cat": cat,
        "unsplash": UNSPLASH.get(slug),
        "tone": "ruling" if ruling else TONES.get(cat, "tomato"), "pattern": "p" + str(sum(map(ord, slug)) % 4),
        "likes": int(likes) if likes.isdigit() else 0,
        "category": attr("data-category"), "season": attr("data-season"), "cuisine": attr("data-cuisine"),
        "diets": [d for d in attr("data-diet").split() if d in DIET_LABEL], "keywords": attr("data-search"),
        "quick": quick, "hook": hook, "meta": meta, "nutrition": nutrition, "nutri_note": nutri_note, "tips": tips,
        "ing_html": ing_html, "method_html": method_html.strip(),
        "ingredients": [text(li) for li in re.findall(r"<li>(.*?)</li>", ing_html, re.S)],
        "steps": [text(li) for li in re.findall(r"<li>(.*?)</li>", method_html, re.S)],
    }


def nutrition_schema(line):
    out = {"@type": "NutritionInformation"}
    for pat, key, unit in [(r"(\d+)\s*kcal", "calories", " calories"), (r"(\d+)\s*g protein", "proteinContent", " g"),
                           (r"(\d+)\s*g carbs", "carbohydrateContent", " g"), (r"(\d+)\s*g fat", "fatContent", " g")]:
        m = re.search(pat, line)
        if m:
            out[key] = m.group(1) + unit
    return out if len(out) > 1 else None


def json_ld(r):
    if not r["ingredients"]:  # a how-to guide, not a cook-from recipe
        data = {"@context": "https://schema.org", "@type": "Article", "headline": r["title"],
                "image": [share_url(r)], "description": r["hook"],
                "author": {"@type": "Organization", "name": SITE}}
        return json.dumps(data, ensure_ascii=False, indent=2).replace("</", "<\\/")
    data = {
        "@context": "https://schema.org", "@type": "Recipe", "name": r["title"],
        "image": [share_url(r)], "description": r["hook"],
        "author": {"@type": "Organization", "name": SITE},
        "recipeCategory": CAT_LABEL.get(r["category"].split()[0] if r["category"] else "", r["meta"]),
        "recipeCuisine": r["cuisine"], "keywords": r["keywords"],
        "recipeIngredient": r["ingredients"],
        "recipeInstructions": [{"@type": "HowToStep", "text": s} for s in r["steps"]],
        "url": BASE_URL + "recipes/" + r["slug"] + ".html",
    }
    mins = total_minutes(r["quick"])
    if mins:
        data["totalTime"] = iso_duration(mins)
    label, _ = yield_of(r["quick"])
    if label:
        data["recipeYield"] = label
    n = nutrition_schema(r["nutrition"])
    if n:
        data["nutrition"] = n
    diets = [DIET_SCHEMA[d] for d in r["diets"] if d in DIET_SCHEMA]
    if diets:
        data["suitableForDiet"] = diets
    return json.dumps(data, ensure_ascii=False, indent=2).replace("</", "<\\/")


def share_image(r):
    return r["photo"] or f"images/covers/{r['slug']}.jpg"


def share_url(r):
    u = r.get("unsplash") if not r["photo"] else None
    return unsplash_src(u, 1200, 630) if u else BASE_URL + share_image(r)


def wrap_lines(draw, text_, font, width):
    words, lines, cur = text_.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=font) <= width or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w
    return lines + ([cur] if cur else [])


def draw_cover(r):
    """1200x630 share image in the same style as the on-page cover."""
    from PIL import Image, ImageDraw, ImageFont
    fonts = os.path.join(ROOT, "tools", "fonts")
    bg, fg = TONE_RGB[r["tone"]]
    if r.get("art"):
        bg, fg = TINT_RGB[r["tone"]], (43, 10, 19)
    im = Image.new("RGB", (1200, 630), bg)
    d = ImageDraw.Draw(im)
    if r.get("art"):
        art = Image.open(os.path.join(ROOT, r["art"])).convert("RGBA").resize((720, 540), Image.LANCZOS)
        im.paste(art, (470, 70), art)
    dot = tuple(max(0, c - 18) for c in bg)
    for y in range(0, 630, 28):  # quiet dot pattern
        for x in range(14 if (y // 28) % 2 else 0, 1200, 28):
            d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=dot)
    title = r["title"].upper()
    size, width = (132, 1040) if not r.get("art") else (96, 470)
    while True:
        f = ImageFont.truetype(os.path.join(fonts, "BricolageGrotesque-ExtraBold.ttf"), size)
        lines = wrap_lines(d, title, f, width)
        if (len(lines) * size * 0.98 <= 400 and all(d.textlength(ln, font=f) <= width for ln in lines)) or size <= 44:
            break
        size -= 4
    y = 630 - 70 - len(lines) * int(size * 0.98)
    for ln in lines:
        d.text((80, y), ln, font=f, fill=fg)
        y += int(size * 0.98)
    mono = ImageFont.truetype(os.path.join(fonts, "DMMono-Medium.ttf"), 30)
    tape = (r["label"] + "   ·   SMARTSPATULA KITCHEN").upper()
    tw = d.textlength(tape, font=mono)
    tag = Image.new("RGBA", (int(tw) + 56, 66), (255, 253, 248, 235))
    ImageDraw.Draw(tag).text((28, 16), tape, font=mono, fill=(34, 18, 26))
    tag = tag.rotate(2.2, expand=True, resample=Image.BICUBIC)
    im.paste(tag, (64, 52), tag)
    im.save(os.path.join(COVER_DIR, r["slug"] + ".jpg"), "JPEG", quality=86, optimize=True)


def render_illustrations(recipes):
    """Draw every recipe with sketch.js (via Playwright) into images/illustrations/<slug>.webp."""
    sys.path.insert(0, os.path.join(ROOT, "tools", "illustrations"))
    from dishes import spec_for
    from PIL import Image
    os.makedirs(ART_DIR, exist_ok=True)
    specs = []
    for r in recipes:
        t, c = spec_for(r["title"], r["cat"])
        specs.append({"slug": r["slug"], "type": t, "colors": c})
    node = shutil.which("node")
    if node:
        tmp = tempfile.mkdtemp()
        try:
            json.dump(specs, open(os.path.join(tmp, "specs.json"), "w"))
            subprocess.run([node, os.path.join(ROOT, "tools", "illustrations", "render.js"),
                            os.path.join(tmp, "specs.json"), tmp], check=True, capture_output=True)
            for sp in specs:
                im = Image.open(os.path.join(tmp, sp["slug"] + ".png")).convert("RGBA").resize((640, 480), Image.LANCZOS)
                im.save(os.path.join(ART_DIR, sp["slug"] + ".webp"), "WEBP", quality=82, method=4)
        except (subprocess.CalledProcessError, OSError) as err:
            print("Could not draw illustrations (keeping existing ones):", err)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
    else:
        print("Node.js not found: keeping existing illustrations.")
    keep = {sp["slug"] + ".webp" for sp in specs}
    for old in os.listdir(ART_DIR):
        if old.endswith(".webp") and old not in keep:
            os.remove(os.path.join(ART_DIR, old))
    for r in recipes:
        f = os.path.join(ART_DIR, r["slug"] + ".webp")
        r["art"] = f"images/illustrations/{r['slug']}.webp" if os.path.exists(f) else None


def mini_card(r, prefix=""):
    e = lambda x: H.escape(x, quote=True)
    first = r["quick"].split("·")[0].strip()
    return (f'<a class="mini" href="{prefix}recipes/{r["slug"]}.html">'
            f'<span class="mini-cover">{cover_html(r, prefix, link=False)}</span>'
            f'<span class="mini-title">{e(r["title"])}</span><span class="mini-meta">{e(first)}</span></a>')


def curated_html(recipes):
    real = [r for r in recipes if r["ingredients"]]
    quick = sorted([r for r in real if (total_minutes(r["quick"]) or 999) <= 20], key=lambda r: -r["likes"])[:8]
    loved = sorted(real, key=lambda r: -r["likes"])[:8]
    rulings = [r for r in recipes if r["tone"] == "ruling"]
    rows = []
    for rid, title, sub, items in [
        ("quick", "Dinner in 20 minutes", "Fast enough for a weeknight, good enough to make twice.", quick),
        ("loved", "Most loved", "The recipes people save the most.", loved),
    ]:
        if len(items) >= 4:
            cards = "".join("        " + mini_card(r) + "\n" for r in items)
            rows.append(
                f'    <section class="row wrap" id="row-{rid}" aria-labelledby="row-{rid}-h">\n'
                f'      <div class="row-head"><h2 id="row-{rid}-h">{title}</h2><p>{sub}</p></div>\n'
                f'      <div class="row-track">\n{cards}      </div>\n'
                f'    </section>')
    if rulings:
        links = "".join(f'<a href="recipes/{r["slug"]}.html">{H.escape(r["title"].split("—")[0].strip())} &rarr;</a>'
                        for r in rulings)
        rows.append(
            '    <section class="court wrap" aria-labelledby="court-h">\n'
            '      <div class="court-card">\n'
            '        <span class="court-stamp" aria-hidden="true">Ruling</span>\n'
            '        <p class="eyebrow">Series &middot; The Court&rsquo;s Ruling</p>\n'
            '        <h2 id="court-h">Kitchen myths, on trial.</h2>\n'
            '        <p>Short verdicts on the food-safety habits people argue about, from washing the turkey '
            'to how long leftovers keep.</p>\n'
            f'        <div class="court-links">{links}</div>\n'
            '      </div>\n'
            '    </section>')
    return "\n".join(rows)


def mark_ingredients(ing_html):
    """Turn each ingredient <li> into a tickable, scalable row."""
    def li(m):
        inner = m.group(1)
        return ('<li><label class="ing"><input type="checkbox" /> '
                f'<span class="ing-text" data-orig="{H.escape(text(inner), quote=True)}">{inner}</span></label></li>')
    return re.sub(r"<li>(.*?)</li>", li, ing_html, flags=re.S)


def related(r, all_recipes, n=3):
    same = [x for x in all_recipes if x is not r and x["category"] == r["category"]]
    start = sum(map(ord, r["slug"])) % max(len(same), 1)
    pick = (same[start:] + same[:start])[:n]
    return "\n".join(
        f'<a class="rel" href="{x["slug"]}.html"><span class="rel-cover">{cover_html(x, "../", link=False)}</span>'
        f'<span class="rel-title">{H.escape(x["title"])}</span></a>' for x in pick)


PAGE = """<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="light dark" />
    <title>{title_e} — {site}</title>
    <meta name="description" content="{hook_e}" />
    <link rel="canonical" href="{url}" />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="{title_e}" />
    <meta property="og:description" content="{hook_e}" />
    <meta property="og:image" content="{img_url}" />
    <meta property="og:url" content="{url}" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="data:," />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="{fonts}" rel="stylesheet" />
    <link rel="stylesheet" href="../css/styles.css" />
    <link rel="stylesheet" href="../css/site.css" />
    <link rel="stylesheet" href="../css/recipe.css" />
    <link rel="stylesheet" href="../css/theme.css" />
    <script type="application/ld+json">
{ld}
    </script>
  </head>
  <body data-slug="{slug}" data-base-yield="{base_yield}">
    <header class="site-top">
      <div class="wrap site-top-in">
        <a class="brand" href="../index.html"><span class="brand-mark" aria-hidden="true">S</span><span class="brand-word">Smartspatula</span></a>
        <nav class="site-nav" aria-label="Main">
          <a href="../index.html#all">Recipes</a>
          <a href="../index.html#planner">Planner</a>
          <a href="../contact.html">Contact</a>
        </nav>
      </div>
    </header>

    <main class="rp wrap">
      <p class="crumbs"><a href="../index.html">All recipes</a> <span aria-hidden="true">›</span> {meta_e}</p>
      <div class="rp-hero">
        <div class="rp-media"><div class="rp-img">{cover}</div>{credit}</div>
        <div class="rp-head">
          <h1>{title_e}</h1>
          <p class="rp-hook">{hook_e}</p>
          <p class="rp-quick">{quick_e}</p>
          {diet_html}
          <div class="rp-actions">
            <button type="button" class="btn primary" id="cook-mode" aria-pressed="false">Start cook mode</button>
            <button type="button" class="btn" id="fav" aria-pressed="false">♥ Save</button>
            <button type="button" class="btn" id="plan">Add to planner</button>
            <button type="button" class="btn" id="print">Print</button>
            <button type="button" class="btn" id="share">Share</button>
          </div>
          <p class="rp-status" id="rp-status" role="status" aria-live="polite"></p>
        </div>
      </div>

      <div class="rp-body{body_cls}">
{ings_section}
        <section class="rp-method" aria-labelledby="method-h">
          <h2 id="method-h">{method_title}</h2>
          <div class="steps">
{method_html}
          </div>
          {tips_html}
          {nutri_html}
        </section>
      </div>

      <section class="rp-related" aria-labelledby="rel-h">
        <h2 id="rel-h">You might also like</h2>
        <div class="rel-row">
{related_html}
        </div>
      </section>
    </main>

    <dialog class="plan-dlg" id="plan-dlg">
      <form method="dialog">
        <h2>Add to which day?</h2>
        <div class="days" id="plan-days"></div>
        <button type="submit" class="btn">Cancel</button>
      </form>
    </dialog>

    <footer class="site-foot wrap">
      <p>© <span id="year"></span> {site} · <a href="../index.html">Recipes</a> · <a href="../contact.html">Contact</a> · <a href="../credits.html">Photo credits</a></p>
    </footer>
    <script src="../js/recipe-page.js"></script>
  </body>
</html>
"""


INGS = """        <section class="rp-ings" aria-labelledby="ing-h">
          <div class="rp-sec-head">
            <h2 id="ing-h">Ingredients</h2>
            <div class="tools">
              <div class="scaler" role="group" aria-label="Scale recipe">
                <button type="button" data-scale="0.5">½×</button>
                <button type="button" data-scale="1" aria-pressed="true">1×</button>
                <button type="button" data-scale="2">2×</button>
                <button type="button" data-scale="3">3×</button>
              </div>
              <div class="units" role="group" aria-label="Units">
                <button type="button" data-units="orig" aria-pressed="true">As written</button>
                <button type="button" data-units="metric">Metric</button>
                <button type="button" data-units="us">US</button>
              </div>
            </div>
          </div>
          <p class="yield" id="yield">{yield_e}</p>
          <div class="ing-list">
{ing_html}
          </div>
          <p class="note">Scaling and unit changes are automatic estimates — eyeball anything marked “to taste”.</p>
        </section>"""


def render(r, all_recipes):
    e = lambda s: H.escape(s, quote=True)
    label, base = yield_of(r["quick"])
    diet_html = ""
    if r["diets"]:
        diet_html = '<p class="rp-diets">' + "".join(f"<span>{DIET_LABEL[d]}</span>" for d in r["diets"]) + "</p>"
    tips_html = f'<div class="rp-tips">{r["tips"]}</div>' if r["tips"] else ""
    is_recipe = bool(r["ingredients"])
    ings_section = INGS.format(yield_e=e(label or ""), ing_html=mark_ingredients(r["ing_html"])) if is_recipe else ""
    if r["nutrition"]:
        nutri_html = (f'<div class="rp-nutri"><h3>Nutrition per serving (estimated)</h3><p>{e(r["nutrition"])}</p>'
                      f'<p class="note">{e(r["nutri_note"])}</p></div>')
    else:
        nutri_html = ""
    return PAGE.format(
        site=SITE, title_e=e(r["title"]), hook_e=e(r["hook"]), url=BASE_URL + "recipes/" + r["slug"] + ".html",
        img_url=share_url(r), cover=cover_html(r, "../", "div"), credit=credit_html(r), fonts=FONTS, slug=r["slug"],
        base_yield=base or "",
        meta_e=e(r["meta"]), quick_e=e(r["quick"]), diet_html=diet_html,
        ings_section=ings_section, method_html=r["method_html"], tips_html=tips_html, nutri_html=nutri_html,
        method_title="Method" if is_recipe else "Step by step", body_cls="" if is_recipe else " guide", related_html=related(r, all_recipes), ld=json_ld(r))


def write_credits_page(recipes):
    rows = []
    for r in recipes:
        line = credit_html(r)
        if line:
            rows.append(f'<li><a class="cr-recipe" href="recipes/{r["slug"]}.html">{H.escape(r["title"])}</a>{line}</li>')
    body = ("<ul class=\"credits-list\">" + "".join(rows) + "</ul>") if rows else "<p>No third-party photos are used right now.</p>"
    page = PAGE_CREDITS.replace("{fonts}", FONTS).replace("{body}", body).replace("{count}", str(len(rows)))
    open(os.path.join(ROOT, "credits.html"), "w", encoding="utf-8").write(page)


PAGE_CREDITS = """<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="light dark" />
    <title>Photo credits — Smartspatula Kitchen</title>
    <link rel="icon" href="data:," />
    <link href="{fonts}" rel="stylesheet" />
    <link rel="stylesheet" href="css/styles.css" />
    <link rel="stylesheet" href="css/site.css" />
    <link rel="stylesheet" href="css/theme.css" />
  </head>
  <body>
    <header class="site-top">
      <div class="wrap site-top-in">
        <a class="brand" href="index.html"><span class="brand-mark" aria-hidden="true">S</span><span class="brand-word">Smartspatula</span></a>
        <nav class="site-nav" aria-label="Main">
          <a href="index.html#all">Recipes</a>
          <a href="index.html#planner">Planner</a>
          <a href="contact.html">Contact</a>
        </nav>
      </div>
    </header>
    <main class="wrap credits">
      <p class="eyebrow">Thank you, photographers</p>
      <h1>Photo credits</h1>
      <p class="lede-plain">If you created a photo shown on this site and would like it credited or removed, please get in touch through the <a href="contact.html">contact page</a> and it will be handled promptly. Recipe illustrations are original drawings made for this site. Unsplash photos ({count} right now) are used under the Unsplash License and credited below. If you are a photographer and want a photo credited differently or removed, use the <a href="contact.html">contact page</a> and it will be handled promptly.</p>
      {body}
    </main>
    <footer class="site-foot wrap">
      <p>© <span id="year"></span> Smartspatula Kitchen · <a href="index.html">Recipes</a> · <a href="contact.html">Contact</a> · <a href="credits.html">Photo credits</a></p>
    </footer>
    <script>document.getElementById("year").textContent = new Date().getFullYear();</script>
  </body>
</html>
"""


def main():
    src = open(INDEX, encoding="utf-8").read()
    start, end = src.index("<main"), src.index("</main>")
    main_html = src[start:end]
    cards = re.findall(r'<article class="card".*?</article>', main_html, re.S)
    recipes = [parse_card(c) for c in cards]
    slugs = [r["slug"] for r in recipes]
    dupes = {s for s in slugs if slugs.count(s) > 1}
    if dupes:
        sys.exit("Two recipes share a title, please rename one: " + ", ".join(sorted(dupes)))

    render_illustrations(recipes)
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(COVER_DIR, exist_ok=True)
    keep, keep_cov = set(), set()
    for r in recipes:
        if not r["photo"] and not r.get("unsplash"):
            draw_cover(r)
            keep_cov.add(r["slug"] + ".jpg")
    for old in os.listdir(COVER_DIR):
        if old not in keep_cov:
            os.remove(os.path.join(COVER_DIR, old))
    for r in recipes:
        name = r["slug"] + ".html"
        keep.add(name)
        with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
            f.write(render(r, recipes))
    for old in os.listdir(OUT):  # remove pages for recipes that were deleted from index.html
        if old.endswith(".html") and old not in keep:
            os.remove(os.path.join(OUT, old))

    # Cards on index.html: designed cover + title linking to the recipe page (idempotent)
    by_slug = {r["slug"]: r for r in recipes}

    def fix_card(m):
        card = re.sub(r'\s*<a class="page-link"[^>]*>.*?</a>', "", m.group(0))
        h2 = re.search(r"<h2>(.*?)</h2>", card, re.S)
        r = by_slug[slugify(text(h2.group(1)))]
        card = card.replace(h2.group(0), f'<h2><a href="recipes/{r["slug"]}.html">{H.escape(r["title"])}</a></h2>', 1)

        def img_block(b):
            badge = re.search(r'<span class="likes-badge">.*?</span>', b.group(0), re.S)
            return ('<div class="card-img">\n            ' + cover_html(r) +
                    ("\n            " + badge.group(0) if badge else "") + "\n          </div>")
        return re.sub(r'<div class="card-img">.*?</div>', img_block, card, count=1, flags=re.S)
    new_main = re.sub(r'<article class="card".*?</article>', fix_card, main_html, flags=re.S)
    out = src[:start] + new_main + src[end:]
    a, b = "<!-- curated:start -->", "<!-- curated:end -->"
    if a in out and b in out:
        out = out[:out.index(a) + len(a)] + "\n" + curated_html(recipes) + "\n    " + out[out.index(b):]
    with open(INDEX, "w", encoding="utf-8") as f:
        f.write(out)

    write_credits_page(recipes)
    urls = [BASE_URL, BASE_URL + "contact.html", BASE_URL + "credits.html"] + [BASE_URL + "recipes/" + s + ".html" for s in slugs]
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
        f.writelines(f"  <url><loc>{H.escape(u)}</loc></url>\n" for u in urls)
        f.write("</urlset>\n")
    print(f"Built {len(recipes)} recipe pages.")


if __name__ == "__main__":
    main()
