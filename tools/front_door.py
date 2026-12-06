#!/usr/bin/env python3
"""Make the "front door": the small public repo that stays at github.com/amalrajvinoth/loopy when the source is private.

    python3 tools/front_door.py OUT            the site as it is now, plus the public face, into the new or empty folder OUT
    python3 tools/front_door.py OUT --guide D  the built guide is in D (default guide-src/dist; build it first)

What goes in OUT:
    - The site: the same files GitHub Pages is given in pages.yml (the games, fonts, icons, sw.js, security.txt), and the
      guide at guide/. A child who still plays on amalrajvinoth.github.io/loopy keeps playing this last version, and sees
      the "Take my stars along" card (NEW_HOME in index.html) until they move to loopykids.de.
    - The public face: the issue forms and discussion forms, SECURITY.md, FAQ.md, CONTRIBUTING.md,
      CODE_OF_CONDUCT.md and a short README. Report a problem, Help, security.txt and SECURITY.md point at this address.
    No source, tools, plans, plugins, workflows or sync server. No LICENSE: that is the owner's decision.

It changes nothing in the repo and pushes nothing. The owner makes the empty public repo (private-repo-plan/README.md)
and a person or Claude pushes OUT to it once, as one commit. Then Settings → Pages → Deploy from branch main, root.
tools/front_door_test.py keeps the list of left-out files in step with pages.yml.
"""
import pathlib, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

# At the top of the repo, left out of the site: the same list as the tar line in .github/workflows/pages.yml
# ("Put the site together"). Every *.md file is left out too, and the few the public face needs are put back below.
LEFT_OUT = {".git", ".github", ".claude", ".claude-plugin", ".ralph", "docs", "plugins", "src", "sync", "tools",
            "guide-src", "node_modules", ".coderabbit.yaml", ".mcp.json", ".talismanrc", ".gitignore"}
# Copied from the repo into the public face.
FACE = ["SECURITY.md", "FAQ.md", "CONTRIBUTING.md", "CODE_OF_CONDUCT.md", ".github/ISSUE_TEMPLATE", ".github/DISCUSSION_TEMPLATE"]

README = """# loopy

**loopy has a new home: https://loopykids.de**

loopy is free learning games for kids in grades 1 to 10, in English and German. No ads, no sign-up, no tracking.

This page is two things:

- **The old address.** `amalrajvinoth.github.io/loopy` is the last version from before the move. It still works. A card at the top says **Take my stars along**: one tap carries a child's stars to loopykids.de. It gets no new games.
- **The place to talk.** Report a problem, share an idea or ask a question with the buttons under **Issues** and **Discussions**. To report a security problem privately, see [SECURITY.md](SECURITY.md).

The source code is private.

---

**loopy hat ein neues Zuhause: https://loopykids.de**

loopy sind kostenlose Lernspiele für Kinder der Klassen 1 bis 10, auf Deutsch und Englisch. Keine Werbung, keine Anmeldung, kein Tracking.

- **Die alte Adresse.** `amalrajvinoth.github.io/loopy` ist die letzte Version vor dem Umzug. Sie funktioniert weiter. Oben steht die Karte **Meine Sterne mitnehmen**. Mit einem Tipp ziehen die Sterne eines Kindes nach loopykids.de um. Neue Spiele gibt es hier nicht mehr.
- **Hier reden wir.** Ein Problem melden, eine Idee teilen oder eine Frage stellen: mit den Knöpfen unter **Issues** und **Discussions**. Ein Sicherheitsproblem melden Sie bitte privat, siehe [SECURITY.md](SECURITY.md).

Der Quellcode ist privat.
"""


def make(out, guide):
    out = pathlib.Path(out)
    if out.exists() and any(out.iterdir()):
        sys.exit(f"{out} is not empty. Give a new folder or an empty one.")
    guide = pathlib.Path(guide)
    if not (guide / "index.html").is_file():
        sys.exit(f"No built guide in {guide}. Build it first: npm ci --prefix guide-src --ignore-scripts && npm run build --prefix guide-src")
    out.mkdir(parents=True, exist_ok=True)
    # The site: the top of the repo as pages.yml's tar line takes it.
    for p in sorted(ROOT.iterdir()):
        if p.name in LEFT_OUT or (p.is_file() and p.suffix == ".md"):
            continue
        if p.is_dir():
            # tar's --exclude='./*.md' in pages.yml also matches inside folders, so no Markdown file goes into the site.
            shutil.copytree(p, out / p.name, ignore=lambda d, names: [n for n in names if n.endswith(".md") or n == "__pycache__"])
        else:
            shutil.copy2(p, out / p.name)
    shutil.copytree(guide, out / "guide")
    # The public face.
    for rel in FACE:
        src, dst = ROOT / rel, out / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(src, dst) if src.is_dir() else shutil.copy2(src, dst)
    (out / "README.md").write_text(README, encoding="utf-8")
    # The same check as pages.yml: nothing a visitor loads was left out.
    import build
    want = [p.relative_to(build.ROOT) for p in build.offline_files().values()]
    want += [pathlib.Path(x) for x in ("sw.js", "manifest.webmanifest", ".well-known/security.txt", ".nojekyll", "guide/index.html")]
    missing = [str(w) for w in want if not (out / w).is_file()]
    if missing:
        sys.exit("Missing from the front door: " + ", ".join(missing[:20]))
    files = sum(1 for p in out.rglob("*") if p.is_file())
    size = sum(p.stat().st_size for p in out.rglob("*") if p.is_file())
    print(f"The front door is in {out}: {files} files, {size / 1e6:.1f} MB, {len(want)} of {len(want)} site files present.")


def main(argv):
    guide = ROOT / "guide-src/dist"
    if "--guide" in argv:
        i = argv.index("--guide")
        guide = argv[i + 1]
        argv = argv[:i] + argv[i + 2:]
    if len(argv) != 1:
        sys.exit(__doc__)
    make(argv[0], guide)


if __name__ == "__main__":
    main(sys.argv[1:])
