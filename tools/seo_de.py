"""The pieces tools/seo.py builds from the home page's own words: the German home page (de/index.html) and
the "All games" list at the bottom of the English home page.

Both read the games and their names from index.html (its GAMES list and its English and German strings),
so a new game shows up here by itself, in both languages.
"""
import html, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
GAME = re.compile(r'\{ subject: "([a-z]+)", path: "([a-z0-9/-]+)", id: "([a-z]+)", pic: "[a-z0-9-]+", ages: \[(\d+), (\d+)\] \}')
TODAY = {"subject": "math", "path": "mix/daily-mix/", "id": "dm"}
SUBJECTS = ["math", "languages", "science", "geography", "brain"]
LIST_OPEN, LIST_CLOSE = "<!-- games -->", "<!-- /games -->"
LIST_BLOCK = re.compile(re.escape(LIST_OPEN) + r".*?" + re.escape(LIST_CLOSE) + r"\n?", re.S)
DE_TITLE = "loopy: kostenlose Lernspiele für Kinder, Klasse 1 bis 10"
DE_DESC = ("Mathe, Wörter, Naturwissenschaft und Erdkunde für Kinder von 3 bis 16 Jahren. Kostenlos, ohne Werbung, "
           "ohne Anmeldung, ohne Tracking. Auf Deutsch und Englisch, auf Handy und Tablet.")


def esc(text):
    return html.escape(text, quote=False).replace('"', "&quot;")


def home():
    return (ROOT / "index.html").read_text(encoding="utf-8")


def strings():
    """({english key: text}, {german key: text}) for the home page's Title, Tag and subject words."""
    src = home()
    start = src.index("Loopy.addStrings({")
    en, de = re.split(r"\n\s+de: \{", src[start:], maxsplit=1)
    de = de.split("\n  }\n", 1)[0]
    pick = lambda block: {k: v.replace('\\"', '"') for k, v in re.findall(r'\b(\w+): "((?:[^"\\]|\\.)*)"', block)}
    return pick(en), pick(de)


def games():
    """Every game, in the home page's order: {subject, path, id}."""
    found = [{"subject": s, "path": p, "id": i} for s, p, i, _, _ in GAME.findall(home())]
    return found + [TODAY]


def list_block():
    """The "All games" list for the English home page: real links, named by data-t so German shows too."""
    en, _ = strings()
    rows = sorted(((en[g["id"] + "Title"], g) for g in games()), key=lambda r: r[0].lower())
    items = "".join(f'<li><a href="{g["path"]}" data-t="{g["id"]}Title">{esc(name)}</a></li>' for name, g in rows)
    return (f'{LIST_OPEN}\n<details class="all-games"><summary data-t="allGames">All games</summary><ul>{items}</ul></details>\n{LIST_CLOSE}\n')


def german_page():
    """de/index.html, without its search tags and policy (tools/seo.py adds those)."""
    en, de = strings()
    sections = []
    for subject in SUBJECTS:
        rows = [g for g in games() if g["subject"] == subject]
        if not rows:
            continue
        items = "".join(
            f'<li><a href="../{g["path"]}">{esc(de[g["id"] + "Title"])}</a> <span>{esc(de[g["id"] + "Tag"])}</span></li>' for g in rows)
        sections.append(f'  <section aria-labelledby="s-{subject}">\n    <h2 id="s-{subject}">{esc(de[subject])}</h2>\n    <ul>{items}</ul>\n  </section>')
    body = "\n".join(sections)
    return f"""<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="pending">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="../icon.svg" type="image/svg+xml">
<link rel="manifest" href="../manifest.webmanifest">
<link rel="apple-touch-icon" href="../apple-touch-icon.png">
<meta name="theme-color" content="#0a0a0c">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="loopy">
<title>{esc(DE_TITLE)}</title>
<meta name="description" content="{esc(DE_DESC)}">
<link rel="preload" href="../fonts/lexend-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../fonts/fredoka-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>
/* The German front door (made by tools/seo.py from the home page's words, do not edit by hand). */
:root {{
  --bg: #fff8ec; --card: #ffffff; --ink: #1d2a3f; --muted: #5d6b82; --line: #f0e2c8;
  --c1: #2457c5; --c2: #e2622b; --c3: #1f8a4c; --c4: #b0359c; --c5: #d9a400; --chip: #fdeccc;
  --display: "Fredoka", "Lexend", "Segoe UI", Arial, sans-serif;
  --font: "Lexend", "Lexend Fallback", "Segoe UI", "Helvetica Neue", Arial, sans-serif;
}}
* {{ box-sizing: border-box; }}
body {{
  margin: 0; background: var(--bg); color: var(--ink); font-family: var(--font); font-size: 16px; line-height: 1.5;
  padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px));
  padding-block: max(16px, var(--safe-top)) calc(40px + var(--safe-bottom));
}}
.wrap {{ max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 22px; }}
header {{ display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }}
.brand {{ margin: 0; font-family: var(--display); font-weight: 700; font-size: 1.6rem; color: var(--c2); }}
h1 {{ margin: 0; font-family: var(--display); font-size: clamp(2rem, 8vw, 2.8rem); line-height: 1.1; text-wrap: balance; }}
h2 {{ margin: 0 0 10px; font-family: var(--display); font-size: 1.4rem; }}
p {{ margin: 0; }}
.lead {{ font-family: var(--display); font-weight: 600; font-size: 1.25rem; color: var(--muted); }}
.play {{ display: inline-flex; align-items: center; min-height: 48px; padding: 8px 26px; font-family: var(--display); font-weight: 700; font-size: 1.2rem; color: var(--bg); background: var(--ink); border-radius: 16px; text-decoration: none; }}
section {{ background: var(--card); border: 2px solid var(--line); border-radius: 20px; padding: 16px 18px; }}
section p, section li {{ color: var(--muted); }}
ul {{ margin: 0; padding: 0; list-style: none; }}
li + li {{ margin-top: 2px; }}
li a {{ display: inline-block; min-height: 32px; padding: 3px 0; font-weight: 600; }}
li span {{ font-size: 0.92rem; }}
a {{ color: var(--c1); }}
a:focus-visible {{ outline: 3px solid var(--ink); outline-offset: 3px; }}
nav ul {{ display: flex; flex-wrap: wrap; gap: 4px 18px; }}
nav li + li {{ margin-top: 0; }}
</style>
<link rel="stylesheet" href="../loopy.css">
<script src="../loopy.js"></script>
</head>
<body>
<main class="wrap">
  <header>
    <p class="brand">loopy</p>
    <h1>Kostenlose Lernspiele für Kinder</h1>
    <p class="lead">Lernen. Spielen. Wiederholen.</p>
    <a class="play" href="../">Jetzt spielen</a>
  </header>
  <section aria-labelledby="was">
    <h2 id="was">Was ist loopy?</h2>
    <p>loopy ist eine Spielesammlung zum Üben für Kinder von Klasse 1 bis 10 (5 bis 16 Jahre): Mathe, Wörter, Naturwissenschaft und Erdkunde. Kostenlos, ohne Werbung, ohne Anmeldung und ohne Tracking. Alles gibt es auf Deutsch und auf Englisch, und die Aufgaben wachsen mit dem Alter deines Kindes.</p>
  </section>
{body}
  <nav aria-label="Mehr über loopy">
    <ul>
      <li><a href="../guide/de/">Anleitung</a></li>
      <li><a href="../help/teachers/">Für Lehrkräfte und Eltern</a></li>
      <li><a href="../help/">Hilfe</a></li>
      <li><a href="../privacy/">Datenschutz</a></li>
      <li><a href="../#lang=en" hreflang="en" lang="en">English</a></li>
    </ul>
  </nav>
</main>
</body>
</html>
"""
