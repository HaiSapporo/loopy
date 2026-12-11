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
//   7. Who is playing?: switching to another child in Little mode is free; to a child who is not in Little mode it asks
//      for the grown-up gate first.
//   8. A normal page (a game, Progress, the German home) at age 3 goes back to the Little home; in the grown-up view it opens.
//   9. loopy-little.js only slow (3.5 seconds): the Little home still comes, and the normal home never shows first.
//  10. The lock on a game page opens the grown-up view on the home page. Every tap on a Little page (the child chip, the
//      way home, the switch rows and Cancel, the gate's Cancel) is --tap-little or more; the lock stays 80% on purpose
//      (DESIGN.md). A streak never puts a card with a button over a game. Two tiles are in the middle on their side.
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
async function open({ age, lang = "en", size = [390, 844], little = null, block = [], slow = 0, other = null } = {}) {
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
  if (slow) await ctx.route("**/loopy-little.js", async route => { await new Promise(r => setTimeout(r, slow)); route.continue().catch(() => {}); });
  const page = await ctx.newPage();
  // The child's age (and saved Little choice), set the way a grown-up does, on a quiet page; the next page then starts with it.
  await page.goto(BASE + "privacy/");
  await page.evaluate(([a, v]) => { Loopy.setAge(a); if (v !== null) Loopy.store.set("loopy.little", v); }, [age, little]);
  // A second child (not playing) of this age, for "Who is playing?".
  if (other !== null) await page.evaluate(([a]) => { const id = Loopy.kids.create("Max", Loopy.kids.PICS[1]); localStorage.setItem(Loopy.kids.key(id, "loopy.ageOffset"), String(a - Loopy.defaultAge())); }, [other]);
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

// ---------------------------------------------------------------------------------------------------------------------
console.log("7. Who is playing? in Little mode");
{
  // Child 1 is 3 (Little mode), child 2 is 4 (Little mode too), child 3 is 8 (not).
  const w = await open({ age: 3, other: 4 });
  const p = w.page;
  await p.evaluate(() => { const id = Loopy.kids.create("Big", Loopy.kids.PICS[2]); localStorage.setItem(Loopy.kids.key(id, "loopy.ageOffset"), String(8 - Loopy.defaultAge())); });
  await p.goto(BASE);
  await little(p).waitFor({ state: "visible" });
  await p.click(".lt-kid");
  const rows = p.locator(".kid-switch .kid-list .kid-row");
  await rows.nth(1).waitFor({ state: "visible" });
  check(!(await p.locator(".kid-switch .kid-line-edit, .kid-switch .kid-foot .quiet:has-text('+')").count()), "the switch sheet has no edit and no Add a child");
  await Promise.all([p.waitForEvent("load"), rows.nth(1).click()]);
  await little(p).waitFor({ state: "visible" });
  check(!(await p.locator(".lt-gate").count()) && await p.evaluate(() => Loopy.kids.current().name === "Max"), "switching to a child who is in Little mode too is free");
  await p.click(".lt-kid");
  await p.locator(".kid-switch .kid-list .kid-row").nth(2).click();
  await p.locator(".lt-gate .lt-ring").waitFor({ state: "visible" });
  check(await p.evaluate(() => Loopy.kids.current().name === "Max"), "switching to a child who is not in Little mode asks for the gate first, nobody switched yet");
  const at = await p.locator(".lt-ring").boundingBox();
  await p.mouse.move(at.x + at.width / 2, at.y + at.height / 2); await p.mouse.down();
  await p.waitForTimeout(3200);
  await p.mouse.up();
  await p.waitForFunction(() => Loopy.kids.current().name === "Big", null, { timeout: 4000 }).catch(() => {});
  await p.waitForSelector(".wrap", { state: "visible" });
  check(await p.evaluate(() => Loopy.kids.current().name === "Big") && !(await little(p).count()), "after the gate: the child of 8 plays, the normal home");
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("8. A normal page is not open in Little mode");
{
  const w = await open({ age: 3 });
  // (Built from parts: the picker of tests in tools/ci_changes.py reads the page names quoted in a test, and these are not its pages.)
  for (const url of [["math", "plus-minus"], ["mix", "daily-mix"], ["progress"], ["help"], ["de"], ["privacy"]].map(x => x.join("/") + "/")) {
    await w.page.goto(BASE + url).catch(() => {});
    await little(w.page).waitFor({ state: "visible" }).catch(() => {});
    check(w.page.url() === BASE && await little(w.page).isVisible(), `age 3: ${url} goes to the Little home`);
  }
  await w.ctx.close();
}
{
  const w = await open({ age: 3 });
  await w.page.addInitScript(() => { try { sessionStorage.setItem("loopy.grownup", String(Date.now())); } catch (e) { /* no storage */ } });
  const game = ["math", "plus-minus"].join("/") + "/";
  await w.page.goto(BASE + game);
  await w.page.waitForSelector("#settings-toggle");
  check(w.page.url() === BASE + game && !(await little(w.page).count()), "in the grown-up view a normal game opens");
  await w.ctx.close();
}
{
  // The grown-up view ends by itself: a stamp a little under ten minutes old has seconds left.
  const w = await open({ age: 3 });
  await w.page.addInitScript(() => { try { if (!sessionStorage.getItem("t.seeded")) { sessionStorage.setItem("t.seeded", "1"); sessionStorage.setItem("loopy.grownup", String(Date.now() - 6e5 + 2500)); } } catch (e) { /* no storage */ } });
  await w.page.goto(BASE);
  await w.page.locator(".lt-back").waitFor({ state: "visible" });
  await w.page.waitForFunction(() => document.getElementById("little-home"), null, { timeout: 5000 }).catch(() => {});
  check(await little(w.page).isVisible(), "the grown-up view ends after ten minutes and the Little home is back");
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("9. loopy-little.js only slow");
{
  const w = await open({ age: 3, slow: 3500 });
  await w.page.goto(BASE, { waitUntil: "commit" });
  await w.page.waitForTimeout(3000);
  check(!(await shown(w.page, ".wrap")) && !(await shown(w.page, "#settings-toggle")), "after 3 seconds the normal home (with Settings) is not shown");
  await little(w.page).waitFor({ state: "visible", timeout: 6000 }).catch(() => {});
  check(await little(w.page).isVisible(), "the Little home comes when the part arrives");
  check(!(await w.page.evaluate(() => window.__painted)), "and the normal page never painted before it");
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("10. The lock, the taps and the streak");
{
  const w = await open({ age: 3, other: 3 });
  const p = w.page;
  await p.goto(BASE + GAMES[0]);
  await p.waitForSelector("#choices button");
  await p.click(".lt-lock");
  const ring = p.locator(".lt-ring");
  await ring.waitFor({ state: "visible" });
  const at = await ring.boundingBox();
  await p.mouse.move(at.x + at.width / 2, at.y + at.height / 2); await p.mouse.down();
  await p.waitForTimeout(3200);
  await p.mouse.up();
  await p.locator(".lt-back").waitFor({ state: "visible" });
  check(p.url() === BASE && await p.locator("#settings-panel").isVisible(), "the lock on a game page opens the grown-up view on the home page");
  await w.ctx.close();
}
{
  // A streak of 5 on a Little page: a tune only, no "5 in a row" and no card with a button.
  const w = await open({ age: 3 });
  const p = w.page;
  await p.goto(BASE + GAMES[0]);
  await p.waitForSelector("#choices button");
  await p.evaluate(() => { for (let i = 1; i <= 12; i++) Loopy.rewards.correct("count-along", i, null); Loopy.rewards.celebrate("Yay", "x", true); });
  await p.waitForTimeout(300);
  check(!(await p.locator(".loopy-cheer.big").count()) && !(await p.locator(".loopy-cheer button").count()), "no streak card and no button over a Little game");
  await w.ctx.close();
}
for (const size of SIZES) {
  const w = await open({ age: 3, size, other: 3 });
  const p = w.page, where = size.join("x");
  const tap = await (async () => { await p.goto(BASE); await p.waitForSelector("#little-home"); return p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tap-little"))); })();
  const under = sel => p.evaluate(([s, min]) => [...document.querySelectorAll(s)].filter(b => b.getClientRects().length).map(b => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)).filter(v => v < min - 0.5), [sel, tap]);
  let low = await under("button.lt-kid");
  await p.click("button.lt-kid");
  await p.locator(".kid-switch .kid-row").first().waitFor({ state: "visible" });
  low = low.concat(await under(".kid-switch .kid-row"), await under(".kid-switch .kid-foot .kid-btn"));
  check(!low.length, `${where}: the child chip, the switch rows and Cancel are ${tap}px or more${low.length ? " (" + low.join(", ") + ")" : ""}`);
  await p.keyboard.press("Escape");
  for (const g of GAMES) {
    await p.goto(BASE + g);
    await p.waitForSelector("#choices button");
    const lowg = [...await under(".lt-page .home-link"), ...await under(".lt-page .kid-chip")];
    check(!lowg.length, `${where}: ${g} the way home and the child chip are ${tap}px or more${lowg.length ? " (" + lowg.join(", ") + ")" : ""}`);
    check(await fits(p), `${where}: ${g} still does not scroll`);
  }
  await w.ctx.close();
}
{
  // Two tiles on their side are in the middle.
  const w = await open({ age: 3, size: [844, 390] });
  await w.page.goto(BASE);
  await little(w.page).waitFor({ state: "visible" });
  const edges = await w.page.evaluate(() => { const t = [...document.querySelectorAll(".lt-tile")]; const g = document.querySelector(".lt-grid").getBoundingClientRect(); return t.length === 2 ? [t[0].getBoundingClientRect().left - g.left, g.right - t[1].getBoundingClientRect().right] : null; });
  check(!!edges && Math.abs(edges[0] - edges[1]) < 2, `2 tiles at 844x390 are centered (${edges && edges.map(Math.round).join(" / ")})`);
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
