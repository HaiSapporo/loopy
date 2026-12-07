// End-to-end test for switching the child in the middle of a game (Plus and Minus, English). See tools/e2e/README.md.
//
//   npm ci --prefix tools/a11y --ignore-scripts   (once: the same two packages as the play test)
//   node tools/e2e/switch.mjs                     (exit code 1 if anything fails)
//
// Two children, Dio (1) and Max (2):
//   1. Dio gets 3 right. Dio's stars, answer log and "last game" are saved under Dio's keys, Max has nothing.
//   2. The child chip in the top bar opens "Who is playing?" with both children, Dio marked. Picking Max reloads
//      the page for Max: 0 stars, a fresh score, the chip says Max, and Max's "last game" is Plus and Minus too.
//   3. Max gets 2 right: Max has 2 stars, Dio still 3, and each child's log counts only their own answers.
//   4. A save started right after a switch lands under neither child (the guard in Loopy.store).
//   5. The home page's top row shows the stars of the child playing, and switching there changes the number.
//   6. The ✎ next to a child in the sheet changes that child's age (not the one playing): only their age key moves,
//      the stars, name and the other child's age stay.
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
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", e => errors.push(e.message));
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
await page.addInitScript(() => {
  if (localStorage.getItem("loopy.kids")) return;
  localStorage.setItem("loopy.kids", JSON.stringify({ on: 1, next: 3, list: [{ id: 1, name: "Dio", pic: "🐰" }, { id: 2, name: "Max", pic: "🦊" }] }));
  localStorage.setItem("loopy.lang", "en"); localStorage.setItem("loopy.sound", "off");
});

// What is saved for one child: a JSON key parsed, or the raw text.
const saved = (id, k, json = true) => page.evaluate(([id, k, json]) => {
  const v = localStorage.getItem("loopy.kid." + id + "." + k);
  return json && v ? JSON.parse(v) : v;
}, [id, k, json]);
const stars = async (id) => ((await saved(id, "loopy.rewards")) || { stars: 0 }).stars;
const logged = async (id) => {
  const log = await saved(id, "loopy.log");
  const today = await page.evaluate(() => Loopy.dayKey(0));
  return log && log.days && log.days[today] && log.days[today]["plus-minus"] ? log.days[today]["plus-minus"].slice(0, 2) : [0, 0];
};
const shown = () => page.evaluate(() => +document.querySelector("[data-loopy-stars]").textContent);
const chipName = () => page.locator(".game-bar .kid-chip .kid-chip-name").textContent();

// Answers the sum on screen with the right number, then Next.
async function right() {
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

console.log("1. Dio plays");
await page.goto(BASE + GAME);
await page.waitForTimeout(300);
check((await chipName()) === "Dio", "the top bar says Dio is playing");
for (let i = 0; i < 3; i++) await right();
check((await stars(1)) === 3, "Dio has 3 stars saved");
check((await shown()) === 3, "the star counter shows 3");
check((await saved(2, "loopy.rewards")) === null, "Max has no stars saved yet");
check((await saved(1, "loopy.last", false)) === GAME, "Dio's last game is Plus and Minus");
check((await saved(2, "loopy.last", false)) === null, "Max has no last game yet");
check(JSON.stringify(await logged(1)) === "[3,0]", "Dio's answer log counts 3 right");

console.log("2. Switch to Max from the top bar");
await page.click(".game-bar .kid-chip");
const sheet = page.locator(".kid-switch");
check(await sheet.isVisible(), "the Who is playing? sheet opens");
const rows = sheet.locator(".kid-list .kid-row");
check((await rows.count()) === 2, "it lists both children");
check((await rows.first().getAttribute("aria-pressed")) === "true", "Dio is marked as playing");
await Promise.all([page.waitForEvent("load"), rows.nth(1).click()]);
await page.waitForTimeout(300);
check((await page.evaluate(() => JSON.parse(localStorage.getItem("loopy.kids")).on)) === 2, "Max is the child playing now");
check((await chipName()) === "Max", "the top bar says Max");
check((await shown()) === 0, "the star counter starts at 0 for Max");
check((await page.locator("#score").textContent()).replace(/\s/g, "") === "0/0", "the score starts afresh");
check((await stars(1)) === 3, "Dio still has 3 stars");
check((await saved(2, "loopy.last", false)) === GAME, "Max's last game is Plus and Minus now");
check((await saved(1, "loopy.last", false)) === GAME, "Dio's last game is still Plus and Minus");

console.log("3. Max plays");
for (let i = 0; i < 2; i++) await right();
check((await stars(2)) === 2, "Max has 2 stars saved");
check((await stars(1)) === 3, "Dio still has 3 stars");
check(JSON.stringify(await logged(2)) === "[2,0]", "Max's answer log counts 2 right");
check(JSON.stringify(await logged(1)) === "[3,0]", "Dio's answer log still counts 3 right");

console.log("4. A save right after a switch lands nowhere");
try {
  await Promise.all([page.waitForEvent("load"), page.evaluate(() => { Loopy.kids.use(1); Loopy.store.set("loopy.probe", "late"); })]);
} catch (e) { /* the reload can cut the script short; the keys below say what happened */ }
await page.waitForTimeout(300);
check((await saved(1, "loopy.probe", false)) === null && (await saved(2, "loopy.probe", false)) === null, "the late save was dropped for both children");
check((await stars(1)) === 3 && (await stars(2)) === 2, "both children keep their stars after the switch back");
check((await chipName()) === "Dio", "the top bar says Dio again");

console.log("5. The home page's top row shows the stars of the child playing");
await page.goto(BASE);
await page.waitForTimeout(300);
const homeStars = () => page.evaluate(() => {
  const a = document.querySelector(".kid-set-row a.star-chip[href='#stars']");
  return a ? { n: +a.querySelector("[data-loopy-stars]").textContent, label: a.getAttribute("aria-label"), row: a.getBoundingClientRect().top } : null;
});
let home = await homeStars();
check(home && home.n === 3, "the top row counter shows Dio's 3 stars");
check(home && home.label === "Dio's stars: 3", "its name for screen readers says whose stars and how many");
const logoTop = await page.evaluate(() => document.querySelector("h1").getBoundingClientRect().top);
check(home && Math.abs(home.row - logoTop) < 8, "it sits in the one top row with the logo");
await page.click(".kid-set-row .kid-chip");
await Promise.all([page.waitForEvent("load"), page.locator(".kid-switch .kid-list .kid-row").nth(1).click()]);
await page.waitForTimeout(300);
home = await homeStars();
check(home && home.n === 2 && home.label === "Max's stars: 2", "after switching to Max the top row shows Max's 2 stars");
check((await page.evaluate(() => document.querySelectorAll("[data-loopy-stars]").length)) === 2, "the My stars shelf shows the same number");

console.log("6. Change a child's age from the sheet");
await page.evaluate(() => localStorage.setItem("loopy.kid.1.loopy.ageOffset", String(8 - Loopy.defaultAge())));
const dioAge0 = await page.evaluate(() => Loopy.kids.ageOf(1)); // 8 whatever the date, so two taps on + never reach 16+
await page.click(".kid-set-row .kid-chip");
const ageRows = await page.locator(".kid-switch .kid-list .kid-row-age").allTextContents();
check(ageRows.length === 2 && ageRows[0] === "Age " + dioAge0, "each row shows the child's age: " + ageRows.join(", "));
await page.locator(".kid-switch .kid-line-edit").first().click();
const box = page.locator(".kid-dialog:not(.kid-switch)");
check(await box.isVisible(), "the ✎ opens the change box for Dio");
check((await box.locator(".age-picker span").textContent()) === "Age " + dioAge0, "it starts at Dio's own age");
await box.locator(".age-picker button").nth(1).click();
await box.locator(".age-picker button").nth(1).click();
check((await box.locator(".age-picker span").textContent()) === "Age " + (dioAge0 + 2), "two taps on + make Dio two years older");
await Promise.all([page.waitForEvent("load"), box.locator("button[type=submit]").click()]);
await page.waitForTimeout(300);
check((await saved(1, "loopy.ageOffset", false)) === String((await page.evaluate(() => Loopy.kids.ageOf(1))) - (await page.evaluate(() => Loopy.defaultAge()))), "Dio's age is saved under Dio's key");
check((await page.evaluate(() => Loopy.kids.ageOf(1))) === dioAge0 + 2, "Dio is two years older");
check((await saved(2, "loopy.ageOffset", false)) === null, "Max's age was not touched");
check((await page.evaluate(() => JSON.parse(localStorage.getItem("loopy.kids")).on)) === 2, "Max is still the child playing");
check((await stars(1)) === 3 && (await stars(2)) === 2, "both children keep their stars");
check((await page.evaluate(() => Loopy.getAge())) === dioAge0, "the age of the child playing (Max) did not change");
await page.click(".kid-set-row .kid-chip");
await page.locator(".kid-switch .kid-line-edit").first().click();
await page.locator(".kid-dialog:not(.kid-switch) button.quiet").click();
check((await saved(1, "loopy.ageOffset", false)) === "2", "Cancel changes nothing");

console.log("7. 16 and older");
await page.evaluate(() => localStorage.setItem("loopy.kid.1.loopy.ageOffset", "40"));
check((await page.evaluate(() => Loopy.kids.ageOf(1))) === 16, "a saved age far above 16 still reads as 16");
await page.evaluate(() => localStorage.setItem("loopy.kid.1.loopy.ageOffset", "-40"));
check((await page.evaluate(() => Loopy.kids.ageOf(1))) === 5, "a saved age far below 5 still reads as 5");
await page.evaluate(() => localStorage.setItem("loopy.kid.1.loopy.ageOffset", String(16 - Loopy.defaultAge() - 1)));
await page.click(".kid-set-row .kid-chip");
await page.locator(".kid-switch .kid-line-edit").first().click();
const top = page.locator(".kid-dialog:not(.kid-switch)");
await top.locator(".age-picker button").nth(1).click();
check((await top.locator(".age-picker span").textContent()) === "Age 16+", "the top step reads Age 16+");
check(await top.locator(".age-picker button").nth(1).isDisabled(), "+ stops at 16+");
await Promise.all([page.waitForEvent("load"), top.locator("button[type=submit]").click()]);
await page.waitForTimeout(300);
check((await page.evaluate(() => Loopy.kids.ageOf(1))) === 16, "16+ is saved");
await page.click(".kid-set-row .kid-chip");
check((await page.locator(".kid-switch .kid-row-age").first().textContent()) === "Age 16+", "the sheet row says Age 16+");

check(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join("; ") : ""));
await ctx.close();
await browser.close();
server.close();
if (problems.length) { console.log(`\n${problems.length} problem(s)`); process.exit(1); }
console.log("\nNo problems found.");
