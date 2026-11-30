// End-to-end test for two windows of loopy open on the same child (a game and the home page, or the home screen
// app and a browser tab). See tools/e2e/README.md.
//
//   npm ci --prefix tools/a11y --ignore-scripts   (once: the same two packages as the play test)
//   node tools/e2e/tabs.mjs                       (exit code 1 if anything fails)
//
// Window B opens first with 0 stars in memory. Window A then earns 3. Window B earns 2 after that:
//   1. Dio has 5 stars saved and shown in both windows, and the answer log counts 5 right (before the fix, B wrote its old
//      copy over A's and 3 stars were gone).
//   2. Adding a child in window A makes window B start afresh, and B still lists both children.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const require = createRequire(path.join(process.env.A11Y_DEPS || path.join(ROOT, "tools/a11y"), "package.json"));
import { launch, ENGINE, body } from "./engine.mjs";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png",
  ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json", ".txt": "text/plain" };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = path.join(ROOT, url.replace(/^\/loopy\//, "/"));
  if (!url.startsWith("/loopy/") || !file.startsWith(ROOT)) { res.writeHead(404); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
  res.end(body(file));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/loopy/`;

const browser = await launch();
const problems = [];
const check = (ok, what) => { console.log((ok ? "  ok   " : "  FAIL ") + what); if (!ok) problems.push(what); };

const GAME = "math/plus-minus/";
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", serviceWorkers: "block" });
ctx.setDefaultTimeout(5000);
const errors = [];
// Registered before loopy.js, so a window can hold back the news of another window's save (window.__hold).
await ctx.addInitScript(() => window.addEventListener("storage", e => { if (window.__hold) { (window.__held = window.__held || []).push({ key: e.key, oldValue: e.oldValue, newValue: e.newValue }); e.stopImmediatePropagation(); } }, true));
await ctx.addInitScript(() => {
  if (localStorage.getItem("loopy.kids")) return;
  localStorage.setItem("loopy.kids", JSON.stringify({ on: 1, next: 2, list: [{ id: 1, name: "Dio", pic: "\u{1F430}" }] }));
  localStorage.setItem("loopy.lang", "en"); localStorage.setItem("loopy.sound", "off"); localStorage.setItem("loopy.hello", "1");
});
const open = async () => {
  const p = await ctx.newPage();
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await p.goto(BASE + GAME);
  await p.waitForTimeout(300);
  return p;
};
const shown = p => p.evaluate(() => +document.querySelector("[data-loopy-stars]").textContent);

// Answers the sum on screen with the right number, then Next.
async function right(page) {
  const n = await page.evaluate(() => {
    const num = id => parseInt(document.getElementById(id).textContent.replace(/\D/g, ""), 10);
    return document.getElementById("op-sign").textContent === "+" ? num("top-num") + num("bot-num") : num("top-num") - num("bot-num");
  });
  for (const d of String(n)) await page.click(`#pad [data-d="${d}"]`);
  await page.click("#k-go");
  await page.waitForTimeout(150);
  const big = page.locator(".loopy-cheer.big");
  if (await big.count()) { await big.locator("button").last().click(); await page.waitForTimeout(200); }
  await page.click("#k-go");
  await page.waitForTimeout(100);
}

const B = await open(), A = await open();
console.log("1. Window A earns 3, then window B earns 2");
for (let i = 0; i < 3; i++) await right(A);
await B.waitForTimeout(200);
check((await shown(B)) === 3, "window B's star counter follows window A to 3");
for (let i = 0; i < 2; i++) await right(B);
const rewards = await A.evaluate(() => JSON.parse(localStorage.getItem("loopy.kid.1.loopy.rewards")));
check(rewards.stars === 5, `5 stars are saved (not ${rewards.stars})`);
const log = await A.evaluate(() => { const l = JSON.parse(localStorage.getItem("loopy.kid.1.loopy.log")), d = Loopy.dayKey(0); return l.days[d]["plus-minus"].slice(0, 2); });
check(JSON.stringify(log) === "[5,0]", "the answer log counts 5 right");
await A.waitForTimeout(200);
check((await shown(A)) === 5 && (await shown(B)) === 5, "both windows show 5 stars");

console.log("1b. Both windows answer right before either hears of the other (the messages are held back)");
for (const w of [A, B]) await w.evaluate(() => { window.__hold = true; });
await right(A);
check((await shown(B)) === 5, "window B has not heard of it yet");
await right(B);
const both = await A.evaluate(() => JSON.parse(localStorage.getItem("loopy.kid.1.loopy.rewards")).stars);
check(both === 7, `7 stars are saved after one star in each window (not ${both})`);
for (const w of [A, B]) await w.evaluate(() => { window.__hold = false; });
// Now the held-back news arrives late, after each window has already saved its own answer: nothing may go backwards.
for (const w of [A, B]) await w.evaluate(() => { for (const h of window.__held || []) window.dispatchEvent(new StorageEvent("storage", { key: h.key, oldValue: h.oldValue, newValue: h.newValue, storageArea: localStorage })); window.__held = []; });
await A.waitForTimeout(200);
check((await shown(A)) === 7 && (await shown(B)) === 7, "both windows show 7 stars after the late news");
const late = await A.evaluate(() => { const l = JSON.parse(localStorage.getItem("loopy.kid.1.loopy.log")), d = Loopy.dayKey(0); return l.days[d]["plus-minus"].slice(0, 2); });
check(JSON.stringify(late) === "[7,0]", "the answer log still counts 7 right");
await right(A);
const after = await B.evaluate(() => ({ stars: JSON.parse(localStorage.getItem("loopy.kid.1.loopy.rewards")).stars, right: JSON.parse(localStorage.getItem("loopy.kid.1.loopy.log")).days[Loopy.dayKey(0)]["plus-minus"][0] }));
check(after.stars === 8 && after.right === 8, `an answer after the late news adds one (8 stars, 8 right; got ${after.stars}, ${after.right})`);

console.log("2. A child added in window A: window B starts afresh");
await Promise.all([B.waitForEvent("load"), A.evaluate(() => { Loopy.kids.create("Max", "\u{1F98A}"); })]);
await B.waitForTimeout(300);
check((await B.evaluate(() => Loopy.kids.list().length)) === 2, "window B lists both children");
check((await shown(B)) === 8, "window B still shows Dio's 8 stars");

check(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join("; ") : ""));
await ctx.close();
await browser.close();
server.close();
if (problems.length) { console.log(`\n${problems.length} problem(s)`); process.exit(1); }
console.log("\nNo problems found.");
