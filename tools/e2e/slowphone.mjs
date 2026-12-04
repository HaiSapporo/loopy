// Slow phone timings: how long a cheap phone on slow data waits for a page. A report, not a check: it prints numbers
// and never fails, so use it before and after a speed change. See tools/e2e/README.md.
//
//   npm ci --prefix tools/a11y --ignore-scripts   (once)
//   node tools/e2e/slowphone.mjs                  (the home page and a few games)
//   node tools/e2e/slowphone.mjs math/plus-minus/ progress/     (the pages you name)
//
// The phone: 390 x 844, slow 4G (1.6 Mbit/s, 150 ms round trip) and a CPU 4 times slower, the way Lighthouse
// scores a phone. The site is served at /loopy/ with gzip, like GitHub Pages. For each page it prints, in ms:
//   first visit    first paint, first contentful paint, and the load event, with the KB sent
//   repeat visit   the same from the offline copy (sw.js) once it has saved the pages; the median of 3 visits
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { launch, body } from "./engine.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PAGES = process.argv.length > 2 ? process.argv.slice(2) : ["", "math/plus-minus/", "geography/where-is-it/", "languages/word-detective/", "progress/"];
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };
const TEXT = new Set([".html", ".js", ".css", ".svg", ".webmanifest", ".json"]);

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = path.join(ROOT, url.replace(/^\/loopy\//, "/"));
  if (!url.startsWith("/loopy/") || !file.startsWith(ROOT)) { res.writeHead(404); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  const ext = path.extname(file), data = body(file);
  const headers = { "Content-Type": TYPES[ext] || "application/octet-stream", "Cache-Control": "no-cache" };
  if (TEXT.has(ext) && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
    headers["Content-Encoding"] = "gzip";
    res.writeHead(200, headers);
    return res.end(zlib.gzipSync(data, { level: 9 }));
  }
  res.writeHead(200, headers);
  res.end(data);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/loopy/`;

const browser = await launch();
// The median of the samples that exist; "n/a" when there is none.
const median = a => { const v = a.filter(x => x !== null).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : "n/a"; };
console.log("page".padEnd(28), "first visit: paint / FCP / load / KB".padEnd(40), "repeat visit: paint / FCP / load");

for (const p of PAGES) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "allow" });
  // No welcome sheet: it only shows on the very first visit and is not what this measures.
  await ctx.addInitScript(() => { try { localStorage.setItem("loopy.hello", '{"w":1}'); } catch (e) { /* keep going */ } });
  const page = await ctx.newPage();
  let cdp = null, bytes = 0;
  try {
    cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    cdp.on("Network.loadingFinished", e => { bytes += e.encodedDataLength; });
  } catch (e) {
    console.log("(this browser cannot slow the network and the CPU; numbers are for a fast computer)");
  }
  const visit = async () => {
    bytes = 0;
    await page.goto(BASE + p, { waitUntil: "load" });
    await page.waitForTimeout(700);
    return page.evaluate(() => {
      // null when the browser gave no paint entry: that is "unavailable", not 0 ms.
      const paint = n => { const e = performance.getEntriesByType("paint").find(x => x.name === n); return e ? Math.round(e.startTime) : null; };
      return [paint("first-paint"), paint("first-contentful-paint"), Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd)];
    });
  };
  let first;
  try { first = await visit(); } catch (e) { console.log((p || "(home)").padEnd(28), "the page did not load (is the path right?)"); await ctx.close(); continue; }
  const kb = (bytes / 1024).toFixed(1);
  // serviceWorker.ready never settles on a page that registers no worker (a mistyped page), so give it 10 seconds.
  const ready = await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(() => r(false), 10000))])).catch(() => false);
  let rep = ["n/a", "n/a", "n/a"];
  if (ready) {
    await page.waitForTimeout(4000); // the offline copy saves every page
    const again = [];
    for (let i = 0; i < 3; i++) again.push(await visit());
    rep = [0, 1, 2].map(k => median(again.map(r => r[k])));
  }
  console.log((p || "(home)").padEnd(28), `${first.map(x => x === null ? "n/a" : x).join(" / ")} / ${kb}`.padEnd(40), rep.join(" / "));
  await ctx.close();
}
await browser.close();
server.close();
