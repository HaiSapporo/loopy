#!/usr/bin/env python3
"""Keep loopy findable: the search and share tags on every page, robots.txt and sitemap.xml.

    python3 tools/seo.py          write them (python3 tools/build.py runs this for you)
    python3 tools/seo.py --check  change nothing; exit 1 when a page, robots.txt or sitemap.xml is out of date
                                  or breaks a rule below (python3 tools/build.py --check runs this)

What it writes, from what each page already says (its <title>, its description and, for a game, its ages):
  - between <!-- seo --> and <!-- /seo --> in every page's <head>: the canonical address (always
    https://loopykids.de/..., also on the github.io copy, so only one address counts), the Open Graph and
    Twitter tags for a share preview (WhatsApp, iMessage, Signal), and schema.org JSON-LD (WebSite on the
    home page, WebApplication on every game). The progress page gets noindex instead: it is a child's own page.
  - a short brand suffix on a page's title ("Plus and Minus · loopy"). A page whose title is translated by
    data-t gets data-sfx too, so the suffix stays when loopy switches language (src/loopy.js).
  - robots.txt and sitemap.xml at the root, listing every page that is not noindex and not a redirect.
Nothing here is tracking and nothing loads from another website: the tags are plain text.

Rules checked (--check): one title per page of 10 to 60 characters, a description of 60 to 200, both unique;
the share card is a 1200 x 630 PNG under 60 KB; no page in the sitemap is noindex.
"""
import html, json, pathlib, re, struct, sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import csp  # noqa: E402  (the same page policy as tools/csp.py)
import seo_de  # noqa: E402  (the German home page and the "All games" list)

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://loopykids.de/"
BRAND = " · loopy"
CARD = "og-card.png"
NOINDEX = {"progress/"}
HOME_LIKE = ("", "de/")  # the English home page and its German twin: the same page in two languages
GUIDE = ROOT / "guide-src" / "src" / "content" / "docs"
SKIP = {".git", ".github", ".claude", ".claude-plugin", ".ralph", ".well-known", "docs", "plugins", "src", "sync", "tools",
        "node_modules", "guide-src", "fonts", "icons", "lighthouse-out", "pictures-out", "design-plans", "design-system", ".taste-skill"}
OPEN, CLOSE = "<!-- seo -->", "<!-- /seo -->"
BLOCK = re.compile(re.escape(OPEN) + r".*?" + re.escape(CLOSE) + r"\n?", re.S)
TITLE = re.compile(r"<title([^>]*)>(.*?)</title>", re.S)
DESC = re.compile(r'<meta name="description" content="([^"]*)">')
GAME = re.compile(r'\{ subject: "([a-z]+)", path: "([a-z0-9/-]+)", id: "[a-z]+", pic: "[a-z0-9-]+", ages: \[(\d+), (\d+)\] \}')
TODAY = ("mix/daily-mix/", (5, 16))  # Today's 10 is not in the home GAMES list; it suits every age loopy has


def pages():
    """{url path: file} for every page of the site: "" is the home page, "math/plus-minus/" a game."""
    out = {}
    for p in sorted(ROOT.rglob("index.html")):
        rel = p.relative_to(ROOT)
        if rel.parts[0] in SKIP and len(rel.parts) > 1:
            continue
        out["" if len(rel.parts) == 1 else rel.parent.as_posix() + "/"] = p
    out["de/"] = ROOT / "de" / "index.html"  # made here, so it may not exist yet
    return dict(sorted(out.items()))


def ages():
    """{page path: (youngest, oldest)} for every game, read from the home page's GAMES list."""
    home = (ROOT / "index.html").read_text(encoding="utf-8")
    found = {path: (int(a), int(b)) for _, path, a, b in GAME.findall(home)}
    found[TODAY[0]] = TODAY[1]
    return found


def esc(text):
    return html.escape(text, quote=False).replace('"', "&quot;")


def card_problems():
    p = ROOT / CARD
    if not p.is_file():
        return [f"{CARD} is missing. Make it with: node tools/og-card.mjs"]
    data = p.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        return [f"{CARD} is not a PNG."]
    w, h = struct.unpack(">II", data[16:24])
    out = []
    if (w, h) != (1200, 630):
        out.append(f"{CARD} is {w} x {h}, it must be 1200 x 630.")
    if len(data) > 60 * 1024:
        out.append(f"{CARD} is {len(data) // 1024} KB, it must stay under 60 KB (node tools/og-card.mjs makes a small one).")
    return out


def fix_title(src):
    """The title with the brand suffix once. A title that data-t translates also gets data-sfx, which
    src/loopy.js adds after each translation, so the suffix survives a language switch."""
    m = TITLE.search(src)
    if not m:
        return src
    attrs, plain = m.group(1), html.unescape(m.group(2)).strip()
    if 'data-sfx="' in attrs:
        plain = plain[: -len(BRAND)] if plain.endswith(BRAND) else plain
    elif plain.endswith(BRAND.strip()):
        return src
    if "data-t=" in attrs:
        attrs = re.sub(r'\sdata-sfx="[^"]*"', "", attrs) + f' data-sfx="{BRAND}"'
    return src[: m.start()] + f"<title{attrs}>{esc(plain + BRAND)}</title>" + src[m.end():]


def seo_block(path, src, age):
    title = html.unescape(TITLE.search(src).group(2)).strip()
    url = SITE + path
    if path in NOINDEX:
        return f'{OPEN}\n<meta name="robots" content="noindex">\n{CLOSE}\n'
    # Short on purpose: every page carries this, and the biggest pages are close to the 100 KB budget. The
    # preview text comes from the page's description, so og:description is not written twice.
    if path == "":
        data = {"@context": "https://schema.org", "@type": "WebSite", "name": "loopy", "url": SITE, "inLanguage": ["en", "de"]}
    elif age:
        data = {"@context": "https://schema.org", "@type": "WebApplication", "name": re.sub(re.escape(BRAND.strip()) + "$", "", title).rstrip(" ·"),
                "url": url, "applicationCategory": "EducationalApplication", "operatingSystem": "Any", "isAccessibleForFree": True,
                "inLanguage": ["en", "de"], "audience": {"@type": "PeopleAudience", "suggestedMinAge": age[0], "suggestedMaxAge": age[1]},
                "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}}
    else:
        data = None
    lines = [OPEN, f'<link rel="canonical" href="{url}">'] + [
        f'<link rel="alternate" hreflang="{lang}" href="{SITE}{target}">'
        for lang, target in (("en", ""), ("de", "de/"), ("x-default", "")) if path in HOME_LIKE] + ['<meta property="og:site_name" content="loopy">',
             '<meta property="og:type" content="website">', f'<meta property="og:title" content="{esc(title)}">',
             f'<meta property="og:url" content="{url}">', f'<meta property="og:image" content="{SITE}{CARD}">', '<meta property="og:image:width" content="1200">',
             '<meta property="og:image:height" content="630">', '<meta name="twitter:card" content="summary_large_image">']
    if data:
        lines.append('<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + "</script>")
    lines.append(CLOSE)
    return "\n".join(lines) + "\n"


def render(path, src, age):
    """The page with its title suffix and its seo block."""
    if 'http-equiv="refresh"' in src:  # a page that only sends the visitor on
        return src
    src = BLOCK.sub("", src)
    if path not in HOME_LIKE:
        src = fix_title(src)
    if path == "":
        src = seo_de.LIST_BLOCK.sub("", src)
        marker = '<main id="list" class="list" tabindex="-1"></main>\n'
        src = src.replace(marker, marker + seo_de.list_block(), 1)
    block = seo_block(path, src, age)
    m = DESC.search(src)
    if not m:
        return src
    at = src.index("\n", m.end()) + 1
    src = src[:at] + block + src[at:]
    if path == "de/":  # a made page: its policy comes from its own code, like every page's
        src = csp.META.sub(lambda _: f'<meta http-equiv="Content-Security-Policy" content="{csp.policy(src)}">', src, count=1)
    return src


def source(path, f):
    """What the page says before the tags: the file, or for the German home page what tools/seo_de.py makes."""
    return seo_de.german_page() if path == "de/" else f.read_text(encoding="utf-8")


def guide_pages():
    """{url path under the site: slug} for every page of the guide, from its content folder (Starlight makes /guide/<slug>/)."""
    out = {}
    for p in sorted(GUIDE.rglob("*")):
        if p.suffix not in (".md", ".mdx") or re.search(r"^draft:\s*true", p.read_text(encoding="utf-8").split("\n---", 2)[0], re.M):
            continue
        slug = p.relative_to(GUIDE).with_suffix("").as_posix()
        slug = re.sub(r"(^|/)index$", "", slug)
        out["guide/" + slug + ("/" if slug else "")] = slug
    return out


def guide_alternates(url, slugs):
    """[(hreflang, url path)] for a guide page that has an English and a German version, else []."""
    slug = slugs[url]
    de = slug == "de" or slug.startswith("de/")
    other = (slug[3:] if slug.startswith("de/") else "") if de else ("de/" + slug if slug else "de")
    target = "guide/" + other + ("/" if other else "")
    if target not in slugs:
        return []
    en, ge = (target, url) if de else (url, target)
    return [("en", en), ("de", ge), ("x-default", en)]


def problems(found, ages_by_path):
    out, titles, descs = [], {}, {}
    for path, f in found.items():
        src = source(path, f)
        if 'http-equiv="refresh"' in src:
            continue
        t, d = TITLE.search(src), DESC.search(src)
        if not t or not d:
            out.append(f"{f.relative_to(ROOT)}: needs a <title> and a <meta name=\"description\">.")
            continue
        title, desc = html.unescape(t.group(2)).strip(), html.unescape(d.group(1)).strip()
        if not 10 <= len(title) <= 60:
            out.append(f"{f.relative_to(ROOT)}: the title is {len(title)} characters, it should be 10 to 60.")
        if not 60 <= len(desc) <= 200:
            out.append(f"{f.relative_to(ROOT)}: the description is {len(desc)} characters, it should be 60 to 200.")
        for kind, seen, value in (("title", titles, title), ("description", descs, desc)):
            if value in seen and path not in NOINDEX:
                out.append(f"{f.relative_to(ROOT)}: the same {kind} as {seen[value]}. Each page says its own.")
            seen.setdefault(value, f.relative_to(ROOT))
        if path.split("/")[0] in ("math", "languages", "science", "geography", "brain", "mix") and path not in ages_by_path:
            out.append(f"{f.relative_to(ROOT)}: is a game page but not in the home page GAMES list (ages are read from there).")
    return out + card_problems()


def sitemap(found):
    def entry(url, alternates):
        links = "".join(f'<xhtml:link rel="alternate" hreflang="{lang}" href="{SITE}{target}"/>' for lang, target in alternates)
        return f"  <url><loc>{SITE}{url}</loc>{links}</url>\n"
    rows = ""
    for p, f in found.items():
        if p in NOINDEX or 'http-equiv="refresh"' in source(p, f):
            continue
        rows += entry(p, [("en", ""), ("de", "de/"), ("x-default", "")] if p in HOME_LIKE else [])
    slugs = guide_pages()
    for url in slugs:
        rows += entry(url, guide_alternates(url, slugs))
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
            'xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + rows + "</urlset>\n")


def robots():
    return ("# loopy is for everyone. Search engines are welcome; the progress page is a child's own and says noindex.\n"
            f"User-agent: *\nAllow: /\n\nSitemap: {SITE}sitemap.xml\n")


def main():
    check = "--check" in sys.argv
    found, age = pages(), ages()
    stale = 0
    jobs = [(f, render(path, source(path, f), age.get(path))) for path, f in found.items()]
    jobs += [(ROOT / "sitemap.xml", sitemap(found)), (ROOT / "robots.txt", robots())]
    for f, text in jobs:
        current = f.read_text(encoding="utf-8") if f.exists() else ""
        if current == text:
            continue
        if check:
            print(f"{f.relative_to(ROOT)}: the search and share tags are out of date. Run: python3 tools/build.py")
            stale += 1
        else:
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(text, encoding="utf-8")
            print(f"{f.relative_to(ROOT)}: updated")
    bad = problems(found, age)
    for line in bad:
        print(line)
    if check and not stale and not bad:
        print(f"Search and share tags: {len(found)} pages, robots.txt and sitemap.xml are in step.")
    sys.exit(1 if bad or (check and stale) else 0)


if __name__ == "__main__":
    main()
