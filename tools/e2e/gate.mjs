// End-to-end test for the sign-in card on loopykids.de (issue #415). See tools/e2e/README.md.
//
//   npm ci --prefix tools/a11y --ignore-scripts   (once: the same two packages as the play test)
//   node tools/e2e/gate.mjs                       (exit code 1 if anything fails; ENGINE=webkit for Safari's engine)
//
// loopy.js counts every answer on loopykids.de in "loopy.gate" and, at answer 5 and then every 5 more (a card at a
// time), loopy-sync.js asks a grown-up to sign in. The test makes the browser really visit https://loopykids.de:
// context.route() answers every request from the built files on disk (nothing goes out), so location.hostname is
// loopykids.de and the page is a secure context. Google and the sync server are faked the same way. No test code is in the
// shipped files: the hard and off modes are the shipped loopy.js with its one word changed on the way to the browser.
//
//   1. The counter: every answer counts, a wrong one too; a bad saved value is the default.
//   2. The card at 5, then 10, 15, 20: every 5 answers, on the same page too, one at a time, with the right "ask again" number.
//   3. Not now and Esc, focus back; offline: Google says so, Not now works; a part that fails to load asks again at the next answer.
//   4. Signed in: never asked. A sign-in older than 90 days: asked. Other addresses: never, and no key written.
//   4b. Little mode (a child of 4): never asked and nothing counted, in the soft and the hard mode.
//   5. Hard: no Not now, Esc keeps the card, a reload brings it back. Off: nothing.
//   6. Not while a box, a big cheer or Settings is open: the card comes at the next answer.
//   7. Sign in: back to the game, the thank-you, the saved game address gone. A bad game address stays on the home page.
//   8. English and German, the eight sizes, no scroll, buttons 44px, axe on the open card.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { launch, ENGINE, body } from "./engine.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const require = createRequire(path.join(process.env.A11Y_DEPS || path.join(ROOT, "tools/a11y"), "package.json"));
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const HOST = "https://loopykids.de";
const WORKER = "https://loopy-sync.loopy-1e2.workers.dev";
const GAME = "math/plus-minus/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png",
  ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json", ".txt": "text/plain" };
const SIZES = [[360, 640], [390, 844], [430, 932], [844, 390], [820, 1180], [1180, 820], [1280, 800], [1920, 1080]];
const KEY43 = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ";   // 43 characters: what a session looks like
const DAY = 86400000;

const problems = [];
const check = (ok, what) => { console.log((ok ? "  ok   " : "  FAIL ") + what); if (!ok) problems.push(what); };
const errors = [];

// The shipped file must say "soft" and loopykids.de once each, in the source and in the built copy. The hard and off
// modes change that one word on the way to the browser.
const src = fs.readFileSync(path.join(ROOT, "src/loopy.js"), "utf8");
if ((src.match(/var GATE = "soft", GATE_HOST = "loopykids\.de";/g) || []).length !== 1) {
  console.error('src/loopy.js must have exactly one: var GATE = "soft", GATE_HOST = "loopykids.de";');
  process.exit(1);
}
const built = fs.readFileSync(path.join(ROOT, "loopy.js"), "utf8");
const MODE_RE = /([A-Za-z_$][\w$]*)="soft",([A-Za-z_$][\w$]*)="loopykids\.de"/g;
if ((built.match(MODE_RE) || []).length !== 1) {
  console.error('The built loopy.js does not have the gate switch exactly once (looked for X="soft",Y="loopykids.de"). Run python3 tools/build.py, or update MODE_RE in tools/e2e/gate.mjs.');
  process.exit(1);
}

const browser = await launch();

// Serves the built site from disk under one address, so the page really is on that host. mode: "soft" is what ships.
function site(ctx, origin, mode, block) {
  return ctx.route(u => u.origin === origin, route => {
    const url = new URL(route.request().url());
    let file = path.join(ROOT, decodeURIComponent(url.pathname));
    if (!file.startsWith(ROOT)) return route.fulfill({ status: 404 });
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
    if (block.has(path.basename(file))) return route.abort();   // a part that cannot load (a network that fails in the middle)
    let data = body(file);
    if (path.basename(file) === "loopy.js" && url.pathname === "/loopy.js" && mode !== "soft") data = Buffer.from(String(data).replace(MODE_RE, (m, a, b) => `${a}="${mode}",${b}="loopykids.de"`));
    return route.fulfill({ status: 200, contentType: TYPES[path.extname(file)] || "application/octet-stream", body: data });
  });
}

// What the faked Google start and sync server saw.
const seen = { starts: [], calls: [], stray: [] };
function account() { return { p: "google", s: KEY43, m: "grown.up@example.com", t: Date.now(), f: "", k: "", kp: 0 }; }
function server(ctx) {
  const cors = { "access-control-allow-origin": "*" };
  ctx.route(u => !["https://loopykids.de", "http://127.0.0.1:4173", "https://www.loopykids.de"].includes(u.origin) && u.origin !== WORKER, route => { seen.stray.push(route.request().url()); return route.abort(); });
  return ctx.route(u => u.origin === WORKER, route => {
    const r = route.request(), u = new URL(r.url());
    seen.calls.push(r.method() + " " + u.pathname);
    if (u.pathname === "/auth/google/start") {
      const ref = r.headers()["referer"] || "";
      seen.starts.push({ ref, query: u.search });
      const ok = ref.startsWith(HOST + "/");   // the real server refuses a start that does not come from loopy's own page
      return route.fulfill({ status: 302, headers: { location: HOST + "/#signin=" + (ok ? "done" : "from") } });
    }
    if (u.pathname === "/auth/session" || u.pathname === "/auth/me") return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(account()) });
    return route.fulfill({ status: 404, contentType: "application/json", headers: cors, body: "{}" });
  });
}

// A new browser window on loopykids.de (or another address). seed: what the device already holds before the first page.
async function open({ origin = HOST, mode = "soft", lang = "en", size = [390, 844], seed = {}, bypassCSP = false, quiet = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, reducedMotion: "reduce", serviceWorkers: "block", bypassCSP });
  ctx.setDefaultTimeout(6000);
  const block = new Set();
  await site(ctx, origin, mode, block);
  await server(ctx);
  await ctx.addInitScript(({ lang, seed }) => {
    try {
      if (localStorage.getItem("loopy.hello")) return;   // seeded once: later pages of this window keep what they saved
      localStorage.setItem("loopy.hello", JSON.stringify({ w: 1 }));
      localStorage.setItem("loopy.lang", lang);
      for (const k of Object.keys(seed)) localStorage.setItem(k, typeof seed[k] === "string" ? seed[k] : JSON.stringify(seed[k]));
    } catch (e) { /* the browser's own error page has no storage */ }
  }, { lang, seed });
  const page = await ctx.newPage();
  page.on("pageerror", e => { if (!quiet) errors.push(e.message + " @ " + page.url()); });
  page.on("console", m => { if (m.type() === "error" && !quiet) errors.push(m.text() + " @ " + page.url()); });
  return { ctx, page, origin, block };
}
const go = (w, p = GAME) => w.page.goto(w.origin + "/" + p, { waitUntil: "load" });
const card = w => w.page.locator("dialog.gate");
const gateKey = w => w.page.evaluate(() => { const v = localStorage.getItem("loopy.gate"); return v === null ? null : JSON.parse(v); });
const sleep = (w, ms = 2400) => w.page.waitForTimeout(ms);   // the card comes 1.5 s after the answer
const shows = async (w, ms = 5000) => { try { await card(w).waitFor({ state: "visible", timeout: ms }); return true; } catch { return false; } };

// An answer without the game's screen: right or wrong, as the games call it. Cheers are cleared so they do not hold the card back.
async function answer(w, ok = true, keep = false) {
  await w.page.evaluate(([ok, keep]) => {
    if (ok) Loopy.rewards.correct("plus-minus", 1, null);
    else Loopy.rewards.wrong("plus-minus", { q: "7 + 5", a: "11", y: "12", k: "add" });
    if (!keep) document.querySelectorAll(".loopy-cheer, .loopy-hint").forEach(e => e.remove());
  }, [ok, keep]);
}
async function answers(w, n, ok = true) { for (let i = 0; i < n; i++) await answer(w, ok ? true : i % 2 === 0); }
// A real answer: the sum on screen typed on the pad, then Check, then Next.
async function typed(w, right) {
  const n = await w.page.evaluate(() => {
    const num = id => parseInt(document.getElementById(id).textContent.replace(/\D/g, ""), 10);
    return document.getElementById("op-sign").textContent === "+" ? num("top-num") + num("bot-num") : num("top-num") - num("bot-num");
  });
  for (const d of String(right ? n : n + 1)) await w.page.click(`#pad [data-d="${d}"]`);
  await w.page.click("#k-go");
  await w.page.waitForTimeout(200);
  const big = w.page.locator(".loopy-cheer.big");
  if (await big.count()) await big.locator("button").last().click();
  await w.page.click("#k-go");
}
const text = w => card(w).innerText();

// ---------------------------------------------------------------------------------------------------------------------
console.log("1. The counter");
{
  const w = await open();
  await go(w);
  check((await gateKey(w)) === null, "a visit with no answer writes nothing");
  await typed(w, true);
  check(JSON.stringify(await gateKey(w)) === '{"n":1,"next":5}', "a real right answer counts: " + JSON.stringify(await gateKey(w)));
  await typed(w, false);
  check((await gateKey(w)).n === 2, "a real wrong answer counts too");
  await answer(w, true); await answer(w, false);
  check((await gateKey(w)).n === 4, "answers through Loopy.rewards count the same way");
  check(!(await w.page.evaluate(() => performance.getEntriesByType("resource").some(e => e.name.endsWith("/loopy-sync.js")))), "loopy-sync.js stays out until a card is due");
  await sleep(w);
  check(!(await card(w).count()), "no card at 4 answers");
  const bad = ['"garbage"', "not json", '{"n":"x","next":-3}', '{"n":-4,"next":0}', "[1,2]", "7"];
  for (const b of bad) {
    await w.page.evaluate(v => localStorage.setItem("loopy.gate", v), b);
    await go(w);
    await answer(w, true);
    const k = await gateKey(w);
    check(k && k.n === 1 && k.next === 5, `a bad saved value (${b}) starts from the default: ${JSON.stringify(k)}`);
  }
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("2. The card at 5, 10, 15 and 20");
{
  const w = await open();
  await go(w);
  await w.page.evaluate(() => { const b = document.querySelector("#pad button"); b.id = b.id || "first-key"; b.focus(); window.__focus = b; });
  await answers(w, 4);
  await sleep(w);
  check(!(await card(w).count()), "nothing at 4 answers");
  await answer(w, false);   // a wrong answer is the fifth question
  check(await shows(w), "the card comes after the 5th answer, a wrong one");
  const t = await text(w);
  check(/Ask a grown-up to sign in\?/.test(t) && /optional/.test(t) && /free/.test(t), "it asks, says signing in is optional and loopy stays free");
  check(/We ask again after 5 more questions\./.test(t), '"5 more questions" at the first card');
  check(await card(w).getAttribute("aria-labelledby") === "gate-head" && (await card(w).locator("#gate-head").count()) === 1, "the card is named by its heading");
  check(await card(w).locator("a").getAttribute("href") === HOST + "/privacy/", "the privacy link goes to the privacy note");
  check(JSON.stringify(await gateKey(w)) === '{"n":5,"next":10}', "next moved to 10 when the card opened: " + JSON.stringify(await gateKey(w)));
  check(await card(w).locator("svg").count() === 1, "the Google button has the G mark");
  await card(w).getByRole("button", { name: "Not now, keep playing" }).click();
  await w.page.waitForTimeout(150);
  check(!(await card(w).count()), "Not now closes it");
  check(await w.page.evaluate(() => document.activeElement === window.__focus), "the focus goes back to the key it was on");
  await answers(w, 4);
  await sleep(w);
  check(!(await card(w).count()), "after Not now, nothing at 4 more answers");
  check((await gateKey(w)).n === 9 && (await gateKey(w)).next === 10, "answers are still counted after Not now: " + JSON.stringify(await gateKey(w)));
  await answer(w, true);
  check(await shows(w), "the card comes again after 5 more answers, on the same page");
  check(/We ask again after 5 more questions\./.test(await text(w)) && (await gateKey(w)).next === 15, "and next moves to 15: " + JSON.stringify(await gateKey(w)));
  await card(w).getByRole("button", { name: "Not now, keep playing" }).click();
  await w.page.waitForTimeout(150);
  check(!(await card(w).count()), "Not now closes the second card too");
  await w.ctx.close();
}
for (const [n, expect, again, next] of [[14, 15, 5, 20], [39, 40, 5, 45], [79, 80, 5, 85]]) {
  const w = await open({ seed: { "loopy.gate": { n: n - 1, next: expect } } });
  await go(w);
  await answer(w, true);   // one short of the number
  await sleep(w);
  check(!(await card(w).count()), `at ${n} answers, next ${expect}: still nothing`);
  await w.page.reload();
  await answer(w, true);
  check(await shows(w), `the card comes at ${expect} answers, on a new visit`);
  check(new RegExp(`We ask again after ${again} more questions\\.`).test(await text(w)), `it says ${again} more questions`);
  const k = await gateKey(w);
  check(k.n === expect && k.next === next, `next moves to ${next}: ${JSON.stringify(k)}`);
  await w.ctx.close();
}
{
  // Another window moved next while this page waited: this page does not ask again.
  const w = await open({ seed: { "loopy.gate": { n: 4, next: 5 } } });
  await go(w);
  await answer(w, true);
  await w.page.evaluate(() => localStorage.setItem("loopy.gate", JSON.stringify({ n: 5, next: 10 })));
  await sleep(w);
  check(!(await card(w).count()), "another window already asked (next moved on): no card here");
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("3. Esc, offline");
{
  const w = await open({ seed: { "loopy.gate": { n: 4, next: 5 } } });
  await go(w);
  await answer(w, true);
  await shows(w);
  await w.page.keyboard.press("Escape");
  await w.page.waitForTimeout(150);
  check(!(await card(w).count()), "Esc is Not now");
  await w.ctx.close();
}
{
  // Another window signs in: the card here closes for good.
  const w = await open({ seed: { "loopy.gate": { n: 4, next: 5 } } });
  await go(w);
  await answer(w, true);
  await shows(w);
  await w.page.evaluate(a => { localStorage.setItem("loopy.account", JSON.stringify(a)); window.dispatchEvent(new StorageEvent("storage", { key: "loopy.account" })); }, account());
  await w.page.waitForTimeout(200);
  check(!(await card(w).count()), "a sign-in in another window closes the card");
  await w.ctx.close();
}
{
  const w = await open({ seed: { "loopy.gate": { n: 4, next: 5 } } });
  await go(w);
  await answer(w, true);
  await shows(w);
  await w.page.evaluate(() => Object.defineProperty(navigator, "onLine", { get: () => false }));   // the browser says it is offline
  await card(w).locator("input[type=checkbox]").check();
  await card(w).locator("button.gbtn").click();
  check(/can.t reach|internet/i.test(await text(w)), "offline: the Google button says there is no internet: " + (await text(w)).split("\n").filter(l => /internet/i.test(l)).join(" "));
  check(await card(w).locator("button.gbtn").isEnabled() && !seen.starts.length, "offline: nothing left the page, and the button works again");
  await card(w).getByRole("button", { name: "Not now, keep playing" }).click();
  await w.page.waitForTimeout(150);
  check(!(await card(w).count()), "offline: Not now still works");
  await w.ctx.close();
}
{
  // Offline at the moment the card is due: loopy-sync.js cannot load. Nothing breaks, and the next answer asks again.
  const w = await open({ seed: { "loopy.gate": { n: 4, next: 5 } }, quiet: true });
  await go(w);
  w.block.add("loopy-sync.js");
  await answer(w, true);
  await sleep(w);
  check(!(await card(w).count()), "loopy-sync.js cannot load with the card due: no card, no crash");
  w.block.clear();
  await answer(w, true);
  check(await shows(w), "back online: the next answer brings the card");
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("4. Who is asked");
{
  const fresh = { ...account(), t: Date.now() - DAY };
  const w = await open({ seed: { "loopy.account": fresh, "loopy.gate": { n: 4, next: 5 } } });
  await w.ctx.addInitScript(() => { const t = window.setTimeout; window.__late = 0; window.setTimeout = (f, ms, ...a) => { if (ms === 1500) window.__late++; return t(f, ms, ...a); }; });   // counts the card's 1.5 s timer
  await go(w);
  await answer(w, true);
  await sleep(w);
  check(!(await card(w).count()), "signed in: never asked");
  check(JSON.stringify(await gateKey(w)) === '{"n":5,"next":45}', "signed in: next moved 40 answers on: " + JSON.stringify(await gateKey(w)));
  await answers(w, 38);
  await sleep(w);
  check((await w.page.evaluate(() => window.__late)) === 1, "signed in: the card's timer ran once in the first 40 more answers: " + await w.page.evaluate(() => window.__late));
  await w.ctx.close();
  const old = await open({ seed: { "loopy.account": { ...account(), t: Date.now() - 91 * DAY }, "loopy.gate": { n: 4, next: 5 } } });
  await go(old);
  await answer(old, true);
  check(await shows(old), "a sign-in older than 90 days does not count: asked");
  await old.ctx.close();
  const edge = await open({ seed: { "loopy.account": { ...account(), t: Date.now() - 89 * DAY }, "loopy.gate": { n: 4, next: 5 } } });
  await go(edge);
  await answers(edge, 2);
  await sleep(edge);
  check(!(await card(edge).count()), "a sign-in 89 days old still counts");
  await edge.ctx.close();
}
for (const [origin, name] of [["http://127.0.0.1:4173", "127.0.0.1"], ["https://www.loopykids.de", "www.loopykids.de"]]) {
  const w = await open({ origin });
  await go(w);
  await answers(w, 12);
  await sleep(w);
  check(!(await card(w).count()), `${name}: never asked`);
  check((await gateKey(w)) === null, `${name}: no counter written`);
  await w.ctx.close();
}
{
  // A page in a frame (the practice sheet's hidden game) counts nothing and never asks.
  const w = await open({ seed: { "loopy.gate": { n: 4, next: 5 } } });
  await go(w, "");
  await w.page.evaluate(g => new Promise(ok => { const f = document.createElement("iframe"); f.src = g; f.onload = ok; document.body.appendChild(f); }), HOST + "/" + GAME);
  const frame = w.page.frames().find(f => f.url().endsWith(GAME));
  await frame.evaluate(() => { Loopy.rewards.correct("plus-minus", 1, null); Loopy.rewards.correct("plus-minus", 1, null); });
  await sleep(w);
  check((await gateKey(w)).n === 4 && !(await w.page.locator("dialog.gate").count()), "a game in a frame counts nothing and asks nothing");
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("4b. Little mode: a child of 4 is never asked");
// Little mode (issue #442): the grown-up gate is the lock, so the sign-in card never comes, and nothing is counted.
for (const mode of ["soft", "hard"]) {
  const w = await open({ mode });
  await go(w, "privacy/");   // a page with no game on it: the age is set before any game can ask
  await w.page.evaluate(() => Loopy.setAge(4));
  await go(w, "math/count-along/");
  await w.page.waitForSelector("#choices button");
  check(await w.page.evaluate(() => Loopy.little.on()), `${mode}: the child of 4 is in Little mode`);
  await answers(w, 10);
  await sleep(w);
  check(!(await card(w).count()), `${mode}: 10 answers in Little mode bring no sign-in card`);
  check((await gateKey(w)) === null, `${mode}: and no loopy.gate count is written`);
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("5. Hard and off");
{
  const w = await open({ mode: "hard", seed: { "loopy.gate": { n: 4, next: 5 } } });
  await go(w);
  await answer(w, true);
  check(await shows(w), "hard: the card comes");
  const t = await text(w);
  check(/Time for a grown-up/.test(t) && /That was 5 questions/.test(t), "hard: its own words");
  check(!(await card(w).getByRole("button", { name: /Not now/ }).count()) && !/ask again/i.test(t), "hard: no Not now and no ask-again note");
  await w.page.evaluate(() => { const g = document.querySelector("dialog.gate button.gbtn"); g.disabled = true; window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); window.__g = g; });
  check(await w.page.evaluate(() => !window.__g.disabled), "the Google button works again when the page comes back from the cache");
  await w.page.keyboard.press("Escape");
  await w.page.waitForTimeout(200);
  check(await card(w).isVisible(), "hard: Esc does not close it");
  await w.page.keyboard.press("Escape");
  await w.page.waitForTimeout(300);
  check(await card(w).isVisible(), "hard: a second Esc does not either");
  check(JSON.stringify(await gateKey(w)) === '{"n":5,"next":5}', "hard: next never moves: " + JSON.stringify(await gateKey(w)));
  await w.page.reload();
  check(await shows(w, 6000), "hard: a reload brings the card back, with no answer");
  check((await gateKey(w)).n === 5, "hard: opening the page counts nothing");
  await w.ctx.close();
  // Hard does not wait for Settings or the first-time hint: it closes them and shows the card.
  const hs = await open({ mode: "hard", seed: { "loopy.gate": { n: 4, next: 5 } } });
  await go(hs);
  await hs.page.click("#settings-toggle");
  await answer(hs, true);
  check(await shows(hs), "hard: the card comes with Settings open");
  check(await hs.page.evaluate(() => document.getElementById("settings-panel").hidden && document.getElementById("settings-toggle").getAttribute("aria-expanded") === "false"), "hard: Settings was closed");
  await hs.ctx.close();
  const hh = await open({ mode: "hard", seed: { "loopy.gate": { n: 5, next: 5 } } });
  await go(hh);
  await hh.page.waitForSelector(".loopy-hint", { timeout: 3000 }).catch(() => {});
  check(await shows(hh, 6000) && !(await hh.page.locator(".loopy-hint").count()), "hard: the card comes over the first-time hint, which is gone");
  await hh.ctx.close();
  // Today's 10 and the class test have no Last 5 pill, and still count as game pages.
  for (const g of ["mix/daily-mix/", "mix/class-test/"]) {
    const m = await open({ mode: "hard", seed: { "loopy.gate": { n: 5, next: 5 } } });
    await go(m, g);
    check(await shows(m, 6000), `hard: a reload on ${g} brings the card back`);
    await m.ctx.close();
  }
  const off = await open({ mode: "off" });
  await go(off);
  await answers(off, 12);
  await sleep(off);
  check(!(await card(off).count()) && (await gateKey(off)) === null, "off: nothing is asked and nothing is written");
  await off.ctx.close();
  const hardHome = await open({ mode: "hard", seed: { "loopy.gate": { n: 9, next: 5 } } });
  await go(hardHome, "");
  await sleep(hardHome);
  check(!(await card(hardHome).count()), "hard: the home page has no card");
  await hardHome.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("6. Not while the page is busy");
{
  const w = await open({ seed: { "loopy.gate": { n: 4, next: 5 } } });
  await go(w);
  await w.page.evaluate(() => { const d = document.createElement("dialog"); d.id = "other"; d.textContent = "A box"; document.body.appendChild(d); d.showModal(); });
  await answer(w, true);
  await sleep(w);
  check(!(await card(w).count()) && (await gateKey(w)).next === 5, "a box is open: no card, next left alone");
  await w.page.evaluate(() => document.getElementById("other").close());
  await answer(w, true);
  check(await shows(w), "the box is closed: the card comes at the next answer");
  await w.ctx.close();
}
{
  const w = await open({ seed: { "loopy.gate": { n: 4, next: 5 } } });
  await go(w);
  await w.page.evaluate(() => { Loopy.rewards.get().stars = 9; });
  await answer(w, true, true);   // the 10th star: a big badge card, kept
  await w.page.waitForSelector(".loopy-cheer.big");
  await sleep(w);
  check(!(await card(w).count()) && (await gateKey(w)).next === 5, "a big cheer is up: no card");
  await w.page.locator(".loopy-cheer.big button").first().click();
  await w.page.waitForTimeout(400);
  await answer(w, true);
  check(await shows(w), "the cheer is closed: the card comes at the next answer");
  await w.ctx.close();
}
{
  const w = await open({ seed: { "loopy.gate": { n: 4, next: 5 } } });
  await go(w);
  await w.page.click("#settings-toggle");
  await answer(w, true);
  await sleep(w);
  check(!(await card(w).count()) && (await gateKey(w)).next === 5, "Settings is open: no card");
  await w.page.click("#settings-toggle");
  await answer(w, true);
  check(await shows(w), "Settings is closed: the card comes at the next answer");
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("7. Signing in");
{
  const w = await open({ seed: { "loopy.gate": { n: 4, next: 5 } } });
  seen.starts.length = 0;
  await go(w);
  await answer(w, true);
  await shows(w);
  await card(w).locator("button.gbtn").click();
  check(/tick/i.test(await text(w)) && !seen.starts.length, "Google without the grown-up tick: asks for the tick, goes nowhere");
  await card(w).locator("input[type=checkbox]").check();
  await Promise.all([w.page.waitForURL(u => u.pathname === "/" + GAME && !u.hash, { timeout: 15000 }), card(w).locator("button.gbtn").click()]);
  await w.page.locator(".loopy-cheer").waitFor({ state: "visible", timeout: 15000 });   // the sign-in came back: the start request has arrived
  check(seen.starts.length >= 1, "the sign-in start request arrived");
  if (!seen.starts.length) { await w.ctx.close(); throw new Error("no sign-in start request seen"); }
  check(seen.starts.length === 1 && seen.starts[0].ref.startsWith(HOST + "/"), "the start link goes out with loopy's own address as the Referer");
  check(new URLSearchParams(seen.starts[0].query).get("r") === HOST + "/", "the way back is the home page, as the server allows");
  await w.page.locator(".loopy-cheer").waitFor({ state: "visible" });
  check((await w.page.locator(".loopy-cheer").innerText()).includes("Signed in. Thank you!"), "back on the game: the thank-you shows");
  const st = await w.page.evaluate(() => ({ sig: localStorage.getItem("loopy.signin"), acc: JSON.parse(localStorage.getItem("loopy.account")), hash: location.hash, gate: JSON.parse(localStorage.getItem("loopy.gate")) }));
  check(st.sig === null, "the saved game address and secret are gone (loopy.signin cleared)");
  check(st.acc && st.acc.m === "grown.up@example.com" && st.hash === "", "the account is kept and the hash is off the address");
  check(!(await card(w).count()), "no card after signing in");
  await answers(w, 3);
  await sleep(w);
  check(!(await card(w).count()), "signed in: no more cards");
  await w.ctx.close();
}
{
  // A made-up #signin=back with nobody signed in does nothing.
  const w = await open();
  await w.page.goto(HOST + "/" + GAME + "#signin=back");
  await sleep(w, 4500);
  check(!(await w.page.locator(".loopy-cheer").count()) && (await w.page.evaluate(() => localStorage.getItem("loopy.account"))) === null, "a made-up #signin=back: no thank-you, nobody signed in");
  check((await w.page.evaluate(() => location.hash)) === "", "the made-up hash is taken off the address");
  await w.ctx.close();
}
for (const bad of ["//evil.example/", "../x/", "https://evil.example/", "/math/plus-minus/", "math/plus-minus", "javascript:alert(1)//", "a/b/c/", "MATH/plus-minus/"]) {
  const w = await open({ seed: { "loopy.signin": { p: "google", v: KEY43, t: Date.now(), g: bad } } });
  seen.stray.length = 0;
  await w.page.goto(HOST + "/#signin=done");
  await w.page.waitForFunction(() => localStorage.getItem("loopy.account") !== null, null, { timeout: 8000 }).catch(() => {});
  await w.page.waitForTimeout(600);
  const u = new URL(w.page.url());
  check(u.pathname === "/" && !seen.stray.length, `a bad game address (${bad}) stays on the home page`);
  check(await w.page.evaluate(() => localStorage.getItem("loopy.signin")) === null && await w.page.evaluate(() => localStorage.getItem("loopy.account")) !== null, `  and the sign-in still finishes (${bad})`);
  await w.ctx.close();
}
{
  const w = await open({ seed: { "loopy.signin": { p: "google", v: KEY43, t: Date.now(), g: GAME } } });
  await w.page.goto(HOST + "/#signin=done");
  await w.page.waitForURL(u => u.pathname === "/" + GAME, { timeout: 8000 });
  check(true, "a good game address (seeded, home page) goes back to that game");
  await w.ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------
console.log("8. English and German, the eight sizes");
const WORDS = {
  en: { head: "Ask a grown-up to sign in?", later: "Not now, keep playing", google: "Sign in with Google", again: /We ask again after 5 more questions\./, hardHead: "Time for a grown-up", hardMail: "We email you only when there is a new game." },
  de: { head: "Erwachsenen zum Anmelden fragen?", later: "Jetzt nicht, weiterspielen", google: "Mit Google anmelden", again: /Wir fragen nach 5 weiteren Fragen noch einmal\./, hardHead: "Zeit für einen Erwachsenen", hardMail: "Wir schreiben dir nur, wenn es ein neues Spiel gibt." },
};
for (const lang of ["en", "de"]) {
  const W = WORDS[lang];
  for (const mode of ["soft", "hard"]) {
    for (const size of SIZES) {
      if (mode === "hard" && !(size[0] === 360 || size[0] === 844)) continue;   // the tightest two are enough for the hard card
      const w = await open({ lang, mode, size, seed: { "loopy.gate": { n: 4, next: 5 } } });
      await go(w);
      await answer(w, true);
      const ok = await shows(w);
      const where = `${lang} ${mode} ${size[0]}x${size[1]}`;
      if (!ok) { check(false, `${where}: the card shows`); await w.ctx.close(); continue; }
      const t = await text(w);
      if (size[0] === (mode === "soft" ? 390 : 360)) {   // hard mode runs only at 360 and 844
        if (mode === "soft") check(t.includes(W.head) && t.includes(W.later) && t.includes(W.google) && W.again.test(t), `${lang}: heading, Not now, Google button and ask-again note are in ${lang}`);
        else check(t.includes(W.hardHead) && t.includes(W.hardMail) && t.includes(W.google), `${lang}: the hard card (heading, mail line, Google button) is in ${lang}`);
        check(!/Not now|Sign in|privacy note|ask again|grown-up/.test(t) || lang === "en", "de: nothing stays English: " + t.replace(/\s+/g, " ").slice(0, 200));
      }
      const m = await card(w).evaluate(d => {
        const r = d.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
        const small = [...d.querySelectorAll("button")].filter(b => { const q = b.getBoundingClientRect(); return q.height < 43.5 || q.width < 43.5; }).map(b => b.textContent.trim() + " " + Math.round(b.getBoundingClientRect().height));
        return { inside: r.left >= -0.5 && r.top >= -0.5 && r.right <= vw + 0.5 && r.bottom <= vh + 0.5, rect: [r.left, r.top, r.right, r.bottom].map(Math.round), scroll: d.scrollHeight > d.clientHeight + 1 || d.scrollWidth > d.clientWidth + 1, small,
          page: document.documentElement.scrollHeight > innerHeight + 1 && getComputedStyle(document.body).overflow !== "hidden" };
      });
      check(m.inside && !m.scroll && !m.page && !m.small.length, `${where}: inside the screen, no scroll, buttons 44px${m.inside ? "" : " (rect " + m.rect + ")"}${m.scroll ? " (inner scroll)" : ""}${m.page ? " (page scrolling)" : ""}${m.small.length ? " (small: " + m.small + ")" : ""}`);
      await w.ctx.close();
    }
  }
}
{
  // axe on the open card, English and German, soft and hard.
  for (const lang of ["en", "de"]) {
    for (const mode of ["soft", "hard"]) {
      const w = await open({ lang, mode, bypassCSP: true, seed: { "loopy.gate": { n: 4, next: 5 } } });
      await go(w);
      await answer(w, true);
      await shows(w);
      await w.page.addScriptTag({ content: AXE });
      const r = await w.page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] }));
      check(!r.violations.length, `axe: ${lang} ${mode} card has no violations` + r.violations.map(v => ` [${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}]`).join(""));
      await w.ctx.close();
    }
  }
}

check(!errors.length, "no script or console errors" + (errors.length ? ": " + [...new Set(errors)].slice(0, 5).join(" | ") : ""));
check(!seen.stray.length, "nothing was asked of any other website" + (seen.stray.length ? ": " + seen.stray.join(", ") : ""));
await browser.close();
console.log(problems.length ? `\n${problems.length} problem(s) (${ENGINE})` : `\nAll good (${ENGINE})`);
process.exit(problems.length ? 1 : 0);
