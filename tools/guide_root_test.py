#!/usr/bin/env python3
"""tools/guide_root.py moves the guide to the root of an address. Tested on a tiny made-up site: python3 tools/guide_root_test.py"""
import contextlib, io, pathlib, sys, tempfile, unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import csp  # noqa: E402
import guide_root as g  # noqa: E402

PAGE = """<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="pending">
<link rel="stylesheet" href="/loopy/guide/_assets/a.css"><script>var base="/loopy/guide/";</script></head>
<body><a href="/loopy/guide/start/">start</a> <a href="/loopy/">play</a> <img src="/loopy/logo.svg">
<a href="https://github.com/amalrajvinoth/loopy/issues">issues</a> <code>https://amalrajvinoth.github.io/loopy/</code>
</body></html>"""


def site(root, page=PAGE):
    for name, text in {"guide/index.html": page, "guide/start/index.html": page, "guide/_assets/a.css": "a{background:url(/loopy/fonts/f.woff2)}",
                       "index.html": "home", "logo.svg": "<svg/>", "fonts/f.woff2": "x"}.items():
        f = root / name
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(text, encoding="utf-8")


def run(root):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = g.main(["guide_root.py", str(root)])
    return code, out.getvalue()


class GuideRoot(unittest.TestCase):
    def test_paths_move_and_web_addresses_stay(self):
        with tempfile.TemporaryDirectory() as d:
            root = pathlib.Path(d)
            site(root)
            code, out = run(root)
            self.assertEqual(code, 0, out)
            html = (root / "guide/index.html").read_text(encoding="utf-8")
            self.assertIn('href="/guide/_assets/a.css"', html)
            self.assertIn('href="/guide/start/"', html)
            self.assertIn('href="/"', html)
            self.assertIn('src="/logo.svg"', html)
            self.assertIn('var base="/guide/"', html)
            self.assertIn("https://github.com/amalrajvinoth/loopy/issues", html)
            self.assertIn("https://amalrajvinoth.github.io/loopy/", html)
            self.assertIn("url(/fonts/f.woff2)", (root / "guide/_assets/a.css").read_text(encoding="utf-8"))

    def test_policy_has_the_hash_of_the_moved_script(self):
        with tempfile.TemporaryDirectory() as d:
            root = pathlib.Path(d)
            site(root)
            run(root)
            html = (root / "guide/index.html").read_text(encoding="utf-8")
            self.assertTrue(csp.META.search(html).group(0).endswith(csp.policy(html, True) + '">'))
            self.assertNotIn("pending", html)

    def test_a_broken_link_is_found(self):
        with tempfile.TemporaryDirectory() as d:
            root = pathlib.Path(d)
            site(root, PAGE.replace("/loopy/logo.svg", "/loopy/missing.svg"))
            code, out = run(root)
            self.assertEqual(code, 1)
            self.assertIn("broken link /missing.svg", out)

    def test_a_missing_font_in_a_style_sheet_is_found(self):
        with tempfile.TemporaryDirectory() as d:
            root = pathlib.Path(d)
            site(root)
            (root / "fonts/f.woff2").unlink()
            code, out = run(root)
            self.assertEqual(code, 1)
            self.assertIn("a.css: broken link /fonts/f.woff2", out)


if __name__ == "__main__":
    unittest.main()
