// End-to-end test for Little mode (issue #442): the picture home, the grown-up gate and the two Little games. See tools/e2e/README.md.
//
//   npm ci --prefix tools/a11y --ignore-scripts   (once: the same two packages as the play test)
//   node tools/e2e/little.mjs                     (exit code 1 if anything fails; ENGINE=webkit for Safari's engine)
//
//   1. Ages 3 and 4 open the Little home. The normal page (.wrap) never paints before it, and Today's 10, the family row,
//      Moved up, Carry on and the report flag are not on screen. Count Along and Colors are its tiles.
//   2. Age 5 shows the Little home row in Settings, off. On opens the Little home. Age 6 has no row.
//   3. The saved choice: "off" gives the normal home at age 3; a junk value means "by age"; "on" is ignored from age 6.
//   4. The gate: a 1 second hold on the ring does nothing, a 3.1 second hold opens the grown-up view (Settings open, a
//      Back to Little home button), and Back returns to the Little home.
//   5. The eight sizes, English and German: the Little home and both games have no scroll, and the speaker, the tiles and
//      the answers are 64px or more.
//   6. loopy-little.js blocked (a network that fails): the normal home shows within 3 seconds.
//   A test that starts with an empty browser sets loopy.hello, or the welcome sheet is in the way.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const require = createRequire(path.join(process.env.A11Y_DEPS || path.join(ROOT, "tools/a11y"), "package.json"));
import { launch, body } from "./engine.mjs";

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
const SIZES = [[360, 640], [390, 844], [430, 932], [844, 390], [820, 1180], [1180, 820], [1280, 800], [1920, 1080]];
const GAMES = ["math/count-along/", "languages/colours/"];

const browser = await launch();
const problems = [], errors = [];
const check = (ok, what) => { console.log((ok ? "  ok   " : "  FAIL ") + what); if (!ok) problems.push(what); };

// A window with a child of this age, in this language, with a voice (a headless browser has none, and the speaker hides without one).
async function open({ age, lang = "en", size = [390, 844], little = null, block = [] } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, reducedMotion: "reduce", serviceWorkers: "block" });
  ctx.setDefaultTimeout(6000);
  await ctx.addInitScript(([l]) => {
    try { speechSynthesis.getVoices = () => [{ lang: "en-US", name: "test" }]; } catch (e) { /* no speech here */ }
    try {
      if (localStorage.getItem("loopy.e2e")) return;
      localStorage.setItem("loopy.e2e", "1");
      localStorage.setItem("loopy.hello", JSON.stringify({ w: 1 }));
      localStorage.setItem("loopy.lang", l); localStorage.setItem("loopy.sound", "off"); localStorage.setItem("loopy.readAloud", "off");
    } catch (e) { /* the browser's own error page has no storage */ }
    // Did the normal page paint before the Little home was there? Watched every frame.
    window.__painted = false;
    const look = () => {
      const w = document.querySelector(".wrap");
      if (document.documentElement.getAttribute("data-little") === "home" && !document.getElementById("little-home") && w && getComputedStyle(w).display !== "none") window.__painted = true;
      if (!document.getElementById("little-home")) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, [lang]);
  for (const b of block) await ctx.route("**/" + b, route => route.abort());
  const page = await ctx.newPage();
  // The child's age (and saved Little choice), set the way a grown-up does, on a quiet page; the next page then starts with it.
  await page.goto(BASE + "privacy/");
  await page.evaluate(([a, v]) => { Loopy.setAge(a); if (v !== null) Loopy.store.set("loopy.little", v); }, [age, little]);
  page.on("pageerror", e => errors.push(e.message + " @ " + page.url()));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|ERR_FAILED/.test(m.text())) errors.push(m.text() + " @ " + page.url()); });
  return { ctx, page };
}
const little = p => p.locator("#little-home");
const shown = async (p, sel) => (await p.locator(sel).count()) > 0 && await p.locator(sel).first().isVisible();
const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.documentElement.scrollHeight <= innerHeight + 1);
const small = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].filter(b => b.getClientRects().length).map(b => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)).filter(v => v < 63.5), sel);

// ---------------------------------------------------------------------------------------------------------------------
console.log("1. Ages 3 and 4: the Little home");
for (const age of [3, 4]) {
  const w = await open({ age });
  await w.page.goto(BASE);
  await little(w.page).waitFor({ state: "visible" });
  check(true, `age ${age}: the Little home is up`);
  check(!(await w.page.evaluate(() => window.__painted)), `age ${age}: the normal page never painted before it`);
  check(!(await shown(w.page, ".wrap")), `age ${age}: the normal page stays hidden`);
  for (const sel of ["#today", "#family-row", "#moved", "#carry", ".report-toggle", "dialog.gate", "dialog.hello"]) check(!(await shown(w.page, sel)), `age ${age}: ${sel} is not on screen`);
  const links = await w.page.locator(".lt-tile").evaluateAll(l => l.map(a => a.getAttribute("href")));
  check(GAMES.every(g => links.includes(g)), `age ${age}: Count Along and Colors are tiles: ${links.join(", ")}`);
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("2. Age 5 offers it, age 6 does not");
{
  const w = await open({ age: 5 });
  await w.page.goto(BASE);
  await w.page.waitForSelector(".wrap");
  check(!(await little(w.page).count()), "age 5: the normal home, Little mode is off by itself");
  await w.page.click("#settings-toggle");
  const row = w.page.locator("#little-toggle");
  check(await row.isVisible() && await row.getAttribute("aria-pressed") === "false", "age 5: the Little home row is in Settings, off");
  await row.click();
  await little(w.page).waitFor({ state: "visible" });
  check(true, "On opens the Little home");
  await w.ctx.close();
}
{
  const w = await open({ age: 6 });
  await w.page.goto(BASE);
  await w.page.waitForSelector(".wrap");
  await w.page.click("#settings-toggle");
  check(!(await w.page.locator("#little-toggle").isVisible()), "age 6: no Little home row");
  check(!(await little(w.page).count()), "age 6: no Little home");
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("3. The saved choice");
for (const [age, saved, wantLittle] of [[3, "off", false], [3, "junk", true], [4, "", true], [5, "junk", false], [5, "on", true], [6, "on", false], [8, "on", false]]) {
  const w = await open({ age, little: saved });
  await w.page.goto(BASE);
  await w.page.waitForSelector(wantLittle ? "#little-home" : ".wrap");
  await w.page.waitForTimeout(300);
  check(!!(await little(w.page).count()) === wantLittle, `age ${age}, saved "${saved}": ${wantLittle ? "the Little home" : "the normal home"}`);
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("4. The grown-up gate");
{
  const w = await open({ age: 3 });
  const p = w.page;
  await p.goto(BASE);
  await little(p).waitFor({ state: "visible" });
  await p.click(".lt-lock");
  const ring = p.locator(".lt-ring");
  await ring.waitFor({ state: "visible" });
  const at = await ring.boundingBox();
  const mid = [at.x + at.width / 2, at.y + at.height / 2];
  await p.mouse.move(...mid); await p.mouse.down();
  await p.waitForTimeout(1000);
  await p.mouse.up();
  await p.waitForTimeout(400);
  check(await ring.isVisible() && !(await p.locator(".wrap").isVisible()), "a 1 second hold does nothing");
  await p.mouse.move(...mid); await p.mouse.down();
  await p.waitForTimeout(3100);
  await p.mouse.up();
  await p.locator(".lt-back").waitFor({ state: "visible" });
  check(await p.locator(".wrap").isVisible() && await p.locator("#settings-panel").isVisible(), "a 3.1 second hold opens the grown-up view: the normal page with Settings open");
  await p.locator(".lt-back").click();
  await little(p).waitFor({ state: "visible" });
  check(!(await p.locator(".wrap").isVisible()), "Back to Little home returns to the Little home");
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("5. The eight sizes, English and German");
for (const lang of ["en", "de"]) for (const size of SIZES) {
  const where = `${lang} ${size.join("x")}`;
  const w = await open({ age: 3, lang, size });
  await w.page.goto(BASE);
  await little(w.page).waitFor({ state: "visible" });
  await w.page.waitForTimeout(150);
  check(await fits(w.page), `${where}: the Little home does not scroll`);
  const low = [...await small(w.page, ".lt-tile"), ...await small(w.page, ".lt-say")];
  check(!low.length, `${where}: its tiles and speaker are 64px or more${low.length ? " (" + low.join(", ") + ")" : ""}`);
  for (const g of GAMES) {
    await w.page.goto(BASE + g);
    await w.page.waitForSelector("#choices button");
    await w.page.waitForTimeout(150);
    check(await fits(w.page), `${where}: ${g} does not scroll`);
    const tap = [...await small(w.page, "#choices button"), ...await small(w.page, ".lt-say")];
    check(!tap.length, `${where}: ${g} answers and speaker are 64px or more${tap.length ? " (" + tap.join(", ") + ")" : ""}`);
    check(await shown(w.page, ".lt-lock") && !(await shown(w.page, "#settings-toggle")), `${where}: ${g} has a lock, not Settings`);
    // After a wrong answer, with the answer faded: still one screen.
    await w.page.locator('#choices button:not([data-correct="true"])').first().click();
    await w.page.waitForTimeout(150);
    check(await fits(w.page), `${where}: ${g} after a wrong answer does not scroll`);
  }
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("6. loopy-little.js cannot load");
{
  const w = await open({ age: 3, block: ["loopy-little.js"] });
  await w.page.goto(BASE);
  const t0 = Date.now();
  await w.page.waitForSelector(".wrap", { state: "visible", timeout: 3000 }).catch(() => {});
  check(await w.page.locator(".wrap").isVisible() && Date.now() - t0 < 3000, `the normal home shows within 3 seconds (${Date.now() - t0} ms)`);
  check(!(await little(w.page).count()), "and there is no Little home");
  await w.ctx.close();
}

await browser.close();
server.close();
check(errors.length === 0, "no script or console errors" + (errors.length ? ": " + errors.slice(0, 3).join(" | ") : ""));
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const x of problems) console.log("  " + x);
  process.exit(1);
}
console.log("\nNo problems found.");
