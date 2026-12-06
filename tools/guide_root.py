#!/usr/bin/env python3
"""Make the built guide work at the root of an address, like https://loopykids.de/guide/.

The guide is built for GitHub Pages, where loopy lives under /loopy/ (so the guide is at /loopy/guide/).
On loopykids.de loopy is at the root, so the same files need /guide/ and /logo.svg in place of
/loopy/guide/ and /loopy/logo.svg. This changes the copy that goes to Cloudflare Pages, never the
GitHub Pages one, then makes each page's security policy match its new code and checks every link.

    python3 tools/guide_root.py <site folder>      (the folder that holds guide/ and the games)

Only a path that starts with /loopy/ changes. A web address that contains /loopy/ (the GitHub page,
amalrajvinoth.github.io/loopy/) has a letter in front of it and stays as it is.
Exit code 1 if a /loopy/ path is left or a link points to a file that is not there.
"""
import pathlib, re, sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import csp  # the policy the build already writes

TEXT = {".html", ".js", ".css", ".json", ".xml", ".txt", ".webmanifest", ".svg"}
# "/loopy/" at the start of a path: not after a letter, digit, dot or dash (a host name or a folder name).
GUIDE = re.compile(r"(?<![A-Za-z0-9._-])/loopy/guide(?=[/\"'`)\s?#]|$)")
SITE = re.compile(r"(?<![A-Za-z0-9._-])/loopy/")
LEFT = re.compile(r"(?<![A-Za-z0-9._-])/loopy(?![A-Za-z0-9._-])")
LINK = re.compile(r'\s(?:href|src)="([^"]+)"')
CSS_URL = re.compile(r"""url\(\s*['"]?(/[^)'"\s]+)['"]?\s*\)""")


def rewrite(text):
    text = GUIDE.sub("/guide", text)
    return SITE.sub("/", text)


def main(argv):
    if len(argv) != 2:
        print(__doc__)
        return 2
    site = pathlib.Path(argv[1]).resolve()
    guide = site / "guide"
    if not (guide / "index.html").is_file():
        print(f"{guide}/index.html is not there. Pass the folder that holds guide/.")
        return 2
    changed = 0
    for f in sorted(guide.rglob("*")):
        if f.is_file() and f.suffix in TEXT:
            old = f.read_text(encoding="utf-8")
            new = rewrite(old)
            if new != old:
                f.write_text(new, encoding="utf-8")
                changed += 1
    # The inline scripts changed, so each page's policy needs new hashes.
    pages = sorted(guide.rglob("*.html"))
    for page in pages:
        html = page.read_text(encoding="utf-8")
        tag = f'<meta http-equiv="Content-Security-Policy" content="{csp.policy(html, True)}">'
        page.write_text(csp.META.sub(lambda m: tag, html, count=1), encoding="utf-8")
    bad = []
    for f in sorted(guide.rglob("*")):
        if f.is_file() and f.suffix in TEXT and LEFT.search(f.read_text(encoding="utf-8")):
            bad.append(f"{f.relative_to(site)}: still has a /loopy path")
    def exists(url):
        target = site / url.split("#")[0].split("?")[0].lstrip("/")
        return target.is_file() or (target / "index.html").is_file()
    for page in pages:
        html = page.read_text(encoding="utf-8")
        for m in LINK.finditer(html):
            url = m.group(1).replace("&amp;", "&")
            if url.startswith(("#", "data:", "https://", "mailto:")):
                continue
            if not url.startswith("/"):
                bad.append(f"{page.relative_to(site)}: relative link {url}")
            elif not exists(url):
                bad.append(f"{page.relative_to(site)}: broken link {url}")
    # Fonts and pictures that the style sheets load.
    for css in sorted(guide.rglob("*.css")):
        for m in CSS_URL.finditer(css.read_text(encoding="utf-8")):
            if not exists(m.group(1)):
                bad.append(f"{css.relative_to(site)}: broken link {m.group(1)}")
    for line in bad[:30]:
        print(line)
    print(f"{changed} files moved to the root, {len(pages)} pages checked, {len(bad)} problems.")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
