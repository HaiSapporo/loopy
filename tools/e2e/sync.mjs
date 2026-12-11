// Family sync test: two devices stay in step through the sync server, and a device where sync is off
// sends nothing anywhere. The last part is "Report a problem" by mail (issue #410): the two-step box, Send, the
// results, the draft kept over Google, no child's name, no scroll at the eight sizes. See tools/e2e/README.md.
//
//   npm ci --prefix tools/a11y --ignore-scripts   (once: the same two packages as the accessibility check)
//   node tools/e2e/sync.mjs                       (exit code 1 if anything fails)
//
// The site is served at /loopy/ with Loopy.syncHost set to "sync.test" (loopy.js and each page's policy
// are changed on the way out). Requests to https://sync.test go to the real server code (sync/worker.js)
// with a stand-in database (sync/fake-d1.mjs), inside this test. Nothing leaves the computer.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import worker from "../../sync/worker.js";
import { fakeD1 } from "../../sync/fake-d1.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const require = createRequire(path.join(process.env.A11Y_DEPS || path.join(ROOT, "tools/a11y"), "package.json"));
import { launch, ENGINE, body as pageBody } from "./engine.mjs";
const HOST = "sync.test";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png",
  ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json", ".txt": "text/plain" };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = path.join(ROOT, url.replace(/^\/loopy\//, "/"));
  if (!url.startsWith("/loopy/") || !file.startsWith(ROOT)) { res.writeHead(404); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  const type = TYPES[path.extname(file)] || "application/octet-stream";
  let body = pageBody(file);
  if (file === path.join(ROOT, "loopy.js")) body = String(body).replace(/Loopy\.syncHost="[^"]*"/, `Loopy.syncHost="${HOST}"`);
  if (type === "text/html") body = String(body).replace(/connect-src 'self'[^;]*;/, `connect-src 'self' https://${HOST};`);
  res.writeHead(200, { "Content-Type": type });
  res.end(body);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`, BASE = ORIGIN + "/loopy/";
if (!/Loopy\.syncHost="[^"]*"/.test(String(fs.readFileSync(path.join(ROOT, "loopy.js"))))) throw new Error("loopy.js has no Loopy.syncHost to set.");

// The server's clock runs in this test, so it can jump past the 10 seconds it wants between saves.
let skew = 0;
const realNow = Date.now;
Date.now = () => realNow() + skew;
const db = fakeD1();
const env = { DB: db, GROWNUPS: db, ORIGINS: ORIGIN };
// Sign in with Google (section 9): a fake Google. The page only ever navigates there; the Worker's own call to
// Google's token address is answered in this process (see the stub below).
const google = { sub: "g-1", email: "Grown.Up@Example.com", verified: true, cancel: false, hold: false };
const codes = new Map();
const gate = { session: null, waiting: false };   // gate.session: a promise the answer to POST /auth/session waits for
let dropNext = false;   // the server handles the next request, but its answer never reaches the browser

const browser = await launch();

const rows = [], problems = [];
const check = (what, ok, got) => { rows.push([what, ok ? "pass" : "FAIL", got]); if (!ok) problems.push(what); };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(f, ms = 15000) {
  for (const end = realNow() + ms; realNow() < end; await wait(150)) { try { if (await f()) return true; } catch (e) { /* the page is reloading */ } }
  return false;
}

// A device: its own browser profile. It counts what it loads: loopy-sync.js, and anything not from the site.
const hop = (route, to, headers = {}) => { delete headers.location; delete headers["content-length"]; return route.fulfill({ status: 200, headers: { ...headers, "content-type": "text/html" }, body: `<!doctype html><script>location.replace(${JSON.stringify(to)})</script>` }); };
const allDevices = [];   // every device made, so the final network check and the cleanup cannot miss one
async function device(name) {
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  // The first-visit welcome sheet was seen already (tools/e2e/hello.mjs tests it); here Settings is the way in.
  await ctx.addInitScript(() => { if (!localStorage.getItem("loopy.hello")) localStorage.setItem("loopy.hello", '{"w":1}'); });
  const seen = { sync: 0, server: 0, famGets: 0, other: [], google: [] };
  ctx.on("request", r => {
    const u = r.url();
    if (u.endsWith("/loopy-sync.js")) seen.sync++;
    if (u.startsWith(`https://${HOST}/`)) seen.server++;
    else if (u.startsWith("https://accounts.google.com/")) seen.google.push({ type: r.resourceType(), nav: r.isNavigationRequest() });
    else if (!u.startsWith(ORIGIN) && !u.startsWith("data:") && !u.startsWith("blob:")) seen.other.push(u);
  });
  await ctx.route(`https://${HOST}/**`, async route => {
    const q = route.request(), headers = await q.allHeaders();
    headers["cf-connecting-ip"] = "203.0.113.5"; // Cloudflare adds the caller's address; the rate limit is keyed by it
    const path = new URL(q.url()).pathname;
    if (q.method() === "GET" && /^\/f\/[0-9a-f]{32}$/.test(path)) seen.famGets++;   // family copy reads, so a test can tell a read was made
    if (path === "/auth/session" && gate.session) { gate.waiting = true; await gate.session; }   // a test can hold the sign-in's answer
    const r = await worker.fetch(new Request(q.url(), { method: q.method(), headers, body: q.method() === "POST" ? q.postData() : undefined }), env);
    if (dropNext) { dropNext = false; await route.abort("connectionreset"); return; }
    const out = {};
    r.headers.forEach((v, k) => { out[k] = v; });
    // Playwright does not route a redirect that a fulfilled answer starts, so a redirect to a faked address
    // becomes a page that goes there, as a top-level navigation (what the browser does anyway).
    const loc = r.headers.get("Location") || "";
    if (r.status >= 300 && r.status < 400 && /^https:\/\/(accounts\.google\.com|sync\.test)\//.test(loc)) { await hop(route, loc, out); return; }
    await route.fulfill({ status: r.status, headers: out, body: Buffer.from(await r.arrayBuffer()) });
  });
  await ctx.route("https://accounts.google.com/**", async route => {
    const u = new URL(route.request().url()), state = u.searchParams.get("state"), to = u.searchParams.get("redirect_uri");
    if (google.hold) { await route.fulfill({ status: 200, contentType: "text/html", body: "<p>Google</p>" }); return; }
    let next = `${to}?error=access_denied&state=${state}`;
    if (!google.cancel) {
      const code = "code" + codes.size;
      codes.set(code, { nonce: u.searchParams.get("nonce"), sub: google.sub, email: google.email, verified: google.verified, client: u.searchParams.get("client_id") });
      next = `${to}?code=${code}&state=${state}`;
    }
    await hop(route, next);
  });
  const page = await ctx.newPage();
  page.on("pageerror", e => problems.push(`${name}: page error ${e.message}`));
  const d = { ctx, page, seen };
  allDevices.push(d);
  return d;
}
const stars = page => page.evaluate(() => Loopy.rewards.get().stars);
const earn = (page, n) => page.evaluate(n => { for (let i = 0; i < n; i++) Loopy.rewards.correct("plus-minus", i + 1, null); }, n);
const openSettings = async page => {
  if (await page.locator("#settings-panel").isHidden()) await page.click("#settings-toggle");
  // Family sync and Stay in touch sit in the "For grown-ups" fold, closed by default.
  const fold = page.locator("#grown-fold");
  if (await fold.count() && !(await fold.evaluate(d => d.open))) await fold.locator("summary").click();
};
const syncText = page => page.locator(".set-sync").innerText();

// 1. Sync off: nothing is loaded for it and nothing is sent, on the home page and in a game.
const off = await device("off");
await off.page.goto(BASE);
await off.page.goto(BASE + "math/plus-minus/");
await earn(off.page, 2);
await wait(4000);
check("Sync off: loopy-sync.js is never loaded", off.seen.sync === 0, off.seen.sync + " loads");
check("Sync off: nothing is sent to the sync server", off.seen.server === 0, off.seen.server + " requests");
await off.page.goto(BASE);
// "Move my stars to another device": shown when signed out, without the signed-in hint.
// The hidden attribute, not isVisible(): with Settings open the shelf may be out of view.
const moveBox = page => page.evaluate(() => !document.querySelector(".transfer").hidden);
const moveHint = page => page.evaluate(() => !document.getElementById("move-sync").hidden);
check("Signed out with sync off, the home page shows Move my stars, without the signed-in hint", await moveBox(off.page) && !(await moveHint(off.page)), "");
await openSettings(off.page);
check("Settings has a Family sync part", await until(async () => /Family sync/i.test(await syncText(off.page))), "");
check("Opening Settings sends nothing either", off.seen.server === 0, off.seen.server + " requests");
check("With sync off, Stay in touch has no 'link my email' box", await off.page.locator(".touch-link:not(.touch-keep)").isHidden(), "");

// 2. A bad code and a code no family has: a clear message, sync stays off.
await off.page.locator(".set-sync").getByRole("button", { name: "Join with a code" }).click();
await off.page.getByLabel("Family code from your other device").fill("HELLO");
await off.page.getByRole("button", { name: "Join", exact: true }).click();
check("A bad code says it is not a family code", await until(async () => /not a family code/.test(await syncText(off.page))), "");
await off.page.getByLabel("Family code from your other device").fill("2345-6789-ABCD-EFGH");
await off.page.getByRole("button", { name: "Join", exact: true }).click();
check("A code no family has says so", await until(async () => /No family has this code/.test(await syncText(off.page))), "");
check("Sync stays off after a wrong code", await off.page.evaluate(() => localStorage.getItem("loopy.sync")) === null, "");

// 2b. Stay in touch: a grown-up's email goes to the server only on Save, and Remove deletes it. Sync stays off.
const touchText = page => page.locator(".set-touch").innerText();
const sent = off.seen.server;
await off.page.getByLabel("Your email").fill("Parent@Example.com");
await off.page.getByRole("button", { name: "Save", exact: true }).click();
check("Save without the tick box asks for it", await until(async () => /tick the box/.test(await touchText(off.page))), "");
check("Nothing is sent before the box is ticked", off.seen.server === sent, off.seen.server - sent + " requests");
await off.page.locator(".touch-agree input").check();
await off.page.getByRole("button", { name: "Save", exact: true }).click();
check("Save sends the email, and the server keeps it in lower case with the language", await until(() => env.DB.grownups.has("parent@example.com") && env.DB.grownups.get("parent@example.com").l === "en"), [...env.DB.grownups.keys()].join());
check("Settings says it is saved", await until(async () => /Saved: parent@example.com/.test(await touchText(off.page))), "");
check("The server has no remove key, only its hash", !JSON.stringify([...env.DB.grownups]).includes(JSON.parse(await off.page.evaluate(() => localStorage.getItem("loopy.touch"))).k), "");
check("The email is only in loopy.touch, never in the family sync state", await off.page.evaluate(() => localStorage.getItem("loopy.sync") === null && Object.keys(localStorage).every(k => k === "loopy.touch" || !/example\.com/.test(localStorage.getItem(k)))), "");
await off.page.getByRole("button", { name: "Remove", exact: true }).click();
check("Remove deletes it on the server", await until(() => env.DB.grownups.size === 0), env.DB.grownups.size + " rows");
check("Remove forgets it on the device", await until(() => off.page.evaluate(() => localStorage.getItem("loopy.touch") === null)), "");
check("Settings has the email box again", await until(async () => !/Saved:/.test(await touchText(off.page))), "");
// A save whose answer is lost reached the server. A retry that gets 429, then one that works, must end with
// the same remove key, or Remove could never delete the row.
const saveTouch = async (mail = "parent@example.com") => {
  await off.page.getByLabel("Your email").fill(mail);
  await off.page.locator(".touch-agree input").check();
  await off.page.getByRole("button", { name: "Save", exact: true }).click();
};
dropNext = true;
await saveTouch();
check("A save whose answer is lost says the server can't be reached", await until(async () => /can't reach/.test(await touchText(off.page))), "");
check("but the server kept the email", env.DB.grownups.size === 1, env.DB.grownups.size + " rows");
env.LIMIT_MAIL = { limit: async () => ({ success: false }) };
await saveTouch();
check("A retry that gets 429 asks to wait", await until(async () => /wait a moment/.test(await touchText(off.page))), "");
await saveTouch("other@example.com");
check("A 429 for another email in between asks to wait too", await until(async () => /wait a moment/.test(await touchText(off.page))), "");
delete env.LIMIT_MAIL;
await saveTouch("other@example.com");
check("Another email saved in between", await until(async () => /Saved: other@example.com/.test(await touchText(off.page))), "");
await off.page.getByRole("button", { name: "Remove", exact: true }).click();
check("and removed again", await until(() => env.DB.grownups.size === 1 && !env.DB.grownups.has("other@example.com")), env.DB.grownups.size + " rows");
skew += 11000;   // the server takes one save per email every 10 seconds
await saveTouch();
check("The next retry says it is saved", await until(async () => /Saved: parent@example.com/.test(await touchText(off.page))), "");
await off.page.getByRole("button", { name: "Remove", exact: true }).click();
check("and Remove still deletes it on the server: the key stayed the same", await until(() => env.DB.grownups.size === 0), env.DB.grownups.size + " rows");
await off.ctx.close();

// 3. Device A: 5 stars, then Turn on. The home page shows before loopy-sync.js loads.
const A = await device("A");
await A.page.goto(BASE + "math/plus-minus/");
await earn(A.page, 5);
await A.page.goto(BASE);
await openSettings(A.page);
await A.page.locator(".set-sync").getByRole("button", { name: "Turn on" }).click();
const on = await until(async () => /^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/.test((await A.page.locator(".sync-code").innerText()).trim()));
const code = on ? (await A.page.locator(".sync-code").innerText()).trim() : "";
check("Turn on shows a family code", on, code);
check("Turn on shows its QR code", await A.page.locator(".set-sync svg.sync-qr").count() === 1, "");
const row = [...env.DB.rows.values()][0];
check("The server has one locked copy, and can't read it", env.DB.rows.size === 1 && !/rewards|stars|plus-minus/.test(row.b), env.DB.rows.size + " rows");
await A.page.goto(BASE);
await until(() => A.page.evaluate(() => !!(window.Loopy && Loopy.sync)));
const order = await A.page.evaluate(() => {
  const nav = performance.getEntriesByType("navigation")[0], s = performance.getEntriesByType("resource").find(e => e.name.endsWith("/loopy-sync.js"));
  return s ? Math.round(s.startTime - nav.loadEventStart) : null;
});
check("With sync on, loopy-sync.js loads only after the page is shown", order !== null && order >= 0, order + " ms after load");

// 3b. Stay in touch with sync on: "Also link my email to our Family sync" sends the family id along (issue #169).
await openSettings(A.page);
check("With sync on, Stay in touch shows the 'link my email' box", await until(() => A.page.locator(".touch-link").isVisible()), "");
await A.page.getByLabel("Your email").fill("linked@example.com");
await A.page.locator(".touch-agree input").check();
await A.page.locator(".touch-link input").check();
await A.page.getByRole("button", { name: "Save", exact: true }).click();
const familyId = [...env.DB.rows.keys()][0];
check("Save with the box ticked keeps the family id next to the email", await until(() => env.DB.grownups.get("linked@example.com")?.f === familyId), String(env.DB.grownups.get("linked@example.com")?.f));
check("Settings says the email is linked", await until(async () => /Linked to your Family sync/.test(await A.page.locator(".set-touch").innerText())), "");
check("The device remembers which family it linked", await A.page.evaluate(id => JSON.parse(localStorage.getItem("loopy.touch")).f === id, familyId), "");

// 4. Device B joins with the link from the QR code: A's stars come over.
skew += 11000;
const B = await device("B");
await B.page.goto(BASE + "#family=" + code.replace(/-/g, ""));
await B.page.getByRole("dialog").getByRole("button", { name: "Join" }).click();
check("Joining by link brings the family's stars", await until(async () => await stars(B.page) === 5), String(await stars(B.page).catch(() => "?")));
check("The link is taken out of the address", !(await B.page.evaluate(() => location.hash)), "");

// 5. B earns 3 more in a game; leaving the game sends them. A sees them on its home page.
skew += 11000;
await B.page.goto(BASE + "math/plus-minus/");
await until(() => B.page.evaluate(() => !!(window.Loopy && Loopy.sync)));
const before = [...env.DB.rows.values()][0].e;
await earn(B.page, 3);
await B.page.evaluate(() => {
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
});
check("Leaving a game sends its new stars", await until(() => [...env.DB.rows.values()][0].e !== before), "");
skew += 11000;
const A2 = await A.ctx.newPage();
await A2.goto(BASE);
check("The other device gets them on its home page", await until(async () => await stars(A2) === 8), String(await stars(A2).catch(() => "?")));

// 6. After 5 minutes without a tap, a page left open reads the family copy and reloads once.
// A's new page runs on a fake clock, so 5 minutes pass in a moment. B earns new stars in a game each time.
async function bSends(n) {
  skew += 11000;
  const p = await B.ctx.newPage();
  await p.goto(BASE + "math/plus-minus/");
  await until(() => p.evaluate(() => !!(window.Loopy && Loopy.sync)));
  const was = [...env.DB.rows.values()][0].e;
  await earn(p, n);
  // Back to the home page, which reads the copy (A saved since), adds B's stars and sends them.
  await p.goto(BASE);
  const ok = await until(() => [...env.DB.rows.values()][0].e !== was);
  await p.close();
  return ok;
}
await A.ctx.clock.install();
const A3 = await A.ctx.newPage();
let loads = 0;
A3.on("load", () => loads++);
await A3.goto(BASE + "math/plus-minus/");
await until(() => A3.evaluate(() => !!(window.Loopy && Loopy.sync)));
check("B earns 2 more stars and sends them", await bSends(2), "");
skew += 11000;
let was = loads;
await A3.clock.fastForward("04:00");
await wait(1000);
check("Before 5 minutes without a tap, a game page stays as it is", loads === was && await stars(A3) === 8, String(await stars(A3)));
await A3.clock.fastForward("01:30");
check("After 5 minutes without a tap, the game page gets the new stars", await until(async () => loads > was && await stars(A3) === 10), String(await stars(A3).catch(() => "?")));
check("It reloads only once", loads === was + 1, loads - was + " loads");

check("B sends 1 more star", await bSends(1), "");
skew += 11000;
await until(() => A3.evaluate(() => !!(window.Loopy && Loopy.sync)));
was = loads;
await A3.clock.fastForward("04:00");
await A3.mouse.click(5, 5);
await A3.clock.fastForward("04:00");
await wait(1000);
check("A tap starts the 5 minutes again: no reload while someone plays", loads === was && await stars(A3) === 10, String(await stars(A3)));
await A3.clock.fastForward("01:30");
check("5 minutes after the last tap, it catches up", await until(async () => loads > was && await stars(A3) === 11), String(await stars(A3).catch(() => "?")));

check("B sends 1 more star again", await bSends(1), "");
skew += 11000;
await until(() => A3.evaluate(() => !!(window.Loopy && Loopy.sync)));
await A3.evaluate(() => {
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
});
const asked = A.seen.server;
was = loads;
await A3.clock.fastForward("20:00");
await wait(1000);
check("While loopy is hidden, nothing is read", A.seen.server === asked && loads === was, A.seen.server - asked + " requests");
await A3.close();

// 7. A turns off and deletes the family copy. Every device keeps its stars.
// First the server says too many requests (429): the code stays and the page says to try again.
await openSettings(A2);
const forget = A2.getByRole("button", { name: "Turn off everywhere" });
env.LIMIT = { limit: async () => ({ success: false }) };
await forget.click();
await forget.click();
check("After a 429, Turn off everywhere keeps the code on this device", await until(async () => /could not be deleted/.test(await syncText(A2))) && await A2.evaluate(() => localStorage.getItem("loopy.sync")) !== null, "");
check("and the copy stays on the server", env.DB.rows.size === 1, env.DB.rows.size + " rows");
delete env.LIMIT;
await forget.click();
check("Turn off everywhere removes the copy on the server", await until(() => env.DB.rows.size === 0), env.DB.rows.size + " rows");
check("Turn off forgets the code on this device", await until(() => A2.evaluate(() => localStorage.getItem("loopy.sync") === null)), "");
check("Turn off everywhere drops the email's link on the server and keeps the email", env.DB.grownups.get("linked@example.com")?.f === null, String(env.DB.grownups.get("linked@example.com")?.f));
check("and this device no longer says it is linked", await until(() => A2.evaluate(() => JSON.parse(localStorage.getItem("loopy.touch")).f === "")), "");
check("Turn off keeps the stars", await stars(A2) >= 8, String(await stars(A2)));
const B2 = await B.ctx.newPage();
await B2.goto(BASE);
await openSettings(B2);
check("The other device says the copy was deleted", await until(async () => /deleted on another device/.test(await syncText(B2))), "");
check("and keeps its stars", await stars(B2) === 12, String(await stars(B2)));

// 8. The family code row under My stars (loopy-hello.js), on a device where no code is set: Turn on makes a
// code right there, with its QR code and Share. A second device joins from the row with that code.
skew += 11000;
const R = await device("R");
await R.page.goto(BASE + "math/plus-minus/");
await earn(R.page, 4);
await R.page.goto(BASE);
const rowOf = p => p.locator("#family-row");
check("With no family code, the home page shows the family code row", await until(() => rowOf(R.page).isVisible()), "");
check("The row loads nothing for sync until a tap", R.seen.sync === 0, R.seen.sync + " loads");
await rowOf(R.page).getByRole("button", { name: "Turn on" }).click();
const rowOn = await until(async () => /^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/.test((await rowOf(R.page).locator(".sync-code").innerText()).trim()));
const rowCode = rowOn ? (await rowOf(R.page).locator(".sync-code").innerText()).trim() : "";
check("Turn on in the row shows a family code", rowOn, rowCode);
check("and its QR code and Share", await rowOf(R.page).locator("svg.sync-qr").count() === 1 && await rowOf(R.page).getByRole("button", { name: "Share the link" }).isVisible(), "");
skew += 11000;
const J = await device("J");
await J.page.goto(BASE);
await rowOf(J.page).getByRole("button", { name: "Join with a code" }).click();
await rowOf(J.page).locator("input").fill(rowCode.toLowerCase());
await rowOf(J.page).getByRole("button", { name: "Join", exact: true }).click();
check("Join with a code in the row brings the family's stars", await until(async () => await stars(J.page) === 4), String(await stars(J.page).catch(() => "?")));
await J.page.goto(BASE);
await J.page.waitForTimeout(600);
check("Once a code is set, the row is gone", await rowOf(J.page).isHidden(), "");

// 9. Sync now with Settings open: the family's new stars show on the page at once. Settings being open
// keeps the idle check from reloading, so Sync now has to do it, or the button seems to do nothing.
const chip = p => p.evaluate(() => (document.getElementById("star-chip") || {}).textContent || "");
await J.page.goto(BASE);
await until(async () => await stars(J.page) === 4 && !!(await chip(J.page)));
const chipWas = await chip(J.page);
skew += 11000;
await R.page.goto(BASE + "math/plus-minus/");
await until(() => R.page.evaluate(() => !!(window.Loopy && Loopy.sync)));
const rowBefore = [...env.DB.rows.values()][0].e;
await earn(R.page, 3);
await R.page.evaluate(() => {
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
});
// J saved after R read the copy, so R's save is turned away (412): leaving the game reads, merges and sends.
check("R sends 3 more stars even though J saved first", await until(() => [...env.DB.rows.values()][0].e !== rowBefore), "");
skew += 11000;
await openSettings(J.page);
await J.page.locator(".set-sync").getByRole("button", { name: "Sync now" }).click();
check("Sync now with Settings open brings the family's new stars", await until(async () => await stars(J.page) === 7), String(await stars(J.page).catch(() => "?")));
check("and the page shows them", await until(async () => /\b7\b/.test(await chip(J.page)) && await J.page.locator("#star-chip").isVisible()), chipWas + " -> " + await chip(J.page).catch(() => "?"));

// 9. Sign in with Google (issue #376): the Worker runs the sign-in, the page only goes there and comes back.
env.HOMES = BASE;
env.GOOGLE_CLIENT_ID = "test-client.apps.googleusercontent.com";
env.GOOGLE_CLIENT_SECRET = "test-secret";
const b64u = o => Buffer.from(JSON.stringify(o)).toString("base64url");
const realFetch = globalThis.fetch;
// The mail service (Resend): the Worker's one-mail call lands here. Each call is recorded; `answer` makes the reply.
const resend = { calls: [], answer: () => new Response("{}", { status: 200 }) };
globalThis.fetch = async (u, init) => {
  if (String(u) === "https://api.resend.com/emails") { resend.calls.push({ headers: init.headers, body: JSON.parse(init.body) }); return resend.answer(); }
  if (String(u) !== "https://oauth2.googleapis.com/token") return realFetch(u, init);
  const q = new URLSearchParams(init.body), c = codes.get(q.get("code"));
  if (!c || q.get("client_secret") !== env.GOOGLE_CLIENT_SECRET) return new Response("{}", { status: 400 });
  const id = [b64u({ alg: "none" }), b64u({ iss: "https://accounts.google.com", aud: c.client, sub: c.sub, email: c.email, email_verified: c.verified,
    nonce: c.nonce, exp: Math.floor(realNow() / 1000) + 3600 }), "x"].join(".");
  return new Response(JSON.stringify({ id_token: id, access_token: "fake" }));
};
const grownText = page => page.locator(".set-touch").innerText();
const account = page => page.evaluate(() => JSON.parse(localStorage.getItem("loopy.account")));
const startAt = async d => { await d.page.goto(BASE); await openSettings(d.page); await d.page.locator(".touch-agree").waitFor(); };
const tapGoogle = d => d.page.locator(".set-touch").getByRole("button", { name: /Sign in with Google|Mit Google anmelden/ }).click({ noWaitAfter: true });

const S1 = await device("S1");
await startAt(S1);
check("Signed out, Settings shows the Google button, its note and the email box", await S1.page.getByRole("button", { name: "Sign in with Google" }).isVisible()
  && /Google's own page/.test(await grownText(S1.page)) && await S1.page.locator(".touch-mail").isVisible(), "");
await tapGoogle(S1);
check("Tapping Sign in without the tick asks for it and goes nowhere", await until(async () => /tick the box/.test(await grownText(S1.page))) && S1.page.url().startsWith(BASE) && S1.seen.google.length === 0, S1.page.url());
await S1.page.locator(".touch-agree input").check();
await tapGoogle(S1);
check("With the tick, the browser goes through Google and comes back signed in", await until(async () => /Signed in with Google/.test(await grownText(S1.page)) && /grown\.up@example\.com/.test(await grownText(S1.page))), (await grownText(S1.page).catch(() => "")).slice(0, 80));
check("The sign-in link is gone from the address", await S1.page.evaluate(() => location.hash === ""), await S1.page.url());
check("Settings and the fold open by themselves", await S1.page.locator("#settings-panel").isVisible() && await S1.page.locator("#grown-fold").evaluate(d => d.open), "");
check("The page itself asks Google for nothing: only the top-level page goes there", S1.seen.google.length > 0 && S1.seen.google.every(g => g.nav && g.type === "document"), JSON.stringify(S1.seen.google));
check("The server made one account with the email in lower case, and no session token is stored in the clear", env.DB.accounts.size === 1 && [...env.DB.accounts.values()][0].m === "grown.up@example.com"
  && !JSON.stringify([...env.DB.sessions]).includes((await account(S1.page)).s), String(env.DB.accounts.size));
check("The device keeps the account and no waiting sign-in", await S1.page.evaluate(() => localStorage.getItem("loopy.signin") === null && localStorage.getItem("loopy.account") !== null), "");
check("The account is in no stars code", !(await S1.page.evaluate(() => Loopy.backup && Loopy.backup.exportCode ? Loopy.backup.exportCode() : "")).includes("loopy.account"), "");
await S1.page.reload();
await openSettings(S1.page);
check("A reload keeps the grown-up signed in", await until(async () => /Signed in with Google/.test(await grownText(S1.page))), "");
check("Signed in with sync off, Move my stars stays and says to turn on Family sync", await moveBox(S1.page) && await moveHint(S1.page) && /Turn on Family sync/.test(await S1.page.locator("#move-sync").textContent()),
  JSON.stringify([await moveBox(S1.page), await moveHint(S1.page), await S1.page.locator("#move-sync").textContent()]));

// A second device: the same Google account gives the same loopy account.
const S2 = await device("S2");
await startAt(S2);
await S2.page.locator(".touch-agree input").check();
await tapGoogle(S2);
check("A second device signs in to the same account", await until(async () => /Signed in with Google/.test(await grownText(S2.page))) && env.DB.accounts.size === 1 && env.DB.sessions.size === 2, env.DB.accounts.size + " accounts");
// Resolve each device's saved token on the server side: both sessions belong to the one account id.
const sessionAccount = async page => env.DB.sessions.get(createHash("sha256").update("loopy-session:" + (await account(page)).s).digest("hex").slice(0, 32))?.a;
const [accOne, accTwo] = [await sessionAccount(S1.page), await sessionAccount(S2.page)];
check("Both devices' sessions point at the same account id", !!accOne && accOne === accTwo && env.DB.accounts.has(accOne), String(accOne) + " / " + String(accTwo));

// Sign out here leaves the other device signed in.
await S1.page.getByRole("button", { name: "Sign out" }).click();
check("Sign out clears this device", await until(async () => await S1.page.evaluate(() => localStorage.getItem("loopy.account") === null) && /Sign in with Google/.test(await grownText(S1.page))), "");
check("and the signed-in hint under Move my stars goes at once", await until(async () => !(await moveHint(S1.page))) && await moveBox(S1.page), "");
check("and the server drops only that session", await until(() => env.DB.sessions.size === 1), env.DB.sessions.size + " sessions");
await S2.page.reload();
await openSettings(S2.page);
check("The other device is still signed in", await until(async () => /Signed in with Google/.test(await grownText(S2.page))), "");
// Sign out and Delete share one wrapping row: side by side on a tablet, left-aligned, and never wider than the box.
const rowBox = page => page.evaluate(() => { const r = n => document.querySelector(n).getBoundingClientRect(), a = r(".acct-foot .kid-btn:not(.danger)"), d = r(".acct-foot .danger"), f = r(".acct-foot"), t = r(".set-touch");
  return { sameRow: Math.abs(a.top - d.top) < 2, gap: Math.round(d.left - a.right), left: Math.round(a.left - f.left), inside: a.right <= t.right + 1 && d.right <= t.right + 1, scroll: document.documentElement.scrollWidth <= innerWidth }; });
await S2.page.setViewportSize({ width: 820, height: 1180 });
const wide = await rowBox(S2.page);
check("At 820 px wide, EN, signed in: Sign out and Delete are side by side, close together, inside the box", wide.sameRow && wide.gap >= 0 && wide.gap <= 16 && wide.left === 0 && wide.inside && wide.scroll, JSON.stringify(wide));
await S2.page.setViewportSize({ width: 360, height: 640 });
const narrow = await rowBox(S2.page);
check("At 360 px wide, EN, signed in: both buttons are inside the box with no sideways scroll", narrow.inside && narrow.scroll && narrow.left === 0, JSON.stringify(narrow));
await S2.page.setViewportSize({ width: 1280, height: 720 });
// Back from the browser's cache (pageshow with persisted): an old "One moment…" must not stay, and the box is drawn again.
await S2.page.evaluate(() => { document.querySelector(".set-touch p[aria-live]").textContent = "One moment…"; window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); });
check("A page shown again from the cache clears an old One moment… and keeps the signed-in box", await until(async () => !/One moment/.test(await grownText(S2.page)) && /Signed in with Google/.test(await grownText(S2.page))), (await grownText(S2.page)).slice(0, 60));

// Another window: the return lands in a browser with its own storage; the first page finishes when it is shown again.
google.hold = true;
await startAt(S1);
await S1.page.locator(".touch-agree input").check();
const startReq = S1.page.waitForRequest(r => r.url().startsWith(`https://${HOST}/auth/google/start`));
await tapGoogle(S1);
const startUrl = (await startReq).url();
check("The start address carries a hash of the secret, never the secret", /[?&]c=[A-Za-z0-9_-]{43}(&|$)/.test(startUrl) && !startUrl.includes(JSON.parse((await S1.ctx.storageState()).origins.flatMap(o => o.localStorage).find(i => i.name === "loopy.signin").value).v), "");
check("The first window is on Google's page before it is let go", await until(() => S1.page.url().startsWith("https://accounts.google.com/")), S1.page.url().slice(0, 60));
google.hold = false;
// The window that gets the return is a browser with its own storage but the same Worker cookie: it plays Google's answer.
const googleUrl = S1.page.url();
check("The first window waits at Google's page", googleUrl.startsWith("https://accounts.google.com/"), googleUrl.slice(0, 60));
const O = await device("O");
await O.ctx.addCookies(await S1.ctx.cookies(`https://${HOST}/`));
await O.page.goto(googleUrl);
check("A window with its own storage says to go back to the other window and signs nobody in", await until(async () => /go back there/.test(await grownText(O.page))) && await O.page.evaluate(() => localStorage.getItem("loopy.account") === null), "");
await S1.page.goto(BASE);
check("The first window finishes when it is shown again", await until(async () => await S1.page.evaluate(() => localStorage.getItem("loopy.account") !== null && localStorage.getItem("loopy.signin") === null)), "");
await openSettings(S1.page);
check("and shows signed in", await until(async () => /Signed in with Google/.test(await grownText(S1.page))), "");

// A forged link with nothing waiting signs nobody in.
const FG = await device("FG");
await FG.page.goto(BASE + "#signin=done");
await openSettings(FG.page);
check("A forged #signin=done signs nobody in, and only says: if you signed in in another window, go back there", await until(async () => /If you signed in in another window, go back there\./.test(await grownText(FG.page))) && await FG.page.evaluate(() => localStorage.getItem("loopy.account") === null && location.hash === ""), "");

// The "taken" word (the email belongs to an account with another Google account) says so and signs nobody in.
const TK = await device("TK");
await TK.page.goto(BASE + "#signin=taken");
await openSettings(TK.page);
check("#signin=taken says the email already has an account with another Google account", await until(async () => /already has a loopy account with another Google account/.test(await grownText(TK.page))) && await TK.page.evaluate(() => localStorage.getItem("loopy.account") === null), "");

// Cancel, an unchecked email and a missing secret each say so and save nothing.
const accountsBefore = env.DB.accounts.size;
const E = await device("E");
async function fails(setup, rx, what) {
  setup();
  await E.page.goto(BASE);
  await E.page.evaluate(() => { localStorage.removeItem("loopy.account"); localStorage.removeItem("loopy.signin"); });
  await startAt(E);
  await E.page.locator(".touch-agree input").check();
  await tapGoogle(E);
  check(what, await until(async () => rx.test(await grownText(E.page))) && await E.page.evaluate(() => localStorage.getItem("loopy.account") === null && localStorage.getItem("loopy.signin") === null), "");
}
await fails(() => { google.cancel = true; }, /cancelled/, "Cancelling at Google says so");
google.cancel = false;
await fails(() => { google.verified = false; }, /could not confirm/, "An email Google has not checked says so");
google.verified = true;
await fails(() => { env.GOOGLE_CLIENT_SECRET = ""; }, /not ready yet/, "A missing secret says it is not ready, and the email box stays");
check("The email box is still there when Google is not ready", await E.page.locator(".touch-mail").isVisible(), "");
env.GOOGLE_CLIENT_SECRET = "test-secret";
check("None of those made an account", env.DB.accounts.size === accountsBefore, env.DB.accounts.size + " accounts");

// A start link opened with no Referer (as from a mail, or made by someone else) is refused: no cookie, no row, a short error.
{
  const X = await device("X");
  const statesBefore = env.DB.states.size;
  await X.page.goto(`https://${HOST}/auth/google/start?c=${"A".repeat(43)}&r=${encodeURIComponent(BASE)}&l=en`);
  check("A start link opened with no Referer ends on loopy with its own line about where you came from", await until(async () => X.page.url().startsWith(BASE)) && await until(async () => /could not tell this came from its own page/.test(await grownText(X.page)) && !/Something went wrong/.test(await grownText(X.page))), X.page.url());
  check("and made no row and no cookie", env.DB.states.size === statesBefore && (await X.ctx.cookies(`https://${HOST}/`)).length === 0, String(env.DB.states.size));
  await X.ctx.close();
}

// The link tick: while sync is on, the account can be linked to the family, and Turn off everywhere clears it.
const F = await device("F");
await F.page.goto(BASE);
await openSettings(F.page);
await F.page.locator(".set-sync").getByRole("button", { name: "Turn on" }).click();
check("Family sync turns on for the link test", await until(async () => /^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/.test((await F.page.locator(".sync-code").innerText()).trim())), "");
await F.page.locator(".touch-agree input").check();
await tapGoogle(F);
check("Signed in with sync on", await until(async () => /Signed in with Google/.test(await grownText(F.page))), "");
check("Signed in with sync on, Move my stars is hidden", await until(async () => !(await moveBox(F.page))), "");
await F.page.reload();
check("and stays hidden after a reload, before loopy-sync.js loads", !(await moveBox(F.page)), "");
await openSettings(F.page);
const fam = await F.page.evaluate(() => JSON.parse(localStorage.getItem("loopy.sync")).i), mine = () => [...env.DB.accounts.values()][0];
await F.page.locator(".touch-link:not(.touch-keep) input").check();
check("The link tick links the account to the family", await until(() => mine().f === fam), String(mine().f));
check("and this device remembers it", await until(async () => (await account(F.page)).f === fam), "");
check("and the link tick stays ticked from the server's answer", await F.page.locator(".touch-link:not(.touch-keep) input").isChecked(), "");
await openSettings(F.page);
const forgetF = F.page.getByRole("button", { name: "Turn off everywhere" });
await forgetF.click();
await forgetF.click();
check("Turn off everywhere clears the account's link on the server and here", await until(async () => mine().f === null && (await account(F.page)).f === ""), String(mine().f));
check("and the link tick is hidden while sync is off", await until(() => F.page.locator(".touch-link:not(.touch-keep)").isHidden()), "");
check("With sync off again, Move my stars comes back at once, with the signed-in hint", await until(async () => await moveBox(F.page) && await moveHint(F.page)), "");

// Keep the family code with the account (issue #378): off by default, a tick while signed in and sync is on, then a
// new device that signs in is asked once. The server key is a fake one made here.
const famK = async () => { await until(async () => /^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/.test((await F.page.locator(".sync-code").innerText()).trim())); return F.page.evaluate(() => JSON.parse(localStorage.getItem("loopy.sync"))); };
await F.page.locator(".set-sync").getByRole("button", { name: "Turn on" }).click();
const famNow = await famK();
check("Without the server key (KEEP_KEY) the keep tick is hidden, even with sync on", await F.page.locator(".touch-keep").isHidden() && env.DB.kept.size === 0, "");
env.KEEP_KEY = randomBytes(32).toString("base64");
await F.page.reload();
await openSettings(F.page);
check("With the key and sync on, the tick shows, unticked, with the plain warning", await until(async () => await F.page.locator(".touch-keep").isVisible()) && !(await F.page.locator(".touch-keep input").isChecked())
  && /loopy's server can then open your family copy/.test(await F.page.locator(".touch-keep").innerText()), "");
check("Nothing is kept until the box is ticked", env.DB.kept.size === 0, "");
await F.page.locator(".touch-keep input").check();
check("Ticking keeps the code on the server, sealed (the text holds no part of the code)", await until(() => env.DB.kept.size === 1) && ![...env.DB.kept.values()].some(r => r.f !== famNow.i || r.x.includes(famNow.c) || r.x.includes(famNow.c.slice(0, 4))), String(env.DB.kept.size));
check("and this device remembers which family", await until(async () => (await account(F.page)).k === famNow.i), "");
// Signed in and the code is kept: Family sync folds the code away (one line says a new device only signs in), and the
// older "link my email" tick is not offered next to the keep tick.
check("Kept with the account: Family sync says a new device only signs in, and the code is in a closed fold", await until(async () => /sign in and tap Join/.test(await F.page.locator(".set-sync").innerText())
  && await F.page.locator(".set-sync details.sync-more:not([open])").count() === 1 && !(await F.page.locator(".set-sync .sync-code").isVisible())), "");
await F.page.locator(".set-sync details.sync-more summary").click();
check("Show the family code opens the fold to the code and its QR code", await until(async () => (await F.page.locator(".set-sync .sync-code").innerText()).trim() === famNow.c && await F.page.locator(".set-sync .sync-qr").isVisible()), "");
check("The 'link my email' tick is not offered while keeping is on and nothing is linked", await F.page.locator(".touch-link:not(.touch-keep)").isHidden(), "");
await F.page.goto(BASE + "math/plus-minus/");
await until(() => F.page.evaluate(() => !!(window.Loopy && Loopy.sync)));
const famRowE = () => env.DB.rows.get(famNow.i).e, wasE = famRowE();
await earn(F.page, 3);
await F.page.evaluate(() => {
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
});
await until(() => famRowE() !== wasE);
skew += 11000;
await F.page.goto(BASE);
const starsF = await stars(F.page);
check("The first device has stars to share", starsF > 0, String(starsF));

// A new device (sync off) signs in and is asked. Not now sends nothing for the code.
const K = await device("K");
const kAsks = [];
K.page.on("request", r => { if (r.url().includes("/auth/code")) kAsks.push(r.url()); });
await startAt(K);
await K.page.locator(".touch-agree input").check();
await tapGoogle(K);
const askBox = (d, title) => d.page.locator("dialog[open] h2", { hasText: title });
check("A new device that signs in with sync off is asked to join", await until(async () => (await askBox(K, "Join your family's sync?").count()) === 1), "");
await K.page.locator("dialog[open]").getByRole("button", { name: "Not now" }).click();
check("Not now joins nothing and asks the server for no code", await K.page.evaluate(() => localStorage.getItem("loopy.sync")) === null && kAsks.length === 0, kAsks.length + " requests");
await K.page.getByRole("button", { name: "Sign out" }).click();
check("Sign out ends this device's sign-in but KEEPS the code on the server", await until(async () => await K.page.evaluate(() => localStorage.getItem("loopy.account") === null)) && env.DB.kept.size === 1, "");
await K.page.locator(".touch-agree input").check();
await tapGoogle(K);
check("Signing in again asks again", await until(async () => (await askBox(K, "Join your family's sync?").count()) === 1), "");
await K.page.locator("dialog[open]").getByRole("button", { name: "Join", exact: true }).click();
check("Join gives this device the first device's stars and the same family", await until(async () => (await stars(K.page)) === starsF && (await K.page.evaluate(() => JSON.parse(localStorage.getItem("loopy.sync")).i)) === famNow.i), String(await stars(K.page).catch(() => "?")));
check("The code was asked for once, only after Join", kAsks.length === 1, kAsks.length + " requests");

// A device that is already in another family is never asked and never switched.
const P = await device("P");
await P.page.goto(BASE);
await openSettings(P.page);
await P.page.locator(".set-sync").getByRole("button", { name: "Turn on" }).click();
await until(async () => await P.page.locator(".sync-code").count() === 1);
const ownP = await P.page.evaluate(() => JSON.parse(localStorage.getItem("loopy.sync")).i);
await P.page.locator(".touch-agree input").check();
await tapGoogle(P);
check("A device in another family: no question, the tick is there but unticked, and a plain line says the kept code is not used here", await until(async () => /another family's sync/.test(await grownText(P.page))) && await P.page.locator("dialog[open]").count() === 0
  && await P.page.locator(".touch-keep input").isVisible() && !(await P.page.locator(".touch-keep input").isChecked()), "");
check("and it stays in its own family", await P.page.evaluate(() => JSON.parse(localStorage.getItem("loopy.sync")).i) === ownP && ownP !== famNow.i, "");

// Family check: the Sync now line names the family by the first 4 letters of its code, and a device that signed in a moment
// ago in another family can join the account's family in one tap. Two taps: the question, then Join.
{
  const tagP = await P.page.evaluate(() => JSON.parse(localStorage.getItem("loopy.sync")).c.slice(0, 4));
  check("The status line names the family by the first 4 letters of its code", await until(async () => (await P.page.locator(".set-sync").innerText()).includes("Family " + tagP + ".")), tagP);
  check("A device in another family, signed in a moment ago, offers 'Join my account's family'", await P.page.getByRole("button", { name: "Join my account's family" }).isVisible(), "");
  // an old sign-in (this device's own clock, 10 minutes) gets the sign-in-again line instead of the button
  const oldN = await P.page.evaluate(() => { const a = JSON.parse(localStorage.getItem("loopy.account")), n = a.n; a.n = n - 11 * 60000; localStorage.setItem("loopy.account", JSON.stringify(a)); return n; });
  await P.page.reload();
  await openSettings(P.page);
  check("After 10 minutes there is no button, only the sign-in-again line", await until(async () => /Sign out and sign in again here to join/.test(await grownText(P.page))) && await P.page.getByRole("button", { name: "Join my account's family" }).isHidden(), "");
  await P.page.evaluate(n => { const a = JSON.parse(localStorage.getItem("loopy.account")); a.n = n; localStorage.setItem("loopy.account", JSON.stringify(a)); }, oldN);
  await P.page.reload();
  await openSettings(P.page);
  await until(async () => await P.page.getByRole("button", { name: "Join my account's family" }).isVisible());
  await P.page.getByRole("button", { name: "Join my account's family" }).click();
  check("The question names this device's family and Not now changes nothing", await askBox(P, "Join your account's family?").count() === 1 && (await P.page.locator("dialog[open]").innerText()).includes(tagP), "");
  await P.page.locator("dialog[open]").getByRole("button", { name: "Not now" }).click();
  check("(Not now) the device stays in its own family", await P.page.evaluate(() => JSON.parse(localStorage.getItem("loopy.sync")).i) === ownP, "");
  await P.page.getByRole("button", { name: "Join my account's family" }).click();
  await P.page.locator("dialog[open]").getByRole("button", { name: "Join", exact: true }).click();
  check("Join moves this device to the account's family", await until(async () => (await P.page.evaluate(() => JSON.parse(localStorage.getItem("loopy.sync")).i)) === famNow.i), "");
}

// A kept code that does not make the family it names is refused: nothing is joined, and Join goes. A session
// older than 10 minutes gets the "sign in again" line first.
{
  const ses = (await account(F.page)).s, hashOf = t => createHash("sha256").update("loopy-session:" + t).digest("hex").slice(0, 32);
  const bad = await worker.fetch(new Request(`https://${HOST}/auth/keep`, { method: "POST", headers: { Origin: ORIGIN, "Content-Type": "text/plain" },
    body: JSON.stringify({ s: ses, f: famNow.i, w: famNow.w, c: "2345-6789-ABCD-EFGH" }) }), env);
  check("(setup) the server keeps a code that is not that family's", bad.status === 200 && env.DB.kept.size === 1, String(bad.status));
  const K2 = await device("K2");
  await startAt(K2);
  await K2.page.locator(".touch-agree input").check();
  await tapGoogle(K2);
  await until(async () => (await askBox(K2, "Join your family's sync?").count()) === 1);
  check("The question names the family by the start of its id", /starts with/.test(await K2.page.locator("dialog[open]").innerText()) && (await K2.page.locator("dialog[open]").innerText()).includes(famNow.i.slice(0, 4)), "");
  const h2 = hashOf((await account(K2.page)).s), e2 = env.DB.sessions.get(h2).e;
  env.DB.sessions.get(h2).e = e2 - 11 * 60000;
  await K2.page.locator("dialog[open]").getByRole("button", { name: "Join", exact: true }).click();
  check("After 10 minutes the question says to sign in again, and Join goes (a final answer)", await until(async () => /Sign out and sign in again here to join/.test(await K2.page.locator("dialog[open]").innerText())) && await K2.page.locator("dialog[open]").getByRole("button", { name: "Join", exact: true }).isHidden(), "");
  await K2.page.locator("dialog[open]").getByRole("button", { name: "Not now" }).click();
  // sign out and in again here: a fresh session, so Join asks the server for the code, which does not make the family
  env.DB.sessions.get(h2).e = e2;
  await K2.page.getByRole("button", { name: "Sign out" }).click();
  await K2.page.locator(".touch-agree input").check();
  await tapGoogle(K2);
  await until(async () => (await askBox(K2, "Join your family's sync?").count()) === 1);
  await K2.page.locator("dialog[open]").getByRole("button", { name: "Join", exact: true }).click();
  check("A kept code that does not make the family is refused: it says so, nothing is joined, Join goes and the useless row is dropped", await until(async () => /gone or does not fit/.test(await K2.page.locator("dialog[open]").innerText()))
    && await K2.page.locator("dialog[open]").getByRole("button", { name: "Join", exact: true }).isHidden() && await K2.page.evaluate(() => localStorage.getItem("loopy.sync")) === null && await until(() => env.DB.kept.size === 0), String(env.DB.kept.size));
  await K2.ctx.close();
  // put a good code back, kept from the first device, so another device can remove it
  await F.page.goto(BASE);
  await openSettings(F.page);
  await F.page.locator(".touch-keep input").check();
  await until(() => env.DB.kept.size === 1);
  // The grown-up can always remove it: with sync off the ticked box is there and unticking deletes it.
  await K.page.reload();
  await K.page.evaluate(() => localStorage.removeItem("loopy.sync"));
  await K.page.reload();
  await openSettings(K.page);
  check("(setup) sync is really off on that device", await K.page.evaluate(() => localStorage.getItem("loopy.sync")) === null && await K.page.locator(".set-sync").getByRole("button", { name: "Turn on" }).isVisible(), "");
  check("With sync off and a code kept, the tick is there, ticked, so it can be removed", await until(async () => await K.page.locator(".touch-keep input").isVisible() && await K.page.locator(".touch-keep input").isChecked()), "");
  await K.page.locator(".touch-keep input").uncheck();
  check("Unticking with sync off deletes the kept code on the server", await until(() => env.DB.kept.size === 0), String(env.DB.kept.size));
  // put a good one back for the German step below
  await F.page.goto(BASE);
  await openSettings(F.page);
  await F.page.locator(".touch-keep input").check();
  check("(setup) the good code is kept again", await until(() => env.DB.kept.size === 1), "");
}

// The "ok" path: a join that brings no stars redraws the Family sync part by itself (no reload).
{
  const keep0 = { sub: google.sub, email: google.email };
  google.sub = "g-ok"; google.email = "ok.path@example.com";
  const X = await device("X");
  await X.page.goto(BASE); await openSettings(X.page);
  await X.page.locator(".set-sync").getByRole("button", { name: "Turn on" }).click();
  await until(async () => await X.page.locator(".sync-code").count() === 1);
  await X.page.locator(".touch-agree input").check(); await tapGoogle(X);
  await until(async () => await X.page.locator(".touch-keep input").isVisible());
  await X.page.locator(".touch-keep input").check();
  await until(() => env.DB.kept.size === 2);
  const famX = await X.page.evaluate(() => JSON.parse(localStorage.getItem("loopy.sync")).i);
  const Y = await device("Y");
  await startAt(Y); await Y.page.locator(".touch-agree input").check(); await tapGoogle(Y);
  await until(async () => (await askBox(Y, "Join your family's sync?").count()) === 1);
  await Y.page.evaluate(() => { window.__marker = 1; });
  await Y.page.locator("dialog[open]").getByRole("button", { name: "Join", exact: true }).click();
  check("Join with nothing new to bring ('ok') shows the family code in Family sync without a reload", await until(async () => /^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/.test((await Y.page.locator(".set-sync .sync-code").textContent().catch(() => "")).trim()))
    && await Y.page.evaluate(() => window.__marker === 1) && await Y.page.evaluate(() => JSON.parse(localStorage.getItem("loopy.sync")).i) === famX, "");
  // clean up the second account so the later steps see one account
  const id2 = [...env.DB.accounts].find(([, a]) => a.m === "ok.path@example.com")[0];
  for (const m of [env.DB.sessions, env.DB.identities]) for (const [k, v] of [...m]) if (v.a === id2) m.delete(k);
  env.DB.kept.delete(id2); env.DB.accounts.delete(id2);
  google.sub = keep0.sub; google.email = keep0.email;
  await X.ctx.close(); await Y.ctx.close();
}

// German: the question and the line are German.
const Gd = await device("Gd");
await Gd.ctx.addInitScript(() => localStorage.setItem("loopy.lang", "de"));
await startAt(Gd);
await Gd.page.locator(".touch-agree input").check();
await tapGoogle(Gd);
check("In German the question is German", await until(async () => (await askBox(Gd, "Dem Familien-Sync beitreten?").count()) === 1)
  && !/Join|Not now|sync\?/.test(await Gd.page.locator("dialog[open]").innerText()) && /Nicht jetzt/.test(await Gd.page.locator("dialog[open]").innerText()), "");
await Gd.page.locator("dialog[open]").getByRole("button", { name: "Nicht jetzt" }).click();
await Gd.page.locator(".set-sync").getByRole("button", { name: "Einschalten" }).click();
check("In German the 'another family' line is German", await until(async () => /Sync einer anderen Familie/.test(await grownText(Gd.page))) && !/another family|Keep our/.test(await grownText(Gd.page)), (await grownText(Gd.page)).slice(0, 80));

// Untick deletes it from the server at once.
await openSettings(F.page);
await F.page.locator(".touch-keep input").uncheck();
check("Unticking deletes the kept code on the server and on this device", await until(async () => env.DB.kept.size === 0 && (await account(F.page)).k === ""), String(env.DB.kept.size));
await Gd.page.reload();
await openSettings(Gd.page);
check("In German the tick and its warning are German", await until(async () => await Gd.page.locator(".touch-keep").isVisible()) && /Unseren Familien-Code bei meinem Konto speichern/.test(await Gd.page.locator(".touch-keep").innerText())
  && /Aber der Server von loopy kann dann eure Familien-Kopie öffnen/.test(await Gd.page.locator(".touch-keep").innerText()) && !/Keep our|Untick/.test(await Gd.page.locator(".touch-keep").innerText()), "");
delete env.KEEP_KEY;

// Delete when the server no longer knows this sign-in (401): the device is signed out, it does not say "deleted", and the typed email stays.
{
  const tok = (await account(S1.page)).s;
  env.DB.sessions.delete(createHash("sha256").update("loopy-session:" + tok).digest("hex").slice(0, 32));
  await S1.page.evaluate(() => localStorage.setItem("loopy.touch", JSON.stringify({ m: "grown.up@example.com", k: "K".repeat(43), t: 1, f: "" })));
  await openSettings(S1.page);
  await S1.page.getByRole("button", { name: "Delete my account" }).click();
  await S1.page.getByRole("button", { name: "Delete my account" }).click();
  check("Delete with a session the server forgot says signed out, not deleted", await until(async () => /You were already signed out, so nothing was deleted\. Sign in again, then tap Delete my account\./.test(await grownText(S1.page)) && !/account is deleted/.test(await grownText(S1.page))), (await grownText(S1.page)).slice(0, 80));
  check("and keeps the typed email on this device, while the account is untouched on the server", await S1.page.evaluate(() => localStorage.getItem("loopy.touch") !== null && localStorage.getItem("loopy.account") === null) && env.DB.accounts.size === 1, "");
}

// Delete my account (tap twice) removes it; the other device is signed out the next time it opens Settings.
await F.page.getByRole("button", { name: "Delete my account" }).click();
check("Delete asks to be tapped again", await until(async () => /Tap again to delete/.test(await grownText(F.page))) && env.DB.accounts.size === 1, "");
await F.page.getByRole("button", { name: "Delete my account" }).click();
check("Delete removes the account, its sessions and identities on the server", await until(() => env.DB.accounts.size === 0 && env.DB.identities.size === 0), env.DB.accounts.size + " accounts");
check("and signs this device out", await until(async () => await F.page.evaluate(() => localStorage.getItem("loopy.account") === null) && /deleted/.test(await grownText(F.page))), "");
await S2.page.reload();
await openSettings(S2.page);
check("The other device is signed out when it opens Settings", await until(async () => /You were signed out/.test(await grownText(S2.page)) && await S2.page.evaluate(() => localStorage.getItem("loopy.account") === null)), "");

// German: the whole box is German.
const G = await device("G");
await G.ctx.addInitScript(() => localStorage.setItem("loopy.lang", "de"));
await startAt(G);
const deText = await grownText(G.page);
check("In German the signed-out box is German", /Mit Google anmelden/.test(deText) && /Googles eigene Seite/.test(deText) && /stimme der Datenschutzerklärung zu\./.test(deText) && /oder E-Mail ohne Anmeldung/.test(deText) && !/Sign in|Optional|privacy note/.test(deText), deText.slice(0, 60));
await G.page.locator(".touch-agree input").check();
const gStart = G.page.waitForRequest(r => r.url().startsWith(`https://${HOST}/auth/google/start`));
await tapGoogle(G);
check("In German the start address asks for German", /[?&]l=de(&|$)/.test((await gStart).url()), "");
check("In German the signed-in box is German", await until(async () => /Mit Google angemeldet/.test(await grownText(G.page))) && /seit /.test(await grownText(G.page)) && /Mein Konto löschen/.test(await grownText(G.page)) && !/Signed|since|Sign out/.test(await grownText(G.page)), (await grownText(G.page)).slice(0, 80));
await G.page.setViewportSize({ width: 360, height: 640 });
const deNarrow = await rowBox(G.page);
check("At 360 px wide, DE, signed in: both buttons are inside the box with no sideways scroll", deNarrow.inside && deNarrow.scroll && deNarrow.left === 0, JSON.stringify(deNarrow));
await G.page.getByRole("button", { name: "Abmelden" }).click();

// 11. A page left open with Settings open still catches up. A Google sign-in opens Settings by itself, and the grown-up
// walks away from it: it must not hold the page back for ever. Tapped less than 5 minutes ago, or a field with text
// in it, still count as use. Signing in on a device that syncs reads the family copy at once.
const X = await device("X"), Y = await device("Y");
{
  skew += 11000;
  await X.ctx.clock.install();
  await X.page.goto(BASE + "math/plus-minus/");
  await earn(X.page, 3);
  await X.page.goto(BASE);
  await openSettings(X.page);
  await X.page.locator(".set-sync").getByRole("button", { name: "Turn on" }).click();
  const xOn = await until(async () => /^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/.test((await X.page.locator(".sync-code").innerText()).trim()));
  const xCode = xOn ? (await X.page.locator(".sync-code").innerText()).trim() : "";
  skew += 11000;
  await Y.page.goto(BASE);
  await openSettings(Y.page);
  await Y.page.locator(".set-sync").getByRole("button", { name: "Join with a code" }).click();
  await Y.page.getByLabel("Family code from your other device").fill(xCode);
  await Y.page.getByRole("button", { name: "Join", exact: true }).click();
  check("(setup) a second device joins the family", await until(async () => await stars(Y.page) === 3), String(await stars(Y.page).catch(() => "?")));
  const famId = await X.page.evaluate(() => JSON.parse(localStorage.getItem("loopy.sync")).i);
  const ySends = async n => {
    skew += 11000;
    await Y.page.goto(BASE + "math/plus-minus/");
    await until(() => Y.page.evaluate(() => !!(window.Loopy && Loopy.sync)));
    const was = env.DB.rows.get(famId).e;
    await earn(Y.page, n);
    skew += 11000;
    await Y.page.goto(BASE);
    return until(() => env.DB.rows.get(famId).e !== was);
  };
  let xLoads = 0;
  X.page.on("load", () => xLoads++);
  check("Y earns 2 more stars and sends them", await ySends(2), "");
  skew += 11000;
  let xWas = xLoads;
  await X.page.clock.fastForward("04:00");
  await wait(1000);
  check("Settings open and tapped 4 minutes ago: the page stays as it is", xLoads === xWas && await stars(X.page) === 3 && await X.page.locator("#settings-panel").isVisible(), String(await stars(X.page)));
  await X.page.clock.fastForward("01:30");
  check("Settings open and nothing touched for 5 minutes: it catches up", await until(async () => xLoads > xWas && await stars(X.page) === 5), String(await stars(X.page).catch(() => "?")));

  // A field with text in it that has focus is use, however long ago the last tap was.
  await openSettings(X.page);
  await X.page.locator(".touch-mail").fill("half@typed");
  await X.page.locator(".touch-mail").focus();
  check("Y earns 1 more star and sends it", await ySends(1), "");
  skew += 11000;
  xWas = xLoads;
  const reads = X.seen.famGets;
  await X.page.clock.fastForward("06:00");
  await wait(1000);
  check("A half-typed email in Settings is never wiped by a reload: the check makes no read at all", xLoads === xWas && X.seen.famGets === reads && await X.page.locator(".touch-mail").inputValue() === "half@typed" && await stars(X.page) === 5, X.seen.famGets - reads + " reads");
  await X.page.locator(".touch-mail").fill("");
  await X.page.clock.fastForward("15:30");
  check("With the field empty again, the next check catches up", await until(async () => xLoads > xWas && await stars(X.page) === 6), String(await stars(X.page).catch(() => "?")));

  // Signing in on a device that syncs: the family's new stars show at once, without waiting for the 5 minutes. The
  // answer to the sign-in is held while Y sends, so only the sign-in itself can bring them.
  await X.page.goto(BASE);
  await openSettings(X.page);
  await until(async () => await X.page.evaluate(() => !!(window.Loopy && Loopy.sync)) && await stars(X.page) === 6);
  await X.page.locator(".touch-agree input").check();
  let release;
  gate.session = new Promise(r => { release = r; });
  gate.waiting = false;
  const reads2 = X.seen.famGets;
  await tapGoogle(X);
  check("(setup) the return page has made its own read and the sign-in's answer is held", await until(() => gate.waiting && X.seen.famGets > reads2), X.seen.famGets - reads2 + " reads");
  check("Y earns 2 more stars and sends them", await ySends(2), "");
  check("(setup) X has not got them yet", await stars(X.page) === 6, String(await stars(X.page)));
  gate.session = null;
  release();
  check("Signing in on a device that syncs brings the family's new stars at once", await until(async () => await stars(X.page) === 8, 20000), String(await stars(X.page).catch(() => "?")));
  await openSettings(X.page);
  check("and the grown-up is signed in", await until(async () => /Signed in with Google/.test(await grownText(X.page))), "");
}
// 12. Stars earned on two devices at the same time add up: each device counts its own stars, so the family copy
// never keeps just the bigger total. A copy read twice adds nothing, and an old copy (no counts per device) only lifts the total.
const M = await device("M"), N = await device("N");
{
  skew += 11000;
  await M.page.goto(BASE + "math/plus-minus/");
  await earn(M.page, 2);
  await M.page.goto(BASE);
  await openSettings(M.page);
  await M.page.locator(".set-sync").getByRole("button", { name: "Turn on" }).click();
  const mOn = await until(async () => /^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/.test((await M.page.locator(".sync-code").innerText()).trim()));
  const mCode = mOn ? (await M.page.locator(".sync-code").innerText()).trim() : "";
  skew += 11000;
  await N.page.goto(BASE + "#family=" + mCode.replace(/-/g, ""));
  await N.page.getByRole("dialog").getByRole("button", { name: "Join" }).click();
  check("(setup) a third family: both devices start with 2 stars", await until(async () => await stars(N.page) === 2), String(await stars(N.page).catch(() => "?")));
  const famId = await M.page.evaluate(() => JSON.parse(localStorage.getItem("loopy.sync")).i);
  const leaveGame = p => p.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  // Both open a game before either saves, so neither has the other's stars when it earns its own.
  skew += 11000;
  await M.page.goto(BASE + "math/plus-minus/");
  await N.page.goto(BASE + "math/plus-minus/");
  await until(async () => await M.page.evaluate(() => !!(window.Loopy && Loopy.sync)) && await N.page.evaluate(() => !!(window.Loopy && Loopy.sync)));
  await earn(M.page, 4);
  await earn(N.page, 3);
  let was = env.DB.rows.get(famId).e;
  await leaveGame(M.page);
  check("(setup) M saves its 4 new stars first", await until(() => env.DB.rows.get(famId).e !== was), "");
  skew += 11000;
  was = env.DB.rows.get(famId).e;
  await leaveGame(N.page);
  check("(setup) N, saving second, reads M's copy and saves the two together", await until(() => env.DB.rows.get(famId).e !== was), "");
  skew += 11000;
  await N.page.goto(BASE);
  check("Stars earned on two devices at once add up on the second: 2 + 4 + 3", await until(async () => await stars(N.page) === 9), String(await stars(N.page).catch(() => "?")));
  await M.page.goto(BASE);
  check("and on the first", await until(async () => await stars(M.page) === 9), String(await stars(M.page).catch(() => "?")));
  const twice = await M.page.evaluate(async () => {
    const code = await Loopy.backup.exportCode();
    await Loopy.backup.importCode(code, { quiet: true });
    await Loopy.backup.importCode(code, { quiet: true });
    return JSON.parse(Loopy.store.get("loopy.rewards")).stars;
  });
  check("The same copy read twice adds nothing", twice === 9, String(twice));
  const old = await M.page.evaluate(() => {
    const R = Loopy.rewards, mine = R.join(null, { stars: 0, b: 2, c: { aaaaaaaaaa: 4, bbbbbbbbbb: 3 } });
    // An old copy that already holds those stars and 1 more from a device not updated yet; one that has fewer.
    // 64 devices with a star each (the most kept), joined with a copy from a 65th device: no star is lost.
    const many = { stars: 64, b: 0, c: {} };
    for (let i = 0; i < 64; i++) many.c["dev" + String(i).padStart(4, "0")] = 1;
    return [R.join(mine, { stars: 10 }).stars, R.join(mine, { stars: 5 }).stars, R.join({ stars: 7 }, null).stars, R.join(many, { stars: 1, b: 0, c: { zzzzzzzzzz: 1 } }).stars];
  });
  check("An old copy without counts per device only lifts the total, old saved stars are kept, and a 65th device loses no star", old.join() === "10,9,7,65", old.join());
}

// 13. A child with no name on one device and the same child named on the other: one child on each, the same stars. A split
// phone (a child with no name and a named child) offers "Join them", and the stars of both add up.
const U = await device("U"), V = await device("V"), T = await device("T");
{
  const view = page => page.evaluate(() => Loopy.kids.list().map(k => (Loopy.kids.current().id === k.id ? "*" : "") + (k.name || "-") + "=" + (JSON.parse(localStorage.getItem(Loopy.kids.key(k.id, "loopy.rewards")) || "{}").stars || 0)).join(" "));
  const home = async p => { await p.goto(BASE); await until(() => p.evaluate(() => !!(window.Loopy && Loopy.sync))); await wait(1500); };
  const game = async p => { await p.goto(BASE + "math/plus-minus/"); await until(() => p.evaluate(() => !!(window.Loopy && Loopy.sync))); };
  const leave = p => p.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  skew += 11000;
  await V.page.goto(BASE + "math/plus-minus/"); await earn(V.page, 2);
  await V.page.evaluate(() => Loopy.kids.edit(Loopy.kids.current().id, "Dio", "🐰"));
  await U.page.goto(BASE + "math/plus-minus/"); await earn(U.page, 5);
  await U.page.goto(BASE); await openSettings(U.page);
  await U.page.locator(".set-sync").getByRole("button", { name: "Turn on" }).click();
  await until(async () => /^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/.test((await U.page.locator(".sync-code").innerText()).trim()));
  const uCode = (await U.page.locator(".sync-code").innerText()).trim();
  skew += 11000;
  await V.page.goto(BASE + "#family=" + uCode.replace(/-/g, ""));
  await V.page.getByRole("dialog").getByRole("button", { name: "Join" }).click();
  await until(async () => (await view(V.page)) === "*Dio=7");
  skew += 11000;
  await game(V.page); await earn(V.page, 3); await leave(V.page); await wait(2000);
  skew += 11000;
  await home(U.page);
  check("A child with no name takes the name of the same child on the other device: one child, no second one", await view(U.page) === "*Dio=10", await view(U.page));
  skew += 11000;   // the server takes one save per 10 seconds
  await game(U.page); await earn(U.page, 4); await leave(U.page); await wait(2000);
  skew += 11000;
  await home(V.page);
  check("and its new stars come across the other way", await view(V.page) === "*Dio=14", await view(V.page));
  // Sync now says so when nothing is new.
  await openSettings(V.page);
  await V.page.locator(".set-sync").getByRole("button", { name: "Sync now" }).click();
  check("Sync now says when nothing is new", await until(async () => /Nothing new from your other devices/.test(await syncText(V.page))), await syncText(V.page));

  // A phone split in two before this fix: no name + Dio (stars from another device).
  await T.page.goto(BASE + "math/plus-minus/"); await earn(T.page, 5);
  await V.page.evaluate(() => Loopy.load("backup"));
  const code = await V.page.evaluate(() => Loopy.backup.exportCode());
  await T.page.goto(BASE); await T.page.evaluate(() => Loopy.load("backup"));
  await T.page.evaluate(c => Loopy.backup.importCode(c), code);
  await T.page.goto(BASE);
  const split = await view(T.page);
  check("(setup) a phone with a child with no name and a named child", /-=5/.test(split) && /Dio=14/.test(split), split);
  check("Without Family sync, nobody is asked", await T.page.locator("dialog[open]").count() === 0 && await T.page.getByRole("button", { name: /^Join them/ }).count() === 0, "");
  await openSettings(T.page);
  await T.page.locator(".set-sync").getByRole("button", { name: "Turn on" }).click();
  await until(() => T.page.evaluate(() => localStorage.getItem("loopy.sync") !== null));
  await T.page.evaluate(() => sessionStorage.removeItem("loopy.pairAsk"));
  await T.page.goto(BASE);
  await wait(2500);
  check("A child with a name and one without are not asked about in a box, the offer is quiet, in Settings", await T.page.locator("dialog[open]").count() === 0, "");
  await openSettings(T.page);
  const joinBtn = T.page.getByRole("button", { name: "Join them as Dio" });
  check("Settings, Kids offers Join them as Dio", await until(async () => await joinBtn.count() === 1), "");
  await joinBtn.click();
  check("The first tap only asks", /Tap again to join/.test(await T.page.locator("#kid-join").innerText()), "");
  await joinBtn.click();
  check("Join them leaves one child with both sets of stars added up", await until(async () => (await view(T.page)) === "*Dio=19"), await view(T.page).catch(() => "?"));
  await T.page.goto(BASE); await openSettings(T.page);
  check("Settings, Kids says what was joined and offers Undo join", await until(async () => /Joined .* and .*\./.test(await T.page.locator("#kid-join").innerText().catch(() => ""))), "");
  await T.page.getByRole("button", { name: "Undo join" }).click();
  await until(async () => /-=5/.test(await view(T.page).catch(() => "")));
  const back = await view(T.page);
  check("Undo join brings the second child back with their own stars", /-=5/.test(back) && /Dio=14/.test(back) && !/Dio=19/.test(back), back);
  await T.page.goto(BASE); await wait(2000);
  check("and it is not joined again by itself", await T.page.locator("dialog[open]").count() === 0 && /-=5/.test(await view(T.page)), await view(T.page));

  // "No, two kids": the question is not asked again.
  const T2 = await device("T2");
  await T2.page.goto(BASE + "math/plus-minus/"); await earn(T2.page, 4);
  await T2.page.evaluate(c => { Loopy.kids.edit(Loopy.kids.current().id, "Dyo", "🐰"); return Loopy.load("backup").then(() => Loopy.backup.importCode(c)); }, code);
  await T2.page.goto(BASE); await openSettings(T2.page);
  await T2.page.locator(".set-sync").getByRole("button", { name: "Turn on" }).click();
  await until(() => T2.page.evaluate(() => localStorage.getItem("loopy.sync") !== null));
  await T2.page.evaluate(() => sessionStorage.removeItem("loopy.pairAsk"));
  await T2.page.goto(BASE);
  const ask2 = T2.page.getByRole("dialog");
  check("(setup) a second split phone is asked too", await until(async () => /Same child\?/.test(await ask2.innerText().catch(() => ""))), await view(T2.page));
  await ask2.getByRole("button", { name: "No, two kids" }).click();
  await T2.page.evaluate(() => sessionStorage.removeItem("loopy.pairAsk"));
  await T2.page.goto(BASE); await wait(2500);
  check("After No, two kids it never asks again, and Settings offers nothing", await T2.page.locator("dialog[open]").count() === 0 && await T2.page.locator("#kid-join").count() === 0, "");
}

// 13b. Players are matched by id and version, not only by name (the plan "smart merge", 10 Dec 2026).
{
  const view = page => page.evaluate(() => Loopy.kids.list().map(k => (Loopy.kids.current().id === k.id ? "*" : "") + (k.name || "-") + "=" + (JSON.parse(localStorage.getItem(Loopy.kids.key(k.id, "loopy.rewards")) || "{}").stars || 0)).join(" | "));
  const turnOn = async p => { await p.goto(BASE); await openSettings(p); await p.locator(".set-sync").getByRole("button", { name: "Turn on" }).click(); await until(async () => /^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/.test((await p.locator(".sync-code").innerText()).trim())); return (await p.locator(".sync-code").innerText()).trim(); };
  const joinWith = async (p, c) => { await p.goto(BASE + "#family=" + c.replace(/-/g, "")); await p.getByRole("dialog").getByRole("button", { name: "Join" }).click(); await wait(2500); };
  const home = async p => { await p.goto(BASE); await until(() => p.evaluate(() => !!(window.Loopy && Loopy.sync))); await wait(2500); };
  const leave = p => p.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  // Two players with no name: they stay two players on the new phone, with their own stars.
  const C1 = await device("C1"), C2 = await device("C2");
  skew += 11000;
  await C1.page.goto(BASE + "math/plus-minus/"); await earn(C1.page, 5);
  await C1.page.evaluate(() => { const id = Loopy.kids.create("", "🦊"); localStorage.setItem(Loopy.kids.key(id, "loopy.rewards"), JSON.stringify({ stars: 2, best: {}, played: [], brave: false, b: 2, c: {} })); });
  const cc = await turnOn(C1.page);
  skew += 11000;
  await joinWith(C2.page, cc);
  await home(C2.page);
  check("Two players with no name stay two players on a new phone, with their own stars", await view(C2.page) === "*-=5 | -=2", await view(C2.page));
  skew += 11000;
  await home(C1.page);
  check("and nothing is added to the first player on the first phone", await view(C1.page) === "*-=5 | -=2", await view(C1.page));
  // Dio on one phone, Diyo on the other (same picture, same age): asked once, then one player on both.
  const D1 = await device("D1"), D2 = await device("D2");
  skew += 11000;
  await D1.page.goto(BASE + "math/plus-minus/"); await earn(D1.page, 5);
  await D1.page.evaluate(() => Loopy.kids.edit(Loopy.kids.current().id, "Dio", "🐰"));
  await D2.page.goto(BASE + "math/plus-minus/"); await earn(D2.page, 3);
  await D2.page.evaluate(() => Loopy.kids.edit(Loopy.kids.current().id, "Diyo", "🐰"));
  const dc = await turnOn(D1.page);
  skew += 11000;
  await joinWith(D2.page, dc);
  await D2.page.evaluate(() => sessionStorage.removeItem("loopy.pairAsk"));   // the question may have come on the page that joined
  await D2.page.goto(BASE);
  const ask3 = D2.page.getByRole("dialog");
  check("Dio and Diyo (same picture and age) are asked about once", await until(async () => /Same child\?/.test(await ask3.innerText().catch(() => ""))), await view(D2.page));
  await ask3.getByRole("button", { name: "Join them" }).click();
  check("Joined: one player with both sets of stars", await until(async () => (await view(D2.page)) === "*Diyo=8"), await view(D2.page).catch(() => "?"));
  skew += 11000; await wait(3000);
  await leave(D2.page); await wait(2000);
  skew += 11000;
  await home(D1.page);
  check("The other phone has the same one player, with all the stars, and the name the grown-up joined them as", (await view(D1.page)) === "*Diyo=8", await view(D1.page));
  // A rename: the higher version count has the new name.
  skew += 11000;
  await D1.page.evaluate(() => Loopy.kids.edit(Loopy.kids.current().id, "Dioni", "🐰"));
  await D1.page.goto(BASE + "math/plus-minus/"); await until(() => D1.page.evaluate(() => !!(window.Loopy && Loopy.sync))); await earn(D1.page, 1);
  await leave(D1.page); await wait(2500);
  skew += 11000;
  await home(D2.page);
  check("A rename on one phone becomes the name on the other, no second player", (await view(D2.page)) === "*Dioni=9", await view(D2.page));
  for (const d of [C1, C2, D1, D2]) await d.ctx.close();
}

// 14. Report a problem by mail (issue #410). The flag opens a box in two steps. Nothing goes to the sync server until Send is
// tapped; Send makes one puzzle request and one report request, and the Worker (this process) mails the owner through the
// stand-in above. The Worker is on for this part only.
const TO = "info@example.org", REPORT_ENV = { MAIL_KEY: "m".repeat(40), RESEND_API_KEY: "re_test", MAIL_FROM: "loopy <news@mail.example>", REPORT_TO: TO, REPORT_FROM: "loopy <reports@mail.example>", REPORT_BITS: "10", MAIL_RETRY_MS: 1 };
Object.assign(env, REPORT_ENV);
const SIX = ["question", "answer", "looks", "broken", "level", "idea"];
const GAME_PAGE = "math/plus-minus/";
const wires = new Map(), bodies = new Map();   // per device: the requests to the sync server ("GET /report/puzzle") and the bodies POSTed to /report
const rdevice = async name => {
  const d = await device(name), wire = [], posts = [];
  wires.set(d, wire); bodies.set(d, posts);
  d.ctx.on("request", q => {
    if (!q.url().startsWith(`https://${HOST}/`)) return;
    wire.push(q.method() + " " + new URL(q.url()).pathname);
    if (q.method() === "POST" && new URL(q.url()).pathname === "/report") posts.push(JSON.parse(q.postData()));
  });
  return d;
};
const box = d => d.page.locator("dialog.report-dialog");
const step = (d, n) => box(d).locator(".report-step").nth(n - 1);
const say = d => d.page.locator(".report-result").innerText();
const flag = async d => {   // the flag in the top bar; on a narrow phone it hides and Settings has the same button
  if (await d.page.locator(".report-toggle").isVisible()) await d.page.click(".report-toggle");
  else { await d.page.click("#settings-toggle"); await d.page.click(".report-open"); }
};
const openBox = async (d, page = GAME_PAGE) => {
  if (!d.page.url().startsWith(BASE + page)) await d.page.goto(BASE + page);
  await d.page.waitForSelector(".report-toggle", { state: "attached" });
  await flag(d);
  await box(d).waitFor();
};
const fillStep1 = async (d, kind, note) => { await d.page.selectOption(".report-select", kind); if (note !== undefined) await d.page.fill(".report-note", note); };
const next = async d => { await box(d).getByRole("button", { name: /^(Next|Weiter)$/ }).click(); await step(d, 2).waitFor({ state: "visible" }); };
const sendBtn = d => box(d).locator("button", { hasText: /^(Send|Senden)$/ });   // not by role: after Sent it is hidden, and a hidden button has no role
const tick2 = d => step(d, 2).locator(".touch-agree input");   // step 1 has a tick of its own (Send the picture)
const typed = async (d, mail) => { await tick2(d).check(); await box(d).locator("input[type=email]").fill(mail); };
const lastMail = () => resend.calls[resend.calls.length - 1];
const today = () => new Date().toISOString().slice(0, 10);

// The page's list of six is the Worker's list: same ids, same English names.
{
  const names = (text, re) => [...text.matchAll(re)].map(m => m[1] + "=" + m[2]).join("|");
  const fromWorker = names(fs.readFileSync(path.join(ROOT, "sync/report.js"), "utf8").match(/const KINDS = \{([\s\S]*?)\};/)[1], /(\w+): "([^"]+)"/g);
  const fromPage = names(fs.readFileSync(path.join(ROOT, "src/loopy-report.js"), "utf8").match(/var KINDS = \[([\s\S]*?\])\];/)[1], /\["(\w+)", "([^"]+)", "rp\w+"\]/g);
  check("The page's six kinds and their English names are the Worker's", fromWorker === fromPage && fromPage.split("|").length === 6, fromPage.slice(0, 80));
}

const R1 = await rdevice("R1");
const w1 = wires.get(R1), p1 = bodies.get(R1);
await openBox(R1);
check("The flag opens the box on step 1 (the list and the note), with step 2 hidden", await step(R1, 1).isVisible() && await step(R1, 2).isHidden() && await box(R1).locator("select.report-select").isVisible(), "");
const opts = await R1.page.$$eval(".report-select option", os => os.map(o => o.value));
check("The dropdown has the placeholder and exactly the six choices", opts.length === 7 && opts[0] === "" && opts.slice(1).join() === SIX.join(), opts.join());
check("The dropdown is labelled for screen readers", await box(R1).getByLabel("What is wrong?").evaluate(n => n.tagName) === "SELECT", "");
check("The dropdown is 44px high or more", (await R1.page.locator(".report-select").boundingBox()).height >= 44, "");
const hint0 = await R1.page.locator(".report-note").getAttribute("placeholder");
await box(R1).getByRole("button", { name: "Next", exact: true }).click();
check("Next with nothing chosen says to pick one and stays on step 1", await until(async () => /Pick one first/.test(await box(R1).innerText())) && await step(R1, 1).isVisible(), "");
await fillStep1(R1, "broken", "The sound stops after two questions");
const hint1 = await R1.page.locator(".report-note").getAttribute("placeholder");
check("The note's hint changes with the choice (Something does not work: sound, Read aloud, stars)", hint0 !== hint1 && /Sound, Read aloud/.test(hint1), hint0 + " -> " + hint1);
check("The picture row has a Send the picture tick, on, and Save picture", await until(async () => await box(R1).getByLabel("Send the picture").isChecked()) && await box(R1).getByRole("link", { name: "Save picture" }).isVisible(), "");
await next(R1);
check("Step 2 says who gets it and shows the one tick, a typed email and Sign in with Google", /email to loopy's owner/.test(await step(R1, 2).innerText()) && await tick2(R1).count() === 1
  && await box(R1).locator("input[type=email]").isVisible() && await box(R1).getByRole("button", { name: "Sign in with Google" }).isVisible() && !/Sending as/.test(await step(R1, 2).innerText()), "");
await sendBtn(R1).click();
check("Send without the tick asks for it", await until(async () => /tick the box/.test(await say(R1))), "");
await tick2(R1).check();
await box(R1).locator("input[type=email]").fill("not an email");
await sendBtn(R1).click();
check("Send with an address that is no email says so", await until(async () => /does not look like an email/.test(await say(R1))), "");
check("Nothing went to the sync server before Send: not for opening, choosing, typing, Next, the tick or a bad address", w1.length === 0, w1.join());
env.REPORT_BITS = "15";   // the real size once, so the page's puzzle code is timed at it
await box(R1).locator("input[type=email]").fill(" Mum@Example.com ");
const t0 = realNow();
await sendBtn(R1).click();
check("Send shows Sent. Thank you!", await until(async () => /Sent\. Thank you!/.test(await say(R1)), 30000), (await say(R1)).slice(0, 60) + " " + (realNow() - t0) + " ms at 15 bits");
env.REPORT_BITS = "10";
check("Send made one puzzle request and one report request, no more", w1.join() === "GET /report/puzzle,POST /report", w1.join());
const m1 = lastMail();
check("The stand-in mail service got one mail, to REPORT_TO only, with the typed email as reply_to", resend.calls.length === 1 && JSON.stringify(m1.body.to) === JSON.stringify([TO]) && m1.body.reply_to === "mum@example.com", JSON.stringify(m1.body.to));
check("The mail has the English kind in its subject, the note, 'email not checked', and no html", m1.body.subject === "[loopy problem] math/plus-minus: Something does not work" && /Note: The sound stops after two questions/.test(m1.body.text) && /email not checked/.test(m1.body.text) && m1.body.html === undefined, m1.body.subject);
const ihdr = Buffer.from((p1[0].p || "").slice(0, 44), "base64"), side = ihdr.length >= 24 ? Math.max(ihdr.readUInt32BE(16), ihdr.readUInt32BE(20)) : 0;   // the PNG's own width and height
check("The picture went along: PNG, its long side 1000px or less (the page is 1280px wide), in the mail as loopy-plus-minus.png", !!p1[0].p && p1[0].p.startsWith("iVBORw0KGgo") && p1[0].p.length <= 400000 && side > 500 && side <= 1000 && m1.body.attachments && m1.body.attachments[0].filename === "loopy-plus-minus.png", String(p1[0].p ? p1[0].p.length : 0) + " characters, long side " + side);
check("The posted report has the kind, the game folder, the language and a typed email, and no session", p1[0].k === "broken" && p1[0].g === "math/plus-minus" && p1[0].l === "en" && p1[0].m === "Mum@Example.com" && p1[0].s === undefined && /^\d+$/.test(p1[0].n), JSON.stringify(Object.keys(p1[0])));
check("After Sent the box stays for Close, and Send is gone", await box(R1).getByRole("button", { name: "Close" }).last().isVisible() && await sendBtn(R1).count() === 1 && await sendBtn(R1).isHidden(), "");
await box(R1).getByRole("button", { name: "Close" }).last().click();

// Not sent: the answer is 503 (off: the box turns into the "cannot send" one), then 502 (the mail service said no: Not sent). The box stays open and the mail link and Copy text are there.
await openBox(R1);
await fillStep1(R1, "looks", "A word is cut off");
await next(R1);
await typed(R1, "mum@example.com");
const calls0 = resend.calls.length;
delete env.REPORT_TO;
await sendBtn(R1).click();
check("A 503 (off) turns the box into the cannot-send one: its words, the mail link and Copy text, no tick and no Send, and not \"try again\"", await until(async () => /cannot send this from here/.test(await step(R1, 2).innerText())) && await box(R1).isVisible()
  && /^mailto:info@loopykids\.de\?subject=/.test(await box(R1).getByRole("link", { name: "info@loopykids.de" }).getAttribute("href")) && await box(R1).getByRole("button", { name: "Copy text" }).isVisible()
  && await sendBtn(R1).isHidden() && await tick2(R1).isHidden() && !/Try again|Not sent|Sent\. Thank/.test(await say(R1)), (await step(R1, 2).innerText()).slice(0, 80));
check("and nothing was mailed", resend.calls.length === calls0, "");
env.REPORT_TO = TO;
await box(R1).getByRole("button", { name: "Back" }).click();
await box(R1).getByRole("button", { name: "Close" }).click();
await openBox(R1);
await fillStep1(R1, "looks", "A word is cut off");
await next(R1);
await typed(R1, "mum@example.com");
resend.answer = () => new Response("{}", { status: 500 });
await sendBtn(R1).click();
check("A 502 (the mail service said no) shows Not sent, with the mail link and Copy text", await until(async () => resend.calls.length > calls0 && /Not sent\./.test(await say(R1)) && !/Sent\. Thank/.test(await say(R1)))
  && await box(R1).getByRole("link", { name: "info@loopykids.de" }).isVisible() && await box(R1).getByRole("button", { name: "Copy text" }).isVisible(), (await say(R1)).slice(0, 60));
resend.answer = () => new Response("{}", { status: 200 });
await sendBtn(R1).click();
check("Send again then works: Sent, the box shows it", await until(async () => /Sent\. Thank you!/.test(await say(R1))), "");
await box(R1).getByRole("button", { name: "Close" }).last().click();

// The day is full: "Try again tomorrow", the mail link is still there.
await openBox(R1);
await fillStep1(R1, "idea", "Please add a cooking game");
await next(R1);
await typed(R1, "mum@example.com");
env.DB.reportDay.set(today() + "|all", { d: today(), n: 40 });
await sendBtn(R1).click();
check("The day is full: it says loopy got many reports and to try tomorrow, with the mail link", await until(async () => /loopy got many reports today\. Try again tomorrow\./.test(await say(R1))) && await box(R1).getByRole("link", { name: "info@loopykids.de" }).isVisible() && await box(R1).getByRole("button", { name: "Copy text" }).isVisible(), (await say(R1)).slice(0, 60));
env.DB.reportDay.delete(today() + "|all");
// A puzzle the server calls wrong (403) is replaced once; a puzzle bigger than 20 bits is refused.
let nPost = 0;
await R1.page.route(`https://${HOST}/report`, route => { if (++nPost === 1) return route.fulfill({ status: 403, headers: { "Access-Control-Allow-Origin": ORIGIN, "Content-Type": "application/json" }, body: '{"why":"puzzle"}' }); return route.fallback(); });
const wireN = w1.length;
await sendBtn(R1).click();
check("A 403 puzzle is replaced once and the report goes: two puzzles, two posts, one mail (and the idea's English name)", await until(async () => /Sent\. Thank you!/.test(await say(R1)))
  && w1.slice(wireN).join() === "GET /report/puzzle,POST /report,GET /report/puzzle,POST /report" && lastMail().body.subject === "[loopy problem] math/plus-minus: An idea, a question or a thank you", w1.slice(wireN).join());
await R1.page.unroute(`https://${HOST}/report`);
await box(R1).getByRole("button", { name: "Close" }).last().click();
await openBox(R1);
await fillStep1(R1, "level", "Too easy");
await next(R1);
await typed(R1, "mum@example.com");
await R1.page.route(`https://${HOST}/report/puzzle`, route => route.fulfill({ status: 200, headers: { "Access-Control-Allow-Origin": ORIGIN, "Content-Type": "application/json" }, body: '{"c":"1.abc.def","d":25}' }));
const wireM = w1.length;
await sendBtn(R1).click();
check("A puzzle of more than 20 bits is refused: Not sent, no report is posted, and the mail link and Copy text are there", await until(async () => /Not sent\./.test(await say(R1))) && w1.slice(wireM).join() === "GET /report/puzzle"
  && await box(R1).getByRole("link", { name: "info@loopykids.de" }).isVisible() && await box(R1).getByRole("button", { name: "Copy text" }).isVisible(), w1.slice(wireM).join());
await R1.page.unroute(`https://${HOST}/report/puzzle`);
// The report itself gets no answer (the network drops): the box does not say "Not sent", the mail may have gone.
await R1.page.route(`https://${HOST}/report`, route => route.abort());
await sendBtn(R1).click();
check("A report whose answer never comes says it could not tell if it arrived (not \"Not sent\"), with the mail link", await until(async () => /could not tell if it arrived/.test(await say(R1))) && !/Not sent/.test(await say(R1))
  && await box(R1).getByRole("link", { name: "info@loopykids.de" }).isVisible(), (await say(R1)).slice(0, 80));
await R1.page.unroute(`https://${HOST}/report`);

// Signed in: "Sending as", one tick, a session sent and no email. A 401 falls back to the typed field.
const R2 = await rdevice("R2");
const w2 = wires.get(R2), p2 = bodies.get(R2);
await startAt(R2);
await R2.page.locator(".touch-agree input").check();
await tapGoogle(R2);
await until(async () => /Signed in with Google/.test(await grownText(R2.page)));
await openBox(R2);
await fillStep1(R2, "answer", "7 + 5 shows 11");
await next(R2);
check("Signed in: step 2 says Sending as the account's email, with no email field and no Google button", await until(async () => /Sending as grown\.up@example\.com/.test(await step(R2, 2).innerText())) && await box(R2).locator("input[type=email]").count() === 0
  && await box(R2).getByRole("button", { name: "Sign in with Google" }).isHidden(), (await step(R2, 2).innerText()).slice(0, 80));
await tick2(R2).check();
const calls1 = resend.calls.length;
await sendBtn(R2).click();
check("Signed in: Send gives Sent, with the session and no typed email", await until(async () => /Sent\. Thank you!/.test(await say(R2))) && p2.length === 1 && typeof p2[0].s === "string" && p2[0].m === undefined, "");
check("and the mail says Google-checked, with the account's email as reply_to", resend.calls.length === calls1 + 1 && /Google-checked/.test(lastMail().body.text) && lastMail().body.reply_to === "grown.up@example.com", "");
await box(R2).getByRole("button", { name: "Close" }).last().click();
env.DB.sessions.clear();   // the server forgets every sign-in; the page does not know yet
await openBox(R2);
await fillStep1(R2, "answer", "Again");
await next(R2);
await tick2(R2).check();
await sendBtn(R2).click();
check("A 401 says You were signed out and the typed email field shows", await until(async () => /You were signed out/.test(await say(R2))) && await box(R2).locator("input[type=email]").isVisible() && await box(R2).getByRole("button", { name: "Sign in with Google" }).isVisible(), (await say(R2)).slice(0, 60));
check("and this device forgot the sign-in", await R2.page.evaluate(() => localStorage.getItem("loopy.account")) === null, "");
const calls2 = resend.calls.length;
await box(R2).locator("input[type=email]").fill("grown.up@example.com");
await sendBtn(R2).click();
check("then the typed email sends it, as not checked", await until(async () => /Sent\. Thank you!/.test(await say(R2))) && resend.calls.length === calls2 + 1 && /email not checked/.test(lastMail().body.text), "");

// No child's name: with children called Mia, Anna-Lena and Q (one letter), each name is "…" in the text, the note and the picture: also the German genitive ("Mias") and each part of a hyphenated name ("Anna", "Lena").
const RM = await rdevice("RM");
const pm = bodies.get(RM);
await RM.page.goto(BASE + GAME_PAGE);
await RM.page.evaluate(() => { Loopy.kids.edit(Loopy.kids.current().id, "Mia"); Loopy.kids.create("Anna-Lena"); Loopy.kids.create("Q"); Loopy.kids.create("Zoe\u0308"); });
await RM.page.reload();
await RM.page.evaluate(() => {
  const p = document.createElement("p"); p.textContent = "Well done, Mia!"; document.getElementById("card").append(p);
  const q = document.createElement("p"); q.textContent = "Mias Aufgabe, Anna und Lena"; document.getElementById("card").append(q);
  const was = XMLSerializer.prototype.serializeToString;
  XMLSerializer.prototype.serializeToString = function (n) { const out = was.call(this, n); window.__svg = out; return out; };
});
check("(setup) the page says Mia", await RM.page.evaluate(() => /Mia/.test(document.body.innerText)), "");
await openBox(RM);
await fillStep1(RM, "question", "Mia cannot see the 7. Mias Aufgabe ist falsch, Anna und Lena auch. Q kann nicht. Zo\u00eb cannot read this");
await next(RM);
await typed(RM, "mum@example.com");
await sendBtn(RM).click();
check("(setup) the report went", await until(async () => /Sent\. Thank you!/.test(await say(RM))), (await say(RM)).slice(0, 40));
const svg = await RM.page.evaluate(() => window.__svg || "");
check("With children called Mia, Anna-Lena, Q (one letter) and Zoë (typed another way): no Mia, Anna, Lena, Q or Zoë in the posted text, the note says …, and none in the picture's page copy", pm.length === 1 && !/mia|anna|lena/i.test(pm[0].t) && /Note: … cannot see the 7\. … Aufgabe ist falsch, … und … auch\. … kann nicht\. … cannot read this/.test(pm[0].t) && !/\bQ\b|Zo/.test(pm[0].t) && /On screen:.*…/.test(pm[0].t) && !/mia|anna|lena/i.test(lastMail().body.text) && svg.length > 1000 && !/Mia|Anna|Lena/.test(svg) && /Well done, …!/.test(svg) && /… Aufgabe, … und …/.test(svg), "text " + /mia|anna|lena/i.test(pm[0].t) + ", svg " + svg.length + " " + /Mia|Anna|Lena/.test(svg));

// A picture that is still too big after scaling (over 400,000 characters) is left out, and the box says so. Enter in the note goes to step 2.
const Bp = await rdevice("Bp");
const pb = bodies.get(Bp);
await Bp.page.goto(BASE + GAME_PAGE);
await Bp.page.evaluate(() => { HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,iVBORw0KGgo" + "A".repeat(400000); });
await openBox(Bp);
await fillStep1(Bp, "looks", "Too big");
check("A picture over 400,000 characters: the box says it is left out, and there is no Send the picture tick (Save picture stays)", await until(async () => /too big to send/.test(await step(Bp, 1).innerText())) && await box(Bp).getByLabel("Send the picture").count() === 0 && await box(Bp).getByRole("link", { name: "Save picture" }).isVisible(), "");
await Bp.page.locator(".report-note").press("Enter");
check("Enter in the note goes to step 2", await until(async () => await step(Bp, 2).isVisible()), "");
await typed(Bp, "big@example.com");
await sendBtn(Bp).click();
check("and the report goes without a picture", await until(async () => /Sent\. Thank you!/.test(await say(Bp))) && pb.length === 1 && pb[0].p === undefined && !lastMail().body.attachments && !/Attached/.test(lastMail().body.text), "");

// A picture that is ready only after Next was never seen: it is not sent unless the grown-up goes back, sees it and ticks it.
for (const review of [false, true]) {
  const L = await rdevice("Late" + review);
  const pl = bodies.get(L);
  await L.page.goto(BASE + GAME_PAGE);
  await L.page.evaluate(() => {   // hold the page's picture until the test lets it go
    let go; window.__go = new Promise(r => { go = r; }); window.__release = go;
    const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
    Object.defineProperty(HTMLImageElement.prototype, "src", { ...d, set(v) { if (/^data:image\/svg/.test(String(v))) window.__go.then(() => d.set.call(this, v)); else d.set.call(this, v); } });
  });
  await openBox(L);
  await fillStep1(L, "looks", "Late picture");
  await next(L);
  await typed(L, "late@example.com");
  await L.page.evaluate(() => window.__release());
  const came = await until(async () => await box(L).locator(".report-pic img").count() === 1);
  if (review) {
    await box(L).getByRole("button", { name: "Back" }).click();
    const tickPic = box(L).getByLabel("Send the picture");
    check("A picture that came after Next starts unticked, so nothing unseen goes", came && await tickPic.isVisible() && !await tickPic.isChecked(), "");
    await tickPic.check();
    await next(L);
  }
  await sendBtn(L).click();
  check(review ? "After going back and ticking it, the picture goes" : "A picture that came after Next is not sent", await until(async () => /Sent\. Thank you!/.test(await say(L))) && pl.length === 1 && (review ? !!pl[0].p : pl[0].p === undefined), pl.length + " " + (pl[0] && pl[0].p ? "with picture" : "no picture"));
}

// The report cannot be kept for the way to Google (storage refuses it): nobody leaves for Google, the box says to type the email.
{
  const K = await rdevice("Keep");
  await openBox(K);
  await fillStep1(K, "level", "Too easy");
  await next(K);
  await tick2(K).check();
  await K.page.evaluate(() => { const was = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === "loopy.report") throw new Error("full"); return was.call(this, k, v); }; });
  const here = K.page.url();
  await box(K).getByRole("button", { name: "Sign in with Google" }).click({ noWaitAfter: true });
  check("When the report cannot be kept, the Google button does not leave the page and the box says to type the email", await until(async () => /could not be kept for Google/.test(await say(K))) && K.page.url() === here && K.seen.google.length === 0 && await box(K).isVisible(), (await say(K)).slice(0, 60));
}

// Google from the box: the report is kept, the grown-up comes back to the same game, and the box opens at step 2 (no thank-you cheer).
const D = await rdevice("D");
const pd = bodies.get(D);
await openBox(D);
await fillStep1(D, "level", "Too easy at level 3");
await next(D);
await tick2(D).check();
await box(D).getByRole("button", { name: "Sign in with Google" }).click({ noWaitAfter: true });
check("Back from Google the box opens again on the same game, at step 2, Sending as the account", await until(async () => D.page.url().startsWith(BASE + GAME_PAGE) && await box(D).isVisible() && await step(D, 2).isVisible() && /Sending as grown\.up@example\.com/.test(await step(D, 2).innerText()), 30000), D.page.url());
await wait(500);
check("and there is no thank-you cheer, the link has gone from the address and the kept report is used up", await D.page.locator(".loopy-cheer").count() === 0 && await D.page.evaluate(() => location.hash === "" && sessionStorage.getItem("loopy.report") === null), "");
check("and the grown-up tick is on again (it was ticked before leaving)", await tick2(D).isChecked(), "");
await box(D).getByRole("button", { name: "Back" }).click();
check("Back shows the choice and the note as they were", await D.page.locator(".report-select").inputValue() === "level" && await D.page.locator(".report-note").inputValue() === "Too easy at level 3", "");
await next(D);
await tick2(D).check();
await sendBtn(D).click();
check("and Send works from there: Google-checked", await until(async () => /Sent\. Thank you!/.test(await say(D))) && pd.length === 1 && typeof pd[0].s === "string" && /Google-checked/.test(lastMail().body.text) && /Too hard or too easy/.test(lastMail().body.subject), "");
// A kept report older than 10 minutes, or for another game, is not used: the thank-you shows as before.
await D.page.evaluate(() => sessionStorage.setItem("loopy.report", JSON.stringify({ k: "idea", note: "old", t: Date.now() - 11 * 60000, g: "math/plus-minus", s: "", a: "" })));
await D.page.goto(BASE);
await D.page.goto(BASE + GAME_PAGE + "#signin=back");
check("A kept report older than 10 minutes is dropped: no box, the thank-you shows", await until(async () => await D.page.locator(".loopy-cheer").count() === 1) && await box(D).count() === 0 && await D.page.evaluate(() => sessionStorage.getItem("loopy.report") === null), "");

// A sign-in that ends in an error word (#signin=err, on the home page, where the server sends the browser) drops a kept report at once, so nothing stays in the tab.
await D.page.evaluate(() => sessionStorage.setItem("loopy.report", JSON.stringify({ k: "idea", note: "x", t: Date.now(), g: "math/plus-minus", s: "", a: "" })));
await D.page.goto(BASE + "#signin=err");
check("A sign-in that fails (#signin=err) drops the kept report: nothing stays in the tab", await until(async () => await D.page.evaluate(() => sessionStorage.getItem("loopy.report") === null && location.hash === "")), "");

// With no sync server there is no Send: Copy text and the mail link only. (loopy.js is served without its Loopy.syncHost.)
const RN = await device("RN");
await RN.page.route(`${ORIGIN}/loopy/loopy.js`, async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()).replace(/Loopy\.syncHost="[^"]*"/, 'Loopy.syncHost=""') }); });
await openBox(RN);
await fillStep1(RN, "broken", "Sound");
await next(RN);
check("With no sync server: no Send, no tick, no email field; the mail link and Back are there", await sendBtn(RN).count() === 1 && await sendBtn(RN).isHidden() && await tick2(RN).count() === 0 && await box(RN).locator("input[type=email]").count() === 0
  && await box(RN).getByRole("link", { name: "info@loopykids.de" }).isVisible() && /cannot send this from here/.test(await step(RN, 2).innerText()), "");
check("and nothing at all went to the sync server", RN.seen.server === 0, RN.seen.server + " requests");

// No scroll at the eight sizes, English and German, on step 1, on step 2, and with the longest result line and the mail link.
const SIZES = [[360, 640], [390, 844], [430, 932], [844, 390], [820, 1180], [1180, 820], [1280, 800], [1920, 1080]];
for (const lang of ["en", "de"]) {
  const Z = await device("Z-" + lang);
  await Z.ctx.addInitScript(l => localStorage.setItem("loopy.lang", l), lang);
  await Z.page.setViewportSize({ width: 1280, height: 800 });
  await openBox(Z);
  await Z.page.route(`https://${HOST}/report/puzzle`, route => route.fulfill({ status: 429, headers: { "Access-Control-Allow-Origin": ORIGIN, "Content-Type": "application/json" }, body: '{"why":"day"}' }));
  const bad = [];
  const fits = async what => {
    const f = await Z.page.evaluate(() => { const d = document.querySelector("dialog.report-dialog"), r = d.getBoundingClientRect(); return { y: d.scrollHeight - d.clientHeight, x: d.scrollWidth - d.clientWidth, top: r.top, bottom: innerHeight - r.bottom, left: r.left, right: innerWidth - r.right }; });
    if (f.y > 0 || f.x > 0 || f.top < 0 || f.bottom < 0 || f.left < 0 || f.right < 0) bad.push(what + " " + JSON.stringify(f));
  };
  for (const [w, h] of SIZES) {
    await Z.page.setViewportSize({ width: w, height: h });
    await wait(120);
    await fillStep1(Z, "broken", "The sound stops after two questions");
    await fits(`${w}x${h} step 1`);
    await next(Z);
    await fits(`${w}x${h} step 2`);
    await typed(Z, "mum@example.com");
    await sendBtn(Z).click();
    // The quota line (in this language) and the mail link must be there before the box is measured.
    const many = await until(async () => (lang === "en" ? /many reports today/ : /viele Meldungen/).test(await say(Z))), link = await box(Z).getByRole("link", { name: "info@loopykids.de" }).isVisible();
    if (!many || !link) bad.push(`${w}x${h} no quota line (${many}) or mail link (${link})`);
    await fits(`${w}x${h} step 2 + result + mail link`);
    await box(Z).getByRole("button", { name: /^(Back|Zurück)$/ }).click();
    await step(Z, 1).waitFor({ state: "visible" });
  }
  check(`The box fits all eight sizes without scrolling, ${lang === "en" ? "English" : "German"}: step 1, step 2, and step 2 with the longest result and the mail link`, bad.length === 0, bad.slice(0, 2).join("; "));
  // The note's hint is read whole on the smallest phone: it is never cut off by the box.
  await Z.page.setViewportSize({ width: 360, height: 640 });
  const cut = [];
  for (const k of ["", ...SIX]) {
    await fillStep1(Z, k);
    const r = await Z.page.evaluate(() => { const i = document.querySelector(".report-note"), c = getComputedStyle(i), m = document.createElement("span"); m.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;font:" + c.font; m.textContent = i.placeholder; document.body.append(m); const w = m.getBoundingClientRect().width; m.remove(); return [i.placeholder, w - (i.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight))]; });
    if (r[1] > 0) cut.push(r[0]);
  }
  check(`The note's hint fits the box at 360px for every choice, ${lang === "en" ? "English" : "German"}`, cut.length === 0, cut.join(" | "));
  if (lang === "de") {
    // Step 1 is showing (the loop ends with Back): the options and the hint too.
    const ENGLISH = /What is wrong|Choose one|\bNext\b|\bBack\b|\bSend\b|Copy text|\bClose\b|Sending as|Your email|privacy note|Sign in with Google|Report a problem|Something|Anything else|Picture of|Sound, Read|Tell us/;
    const one = (await box(Z).innerText()) + " " + (await Z.page.$$eval(".report-select option", os => os.map(o => o.textContent).join(" "))) + " " + await Z.page.locator(".report-note").getAttribute("placeholder");
    await next(Z);
    const two = await box(Z).innerText();
    check("In German nothing in the box stays English, on either step (options and the note's hint too)", !ENGLISH.test(one) && !ENGLISH.test(two) && /Bitte wählen/.test(one) && /Deine Idee, Frage, Dank/.test(one) && /Mit Google anmelden/.test(two) && /Datenschutzerklärung/.test(two), (one + two).slice(0, 80));
  }
  await Z.ctx.close();
}
for (const k of Object.keys(REPORT_ENV)) delete env[k];
check("Every mail went to REPORT_TO and nobody else", resend.calls.length > 5 && resend.calls.every(c => JSON.stringify(c.body.to) === JSON.stringify([TO]) && !("cc" in c.body) && !("bcc" in c.body)), String(resend.calls.length));

globalThis.fetch = realFetch;

const others = allDevices.flatMap(d => d.seen.other);
check("Nothing goes anywhere but the site and the sync server", others.length === 0, others.slice(0, 3).join(" "));
for (const d of allDevices) await d.ctx.close().catch(() => {});   // some are closed already

console.log("| Check | Result | Got |\n| --- | --- | --- |");
for (const r of rows) console.log(`| ${r.join(" | ")} |`);
await browser.close();
server.close();
if (problems.length) { console.log(`\n${problems.length} problem(s):\n${problems.join("\n")}`); process.exit(1); }
console.log("\nNo problems found.");
