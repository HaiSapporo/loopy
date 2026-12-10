// Makes og-card.png, the picture a link preview shows (WhatsApp, iMessage, Signal, search): 1200 x 630.
// Run it again only when the logo or the line changes:   node tools/og-card.mjs
// Needs the browser tools (npm ci --prefix tools/a11y --ignore-scripts; tools/e2e/engine.mjs finds Chrome) and python3 with Pillow. It loads the logo
// and the display font from this repo only, and keeps the picture flat and small (tools/seo.py wants under 60 KB).
import { launch } from "./e2e/engine.mjs";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const logo = "data:image/svg+xml;base64," + fs.readFileSync(path.join(root, "logo-white.svg")).toString("base64");
const font = "data:font/woff2;base64," + fs.readFileSync(path.join(root, "fonts/fredoka-latin.woff2")).toString("base64");
const html = `<style>
@font-face { font-family: F; src: url(${font}); font-weight: 600 700; }
* { margin: 0; box-sizing: border-box }
body { width: 1200px; height: 630px; background: #0a0a0c; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 44px; font-family: F, Arial, sans-serif }
img { height: 230px }
p { color: #ffd54a; font-size: 64px; font-weight: 600; letter-spacing: 1px }
small { color: #c9ccd6; font-size: 34px; font-weight: 600 }
</style><img src="${logo}"><p>Learn. Play. Repeat.</p><small>Free learning games for kids · Lernspiele für Kinder</small>`;
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(root, "og-card.png") });
await browser.close();
// Flat colours and text: 24 colours look the same and make the file a fifth of the size (Pillow, when python3 has it).
const out = path.join(root, "og-card.png");
const conv = spawnSync("python3", ["-c", "import sys; from PIL import Image; p = sys.argv[1]; Image.open(p).convert('RGB').quantize(colors=24, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(p, optimize=True)", out], { encoding: "utf8" });
if (conv.error || conv.status) { console.error("Could not shrink og-card.png (needs python3 with Pillow: pip install pillow):", conv.error?.message || conv.stderr); process.exit(1); }
console.log("og-card.png written,", fs.statSync(out).size, "bytes");
