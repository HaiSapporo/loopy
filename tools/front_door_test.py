#!/usr/bin/env python3
"""tools/front_door.py makes the small public repo. Runs on the real repo: python3 tools/front_door_test.py"""
import contextlib, io, pathlib, re, sys, tempfile, unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import front_door as f  # noqa: E402

ROOT = f.ROOT


class FrontDoor(unittest.TestCase):
    def test_the_left_out_list_is_the_one_in_pages_yml(self):
        yml = (ROOT / ".github/workflows/pages.yml").read_text(encoding="utf-8")
        start = yml.index("tar --exclude=./.git ")
        block = yml[start:yml.index("-cf - .", start)]
        names = set(re.findall(r"--exclude=\./(\S+)", block))
        self.assertEqual(names, f.LEFT_OUT, "front_door.py LEFT_OUT and the tar line in pages.yml must list the same names")
        self.assertIn("--exclude='./*.md'", block)

    def test_what_goes_in(self):
        guide = pathlib.Path(tempfile.mkdtemp()) / "dist"
        guide.mkdir()
        (guide / "index.html").write_text("<!doctype html>", encoding="utf-8")
        out = pathlib.Path(tempfile.mkdtemp()) / "front"
        with contextlib.redirect_stdout(io.StringIO()) as said:
            f.make(out, guide)
        self.assertIn("site files present", said.getvalue())
        for want in ("index.html", "sw.js", "loopy.js", ".nojekyll", ".well-known/security.txt", "guide/index.html",
                     "math/plus-minus/index.html", "SECURITY.md", "FAQ.md", "README.md",
                     ".github/ISSUE_TEMPLATE/problem.yml", ".github/ISSUE_TEMPLATE/config.yml", ".github/DISCUSSION_TEMPLATE/ideas.yml"):
            self.assertTrue((out / want).is_file(), want)
        for gone in ("src", "tools", "docs", "plugins", "sync", "guide-src", ".claude", ".github/workflows", "AGENTS.md", "CLAUDE.md",
                     "DESIGN.md", "RELEASES.md", "math/plus-minus/README.md", ".coderabbit.yaml", ".mcp.json"):
            self.assertFalse((out / gone).exists(), gone)
        markdown = sorted(p.relative_to(out).as_posix() for p in out.rglob("*.md"))
        self.assertEqual(markdown, ["CODE_OF_CONDUCT.md", "CONTRIBUTING.md", "FAQ.md", "README.md", "SECURITY.md"])
        self.assertIn("https://loopykids.de", (out / "README.md").read_text(encoding="utf-8"))

    def test_it_will_not_write_into_a_full_folder(self):
        full = pathlib.Path(tempfile.mkdtemp())
        (full / "x").write_text("x")
        with self.assertRaises(SystemExit):
            f.make(full, ROOT)


if __name__ == "__main__":
    unittest.main(verbosity=1)
