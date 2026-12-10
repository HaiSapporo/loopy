// Tests for the Family sync server (sync/worker.js), with a stand-in database. Run: node sync/test.mjs
import worker from "./worker.js";
import { fakeD1 } from "./fake-d1.mjs";
import { sha } from "./auth.js";
import { readFileSync } from "node:fs";

const db = fakeD1();
const env = { DB: db, GROWNUPS: db, ORIGINS: "https://amalrajvinoth.github.io,https://loopykids.de" };
const ORIGIN = "https://amalrajvinoth.github.io", SECOND = "https://loopykids.de";
const ID = "0123456789abcdef0123456789abcdef", KEY = "A".repeat(43), OTHER = "B".repeat(43);
const copy = n => JSON.stringify({ v: 1, iv: "AAAAAAAAAAAAAAAA", d: btoa("locked " + n) });
let fails = 0;
const ok = (cond, what) => { if (!cond) { fails++; console.log("FAIL: " + what); } else console.log("ok   " + what); };
const call = async (method, path, body, origin = ORIGIN) => {
  const r = await worker.fetch(new Request("https://sync.test" + path, { method, body: body === undefined ? undefined : JSON.stringify(body),
    headers: { Origin: origin, "Content-Type": "text/plain" } }), env);
  const text = await r.text();
  return { n: r.status, j: text ? JSON.parse(text) : null, h: r.headers };
};
const wait = ms => new Promise(r => setTimeout(r, ms));

let r = await call("GET", `/f/${ID}?e=`);
ok(r.n === 404, "no copy yet: 404");
ok(r.h.get("Access-Control-Allow-Origin") === ORIGIN, "the loopy site may read the answer");
r = await call("GET", `/f/${ID}`, undefined, "https://evil.example");
ok(!r.h.get("Access-Control-Allow-Origin"), "another site may not read the answer");
r = await call("GET", `/f/${ID}?e=`, undefined, SECOND);
ok(r.h.get("Access-Control-Allow-Origin") === SECOND, "the second loopy address may read the answer too");
ok((await call("GET", "/f/not-an-id")).n === 404, "a bad id: 404");
ok((await call("PUT", `/f/${ID}`, { k: KEY, b: copy(1) })).n === 405, "PUT is not allowed");

r = await call("POST", `/f/${ID}`, { k: KEY, b: copy(1) });
ok(r.n === 200 && /^[0-9a-f]{32}$/.test(r.j.e), "a new family saves its first copy");
const e1 = r.j.e;
ok((await call("POST", `/f/${ID}`, { k: KEY, b: copy(9) })).n === 412, "saving without the hash of the copy read: 412");
r = await call("GET", `/f/${ID}?e=${e1}`);
ok(r.n === 204, "unchanged copy: 204, no body");
r = await call("GET", `/f/${ID}?e=`);
ok(r.n === 200 && r.j.e === e1 && r.j.b === copy(1), "read the copy");
ok(r.h.get("Cache-Control") === "no-store", "never cached");

ok((await call("POST", `/f/${ID}?e=${e1}`, { k: OTHER, b: copy(2) })).n === 403, "the wrong write key: 403");
ok((await call("POST", `/f/${ID}?e=${e1}`, { k: KEY, b: copy(2) })).n === 429, "a second save within 10 seconds: 429");
ok((await call("POST", `/f/${ID}?e=${e1}`, { k: KEY, b: copy(1) })).n === 200, "saving the same copy again is fine");
env.DB.rows.get(ID).t -= 11000;
r = await call("POST", `/f/${ID}?e=${e1}`, { k: KEY, b: copy(2) });
ok(r.n === 200 && r.j.e !== e1, "a later save over the copy read: 200, new hash");
const e2 = r.j.e;
env.DB.rows.get(ID).t -= 11000;
r = await call("POST", `/f/${ID}?e=${e1}`, { k: KEY, b: copy(3) });
ok(r.n === 412 && r.j.e === e2, "a save over an older copy: 412 with the new hash");

ok((await call("POST", `/f/${ID}?e=${e2}`, { k: KEY, b: "not json" })).n === 400, "a copy that is not locked: 400");
ok((await call("POST", `/f/${ID}?e=${e2}`, { k: KEY, b: JSON.stringify({ v: 1, iv: "x", d: "AAAA" }) })).n === 400, "a bad lock: 400");
ok((await call("POST", `/f/${ID}?e=${e2}`, { k: KEY, b: "x".repeat(90000) })).n === 413, "too big: 413");
ok((await call("POST", `/f/${ID}?e=${e2}`, { k: "short", b: copy(4) })).n === 400, "a bad key: 400");

ok((await call("POST", `/f/${ID}?del=1`, { k: OTHER })).n === 403, "delete with the wrong key: 403");
ok((await call("POST", `/f/${ID}?del=1`, { k: KEY })).n === 200, "delete with the key: 200");
ok((await call("GET", `/f/${ID}?e=`)).n === 404, "after delete: 404");

await call("POST", `/f/${ID}`, { k: KEY, b: copy(5) });
env.DB.rows.get(ID).t = Date.now() - 401 * 86400000;
await worker.scheduled({}, env);
ok(!env.DB.rows.has(ID), "the daily job deletes copies not saved for 400 days");

// Nightly counts: one row a day, counts only.
const ID2 = "fedcba9876543210fedcba9876543210";
await call("POST", `/f/${ID}`, { k: KEY, b: copy(6) });
await call("POST", `/f/${ID2}`, { k: KEY, b: copy(7) });
env.DB.rows.get(ID2).t = Date.now() - 10 * 86400000;
await worker.scheduled({}, env);
r = await call("GET", "/stats");
ok(r.n === 200 && r.j.length === 1 && r.j[0].families === 2 && r.j[0].active7 === 1 && r.j[0].active30 === 2 && r.j[0].bytes > 0, "the daily job writes today's counts, and GET /stats shows them");
ok(/^\d{4}-\d\d-\d\d$/.test(r.j[0].day) && Object.keys(r.j[0]).join() === "day,families,active7,active30,bytes", "a stats row holds the day and counts, nothing else");
await worker.scheduled({}, env);
ok((await call("GET", "/stats")).j.length === 1, "running the job twice in a day keeps one row");
ok((await call("POST", "/stats")).n === 405, "POST /stats is not allowed");

// Stay in touch: a grown-up's email, with a remove key kept on the device.
const MAIL = "Parent@Example.com", RK = "C".repeat(43), RK2 = "D".repeat(43);
ok((await call("POST", "/g", { m: "not an email", l: "en", k: RK })).n === 400, "not an email: 400");
ok((await call("POST", "/g", { m: MAIL, l: "en", k: "short" })).n === 400, "a bad remove key: 400");
ok((await call("POST", "/g", { m: "a@b.c", l: "en", k: RK })).n === 400, "a too short domain: 400");
ok((await call("GET", "/g")).n === 405, "GET /g is not allowed");
r = await call("POST", "/g", { m: " " + MAIL + " ", l: "de", k: RK });
ok(r.n === 200 && db.grownups.has("parent@example.com") && db.grownups.get("parent@example.com").l === "de", "an email is saved, trimmed and in lower case, with its language");
ok(db.grownups.get("parent@example.com").k !== RK && !JSON.stringify([...db.grownups]).includes(RK), "the server keeps only a hash of the remove key");
ok(Object.keys(db.grownups.get("parent@example.com")).join() === "k,l,t,f" && db.grownups.get("parent@example.com").f === null, "a row holds only the key hash, language, time and an empty family link");
ok((await call("POST", "/g", { m: MAIL, l: "en", k: RK })).n === 429, "saving the same email again within 10 seconds: 429");
db.grownups.get("parent@example.com").t -= 11000;
const firstKey = db.grownups.get("parent@example.com").k, firstTime = db.grownups.get("parent@example.com").t;
r = await call("POST", "/g", { m: MAIL, l: "en", k: RK2 });
ok(r.n === 200 && db.grownups.get("parent@example.com").k === firstKey && db.grownups.get("parent@example.com").l === "de" && db.grownups.get("parent@example.com").t === firstTime,
  "posting a saved email with another key answers 200 like a new one, but changes nothing: no takeover, nothing to tell");
ok((await call("POST", "/g", { m: MAIL, l: "en", k: RK })).n === 200 && db.grownups.get("parent@example.com").l === "en", "saving again later with the same key: 200, the language is updated");
ok((await call("POST", "/g?del=1", { m: MAIL, k: RK2 })).n === 404 && db.grownups.has("parent@example.com"), "remove with another device's key: 404, the row stays");
ok((await call("POST", "/g?del=1", { m: "nobody@example.com", k: RK2 })).n === 404, "remove an unknown email: the same 404, so the list can't be read out");
ok((await call("POST", "/g?del=1", { m: MAIL, k: RK })).n === 200 && !db.grownups.has("parent@example.com"), "remove with the right key: 200, gone");
await call("POST", "/g", { m: "old@example.com", l: "en", k: RK });
db.grownups.get("old@example.com").t = Date.now() - 731 * 86400000;
await worker.scheduled({}, env);
ok(!db.grownups.has("old@example.com"), "the daily job deletes emails saved 2 years ago");
// Linking the email to the family (issue #169): f is the family id, only when the grown-up ticked the box.
ok((await call("POST", "/g", { m: MAIL, l: "en", k: RK, f: "not-an-id", w: KEY })).n === 400, "a link that is not a family id: 400");
ok((await call("POST", "/g", { m: MAIL, l: "en", k: RK, f: 12, w: KEY })).n === 400, "a link that is not text: 400");
ok((await call("POST", "/g", { m: MAIL, l: "en", k: RK, f: ID })).n === 400, "a link without the family's write key: 400");
ok((await call("POST", "/g", { m: MAIL, l: "en", k: RK, f: ID, w: OTHER })).n === 403, "a link with the wrong write key: 403");
ok((await call("POST", "/g", { m: MAIL, l: "en", k: RK, f: "00000000000000000000000000000000", w: KEY })).n === 403, "a link to a family that does not exist: 403");
ok(!db.grownups.has("parent@example.com"), "a bad link saves nothing");
r = await call("POST", "/g", { m: MAIL, l: "en", k: RK, f: ID, w: KEY });
ok(r.n === 200 && db.grownups.get("parent@example.com").f === ID, "a save with the box ticked and the family's key keeps the family id next to the email");
db.grownups.get("parent@example.com").t -= 11000;
ok((await call("POST", "/g", { m: MAIL, l: "en", k: RK2 })).n === 200 && db.grownups.get("parent@example.com").f === ID, "another device's remove key cannot change the link");
ok((await call("POST", `/f/${ID}?del=1`, { k: KEY })).n === 200 && db.grownups.has("parent@example.com") && db.grownups.get("parent@example.com").f === null, "deleting the family copy drops the link and keeps the email");
await call("POST", `/f/${ID}`, { k: KEY, b: copy(8) });
db.grownups.get("parent@example.com").t -= 11000;
await call("POST", "/g", { m: MAIL, l: "en", k: RK, f: ID, w: KEY });
db.grownups.get("parent@example.com").t -= 11000;
ok((await call("POST", "/g", { m: MAIL, l: "en", k: RK })).n === 200 && db.grownups.get("parent@example.com").f === null, "a save without the box ticked removes the link");
db.grownups.get("parent@example.com").t -= 11000;
await call("POST", "/g", { m: MAIL, l: "en", k: RK, f: ID, w: KEY });
db.rows.get(ID).t = Date.now() - 401 * 86400000;
await worker.scheduled({}, env);
ok(!db.rows.has(ID) && db.grownups.get("parent@example.com").f === null, "when the nightly job deletes an old copy, the link to it goes too");
ok((await call("POST", "/g?del=1", { m: MAIL, k: RK })).n === 200 && !db.grownups.has("parent@example.com"), "remove still deletes the row");
await call("POST", `/f/${ID}`, { k: KEY, b: copy(8) });   // the family copy again, for the tests below
ok((await call("POST", "/g", { m: MAIL, l: "en", k: RK }, "https://evil.example")).n === 200 && !(await call("POST", "/g?del=1", { m: MAIL, k: RK }, "https://evil.example")).h.get("Access-Control-Allow-Origin"), "another site gets no answer it can read");
const noMail = { ...env, GROWNUPS: undefined };
ok((await worker.fetch(new Request("https://sync.test/g", { method: "POST", body: JSON.stringify({ m: MAIL, l: "en", k: RK }), headers: { Origin: ORIGIN, "Content-Type": "text/plain" } }), noMail)).status === 503, "without the emails database: 503");

// Too many requests from one address: the Rate Limiting bindings (wrangler.toml), with a stand-in that allows
// 3 a minute. Every test above ran without the bindings and without an address, so nothing was limited there.
const limiter = (allow) => { const seen = new Map(); return { limit: async ({ key }) => { seen.set(key, (seen.get(key) || 0) + 1); return { success: seen.get(key) <= allow }; }, seen }; };
const limited = { ...env, LIMIT: limiter(3), LIMIT_MAIL: limiter(3) };
const from = (ip, method, path, body, e = limited) => worker.fetch(new Request("https://sync.test" + path, { method, body: body === undefined ? undefined : JSON.stringify(body),
  headers: { Origin: ORIGIN, "Content-Type": "text/plain", ...(ip ? { "CF-Connecting-IP": ip } : {}) } }), e).then(r => r.status);
let codes = [];
for (let i = 0; i < 4; i++) codes.push(await from("1.2.3.4", "GET", `/f/${ID}?e=`));
ok(codes.join() === "200,200,200,429", "the 4th request in a minute from one address: 429 (" + codes.join() + ")");
ok((await from("5.6.7.8", "GET", `/f/${ID}?e=`)) === 200, "another address is not limited");
ok((await from("1.2.3.4", "GET", "/stats")) === 429, "/stats counts under the same limit");
codes = [];
for (let i = 0; i < 4; i++) codes.push(await from("1.2.3.4", "POST", "/g", { m: `p${i}@example.com`, l: "en", k: RK }));
ok(codes.join() === "200,200,200,429", "Stay in touch has its own limit: the 4th in a minute from one address is 429 (" + codes.join() + ")");
ok(limited.LIMIT.seen.get("1.2.3.4") === 5 && limited.LIMIT_MAIL.seen.get("1.2.3.4") === 4, "the copies and the emails are counted apart");
ok((await from("", "GET", `/f/${ID}?e=`)) === 200, "a request with no address (the tests, wrangler dev) is not limited");
const broken = { ...env, LIMIT: { limit: async () => { throw new Error("down"); } } };
ok((await from("1.2.3.4", "GET", `/f/${ID}?e=`, undefined, broken)) === 200, "a limiter that fails lets the request through");
for (const m of ["p0", "p1", "p2"]) db.grownups.delete(m + "@example.com");

// Sign in with Google (sync/auth.js), with a fake Google: the Worker's call to the token address goes to a stand-in.
// Every value here is made up; no real client id or secret is anywhere in the repo.
const HOME = "https://amalrajvinoth.github.io/loopy/", CLIENT = "test-client-id.apps.test", SECRET = "fake-secret-not-real";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const aenv = { ...env, GOOGLE_CLIENT_ID: CLIENT, GOOGLE_CLIENT_SECRET: SECRET, HOMES: HOME + ",https://auth.example/home/" };
const b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const digest = async v => b64u(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v))));
const newV = () => b64u(crypto.getRandomValues(new Uint8Array(32)));
const idToken = c => "e30." + b64u(new TextEncoder().encode(JSON.stringify(c))) + ".fake-signature";
const claims = (nonce, over = {}) => ({ iss: "https://accounts.google.com", aud: CLIENT, azp: CLIENT, sub: "1111", email: "Grownup@Example.com",
  email_verified: true, exp: Math.floor(Date.now() / 1000) + 3600, nonce, ...over });
const tokenCalls = [];
let tokenReply = () => new Response("{}", { status: 400 });
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, init) => {
  if (String(u) !== GOOGLE_TOKEN) throw new Error("the Worker made an outside request to " + u);
  const params = new URLSearchParams(init.body);
  tokenCalls.push(params);
  return tokenReply(params);
};
const wf = (method, path, body, e = aenv, headers = {}) => worker.fetch(new Request("https://sync.test" + path, { method, body: body === undefined ? undefined : JSON.stringify(body),
  headers: { Origin: ORIGIN, "Content-Type": "text/plain", ...headers } }), e);
const ac = async (path, body, e = aenv) => { const r = await wf("POST", path, body, e); const t = await r.text(); return { n: r.status, j: t ? JSON.parse(t) : null, h: r.headers }; };
const query = loc => Object.fromEntries(new URLSearchParams(loc.slice(loc.indexOf("?") + 1)));
async function begin(over = {}) {
  const v = newV();
  // loopy's own page sends its origin as the Referer (strict-origin-when-cross-origin); over.referer: null sends none.
  const r = await wf("GET", `/auth/google/start?c=${await digest(v)}&r=${encodeURIComponent(over.r || HOME)}&l=${over.l || "en"}${over.w ? "&w=" + over.w : ""}`, undefined, over.env || aenv,
    over.referer === null ? {} : { Referer: over.referer || ORIGIN + "/" });
  const loc = r.headers.get("Location") || "";
  const q = loc.startsWith("https://accounts.google.com/") ? query(loc) : {};
  const set = r.headers.get("Set-Cookie") || "";
  return { v, r, loc, q, state: q.state, nonce: q.nonce, cookie: (/__Host-signin=([^;]*)/.exec(set) || [])[1], set };
}
const give = (make, status = 200) => { tokenReply = p => new Response(JSON.stringify({ id_token: idToken(make(p)), access_token: "fake-access" }), { status }); };
async function back(f, o = {}) {
  const q = new URLSearchParams({ state: o.state ?? f.state, ...(o.error ? { error: o.error } : { code: o.code ?? "good-code" }) });
  const cookie = o.cookie === null ? {} : { Cookie: "__Host-signin=" + (o.cookie ?? f.cookie) };
  const r = await wf("GET", "/auth/google/callback?" + q, undefined, o.env || aenv, cookie);
  return { n: r.status, loc: r.headers.get("Location") || "", set: r.headers.get("Set-Cookie") || "" };
}
const sess = async v => ac("/auth/session", { v });
const word = loc => (/#signin=(\w+)$/.exec(loc) || [])[1];
const none = () => db.accounts.size === 0 && db.identities.size === 0 && db.sessions.size === 0;

// /start
let f = await begin({ r: "https://evil.example/" });
ok(f.r.status === 400 && !f.r.headers.get("Location") && db.states.size === 0, "start: a return address that is not in HOMES gets 400 and no redirect");
f = await begin({ r: HOME + "x" });
ok(f.r.status === 400 && !f.r.headers.get("Location"), "start: a return address that only starts like a home gets 400");
ok((await wf("GET", "/auth/google/start?c=short&r=" + encodeURIComponent(HOME), undefined, aenv, { Referer: ORIGIN + "/" })).status === 400, "start: a bad challenge gets 400");
ok((await wf("GET", "/auth/nobody/start?c=" + "A".repeat(43) + "&r=" + encodeURIComponent(HOME))).status === 404, "start: an unknown provider gets 404");
ok((await wf("GET", "/auth/constructor/start?c=" + "A".repeat(43) + "&r=" + encodeURIComponent(HOME))).status === 404
  && (await wf("GET", "/auth/__proto__/callback")).status === 404 && (await wf("GET", "/auth/toString/start")).status === 404, "start: an inherited name (constructor, __proto__) as provider gets 404, not 500");
// Login CSRF: a start link made by someone else must not work. The Referer's origin must be one of ORIGINS.
for (const [what, referer] of [["no Referer", null], ["a foreign Referer", "https://evil.example/"], ["a Referer that only starts like loopy's origin", ORIGIN + ".evil.example/"],
  ["a bad Referer", "not a url"], ["the origin null", "null"], ["the http form of loopy's origin", ORIGIN.replace("https", "http") + "/"]]) {
  f = await begin({ referer });
  ok(f.r.status === 302 && f.loc === HOME + "#signin=from" && !f.set && db.states.size === 0, "start: " + what + " is sent home with #signin=from, no row, no cookie");
}
f = await begin({ referer: ORIGIN + "/loopy/?x=1#y" });
ok(f.r.status === 302 && f.loc.startsWith("https://accounts.google.com/") && f.set && db.states.size === 1, "start: a Referer from loopy's origin (any path) is accepted");
db.states.clear();
{
  // The attack: the attacker makes v and a start link, the parent opens it (a link from a mail has no Referer),
  // signs in at Google, and the attacker trades v. The attacker must never get a session.
  const v = newV(), cc = await digest(v);
  const link = `/auth/google/start?c=${cc}&r=${encodeURIComponent(HOME)}&l=en`;
  const s0 = await wf("GET", link, undefined, aenv);
  const s1 = await wf("GET", link, undefined, aenv, { Referer: "https://evil.example/" });
  ok(s0.status === 302 && s1.status === 302 && !s0.headers.get("Set-Cookie") && !s1.headers.get("Set-Cookie") && db.states.size === 0, "attack: the parent opening the attacker's link gets no cookie and no row");
  const t = await sess(v);
  ok(t.n === 404 && !t.j, "attack: the attacker trading v gets 404, never a session (" + t.n + ")");
  ok(db.sessions.size === 0 && db.accounts.size === 0, "attack: no account and no session were made");
}
ok((await wf("POST", "/auth/google/start")).status === 405, "start: POST is not allowed");
{
  const x = await wf("GET", "/auth/google/start?c=" + "A".repeat(43) + "&r=" + encodeURIComponent(HOME), undefined, { ...aenv, GROWNUPS: undefined });
  const y = await wf("GET", "/auth/google/callback?state=x", undefined, { ...aenv, GROWNUPS: undefined });
  ok(x.status === 302 && x.headers.get("Location") === HOME + "#signin=off" && /Max-Age=0/.test(x.headers.get("Set-Cookie")) && y.status === 302 && y.headers.get("Location") === HOME + "#signin=off",
    "auth without the accounts database: start and callback end on the page with #signin=off");
  ok((await wf("POST", "/auth/me", {}, { ...aenv, GROWNUPS: undefined })).status === 503, "auth without the accounts database: the other routes answer 503");
}
f = await begin({ env: { ...aenv, GOOGLE_CLIENT_SECRET: undefined } });
ok(f.r.status === 302 && f.r.headers.get("Location") === HOME + "#signin=off" && db.states.size === 0, "start: no client secret redirects to #signin=off and stores nothing");
f = await begin({ env: { ...aenv, GOOGLE_CLIENT_ID: "" } });
ok(f.r.headers.get("Location") === HOME + "#signin=off" && db.states.size === 0, "start: no client id redirects to #signin=off and stores nothing");
f = await begin({ l: "de" });
ok(f.r.status === 302 && f.q.client_id === CLIENT && f.q.redirect_uri === "https://sync.test/auth/google/callback" && f.q.response_type === "code"
  && f.q.scope === "openid email" && f.q.code_challenge_method === "S256" && f.q.hl === "de" && f.q.prompt === "select_account"
  && f.state && f.nonce && f.q.code_challenge, "start: a good start goes to Google with client id, redirect, code, scope, state, nonce and PKCE S256");
ok(!f.loc.includes(SECRET) && !f.loc.includes(f.v), "start: the client secret and v are not in the Google address");
ok(/^__Host-signin=[A-Za-z0-9_-]{43}; HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=600$/.test(f.set), "start: the short cookie is __Host-, HttpOnly, Secure, SameSite=Lax (" + f.set + ")");
ok(f.r.headers.get("Cache-Control") === "no-store" && f.r.headers.get("Referrer-Policy") === "no-referrer", "start: no-store and no referrer");
const stored = JSON.stringify([...db.states]);
ok(db.states.size === 1 && !stored.includes(f.state) && !stored.includes(f.cookie) && !stored.includes(f.v) && db.states.has(await sha("loopy-state:" + f.state)),
  "start: the state and the cookie are stored only as hashes, and v is not stored at all");
ok(db.states.get(await sha("loopy-state:" + f.state)).a === null, "start: the row waits unclaimed");
let f2 = await begin();
ok(f2.state !== f.state && db.states.size === 2, "start: a second sign-in gets its own state");
db.states.clear();

// /callback: refusals end in err and make nothing
f = await begin();
give(p => claims(f.nonce));
let c = await back(f, { state: "Z".repeat(43) });
ok(c.n === 303 && word(c.loc) === "err" && c.loc.startsWith(HOME) && none(), "callback: an unknown state ends in err, no account");
c = await back(f, { cookie: null });
ok(word(c.loc) === "err" && none() && db.states.size === 1, "callback: no cookie ends in err and uses nothing");
c = await back(f, { cookie: "Y".repeat(43) });
ok(word(c.loc) === "err" && none() && db.states.size === 1 && tokenCalls.length === 0, "callback: a wrong cookie ends in err, and Google is not asked");
db.states.get(await sha("loopy-state:" + f.state)).e = Date.now() - 1;
c = await back(f);
ok(word(c.loc) === "err" && none() && tokenCalls.length === 0, "callback: an expired state ends in err");
db.states.clear();
f = await begin();
give(p => claims(f.nonce));
tokenReply = () => new Response("{}", { status: 400 });
c = await back(f);
ok(word(c.loc) === "err" && none() && !db.states.has(await sha("loopy-state:" + f.state)), "callback: the token address refusing the code ends in err, and the row is gone");
f = await begin();
tokenReply = () => { throw new Error("down"); };
ok(word((await back(f)).loc) === "err" && none(), "callback: the token address being down ends in err");
f = await begin();
give(p => claims(f.nonce));
c = await back(f, { error: "access_denied" });
ok(word(c.loc) === "no" && c.loc.startsWith(HOME) && !db.states.has(await sha("loopy-state:" + f.state)) && none(), "callback: access_denied ends in no and deletes the row");
ok(/Max-Age=0/.test(c.set) && c.set.startsWith("__Host-signin="), "callback: the cookie is cleared");
f = await begin();
ok(word((await back(f, { error: "server_error" })).loc) === "err", "callback: another provider error ends in err");
const bad = { "wrong aud": () => claims(f.nonce, { aud: "someone-else" }), "wrong iss": () => claims(f.nonce, { iss: "https://evil.example" }),
  "wrong azp": () => claims(f.nonce, { azp: "someone-else" }), "expired": () => claims(f.nonce, { exp: Math.floor(Date.now() / 1000) - 5 }),
  "wrong nonce": () => claims(f.nonce, { nonce: "n".repeat(43) }), "no sub": () => claims(f.nonce, { sub: "" }), "no id_token": null };
for (const [what, make] of Object.entries(bad)) {
  f = await begin();
  if (make) give(make); else tokenReply = () => new Response("{}", { status: 200 });
  ok(word((await back(f)).loc) === "err" && none(), "callback: " + what + " is refused, no account");
}
f = await begin();
give(() => claims(f.nonce, { email_verified: false }));
c = await back(f);
ok(word(c.loc) === "mail" && none() && !db.states.has(await sha("loopy-state:" + f.state)), "callback: an unverified email ends in mail, no account");
f = await begin();
give(() => claims(f.nonce, { email_verified: "false" }));
ok(word((await back(f)).loc) === "mail" && none(), "callback: email_verified as the text false is refused too");
db.states.clear();

// A good sign-in
await call("POST", "/g", { m: "Parent@Example.com", l: "en", k: RK });   // a typed Stay in touch row, to prove sign-in leaves it alone
const grownupsBefore = JSON.stringify([...db.grownups]);
f = await begin({ l: "de" });
give(() => claims(f.nonce));
let sBefore = await sess(f.v);
ok(sBefore.n === 409, "session: before the callback it is 409 (still at Google)");
c = await back(f);
ok(c.n === 303 && c.loc === HOME + "#signin=done" && /Max-Age=0/.test(c.set), "callback: a good one goes home with #signin=done and clears the cookie");
const callsBefore = tokenCalls.length;
ok(word((await back(f)).loc) === "err" && tokenCalls.length === callsBefore, "callback: the same state a second time ends in err, and Google is not asked again");
const tp = tokenCalls[tokenCalls.length - 1];
ok(tp.get("code") === "good-code" && tp.get("client_secret") === SECRET && tp.get("client_id") === CLIENT && tp.get("grant_type") === "authorization_code"
  && tp.get("redirect_uri") === "https://sync.test/auth/google/callback" && await digest(tp.get("code_verifier")) === f.q.code_challenge,
  "callback: the code is traded server to server with the client secret and the PKCE verifier that matches the challenge");
ok(db.accounts.size === 1 && db.identities.size === 1 && [...db.accounts.values()][0].m === "grownup@example.com" && [...db.accounts.values()][0].l === "de" && [...db.accounts.values()][0].f === null,
  "callback: one account with the email in lower case, the language and no family; one identity");
ok(!JSON.stringify([...db.accounts, ...db.identities, ...db.states]).match(/fake-access|fake-signature|Grownup@/), "no token and no mixed-case email is stored");
ok((await sess("short")).n === 400 && (await sess(newV())).n === 404, "session: a bad v is 400, a wrong v is 404");
const got = await sess(f.v);
ok(got.n === 200 && /^[A-Za-z0-9_-]{43}$/.test(got.j.s) && got.j.p === "google" && got.j.m === "grownup@example.com" && got.j.f === null && typeof got.j.t === "number"
  && Object.keys(got.j).join() === "p,s,m,t,f,k,kp", "session: the right v gives 200 with a 43-character token (" + Object.keys(got.j || {}).join() + ")");
ok(got.h.get("Cache-Control") === "no-store" && got.h.get("Referrer-Policy") === "no-referrer", "session: no-store and no referrer");
ok(db.sessions.size === 1 && !JSON.stringify([...db.sessions]).includes(got.j.s) && db.sessions.has(await sha("loopy-session:" + got.j.s)), "session: the server keeps only the token's hash");
ok((await sess(f.v)).n === 404 && db.sessions.size === 1, "session: the second time it is 404, no replay");
ok(JSON.stringify([...db.grownups]) === grownupsBefore, "existing data: signing in changes no grownups row (even one with the same email)");
const S1 = got.j.s, acct = [...db.accounts.keys()][0];

// The same person again: same account; a changed email updates it; a new device gets its own session
f = await begin();
give(() => claims(f.nonce, { email: "Grownup@Example.com" }));
await back(f);
const again = await sess(f.v);
ok(again.n === 200 && again.j.s !== S1 && db.accounts.size === 1 && db.identities.size === 1 && db.sessions.size === 2, "the same sub again: the same account, a second session");
f = await begin();
give(() => claims(f.nonce, { email: "New.Mail@Example.com" }));
await back(f);
await sess(f.v);
ok(db.accounts.size === 1 && db.accounts.get(acct).m === "new.mail@example.com", "the same sub with a changed email: the account's email is updated");
f = await begin();
give(() => claims(f.nonce, { sub: "2222", email: "other@example.com" }));
await back(f);
const other = await sess(f.v);
ok(db.accounts.size === 2, "another sub: another account");
f = await begin();
give(() => claims(f.nonce, { email: "other@example.com" }));
await back(f);
await sess(f.v);
f = await begin();
give(() => claims(f.nonce, { email: "other@example.com" }));
ok(db.accounts.size === 2, "a changed email that another account has does not make two accounts");
await back(f);
ok(db.accounts.size === 2 && db.accounts.get(acct).m === "new.mail@example.com", "a changed email another account already has is not taken over");
// Another provider's account with the same checked email: joined by email.
db.accounts.set("legacy", { m: "legacy@example.com", l: "en", f: null, c: 1, t: Date.now() });
db.identities.set("microsoft|9", { a: "legacy", t: 1 });
f = await begin();
give(() => claims(f.nonce, { sub: "7777", email: "legacy@example.com" }));
await back(f);
ok(db.accounts.size === 3 && db.identities.get("google|7777").a === "legacy" && db.identities.has("microsoft|9"), "a new sub of another provider with a verified email of an existing account joins that account");
db.accounts.delete("legacy"); db.identities.delete("microsoft|9"); db.identities.delete("google|7777");
// The same provider with a new sub on an address that already has an account: fail closed with "taken". Nothing
// changes: the old identity, family link and sessions stay, and no account id is ever handed to someone else.
f = await begin();
give(() => claims(f.nonce, { sub: "6001", email: "reuse@example.com" }));
await back(f);
const oldHolder = await sess(f.v);
const reuseId = [...db.accounts].find(([, a]) => a.m === "reuse@example.com")[0];
db.accounts.get(reuseId).f = ID;
f = await begin();
give(() => claims(f.nonce, { sub: "6002", email: "reuse@example.com" }));
const nAcc = db.accounts.size, nSes = db.sessions.size;
const taken = await back(f);
ok(taken.n === 303 && word(taken.loc) === "taken" && /Max-Age=0/.test(taken.set), "the same provider with a new sub and an owned email: back with #signin=taken");
ok(!db.identities.has("google|6002") && db.identities.get("google|6001").a === reuseId && db.accounts.get(reuseId).f === ID && db.accounts.size === nAcc && db.sessions.size === nSes,
  "taken: no identity, account, family link or session changed");
ok((await ac("/auth/me", { s: oldHolder.j.s })).n === 200 && (await sess(f.v)).n === 404, "taken: the old session still works and the new sign-in gives no session");
for (const [h, x] of db.sessions) if (x.a === reuseId) db.sessions.delete(h);
db.accounts.delete(reuseId); db.identities.delete("google|6001");
db.states.clear();

// Two Google accounts with the same checked email at the same moment: one loopy account never gets both
// (the unique index on identities (a, p) refuses the second; nothing else changes for it).
{
  db.accounts.set("shared", { m: "dup@example.com", l: "en", f: null, c: 1, t: 1 });
  db.identities.set("microsoft|1", { a: "shared", t: 1 });
  const f1 = await begin(), f2 = await begin();
  // Both callbacks wait at Google's answer until both are there, then run side by side.
  let waiting = 0, release; const gate = new Promise(r => { release = r; });
  tokenReply = async p => { if (++waiting === 2) release(); await gate; const n = p.get("code") === "code-1" ? f1.nonce : f2.nonce; const sub = p.get("code") === "code-1" ? "7101" : "7102";
    return new Response(JSON.stringify({ id_token: idToken(claims(n, { sub, email: "dup@example.com" })) }), { status: 200 }); };
  const [r1, r2] = await Promise.all([back(f1, { code: "code-1" }), back(f2, { code: "code-2" })]);
  const words = [word(r1.loc), word(r2.loc)].sort().join();
  ok(words === "done,err", "two Google accounts with one email at once: one is done, the other ends in err (got " + words + ")");
  ok([...db.identities].filter(([k, x]) => x.a === "shared" && k.startsWith("google|")).length === 1, "that loopy account has one Google identity");
  for (const [k, x] of [...db.identities]) if (x.a === "shared") db.identities.delete(k);
  db.accounts.delete("shared"); db.states.clear();
}
// A delete during a sign-in: a stale identity does not lock the person out, and a delete while the account is
// being updated leaves no identity behind.
{
  db.identities.set("google|9001", { a: "gone", t: 1 });
  f = await begin();
  give(() => claims(f.nonce, { sub: "9001", email: "stale@example.com" }));
  const st = await back(f);
  const sid = [...db.accounts].find(([, a]) => a.m === "stale@example.com");
  ok(word(st.loc) === "done" && sid && db.identities.get("google|9001").a === sid[0], "a stale identity (its account is gone) is replaced: the sign-in works");
  // delete while the callback is between the identity and the account update
  let hook = null;
  const hooked = { ...aenv, GROWNUPS: { prepare: q => { const x = db.prepare(q);
    if (/^UPDATE accounts SET t = \?, l = \?/.test(q)) { const run = x.run; x.run = async () => { if (hook) { const h = hook; hook = null; await h(); } return run(); }; }
    return x; }, batch: l => db.batch(l) } };
  const g1 = await begin();
  hook = async () => { const s2 = [...db.sessions].find(([, x]) => x.a === sid[0]); if (!s2) { db.sessions.set("tmp", { a: sid[0], e: Date.now() + 1e6 }); } db.accounts.delete(sid[0]); };
  give(() => claims(g1.nonce, { sub: "9001", email: "stale@example.com" }));
  db.identities.set("google|9001", { a: sid[0], t: 1 });
  db.accounts.set(sid[0], { m: "stale@example.com", l: "en", f: null, c: 1, t: 1 });
  const gone = await back(g1, { env: hooked });
  ok(word(gone.loc) === "err" && !db.identities.has("google|9001") && !db.accounts.has(sid[0]), "delete during a sign-in: it ends in err and Google's number is not kept");
  f = await begin();
  give(() => claims(f.nonce, { sub: "9001", email: "stale@example.com" }));
  ok(word((await back(f)).loc) === "done", "after that delete a new sign-in works");
  // the nightly job clears rows left behind
  db.identities.set("google|9002", { a: "nobody", t: 1 }); db.sessions.set("orphan", { a: "nobody", e: Date.now() + 1e6 });
  await worker.scheduled({}, aenv);
  ok(!db.identities.has("google|9002") && !db.sessions.has("orphan"), "the nightly job removes identities and sessions whose account is gone");
  const mine = [...db.accounts].filter(([, a]) => a.m === "stale@example.com").map(([id]) => id);
  for (const [k, x] of [...db.identities]) if (mine.includes(x.a)) db.identities.delete(k);
  for (const [k, x] of [...db.sessions]) if (mine.includes(x.a)) db.sessions.delete(k);
  for (const id of mine) db.accounts.delete(id);
}
db.states.clear();

// A database that fails at the start: back home with #signin=err, no cookie.
{
  const broken = { ...aenv, GROWNUPS: { prepare: q => (/signin_state/.test(q) ? { bind: () => ({ run: async () => { throw new Error("D1 down"); } }) } : db.prepare(q)), batch: l => db.batch(l) } };
  const bf = await begin({ env: broken });
  ok(bf.r.status === 302 && word(bf.loc) === "err" && bf.loc.startsWith(HOME) && !bf.set, "start: a database failure goes home with #signin=err and no cookie");
}
// A session that pruning would remove is not returned: 503 and nothing kept.
{
  f = await begin();
  give(() => claims(f.nonce, { sub: "8801", email: "prune@example.com" }));
  await back(f);
  const pid2 = [...db.accounts].find(([, a]) => a.m === "prune@example.com")[0];
  for (let i = 0; i < 10; i++) db.sessions.set("p" + i, { a: pid2, e: Date.now() + 91 * 86400000 });
  const n0 = db.sessions.size;
  const pr = await sess(f.v);
  ok(pr.n === 503 && db.sessions.size === n0, "session: one that pruning would remove is 503 and nothing is kept");
  for (const [h, x] of db.sessions) if (x.a === pid2) db.sessions.delete(h);
  db.accounts.delete(pid2); db.identities.delete("google|8801");
}
db.states.clear();

// /auth/me, link, unlink, out
r = await ac("/auth/me", { s: S1 });
ok(r.n === 200 && r.j.m === "new.mail@example.com" && r.j.f === null && r.j.p === "google" && Object.keys(r.j).join() === "p,m,t,f,k,kp", "me: with a session gives the account");
ok((await ac("/auth/me", { s: "short" })).n === 400 && (await ac("/auth/me", { s: newV() })).n === 401, "me: a bad session is 400, an unknown one 401");
ok((await ac("/auth/me", { s: S1, f: ID, w: OTHER })).n === 403 && db.accounts.get(acct).f === null, "me: linking with the wrong write key: 403");
ok((await ac("/auth/me", { s: S1, f: ID })).n === 400 && (await ac("/auth/me", { s: S1, f: "nope", w: KEY })).n === 400, "me: a link without the write key or with a bad id: 400");
ok((await ac("/auth/me", { s: S1, f: "00000000000000000000000000000000", w: KEY })).n === 403, "me: a link to a family that is not there: 403");
r = await ac("/auth/me", { s: S1, f: ID, w: KEY });
ok(r.n === 200 && r.j.f === ID && db.accounts.get(acct).f === ID, "me: linking with the family's write key works");
ok(JSON.stringify([...db.grownups]) === grownupsBefore, "me: linking changes no grownups row");
r = await ac("/auth/me", { s: S1, f: "" });
ok(r.n === 200 && r.j.f === null && db.accounts.get(acct).f === null, "me: f empty text unlinks");
await ac("/auth/me", { s: S1, f: ID, w: KEY });
ok((await ac(`/f/${ID}?del=1`, { k: KEY })).n === 200 && db.accounts.get(acct).f === null, "deleting the family copy clears an account's family link");
await call("POST", `/f/${ID}`, { k: KEY, b: copy(8) });
await ac("/auth/me", { s: S1, f: ID, w: KEY });
db.rows.get(ID).t = Date.now() - 401 * 86400000;
await worker.scheduled({}, aenv);
ok(!db.rows.has(ID) && db.accounts.get(acct).f === null, "the nightly job clears an account's link when the copy expires");
await call("POST", `/f/${ID}`, { k: KEY, b: copy(8) });
const hS1 = await sha("loopy-session:" + S1);
db.sessions.get(hS1).e = Date.now() - 1;
ok((await ac("/auth/me", { s: S1 })).n === 401 && !db.sessions.has(hS1), "me: an expired session is 401 and its row goes");
ok((await ac("/auth/out", { s: again.j.s })).n === 200 && !db.sessions.has(await sha("loopy-session:" + again.j.s)) && db.sessions.has(await sha("loopy-session:" + other.j.s)),
  "out: removes that one session only");
ok((await ac("/auth/me", { s: other.j.s })).n === 200, "out: the other account's session still works");
ok((await wf("GET", "/auth/me")).status === 405 && (await wf("POST", "/auth/nothing", {})).status === 404, "auth: GET /auth/me is 405, an unknown route 404");

// The 10 newest sessions are kept
for (let i = 0; i < 12; i++) { f = await begin(); give(() => claims(f.nonce, { sub: "4444", email: "many@example.com" })); await back(f); await sess(f.v); }
ok([...db.sessions.values()].filter(x => x.a === [...db.accounts].find(([, a]) => a.m === "many@example.com")[0]).length === 10, "an account keeps at most its 10 newest sessions");

// delete: the account, identities, sessions and the typed row with the same email; the family copy stays
f = await begin();
give(() => claims(f.nonce, { sub: "5555", email: "Parent@Example.com" }));
await back(f);
const parent = await sess(f.v);
ok(db.grownups.has("parent@example.com") && JSON.stringify([...db.grownups]) === grownupsBefore, "a typed Stay in touch row with the same email is still unchanged after signing in");
f = await begin();
give(() => claims(f.nonce, { sub: "5555", email: "Parent@Example.com" }));
await back(f);
const parent2 = await sess(f.v);
const pid = [...db.accounts].find(([, a]) => a.m === "parent@example.com")[0];
ok((await ac("/auth/delete", { s: newV() })).n === 401, "delete: an unknown session is 401");
ok((await ac("/auth/delete", { s: parent.j.s })).n === 200, "delete: with a session works");
ok(!db.accounts.has(pid) && ![...db.identities.values()].some(x => x.a === pid) && ![...db.sessions.values()].some(x => x.a === pid), "delete: the account, its identities and all its sessions are gone");
ok(!db.grownups.has("parent@example.com") && db.rows.has(ID), "delete: the Stay in touch row with the same email is gone, the family copy stays");
ok((await ac("/auth/me", { s: parent2.j.s })).n === 401, "delete: the other device's session is 401 now");
ok(db.accounts.size === 3 && [...db.accounts.values()].every(a => a.m !== "parent@example.com"), "delete: other accounts are untouched");

// Keep the family code with an account (issue #378): sealed under the Worker secret KEEP_KEY, a fake key here.
{
  const KEEPKEY = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const kenv = { ...aenv, KEEP_KEY: KEEPKEY };
  const CODE = "7K2M-QX9D-4HPT-W3RA";
  const SESSION = 90 * 86400000;
  const login = async (sub, mail, e = kenv) => {
    const g = await begin({ env: e });
    give(() => claims(g.nonce, { sub, email: mail }));
    await back(g, { env: e });
    const x = await ac("/auth/session", { v: g.v }, e);
    return { s: x.j.s, id: [...db.accounts].find(([, a]) => a.m === mail)[0], first: x };
  };
  const keep = (s, o, e = kenv) => ac("/auth/keep", { s, ...o }, e);
  const mk = () => call("POST", `/f/${ID}`, { k: KEY, b: copy(8) });
  if (!db.rows.has(ID)) await mk();
  const A = await login("k-1", "keep1@example.com");
  ok(A.first.j.k === null && A.first.j.kp === 1, "keep: a new session says nothing is kept and keeping is on");
  ok((await keep(newV(), { f: ID, w: KEY, c: CODE })).n === 401 && (await keep("short", { c: "" })).n === 400, "keep: an unknown session is 401, a bad one 400");
  // without KEEP_KEY: off
  ok((await keep(A.s, { f: ID, w: KEY, c: CODE }, aenv)).n === 503 && db.kept.size === 0, "keep: without KEEP_KEY it answers 503 and stores nothing");
  const noKey = await ac("/auth/me", { s: A.s }, aenv);
  ok(noKey.j.k === null && noKey.j.kp === 0, "me: without KEEP_KEY keeping is off (kp 0)");
  for (const bad of ["x".repeat(43).slice(1), "0000"]) ok((await keep(A.s, { f: ID, w: KEY, c: bad })).n === 400, "keep: a bad code is 400 (" + bad.slice(0, 4) + ")");
  ok((await keep(A.s, { f: "nope", w: KEY, c: CODE })).n === 400 && (await keep(A.s, { f: ID, c: CODE })).n === 400 && (await keep(A.s, { f: ID, w: KEY })).n === 400, "keep: a bad family id, no write key or no code is 400");
  ok((await keep(A.s, { f: ID, w: OTHER, c: CODE })).n === 403 && (await keep(A.s, { f: "00000000000000000000000000000000", w: KEY, c: CODE })).n === 403 && db.kept.size === 0, "keep: the wrong write key, or a family that is not there, is 403 and stores nothing");
  r = await keep(A.s, { f: ID, w: KEY, c: CODE });
  ok(r.n === 200 && r.j.k === ID && db.kept.size === 1, "keep: with the family's write key it is kept");
  const x1 = db.kept.get(A.id).x;
  ok(/^1\.[\w-]+\.[\w-]+$/.test(x1) && !x1.includes(CODE) && !x1.includes("7K2M") && !JSON.stringify([...db.kept]).includes(CODE), "keep: the stored text is sealed and does not hold the code");
  await keep(A.s, { f: ID, w: KEY, c: CODE });
  ok(db.kept.size === 1 && db.kept.get(A.id).x !== x1, "keep: one row per account, and a new seal each time");
  const meK = await ac("/auth/me", { s: A.s }, kenv);
  ok(meK.j.k === ID && meK.j.kp === 1 && !JSON.stringify(meK.j).includes("7K2M"), "me: gives the kept family id and never the code");
  // /auth/code
  r = await ac("/auth/code", { s: A.s }, kenv);
  ok(r.n === 200 && r.j.c === CODE && r.j.f === ID && r.h.get("Cache-Control") === "no-store", "code: a fresh session gets the kept code (never cached)");
  ok((await ac("/auth/code", { s: newV() }, kenv)).n === 401 && (await ac("/auth/code", { s: A.s }, aenv)).n === 503, "code: an unknown session is 401, no KEEP_KEY is 503");
  const hA = await sha("loopy-session:" + A.s);
  db.sessions.get(hA).e = Date.now() + SESSION - 11 * 60000;
  ok((await ac("/auth/code", { s: A.s }, kenv)).n === 403 && db.kept.has(A.id), "code: a session older than 10 minutes gets 403 and the row stays");
  db.sessions.get(hA).e = Date.now() + SESSION - 5 * 60000;
  ok((await ac("/auth/code", { s: A.s }, kenv)).n === 200, "code: a session 5 minutes old still works");
  // a row moved to another account does not open
  const B = await login("k-2", "keep2@example.com");
  ok((await ac("/auth/code", { s: B.s }, kenv)).n === 404, "code: nothing kept is 404");
  db.kept.set(B.id, { ...db.kept.get(A.id) });
  ok((await ac("/auth/code", { s: B.s }, kenv)).n === 404 && !db.kept.has(B.id) && db.kept.has(A.id), "code: a row moved to another account is 404 and is deleted");
  // a row moved to another family (that exists) does not open either: the family is part of the sealed extra data
  const FAM2 = "1".repeat(32);
  db.rows.set(FAM2, { ...db.rows.get(ID) });
  db.kept.set(A.id, { ...db.kept.get(A.id), f: FAM2 });
  ok((await ac("/auth/code", { s: A.s }, kenv)).n === 404 && !db.kept.has(A.id), "code: a row moved to another family is 404 and is deleted");
  db.rows.delete(FAM2);
  await keep(A.s, { f: ID, w: KEY, c: CODE });
  // a session that says it was made in the future is refused
  db.sessions.get(hA).e = Date.now() + SESSION + 5 * 60000;
  ok((await ac("/auth/code", { s: A.s }, kenv)).n === 403, "code: a session made in the future gets 403");
  db.sessions.get(hA).e = Date.now() + SESSION - 5 * 60000;
  // the account deleted between the session check and the write: no row is left, and the answer is 404
  {
    await keep(A.s, { c: "" });
    const racing = { ...kenv, GROWNUPS: { prepare: q => { const x = db.prepare(q);
      if (/^INSERT INTO kept/.test(q)) { const run = x.run; x.run = async () => { db.accounts.delete(A.id); return run(); }; }
      return x; }, batch: l => db.batch(l) } };
    const acc0 = db.accounts.get(A.id);
    r = await keep(A.s, { f: ID, w: KEY, c: CODE }, racing);
    ok(r.n === 404 && !db.kept.has(A.id), "keep: an account deleted meanwhile gets 404 and no row is left");
    db.accounts.set(A.id, acc0);
    await keep(A.s, { f: ID, w: KEY, c: CODE });
  }
  // a database error while reading what is kept does not break a sign-in answer
  const flaky = { ...kenv, GROWNUPS: { prepare: q => /FROM kept WHERE a = \?/.test(q) && !/x FROM/.test(q) && /^SELECT f FROM kept/.test(q) ? { bind: () => ({ first: async () => { throw new Error("D1 down"); } }) } : db.prepare(q), batch: l => db.batch(l) } };
  r = await ac("/auth/me", { s: A.s }, flaky);
  ok(r.n === 200 && r.j.k === null && r.j.kp === 1, "me: a database error on the kept row still answers 200 with k null");
  // another KEEP_KEY: old rows do not open and are deleted
  const otherKey = { ...aenv, KEEP_KEY: btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))) };
  ok((await ac("/auth/code", { s: A.s }, otherKey)).n === 404 && !db.kept.has(A.id), "code: a changed KEEP_KEY gives 404 and the row is deleted");
  ok((await ac("/auth/code", { s: A.s }, { ...aenv, KEEP_KEY: "short" })).n === 503, "code: a KEEP_KEY that is not 32 bytes counts as off (503)");
  // family gone: the copy was deleted
  await keep(A.s, { f: ID, w: KEY, c: CODE });
  const famRow = db.rows.get(ID); db.rows.delete(ID);
  ok((await ac("/auth/code", { s: A.s }, kenv)).n === 404 && !db.kept.has(A.id), "code: when the family copy is gone it is 404 and the row is deleted");
  db.rows.set(ID, famRow);
  // Sign out keeps the code, so another device still gets it; untick deletes it (also without KEEP_KEY)
  await keep(A.s, { f: ID, w: KEY, c: CODE });
  ok((await ac("/auth/out", { s: A.s }, kenv)).n === 200 && db.kept.has(A.id), "sign out: ends the session and KEEPS the code");
  const A2 = await login("k-1", "keep1@example.com");
  r = await ac("/auth/code", { s: A2.s }, kenv);
  ok(r.n === 200 && r.j.c === CODE, "sign out: signing in again gets the code");
  ok((await keep(A2.s, { c: "" }, aenv)).n === 200 && !db.kept.has(A.id), "untick: deletes the row, even without KEEP_KEY");
  // Delete my account
  await keep(A2.s, { f: ID, w: KEY, c: CODE });
  ok((await ac("/auth/delete", { s: A2.s }, kenv)).n === 200 && db.kept.size === 0, "delete my account: the kept code goes too");
  // Turn off everywhere
  const C = await login("k-3", "keep3@example.com");
  await keep(C.s, { f: ID, w: KEY, c: CODE });
  ok((await call("POST", `/f/${ID}?del=1`, { k: OTHER })).n === 403 && db.kept.size === 1, "turn off everywhere: the wrong key deletes nothing");
  ok((await call("POST", `/f/${ID}?del=1`, { k: KEY })).n === 200 && db.kept.size === 0, "turn off everywhere: the kept code goes with the family copy");
  await mk();
  // The family copy expires
  await keep(C.s, { f: ID, w: KEY, c: CODE });
  db.rows.get(ID).t = Date.now() - 401 * 86400000;
  await worker.scheduled({}, kenv);
  ok(!db.rows.has(ID) && db.kept.size === 0, "the nightly job deletes the kept code when the family copy expires");
  await mk();
  // The account expires, and a row with no account is swept
  await keep(C.s, { f: ID, w: KEY, c: CODE });
  db.accounts.get(C.id).t = Date.now() - 731 * 86400000;
  db.kept.set("nobody", { f: ID, x: "1.a.b", t: 1 });
  await worker.scheduled({}, kenv);
  ok(!db.accounts.has(C.id) && db.kept.size === 0, "the nightly job deletes the kept code of an old account, and rows with no account");
  for (const [h, x] of [...db.sessions]) if (x.a === C.id || x.a === B.id) db.sessions.delete(h);
  for (const [k, x] of [...db.identities]) if (x.a === C.id || x.a === B.id) db.identities.delete(k);
  db.accounts.delete(B.id);
  db.states.clear();
}

// Nightly job
db.states.clear();
f = await begin();
db.states.get(await sha("loopy-state:" + f.state)).e = Date.now() - 1;
const oldId = [...db.accounts].find(([, a]) => a.m === "other@example.com")[0];
db.accounts.get(oldId).t = Date.now() - 731 * 86400000;
db.sessions.set("expired", { a: oldId, e: Date.now() - 1 });
await worker.scheduled({}, aenv);
ok(db.states.size === 0 && !db.sessions.has("expired"), "the daily job deletes expired sign-ins and sessions");
ok(!db.accounts.has(oldId) && ![...db.identities.values()].some(x => x.a === oldId) && ![...db.sessions.values()].some(x => x.a === oldId), "the daily job deletes accounts not signed in for 2 years, with their identities and sessions");
ok(db.accounts.size === 2, "the daily job keeps newer accounts");

// Caps
// A big night stays within the free plan's query allowance: 693 old copies and 250 old accounts are set-based, in chunks.
{
  const keep = { families: new Map(db.rows), accounts: new Map(db.accounts), identities: new Map(db.identities), sessions: new Map(db.sessions), kept: new Map(db.kept) };
  for (const m of [db.rows, db.accounts, db.identities, db.sessions, db.kept]) m.clear();
  const old = Date.now() - 800 * 86400000;
  for (let i = 0; i < 750; i++) {
    const fid = i.toString(16).padStart(32, "0");
    db.rows.set(fid, { k: "k", e: "e", b: "b", t: old });
    if (i >= 250) continue;
    db.accounts.set("old" + i, { m: "o" + i + "@example.com", l: "en", f: fid, c: 1, t: old });
    db.identities.set("google|o" + i, { a: "old" + i, t: old });
    db.sessions.set("s" + i, { a: "old" + i, e: Date.now() + 1000 });
    db.kept.set("old" + i, { f: fid, x: "1.a.b", t: old });
  }
  db.accounts.set("young", { m: "young@example.com", l: "en", f: "ffffffffffffffffffffffffffffffff", c: 1, t: Date.now() });
  db.identities.set("google|young", { a: "young", t: 1 });
  db.kept.set("young", { f: "ffffffffffffffffffffffffffffffff", x: "1.a.b", t: 1 });
  db.sessions.set("sy", { a: "young", e: Date.now() + 3600000 });   // an hour, so it stays live however slow the run
  let queries = 0, maxBound = 0;
  const counted = { prepare: q => { queries++; const p = db.prepare(q); return { bind: (...a) => { maxBound = Math.max(maxBound, a.length); p.bind(...a); return p; } }; }, batch: async l => { return db.batch(l); } };
  await worker.scheduled({}, { ...aenv, DB: counted, GROWNUPS: counted });
  ok(db.rows.size === 57 && db.accounts.size === 1 && db.identities.size === 1 && db.sessions.size === 1 && db.accounts.has("young"), "a big night: 693 of 750 old copies (the rest wait for the next night) and 250 old accounts go, with their identities and sessions; a young account stays");
  ok(db.kept.size === 1 && db.kept.has("young"), "a big night: kept codes of old copies and old accounts go, a young account's stays");
  ok(db.accounts.get("young").f === "ffffffffffffffffffffffffffffffff", "a big night: an account's link to a copy that is not expiring is kept");
  ok(queries <= 50, "a big night uses " + queries + " queries (at most 50)");
  ok(maxBound <= 100, "a big night binds at most " + maxBound + " values per statement (at most 100)");
  for (const [m, o] of [[db.rows, keep.families], [db.accounts, keep.accounts], [db.identities, keep.identities], [db.sessions, keep.sessions], [db.kept, keep.kept]]) { m.clear(); for (const [k, v] of o) m.set(k, v); }
}

// There is no cap on waiting sign-ins (a start is limited per address and a row expires after 10 minutes);
// a start deletes the rows that have expired.
db.states.set("old1", { c: "c1", b: "", p: "google", r: HOME, l: "en", v: "", n: "", a: null, e: Date.now() - 1 });
db.states.set("live1", { c: "c2", b: "", p: "google", r: HOME, l: "en", v: "", n: "", a: null, e: Date.now() + 60000 });
f = await begin();
ok(f.r.status === 302 && !db.states.has("old1") && db.states.has("live1") && db.states.size === 2, "start: an expired sign-in row is deleted, a live one stays");
db.states.clear();

// CORS and the rate limit
r = await ac("/auth/me", { s: newV() });
ok(r.h.get("Access-Control-Allow-Origin") === ORIGIN, "auth: the loopy site may read the answer");
const evil = await worker.fetch(new Request("https://sync.test/auth/me", { method: "POST", body: JSON.stringify({ s: newV() }), headers: { Origin: "https://evil.example" } }), aenv);
ok(!evil.headers.get("Access-Control-Allow-Origin"), "auth: another site may not read the answer");
const authLimited = { ...aenv, LIMIT: limiter(100), LIMIT_AUTH: limiter(0), LIMIT_AUTH_START: limiter(2), LIMIT_MAIL: limiter(100) };
const startFrom = async ip => (await worker.fetch(new Request("https://sync.test/auth/google/start?c=" + "A".repeat(43) + "&r=" + encodeURIComponent(HOME),
  { headers: { Origin: ORIGIN, Referer: ORIGIN + "/", "CF-Connecting-IP": ip } }), authLimited));
codes = [];
let lastLoc = "";
for (let i = 0; i < 4; i++) { const x = await startFrom("9.9.9.9"); codes.push(x.status); lastLoc = x.headers.get("Location") || ""; }
ok(codes.join() === "302,302,302,302" && lastLoc === HOME + "#signin=wait" && (await startFrom("9.9.9.9")).headers.get("Location") === HOME + "#signin=wait", "the 3rd sign-in start in a minute from one address goes home with a wait note (" + codes.join() + ")");
const cb = await worker.fetch(new Request("https://sync.test/auth/google/callback?state=x", { headers: { "CF-Connecting-IP": "9.9.9.9" } }), authLimited);
const post429 = await worker.fetch(new Request("https://sync.test/auth/me", { method: "POST", body: "{}", headers: { "CF-Connecting-IP": "9.9.9.9" } }), authLimited);
ok(cb.status === 302 && cb.headers.get("Location") === HOME + "#signin=wait" && /Max-Age=0/.test(cb.headers.get("Set-Cookie")) && post429.status === 429,
  "a callback over the limit goes home with a wait note and a cleared cookie; other /auth requests over the limit get 429");
ok(authLimited.LIMIT_AUTH_START.seen.get("9.9.9.9") === 5 && authLimited.LIMIT_AUTH.seen.get("9.9.9.9") === 2 && authLimited.LIMIT.seen.size === 0 && authLimited.LIMIT_MAIL.seen.size === 0, "the sign-in start is counted apart from the rest of /auth, the copies and the emails");

// A sign-in that Report a problem started (w=report): the NEW account is "no more news" from the start; others are as before.
{
  const mk = async (email, sub, w) => {
    const g = await begin({ w });
    give(() => claims(g.nonce, { email, sub }));
    const b = await back(g);
    const acc = [...db.accounts].find(([, r]) => r.m === email);
    return { done: word(b.loc) === "done", id: acc && acc[0], g };
  };
  db.states.clear();
  const rep = await mk("report-only@example.com", "8801", "report");
  ok(rep.done && rep.id && db.quiet.has(rep.id), "report sign-in: a new account made from Report a problem is on the quiet list (no news)");
  ok(db.reportIn.has(await sha("loopy-state:" + rep.g.state)), "report sign-in: the purpose is kept as a row for that one sign-in");
  const plain = await mk("plain-signin@example.com", "8802", undefined);
  ok(plain.done && plain.id && !db.quiet.has(plain.id), "report sign-in: a normal sign-in makes an account that gets news as before");
  const again = await mk("plain-signin@example.com", "8802", "report");
  ok(again.done && again.id === plain.id && !db.quiet.has(plain.id), "report sign-in: an account that already exists is not changed by a report sign-in");
  const other = await begin({ w: "something-else" });
  give(() => claims(other.nonce, { email: "other-w@example.com", sub: "8803" }));
  await back(other);
  const o = [...db.accounts].find(([, r]) => r.m === "other-w@example.com");
  ok(o && !db.quiet.has(o[0]), "report sign-in: any other w value is ignored");
  const nowMs = Date.now();
  db.reportIn.set("old", { e: nowMs - 1 }); db.reportIn.set("new", { e: nowMs + 3600000 });
  await worker.scheduled({}, aenv);
  ok(!db.reportIn.has("old") && db.reportIn.has("new"), "report sign-in: the nightly job removes old purpose rows");
  db.reportIn.clear(); db.states.clear();
  for (const [id] of [...db.accounts]) if (/@example.com$/.test(db.accounts.get(id).m) && /^(report-only|plain-signin|other-w)/.test(db.accounts.get(id).m)) { db.accounts.delete(id); db.quiet.delete(id); }
  for (const k of [...db.identities.keys()]) if (/\|88\d\d$/.test(k)) db.identities.delete(k);
  for (const k of [...db.sessions.keys()]) db.sessions.delete(k);
}

// ---- Sending news to the Stay in touch list (sync/news.js) ----
{
  const { parseNote, run: runTool } = await import("../tools/sync-news.mjs");
  const SEND = "s".repeat(40), MKEY = "m".repeat(40), HOST = "https://sync.test";
  const ndb = fakeD1();
  const base = { DB: ndb, GROWNUPS: ndb, ORIGINS: ORIGIN, HOMES: "https://amalrajvinoth.github.io/loopy/", NEWS_HOME: "https://loopykids.de/", MAIL_RETRY_MS: 1 };
  const full = { ...base, SEND_KEY: SEND, MAIL_KEY: MKEY, RESEND_API_KEY: "re_test", MAIL_FROM: "loopy <news@mail.example>", MAIL_TEST: "owner@example.com" };
  const NOTE = { id: "spring-2027", game: "math/plus-minus", mode: "dry", en: { subject: "New games", text: "Two new games are here." }, de: { subject: "Neue Spiele", text: "Zwei neue Spiele sind da." }, max: 100 };
  const nc = async (path, body, e = full, key = SEND, method = "POST", raw) => {
    const res = await worker.fetch(new Request(HOST + path, { method, body: raw !== undefined ? raw : body === undefined ? undefined : JSON.stringify(body),
      headers: { "Content-Type": "application/json", ...(key ? { Authorization: "Bearer " + key } : {}) } }), e);
    const text = await res.text();
    let j = null; try { j = JSON.parse(text); } catch (x) { /* a page */ }
    return { n: res.status, j, text, h: res.headers };
  };
  // A fake mail service that records every call. react(call) may answer for one call; the default is 200.
  const calls = []; let react = () => null; const bad = new Set();
  const realF = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const list = JSON.parse(init.body);
    const call = { url: String(url), headers: init.headers, list };
    calls.push(call);
    const forced = react(call);
    if (forced) return new Response(JSON.stringify(forced.body || {}), { status: forced.status });
    if (list.some(x => bad.has(x.to[0]))) return new Response(JSON.stringify({ name: "validation_error" }), { status: 422 });
    call.ok = true;
    return new Response(JSON.stringify({ data: list.map((x, i) => ({ id: "id" + i })) }), { status: 200 });
  };
  const sends = () => calls.flatMap(c => c.list);
  const reset = () => { calls.length = 0; react = () => null; bad.clear(); ndb.news.clear(); ndb.quiet.clear(); ndb.grownups.clear(); ndb.accounts.clear(); ndb.sessions.clear(); ndb.identities.clear(); };
  const person = (m, l) => ndb.grownups.set(m, { k: "k", l, t: Date.now(), f: null });
  const account = (id, m, l) => ndb.accounts.set(id, { m, l, f: null, c: 1, t: Date.now() });
  const sendNote = (extra = {}, e = full) => nc("/g/send", { ...NOTE, mode: "send", ...extra }, e);

  // Nothing set: 503 with the name, and nothing else is touched
  let n = await nc("/g/send", NOTE, base, "");
  ok(n.n === 503 && n.j.ready === false && n.j.missing.join() === "SEND_KEY", "news: no secrets: 503 and the missing name");
  ok((await nc("/g/send", NOTE, { ...base, SEND_KEY: "short" }, "short")).n === 503, "news: a SEND_KEY under 32 characters counts as missing");
  n = await nc("/g/bye?m=a%40b.com&t=" + "A".repeat(43), undefined, base, "", "GET");
  ok(n.n === 503 && /text\/html/.test(n.h.get("Content-Type")), "news: /g/bye without MAIL_KEY: a 503 page");
  ok((await nc("/g/send", undefined, full, SEND, "GET")).n === 405, "news: GET /g/send is 405");
  ok((await nc("/g/send", NOTE, full, "x".repeat(40))).n === 401 && (await nc("/g/send", NOTE, full, "")).n === 401, "news: a wrong or missing key is 401");
  n = await nc("/g/send", { ...NOTE, mode: "send" }, { ...base, SEND_KEY: SEND });
  ok(n.n === 503 && n.j.missing.join() === "MAIL_KEY,RESEND_API_KEY,MAIL_FROM", "news: send names every secret still missing (" + (n.j && n.j.missing) + ")");
  n = await nc("/g/send", { ...NOTE, mode: "test" }, { ...base, SEND_KEY: SEND });
  ok(n.n === 503 && n.j.missing.includes("MAIL_TEST"), "news: a test also needs MAIL_TEST");
  ok((await nc("/g/send", { ...NOTE, mode: "send" }, { ...full, MAIL_FROM: " " })).n === 503, "news: an empty MAIL_FROM is not ready");
  // Shapes
  ok((await nc("/g/send", { ...NOTE, id: "Bad Id" })).n === 400 && (await nc("/g/send", { ...NOTE, id: "a".repeat(41) })).n === 400, "news: a bad id is 400");
  ok((await nc("/g/send", { ...NOTE, en: { subject: "a\r\nBcc: x@y.z", text: "t" } })).n === 400, "news: a CR or LF in a subject is 400");
  ok((await nc("/g/send", { ...NOTE, de: { subject: "s".repeat(201), text: "t" } })).n === 400 && (await nc("/g/send", { ...NOTE, de: { subject: "s", text: "t".repeat(5001) } })).n === 400, "news: a subject over 200 or a text over 5000 is 400");
  ok((await nc("/g/send", { ...NOTE, de: undefined })).n === 400 && (await nc("/g/send", { ...NOTE, max: 101 })).n === 400 && (await nc("/g/send", { ...NOTE, max: 0 })).n === 400, "news: a missing part or a max out of 1..100 is 400");
  ok((await nc("/g/send", undefined, full, SEND, "POST", "{not json")).n === 400, "news: a body that is not JSON is 400");
  ok((await nc("/g/send", { ...NOTE, en: { subject: "s", text: "t".repeat(70000) } })).n === 413, "news: a body over 64 KB is 413");
  ok(calls.length === 0, "news: nothing above reached the mail service");
  // The game link
  ok((await nc("/g/send", { ...NOTE, game: undefined })).n === 400 && (await nc("/g/send", { ...NOTE, game: "../x" })).n === 400 && (await nc("/g/send", { ...NOTE, game: "math" })).n === 400
    && (await nc("/g/send", { ...NOTE, game: "Math/Plus Minus" })).n === 400, "news: a note without a game folder, or with a bad one, is 400");
  n = await nc("/g/send", NOTE);
  ok(n.n === 200 && /\n\nPlay it here: https:\/\/loopykids\.de\/math\/plus-minus\/\n\n--\n/.test(n.j.preview.en.text) && /\n\nHier spielen: https:\/\/loopykids\.de\/math\/plus-minus\/\n\n--\n/.test(n.j.preview.de.text),
    "news: every mail links the new game on the site, above the footer, in both languages");
  n = await nc("/g/send", NOTE, { ...full, NEWS_HOME: "https://loopykids.de" });
  ok(/Play it here: https:\/\/loopykids\.de\/math\/plus-minus\/\n/.test(n.j.preview.en.text), "news: the link has one slash whether NEWS_HOME ends with one or not");
  n = await nc("/g/send", NOTE, { ...full, NEWS_HOME: "" });
  ok(/Play it here: https:\/\/amalrajvinoth\.github\.io\/loopy\/math\/plus-minus\/\n/.test(n.j.preview.en.text), "news: without NEWS_HOME the link uses the first address in HOMES");

  // Dry run
  reset();
  person("a@example.com", "en"); person("b@example.com", "de"); person("both@example.com", "en");
  account("acc1", "both@example.com", "de"); account("acc2", "c@example.com", "de"); account("acc3", "d@example.com", "en");
  ndb.quiet.set("acc3", { t: 1 });
  n = await nc("/g/send", { ...NOTE, mode: "whatever" }, { ...base, SEND_KEY: SEND, GROWNUPS: ndb });
  ok(n.n === 200 && n.j.en === 1 + 1 && n.j.de === 1 + 1 && n.j.total === 4, "news: dry run counts both tables, an email in both once, a quiet account never (" + JSON.stringify(n.j && [n.j.en, n.j.de, n.j.total]) + ")");
  ok(calls.length === 0 && ndb.news.size === 0, "news: a dry run (any mode but send and test) calls no mail service and writes no log row");
  ok(/\/g\/bye\?m=name%40example\.org&t=x{43}&l=de/.test(n.j.preview.de.text) && /Unsubscribe|Abmelden/.test(n.j.preview.en.text + n.j.preview.de.text), "news: the preview shows the footer with a placeholder address");
  ok(![...ndb.grownups.keys(), ...[...ndb.accounts.values()].map(a => a.m)].some(m => n.text.includes(m)), "news: the dry answer lists no address");

  // Test send
  n = await nc("/g/send", { ...NOTE, mode: "test" });
  ok(n.n === 200 && n.j.sent === 2 && calls.length === 1 && calls[0].list.length === 2 && calls[0].list.every(x => x.to.join() === "owner@example.com") && ndb.news.size === 0, "news: a test sends one English and one German mail to MAIL_TEST only, and writes no log row");
  ok(calls[0].list[0].subject === "[test] New games" && calls[0].list[1].subject === "[test] Neue Spiele", "news: the test mails are marked");
  ok(calls[0].url === "https://api.resend.com/emails/batch" && calls[0].headers.Authorization === "Bearer re_test" && /^loopy-test-/.test(calls[0].headers["Idempotency-Key"]), "news: the mail service is called with the key and an idempotency key");
  reset();

  // A real send: 3 typed (2 en, 1 de), 3 accounts (one also typed, one quiet)
  person("a@example.com", "en"); person("b@example.com", "de"); person("both@example.com", "en");
  account("acc1", "both@example.com", "de"); account("acc2", "c@example.com", "de"); account("acc3", "d@example.com", "en");
  ndb.quiet.set("acc3", { t: 1 });
  n = await sendNote({ max: 2 });
  ok(n.n === 200 && n.j.sent === 2 && n.j.planned === 4 && n.j.done === false && n.j.failed === 0, "news: the first page of 2 (" + JSON.stringify(n.j) + ")");
  ok(JSON.stringify(Object.keys(n.j).sort()) === JSON.stringify(["batch", "done", "failed", "id", "planned", "sent"]), "news: a send answer holds counts and the id only");
  const firstKey = calls[0].headers["Idempotency-Key"];
  n = await sendNote({ max: 2 });
  ok(n.n === 200 && n.j.sent === 3 && n.j.done === false, "news: the page after: phase 1 is drained, the list moves on (" + JSON.stringify(n.j) + ")");
  n = await sendNote({ max: 2 });
  ok(n.n === 200 && n.j.sent === 4 && n.j.done === true && n.j.planned === 4, "news: phase 2 sends the signed-in account that is not typed and not quiet, then it is done (" + JSON.stringify(n.j) + ")");
  const all = sends();
  ok(all.map(x => x.to[0]).sort().join() === "a@example.com,b@example.com,both@example.com,c@example.com", "news: everyone got exactly one mail, an email in both tables once, the quiet account none");
  const by = m => all.find(x => x.to[0] === m);
  ok(by("a@example.com").subject === "New games" && by("b@example.com").subject === "Neue Spiele" && by("c@example.com").subject === "Neue Spiele" && by("both@example.com").subject === "New games", "news: each mail is in the person's language");
  ok(/saved this email under Grown-ups in loopy's Settings/.test(by("a@example.com").text) && /^Two new games are here\./.test(by("a@example.com").text) && /unter Für Erwachsene/.test(by("b@example.com").text) && /Hier abmelden/.test(by("c@example.com").text) && /signed in to loopy with Google/.test(by("both@example.com").text) === false && /Du hast|dich bei loopy mit Google angemeldet/.test(by("c@example.com").text), "news: each footer is in the person's language");
  ok(all.every(x => x.from === "loopy <news@mail.example>" && x.headers["List-Unsubscribe-Post"] === "List-Unsubscribe=One-Click" && /^<https:\/\/loopykids\.de\/g\/bye\?m=[^&]+&t=[A-Za-z0-9_-]{43}&l=(en|de)>$/.test(x.headers["List-Unsubscribe"])), "news: every mail has a List-Unsubscribe link on the site's own address (NEWS_HOME) and the one-click header");
  ok(all.every(x => x.text.includes(x.headers["List-Unsubscribe"].slice(1, -1))), "news: the same link is in the text");
  n = await nc("/g/send", NOTE, { ...full, NEWS_HOME: "" });
  ok(n.j.preview.en.text.includes("https://sync.test/g/bye?m="), "news: without NEWS_HOME the unsubscribe link stays on the Worker's own address");
  n = await nc("/g/send", NOTE, { ...full, NEWS_HOME: "http://loopykids.de/" });
  ok(n.j.preview.en.text.includes("https://sync.test/g/bye?m="), "news: a NEWS_HOME that is not https never sets the unsubscribe link address");
  ok(calls.every(c => c.headers["Idempotency-Key"].length <= 256) && new Set(calls.map(c => c.headers["Idempotency-Key"])).size === calls.length && /^loopy-spring-2027-1-0$/.test(firstKey), "news: each page has its own idempotency key (" + firstKey + ")");
  ok(ndb.news.get("spring-2027").sent === 4 && ndb.news.get("spring-2027").done, "news: the log row holds counts and a finish time");
  ok(!/@/.test(JSON.stringify([...ndb.news.values()])), "news: the log row holds no address");
  n = await sendNote({ max: 2 });
  ok(n.n === 409 && n.j.why === "done" && calls.length === 3, "news: a finished id is 409 done, nothing sent");
  n = await sendNote({ en: { subject: "Other", text: "other" } });
  ok(n.n === 409 && n.j.why === "text", "news: the same id with other text is 409 text");

  // The unsubscribe link of a mail
  const link = new URL(by("c@example.com").headers["List-Unsubscribe"].slice(1, -1));
  const bye = (method, search = link.search, e = full, extra = {}) => worker.fetch(new Request(HOST + "/g/bye" + search, { method, headers: extra }), e);
  let page = await bye("GET");
  let html = await page.text();
  ok(page.status === 200 && /<form method="post"/.test(html), "news: GET /g/bye shows a button");
  ok(!/example\.com/.test(html.replace(/action="[^"]*"/, "")) && ndb.accounts.has("acc2") && !ndb.quiet.has("acc2"), "news: GET /g/bye shows no email and deletes nothing");
  const csp = page.headers.get("Content-Security-Policy");
  const styleText = /<style>([^<]*)<\/style>/.exec(html)[1];
  const want = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(styleText)))));
  ok(csp.includes("default-src 'none'") && csp.includes("style-src 'sha256-" + want + "'") && csp.includes("form-action 'self'") && csp.includes("frame-ancestors 'none'") && csp.includes("base-uri 'none'") && !/style="/.test(html), "news: the page's policy allows only its own style (hash matches)");
  ok(page.headers.get("Cache-Control") === "no-store" && page.headers.get("X-Content-Type-Options") === "nosniff" && page.headers.get("Referrer-Policy") === "no-referrer", "news: the page is never stored, sniffed or leaks a referrer");
  ok(/lang="de"/.test(html) && /Keine News mehr/.test(html), "news: the page is German for l=de");
  const srcLogo = /var LOGO = '(<svg class="back-logo".*?<\/svg>)';/s.exec(readFileSync(new URL("../src/loopy.js", import.meta.url), "utf8"))[1];
  const { LOGO: syncLogo } = await import("./logo.js");
  ok(syncLogo === srcLogo, "news: sync/logo.js is the same picture as LOGO in src/loopy.js");
  ok(/<main><svg class="logo" viewBox="[^"]+" role="img" aria-label="loopy">/.test(html) && !/back-logo|lbk/.test(html) && !/<script|<img|<link|http/.test(html.replace(/href="[^"]*"|action="[^"]*"/g, "")), "news: the page shows the loopy logo inline (own ids, no outside file, no script)");
  ok((await (await bye("GET", link.search.replace(/t=[^&]+/, "t=" + "A".repeat(43)))).text()).includes('class="logo"'), "news: the error page has the logo too");
  ok((await (await bye("GET", link.search.replace("l=de", "l=en"))).text()).includes("Stop the news"), "news: the page is English for l=en");
  // a bad token, a changed email: 400, nothing changes
  const badT = link.search.replace(/t=[^&]+/, "t=" + "A".repeat(43));
  ok((await bye("POST", badT)).status === 400 && (await bye("GET", badT)).status === 400 && (await bye("POST", link.search.replace("c%40", "x%40"))).status === 400 && (await bye("POST", "?m=c%40example.com&t=short")).status === 400, "news: a bad token or another email is a 400 page");
  ok(ndb.accounts.has("acc2") && !ndb.quiet.has("acc2") && ndb.grownups.size === 3, "news: a bad token changes nothing");
  ok(/href="https:\/\/loopykids\.de\/help\/"/.test(await (await bye("GET", badT)).text()), "news: the bad link page points to the Help page on the site's own address");
  ok(/href="https:\/\/amalrajvinoth\.github\.io\/loopy\/help\/"/.test(await (await bye("GET", badT, { ...full, NEWS_HOME: "" })).text()), "news: without NEWS_HOME the Help page is the first address in HOMES");
  ok((await bye("POST", link.search, full, { "Content-Length": "5000" })).status === 413, "news: a big unsubscribe body is 413");
  // a good POST (the button, or a mail app's one-click): the account stays, it is remembered as quiet
  page = await bye("POST");
  ok(page.status === 200 && /Erledigt/.test(await page.text()) && ndb.accounts.has("acc2") && ndb.quiet.has("acc2"), "news: POST with a good token: the account stays and is marked quiet");
  const typed = new URL(by("b@example.com").headers["List-Unsubscribe"].slice(1, -1));
  ok((await bye("POST", typed.search)).status === 200 && !ndb.grownups.has("b@example.com"), "news: POST deletes the typed row");
  // an address that was mailed once and then asks twice: the same 200 page both times
  ndb.grownups.set("ghost@example.com", { k: "k", l: "en", t: 1, f: null });
  const gt = (await nc("/g/send", { ...NOTE, id: "ghost-note", mode: "send", max: 100 })).j && sends().find(x => x.to[0] === "ghost@example.com");
  const gl = new URL(gt.headers["List-Unsubscribe"].slice(1, -1));
  const r1 = await bye("POST", gl.search), t1 = await r1.text();
  const r2 = await bye("POST", gl.search), t2 = await r2.text();
  ok(r1.status === 200 && r2.status === 200 && t1 === t2 && !ndb.grownups.has("ghost@example.com"), "news: an email already off the list gets the same 200 page");
  ok((await bye("PUT")).status === 405, "news: PUT /g/bye is 405");

  // Delete my account and the nightly job clear quiet
  ndb.quiet.set("gone", { t: 1 });
  await worker.scheduled({}, { ...full });
  ok(!ndb.quiet.has("gone") && ndb.quiet.has("acc2"), "news: the nightly job clears quiet rows of accounts that are gone, and keeps the others");
  await ndb.sessions.set(await sha("loopy-session:" + "S".repeat(43)), { a: "acc2", e: Date.now() + 1e6 });
  r = await worker.fetch(new Request(HOST + "/auth/delete", { method: "POST", body: JSON.stringify({ s: "S".repeat(43) }) }), { ...full });
  ok(r.status === 200 && !ndb.accounts.has("acc2") && !ndb.quiet.has("acc2"), "news: Delete my account clears its quiet row");

  // Rate limit once, a quota, a mail error: the cursor never moves for a page that did not go
  reset();
  for (let i = 0; i < 5; i++) person("p" + i + "@example.com", i % 2 ? "de" : "en");
  let hits = 0;
  react = () => (hits++ === 0 ? { status: 429, body: { name: "rate_limit_exceeded" } } : null);
  n = await sendNote({ max: 100 });
  ok(n.n === 200 && n.j.sent === 5 && calls.length === 2 && calls[0].headers["Idempotency-Key"] === calls[1].headers["Idempotency-Key"], "news: a rate limit is retried once with the same idempotency key");
  reset();
  for (let i = 0; i < 5; i++) person("p" + i + "@example.com", "en");
  react = () => ({ status: 429, body: { name: "daily_quota_exceeded" } });
  n = await sendNote({ max: 3 });
  const cur = () => JSON.stringify([ndb.news.get("spring-2027").p, ndb.news.get("spring-2027").r, ndb.news.get("spring-2027").sent]);
  ok(n.n === 429 && n.j.why === "quota" && cur() === "[1,0,0]" && calls.length === 1, "news: a quota answer rolls the cursor back, answers 429 quota, and is not retried (" + cur() + ")");
  react = () => ({ status: 429, body: { name: "monthly_quota_exceeded" } });
  ok((await sendNote({ max: 3 })).n === 429, "news: the monthly quota is a 429 too");
  react = () => ({ status: 500, body: {} });
  n = await sendNote({ max: 3 });
  ok(n.n === 502 && n.j.why === "mail" && n.j.status === 500 && cur() === "[1,0,0]", "news: another mail error: 502, the cursor rolled back");
  calls.length = 0; react = () => null;
  n = await sendNote({ max: 3 });
  const key1 = calls[0].headers["Idempotency-Key"];
  ok(n.n === 200 && n.j.sent === 3 && key1 === "loopy-spring-2027-1-0", "news: the same page after a rollback goes out with the same idempotency key");

  // The lease: a call that dies leaves it, a call inside it is busy, a call after it sends the same page again
  reset();
  for (let i = 0; i < 4; i++) person("l" + i + "@example.com", "en");
  const SETTLE = /^UPDATE news SET p = \?, r = \?, done = \?, sent = sent/;
  const dying = { ...full, GROWNUPS: { prepare: q => { const x = ndb.prepare(q); if (SETTLE.test(q)) x.run = async () => { throw new Error("the Worker died"); }; return x; }, batch: l => ndb.batch(l) } };
  n = await sendNote({ max: 100 }, dying);
  const k1 = calls[0] && calls[0].headers["Idempotency-Key"];
  ok(n.n === 503 && calls.length === 1 && ndb.news.get("spring-2027").r === 0 && ndb.news.get("spring-2027").x > Date.now(), "news: a call that dies after sending leaves the cursor and a lease");
  n = await sendNote({ max: 100 });
  ok(n.n === 409 && n.j.why === "busy" && calls.length === 1, "news: a call inside the lease is 409 busy and sends nothing");
  ndb.news.get("spring-2027").x = Date.now() - 1;
  n = await sendNote({ max: 100 });
  ok(n.n === 200 && calls.length === 2 && calls[1].headers["Idempotency-Key"] === k1 && calls[1].list.length === 4 && n.j.sent === 4, "news: after the lease the same page goes out again with the same idempotency key, nothing skipped");
  ok(ndb.news.get("spring-2027").x === 0, "news: the lease is cleared when a call settles");
  // a call that lost its lease and was overtaken changes nothing
  reset();
  for (let i = 0; i < 3; i++) person("o" + i + "@example.com", "en");
  const overtaken = { ...full, GROWNUPS: { prepare: q => { const x = ndb.prepare(q); if (SETTLE.test(q)) { const run = x.run; x.run = async () => { ndb.news.get("spring-2027").r = 99; return run(); }; } return x; }, batch: l => ndb.batch(l) } };
  n = await sendNote({ max: 100 }, overtaken);
  ok(n.n === 409 && n.j.why === "busy" && ndb.news.get("spring-2027").sent === 0 && ndb.news.get("spring-2027").r === 99, "news: a call overtaken before it settles is 409 busy and adds nothing");
  // two calls at once: one works, the other is busy, the cursor moves once
  reset();
  for (let i = 0; i < 3; i++) person("t" + i + "@example.com", "en");
  const both = await Promise.all([sendNote({ max: 2 }), sendNote({ max: 2 })]);
  ok(both.map(x => x.n).sort().join() === "200,409" && ndb.news.get("spring-2027").sent === 2 && sends().length === 2, "news: two calls at once: one sends, one is busy, the cursor moves once");

  // A page of 100 works, and a bad address is split out
  reset();
  for (let i = 0; i < 100; i++) person("u" + String(i).padStart(3, "0") + "@example.com", i % 2 ? "de" : "en");
  n = await sendNote({ max: 100 });
  ok(n.n === 200 && n.j.sent === 100 && calls.length === 1 && calls[0].list.length === 100, "news: a page of 100 goes out in one mail-service call");
  reset();
  for (let i = 0; i < 100; i++) person("u" + String(i).padStart(3, "0") + "@example.com", "en");
  bad.add("u042@example.com");
  n = await sendNote({ max: 100 });
  ok(n.n === 200 && n.j.failed === 1 && n.j.sent === 99, "news: a 422 splits the page until the bad address stands alone: 99 sent and 1 failed (" + JSON.stringify(n.j) + ")");
  ok(calls.length === 15 && new Set(calls.map(c => c.headers["Idempotency-Key"])).size === calls.length, "news: one bad address in a page of 100 takes 15 calls, each with its own key (" + calls.length + ")");
  const taken = calls.filter(c => !c.list.some(x => x.to[0] === "u042@example.com")).flatMap(c => c.list);
  ok(taken.length === n.j.sent && !taken.some(x => x.to[0] === "u042@example.com"), "news: the sent count is the mails the service took, and the bad address is not among them");
  // Many bad addresses use up the call budget: the call stops at 30 calls with what is settled kept, and the next calls
  // finish the page, so only the bad addresses are failed
  reset();
  for (let i = 0; i < 100; i++) person("m" + String(i).padStart(3, "0") + "@example.com", "en");
  for (const i of [3, 17, 29, 41, 55, 62, 77, 88, 94, 99]) bad.add("m" + String(i).padStart(3, "0") + "@example.com");
  n = await sendNote({ max: 100 });
  ok(n.n === 502 && n.j.why === "mail" && calls.length <= 30 && ndb.news.get("spring-2027").sent + ndb.news.get("spring-2027").failed > 0, "news: ten bad addresses use up the 30 calls: the call stops with what is settled kept (" + calls.length + " calls)");
  let more = 0;
  while (n.n === 502 && more++ < 10) n = await sendNote({ max: 100 });
  const row = ndb.news.get("spring-2027");
  ok(n.n === 200 && row.sent === 90 && row.failed === 10, "news: the next calls finish the page: 90 sent, only the 10 bad addresses failed (" + JSON.stringify(n.j) + ", " + more + " more calls)");
  // Every address bad on a page of 10 or more is a mail problem, not bad addresses
  reset();
  for (let i = 0; i < 12; i++) person("w" + i + "@example.com", "en");
  react = () => ({ status: 422, body: { name: "invalid_from_address" } });
  n = await sendNote({ max: 100 });
  ok(n.n === 502 && n.j.why === "mail" && calls.length === 1 && cur() === "[1,0,0]", "news: a refused sender is 502 at once and nothing is skipped");
  react = () => ({ status: 422, body: { name: "validation_error" } });
  n = await sendNote({ max: 100 });
  ok(n.n === 502 && cur() === "[1,0,0]", "news: a whole page refused is 502 and rolled back, not counted as failed");

  // Permissive batch validation: the good mails go out, the bad ones come back by index and count as failed
  reset();
  for (let i = 0; i < 5; i++) person("v" + i + "@example.com", "en");
  react = () => ({ status: 200, body: { data: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }], errors: [{ index: 2, message: "invalid to" }] } });
  n = await sendNote({ max: 100 });
  ok(n.n === 200 && n.j.sent === 4 && n.j.failed === 1 && calls.length === 1 && calls[0].headers["x-batch-validation"] === "permissive", "news: a permissive answer with errors counts those mails as failed, the rest as sent, in one call");

  // A split page that stops part way keeps what went out: the cursor moves, the counts are added, and the rest follows
  reset();
  for (let i = 0; i < 100; i++) person("u" + String(i).padStart(3, "0") + "@example.com", "en");
  bad.add("u042@example.com");
  let quota = true;
  react = c => (quota && c.list.length === 50 && c.list.some(x => x.to[0] === "u070@example.com") ? { status: 429, body: { name: "daily_quota_exceeded" } } : null);
  n = await sendNote({ max: 100 });
  const part = ndb.news.get("spring-2027");
  ok(n.n === 429 && n.j.why === "quota" && part.sent + part.failed > 0 && part.sent + part.failed < 100 && part.failed >= 1, "news: a quota stop after part of a split page keeps that part (" + part.sent + " sent, " + part.failed + " failed)");
  quota = false;
  for (let i = 0; i < 5 && !(ndb.news.get("spring-2027").done); i++) n = await sendNote({ max: 100 });
  const fin = ndb.news.get("spring-2027");
  ok(fin.done && fin.sent + fin.failed === 100 && fin.sent >= 87, "news: the next run carries on from there and finishes (" + fin.sent + " sent, " + fin.failed + " failed)");
  const got = calls.filter(c => c.ok).flatMap(c => c.list.map(x => x.to[0]));
  ok(new Set(got).size === got.length && got.length === fin.sent, "news: no address is mailed twice across the stop and the next run (" + got.length + " accepted)");

  // Budget: one send call stays within a few D1 queries (the free plan allows 50 subrequests a call)
  reset();
  for (let i = 0; i < 5; i++) person("z" + i + "@example.com", "en");
  let queries = 0;
  const counted = { prepare: q => { queries++; return ndb.prepare(q); }, batch: l => ndb.batch(l) };
  n = await sendNote({ max: 100 }, { ...full, GROWNUPS: counted });
  ok(n.n === 200 && queries <= 8 && calls.length === 1, "news: a first send call makes " + queries + " D1 queries (at most 8) and 1 mail-service call");

  // No answer holds an address
  ok(!/@/.test(JSON.stringify(n.j)), "news: no /g/send answer holds an @");

  // The tool
  reset();
  person("t1@example.com", "en"); person("t2@example.com", "de"); account("t3", "t3@example.com", "en");
  const note = "game: math/plus-minus\n=== en ===\nSubject: Hello\nFirst line.\n\nSecond line.\n=== de ===\nSubject: Hallo\nErste Zeile.\n";
  const parsed = parseNote(note);
  ok(parsed.game === "math/plus-minus" && parsed.en.subject === "Hello" && parsed.en.text === "First line.\n\nSecond line." && parsed.de.subject === "Hallo", "tool: reads both parts of a note");
  ok([ "=== en ===\nSubject: x\ny", "=== en ===\nno subject\n=== de ===\nSubject: a\nb", "=== en ===\nSubject: x\ny\n=== en ===\nSubject: x\ny\n=== de ===\nSubject: a\nb" ].every(t => { try { parseNote(t); return false; } catch (e) { return true; } }), "tool: a note missing a part, a subject or with a part twice is refused");
  const toWorker = (url, init) => worker.fetch(new Request(url, init), full);
  const out = [], say = l => out.push(l);
  const files = { "docs/news/tool-note.md": note, "src/loopy.js": 'Loopy.syncHost = "sync.test";' };
  const t = (o) => { out.length = 0; return runTool({ file: "docs/news/tool-note.md", key: SEND, read: f => files[f], say, ...o, fetchFn: (u, i) => realToWorker(u, i) }); };
  const realToWorker = (u, i) => (new URL(String(u)).hostname === "sync.test" ? toWorker(u, i) : realF(u, i));
  globalThis.fetch = ((orig) => async (u, i) => (new URL(String(u)).hostname === "api.resend.com" ? orig(u, i) : toWorker(u, i)))(globalThis.fetch);
  // News goes out only for a new game: the note must name a game folder that exists
  files["docs/news/no-game.md"] = note.replace("game: math/plus-minus\n", ""); files["docs/news/bad-game.md"] = note.replace("math/plus-minus", "math/not-a-game"); files["docs/news/up.md"] = note.replace("math/plus-minus", "../etc/passwd");
  const before = calls.length;
  ok(await t({ file: "docs/news/no-game.md" }) === 1 && /News goes out only for a new game/.test(out.join()), "tool: a note with no game line is refused in plain words");
  ok(await t({ file: "docs/news/bad-game.md" }) === 1 && /not a game folder/.test(out.join()) && await t({ file: "docs/news/up.md" }) === 1 && /News goes out only for a new game/.test(out.join()), "tool: a game folder that does not exist, or a path out of the repo, is refused");
  ok(await t({ file: "docs/news/no-game.md", mode: "send" }) === 1 && calls.length === before && ndb.news.size === 0, "tool: a refused note calls no server");
  ok(await t({}) === 0 && /Dry run for the game math\/plus-minus: 2 English, 1 German, 3 in all/.test(out.join()) && sends().length === 0, "tool: a dry run prints counts and sends nothing (" + out.join(" | ") + ")");
  ok(await t({ mode: "test" }) === 0 && /Test sent for the game math\/plus-minus: 2/.test(out.join()) && sends().length === 2, "tool: a test send");
  ok(sends().every(x => /Play it here: https:\/\/loopykids\.de\/math\/plus-minus\/|Hier spielen: https:\/\/loopykids\.de\/math\/plus-minus\//.test(x.text)), "tool: the mails it sends carry the game link from the note's game line");
  calls.length = 0;
  ok(await t({ mode: "send", max: 2 }) === 0 && sends().length === 2 && /Stopped after 2/.test(out.join()) && !ndb.news.get("tool-note").done, "tool: a send stops at max");
  ok(await t({ mode: "send", max: 100 }) === 0 && /Finished\. 3 sent, 0 failed, of 3 planned/.test(out.join()) && sends().length === 3 && ndb.news.get("tool-note").done, "tool: the next run carries on and finishes, every address mailed once (" + out.join(" | ") + ")");
  ok(await t({ mode: "send" }) === 0 && /already sent/.test(out.join()), "tool: a finished note says so");
  ok(!/@/.test(out.join("\n")), "tool: the log has no address");
  reset();
  person("q1@example.com", "en"); person("q2@example.com", "en");
  react = () => ({ status: 429, body: { name: "daily_quota_exceeded" } });
  ok(await t({ mode: "send" }) === 0 && /Carry on tomorrow/.test(out.join()), "tool: a quota stops with carry on tomorrow");
  ok(await t({ key: "wrong".repeat(10) }) === 1 && /not accepted/.test(out.join()), "tool: a wrong key");
  out.length = 0;
  ok(await runTool({ file: "docs/news/missing.md", key: SEND, read: f => { if (!(f in files)) throw Object.assign(new Error("ENOENT: no such file, open '" + f + "'"), { code: "ENOENT" }); return files[f]; }, say, fetchFn: async () => new Response("{}", { status: 200 }) }) === 1
    && /There is no note file docs\/news\/missing\.md\./.test(out.join()) && !/ENOENT/.test(out.join()), "tool: a note file that is not there says so in plain words, not ENOENT");
  ok(await t({ file: "docs/other.md" }) === 1 && await t({ key: "" }) === 1 && await t({ max: 0 }) === 1, "tool: a bad file, no key or a bad max stops at once");
  ok(await runTool({ file: "docs/news/tool-note.md", key: SEND, read: f => files[f], say, fetchFn: async () => new Response("{}", { status: 503 }) }) === 1, "tool: a 503 stops");
  for (const mode of ["dry", "send"]) {
    out.length = 0;
    const code = await runTool({ file: "docs/news/tool-note.md", mode, key: SEND, read: f => files[f], say, fetchFn: async () => new Response(JSON.stringify({ why: "db" }), { status: 503 }) });
    ok(code === 1 && /database did not answer.*again in a minute/.test(out.join()) && !/Still missing/.test(out.join()), "tool: a 503 from the database says so, with no empty missing list (" + mode + ")");
  }
  out.length = 0;
  await runTool({ file: "docs/news/tool-note.md", key: SEND, read: f => files[f], say, fetchFn: async () => new Response(JSON.stringify({ ready: false, missing: ["MAIL_KEY"] }), { status: 503 }) });
  ok(/Not ready\. Still missing: MAIL_KEY/.test(out.join()), "tool: a 503 with names still lists them");
  globalThis.fetch = realF;
  reset();
}

// ---- Report a problem by mail (sync/report.js) ----
{
  const rdb = fakeD1();
  const MKEY = "m".repeat(40), TO = "info@example.org", PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";   // a real 1 × 1 PNG
  const renv = { DB: rdb, GROWNUPS: rdb, ORIGINS: ORIGIN, MAIL_KEY: MKEY, RESEND_API_KEY: "re_test", MAIL_FROM: "loopy <news@mail.example>", REPORT_TO: TO, REPORT_FROM: "loopy <reports@mail.example>", REPORT_BITS: "10", MAIL_RETRY_MS: 1 };
  const said = [];
  const rq = async (method, path, body, e = renv, origin = ORIGIN, raw) => {
    const res = await worker.fetch(new Request("https://sync.test" + path, { method, body: raw !== undefined ? raw : body === undefined ? undefined : JSON.stringify(body),
      headers: { Origin: origin, "Content-Type": "text/plain" } }), e);
    const t = await res.text(); said.push(t);
    return { n: res.status, j: t ? JSON.parse(t) : null, h: res.headers };
  };
  // The page's side of the puzzle: find n so the first d bits of SHA-256(c:n) are zero.
  const solve = async (c, d) => {
    for (let n = 0; ; n++) {
      const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(c + ":" + n)));
      let z = true; for (let i = 0; i < d; i++) if (h[i >> 3] & (0x80 >> (i & 7))) { z = false; break; }
      if (z) return String(n);
    }
  };
  const fresh = async () => { const p = await rq("GET", "/report/puzzle"); return { c: p.j.c, n: await solve(p.j.c, p.j.d) }; };
  const hk = await crypto.subtle.importKey("raw", new TextEncoder().encode(MKEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signed = async ms => { const rand = "A".repeat(22); return ms + "." + rand + "." + b64u(new Uint8Array(await crypto.subtle.sign("HMAC", hk, new TextEncoder().encode("loopy-puzzle:" + ms + "." + rand)))); };
  const note = (m, extra = {}) => ({ k: "answer", g: "math/plus-minus", t: "7 + 5 shows 11.\n**bold**", l: "en", m, ...extra });
  const go = async (body, e = renv) => rq("POST", "/report", { ...(await fresh()), ...body }, e);
  const today = () => new Date().toISOString().slice(0, 10);
  const count = k => (rdb.reportDay.get(today() + "|" + k) || { n: 0 }).n;
  const SES = "S".repeat(43);
  const acct = async (id, m, s) => { rdb.accounts.set(id, { m, l: "en", f: null, c: 1, t: Date.now() }); rdb.sessions.set(await sha("loopy-session:" + s), { a: id, e: Date.now() + 1e6 }); };

  // The mail service stand-in: records every call, answers with `answer`.
  const mails = []; let answer = () => new Response("{}", { status: 200 });
  const realF = globalThis.fetch;
  globalThis.fetch = async (url, init) => { mails.push({ url: String(url), headers: init.headers, body: JSON.parse(init.body) }); return answer(); };

  // Off until everything is set; another site is refused.
  for (const [what, e] of [["no emails database", { ...renv, GROWNUPS: undefined }], ["no mail key", { ...renv, RESEND_API_KEY: "" }], ["a short MAIL_KEY", { ...renv, MAIL_KEY: "short" }], ["no REPORT_TO", { ...renv, REPORT_TO: "" }], ["no sender", { ...renv, REPORT_FROM: "", MAIL_FROM: "" }]]) {
    const a = await rq("GET", "/report/puzzle", undefined, e), b = await rq("POST", "/report", note("a@example.com"), e);
    ok(a.n === 503 && a.j.why === "off" && b.n === 503 && b.j.why === "off", "report: off with " + what + ": 503 on both routes");
  }
  ok((await rq("GET", "/report/puzzle", undefined, { ...renv, REPORT_FROM: "" })).n === 200, "report: an empty REPORT_FROM falls back to MAIL_FROM");
  let r = await rq("GET", "/report/puzzle", undefined, renv, "https://evil.example");
  ok(r.n === 403 && r.j.why === "origin" && !r.h.get("Access-Control-Allow-Origin"), "report: another site: 403 origin and no CORS header");
  r = await rq("POST", "/report", note("a@example.com"), renv, "https://evil.example");
  ok(r.n === 403 && r.j.why === "origin" && !r.h.get("Access-Control-Allow-Origin") && mails.length === 0, "report: another site cannot post either");
  ok((await rq("POST", "/report/puzzle", {})).n === 405 && (await rq("GET", "/report")).n === 405, "report: the wrong method: 405");

  // The puzzle
  r = await rq("GET", "/report/puzzle");
  ok(r.n === 200 && /^\d{13}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/.test(r.j.c) && r.j.d === 10 && r.h.get("Access-Control-Allow-Origin") === ORIGIN, "report: GET /report/puzzle gives { c, d } (d clamped to 10 to 20)");
  ok((await rq("GET", "/report/puzzle", undefined, { ...renv, REPORT_BITS: "99" })).j.d === 20 && (await rq("GET", "/report/puzzle", undefined, { ...renv, REPORT_BITS: "x" })).j.d === 15, "report: REPORT_BITS is clamped to 20 and defaults to 15");
  const p = await fresh();
  let bad = 0; for (let i = 0; bad === 0 && i < 50; i++) { const q = await rq("GET", "/report/puzzle"); const wrong = String(Number(await solve(q.j.c, 10)) + 1); const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(q.j.c + ":" + wrong))); if ((h[0] << 2 | h[1] >> 6) !== 0) { bad++; ok((await rq("POST", "/report", { ...note("a@example.com"), c: q.j.c, n: wrong })).n === 403, "report: a wrong answer: 403"); } }
  // A byte in the signed part changes (the first random letter, index 14), the signature stays, and the forged one is solved: only the signature check can say no.
  const forged = p.c.slice(0, 14) + (p.c[14] === "A" ? "B" : "A") + p.c.slice(15);
  r = await rq("POST", "/report", { ...note("a@example.com"), c: forged, n: await solve(forged, 10) });
  ok(forged !== p.c && forged.slice(-43) === p.c.slice(-43) && r.n === 403 && r.j.why === "puzzle", "report: a forged puzzle (signed part changed, solved): 403 puzzle");
  const old = await signed(Date.now() - 11 * 60000), soon = await signed(Date.now() + 3600000);
  ok((await rq("POST", "/report", { ...note("a@example.com"), c: old, n: await solve(old, 10) })).n === 403, "report: a puzzle older than 10 minutes: 403");
  ok((await rq("POST", "/report", { ...note("a@example.com"), c: soon, n: await solve(soon, 10) })).n === 403, "report: a puzzle from the future: 403");
  ok((await rq("POST", "/report", { ...note("a@example.com"), c: "nope", n: "1" })).n === 403, "report: a puzzle that is not one: 403");
  ok(mails.length === 0, "report: no mail went out for any of these");

  // A typed email
  r = await rq("POST", "/report", { ...note(" Mum@Example.com "), ...p, p: PNG });
  ok(r.n === 200 && r.j.ok === true && mails.length === 1, "report: a typed email: 200 and one mail");
  const mm = mails[0];
  ok(mm.url === "https://api.resend.com/emails" && JSON.stringify(mm.body.to) === JSON.stringify([TO]) && mm.body.reply_to === "mum@example.com" && mm.body.from === "loopy <reports@mail.example>", "report: it goes to REPORT_TO only, with the grown-up's email as reply_to");
  ok(mm.body.subject === "[loopy problem] math/plus-minus: The answer seems wrong", "report: the subject names the page and the English kind (" + mm.body.subject + ")");
  ok(/\n\nNote:\n7 \+ 5 shows 11\./.test(mm.body.text), "report: a fixed Note: line comes before the note, so a fake From: line inside it is plainly part of the note");
  ok(/From: mum@example\.com \(email not checked: do not mail it automatically\)/.test(mm.body.text) && /Language: English/.test(mm.body.text) && !/\*\*/.test(mm.body.text) && /7 \+ 5 shows 11\./.test(mm.body.text) && /Attached: loopy-plus-minus\.png \(1 KB\)/.test(mm.body.text), "report: the text says the email is not checked, the language, the note without ** and the picture");
  {
    const rows = [...rdb.reportDay.keys()], mrows = rows.filter(k => k.startsWith(today() + "|m:"));
    ok(rows.length > 0 && mrows.length === 1 && !JSON.stringify(rows).includes("@") && !JSON.stringify(rows).includes("mum") && /^[A-Za-z0-9_-]{43}$/.test(mrows[0].slice((today() + "|m:").length)), "report: the stored rows hold an HMAC of the email, not the address");
  }
  ok(mm.body.html === undefined && !("cc" in mm.body) && !("bcc" in mm.body), "report: plain text only, no html, cc or bcc");
  ok(mm.body.attachments.length === 1 && mm.body.attachments[0].filename === "loopy-plus-minus.png" && mm.body.attachments[0].content === PNG, "report: the picture is attached as loopy-<game>.png");
  ok(/^loopy-report-[0-9a-f]{32}$/.test(mm.headers["Idempotency-Key"]) && mm.headers.Authorization === "Bearer re_test", "report: the mail has an Idempotency-Key");
  r = await rq("POST", "/report", { ...note("mum@example.com"), ...p });
  ok(r.n === 409 && r.j.why === "used" && mails.length === 1, "report: the same puzzle twice: 409 used, no second mail");
  r = await go(note("mum@example.com", { g: "", l: "de", k: "idea" }));
  ok(r.n === 200 && mails[1].body.subject === "[loopy problem] home: An idea, a question or a thank you" && /Language: German/.test(mails[1].body.text) && !mails[1].body.attachments && !/Attached/.test(mails[1].body.text), "report: no game and German: subject says home, no attachment");

  // Signed in
  await acct("acc1", "grown@example.com", SES);
  r = await go({ k: "broken", g: "math/plus-minus", t: "It froze.", l: "en", s: SES });
  ok(r.n === 200 && mails[2].body.reply_to === "grown@example.com" && /From: grown@example\.com \(Google-checked\)/.test(mails[2].body.text) && !/not checked/.test(mails[2].body.text), "report: signed in: 200, Google-checked, the account's email");
  ok((await go({ k: "broken", g: "", t: "x", l: "en", s: "U".repeat(43) })).j.why === "session" && (await go({ k: "broken", g: "", t: "x", l: "en", s: "U".repeat(43) })).n === 401, "report: an unknown session: 401");
  await rdb.sessions.set(await sha("loopy-session:" + "E".repeat(43)), { a: "acc1", e: Date.now() - 1 });
  ok((await go({ k: "broken", g: "", t: "x", l: "en", s: "E".repeat(43) })).n === 401, "report: an expired session: 401");
  ok((await go({ k: "broken", g: "", t: "x", l: "en", s: "short" })).n === 401, "report: a session that is not the right shape: 401");
  const before = mails.length;
  ok((await go({ k: "broken", g: "", t: "x", l: "en", s: SES, m: "a@example.com" })).n === 400 && (await go({ k: "broken", g: "", t: "x", l: "en" })).n === 400, "report: both s and m, or neither: 400");

  // Shapes
  const shapes = [["a bad kind", { k: "other" }], ["a note over 3000", { t: "x".repeat(3001) }], ["a picture that is not a PNG", { p: "AAAA" + "A".repeat(100) }],
    ["a bad game", { g: "../etc" }], ["a bad language", { l: "fr" }], ["a newline in the kind", { k: "idea\nBcc: x" }], ["a newline in the game", { g: "math/a\nb" }],
    ["a newline in the language", { l: "en\n" }], ["a newline in the email", { m: "a@example.com\nBcc: b@example.com" }], ["an email that is not one", { m: "nope" }], ["a note that is not text", { t: 5 }]];
  for (const [what, extra] of shapes) { const x = await go(note("sh@example.com", extra)); ok(x.n === 400 && (x.j.why === "shape" || x.j.why === "email"), "report: " + what + ": 400"); }
  ok((await go(note("sh@example.com", { p: PNG + "A".repeat(400000) }))).n === 413, "report: a picture over 400,000 characters: 413");
  ok((await rq("POST", "/report", undefined, renv, ORIGIN, "x".repeat(700000))).n === 413, "report: a body over 600 KB: 413");
  {
    const stream = n => new ReadableStream({ start(c) { const chunk = new Uint8Array(100000).fill(120); for (let i = 0; i < n; i++) c.enqueue(chunk); c.close(); } });
    const big = await worker.fetch(new Request("https://sync.test/report", { method: "POST", body: stream(7), duplex: "half", headers: { Origin: ORIGIN, "Content-Type": "text/plain" } }), renv);
    ok(big.status === 413 && (await big.json()).why === "big", "report: a 700 KB stream with no Content-Length: 413");
  }
  ok((await rq("POST", "/report", undefined, renv, ORIGIN, "\u00e9".repeat(310000))).n === 413, "report: 310,000 two-byte letters (620,000 bytes): 413");
  ok((await go(note("sh@example.com", { t: "  ", p: "" }))).n === 400 && (await go(note("sh@example.com", { t: "" }))).n === 400, "report: an empty note with no picture: 400");
  ok((await go(note("sh@example.com", { p: PNG.slice(0, -3) + "=A=" }))).n === 400 && (await go(note("sh@example.com", { p: PNG + "===" }))).n === 400, "report: an = anywhere but the very end (or three of them): 400");
  {
    const raw = Buffer.from(PNG, "base64"), pic = bytes => Buffer.from(bytes).toString("base64");
    const wide = Buffer.from(raw); wide.writeUInt32BE(5000, 16);
    const bad = [["only the signature and zeros", "iVBORw0KGgo" + "A".repeat(2000)], ["no IEND at the end", pic(raw.subarray(0, raw.length - 12))],
      ["bytes after IEND", pic(Buffer.concat([raw, Buffer.from([0])]))], ["a side of 5000 pixels", pic(wide)], ["IHDR missing", pic(Buffer.concat([raw.subarray(0, 8), raw.subarray(33)]))]];
    for (const [what, p] of bad) ok((await go(note("sh@example.com", { p }))).n === 400, "report: a picture with " + what + ": 400");
    ok(mails.length === before, "report: no broken picture sent a mail");
  }
  ok((await rq("POST", "/report", undefined, renv, ORIGIN, "not json")).n === 400 && (await rq("POST", "/report", undefined, renv, ORIGIN, "[]")).n === 400, "report: not JSON, or not an object: 400");
  ok(mails.length === before, "report: no bad request sent a mail");

  // Caps
  rdb.reportDay.clear(); mails.length = 0;
  const codes = []; for (let i = 0; i < 6; i++) { const x = await go(note("same@example.com")); codes.push(x.n + (x.j.why ? ":" + x.j.why : "")); }
  ok(codes.join() === "200,200,200,200,200,429:you" && mails.length === 5, "report: the 6th from one sender in a day: 429 you (" + codes.join() + ")");
  ok(count("typed") === 5 && count("all") === 5, "report: a refused one counts nothing in the shared totals");
  rdb.reportDay.clear(); mails.length = 0;
  for (let i = 0; i < 30; i++) await go(note("t" + i + "@example.com"));
  ok(mails.length === 30 && count("typed") === 30, "report: 30 typed emails go out");
  r = await go(note("t31@example.com"));
  ok(r.n === 429 && r.j.why === "day" && mails.length === 30 && count("all") === 30, "report: the 31st typed one: 429 day");
  r = await go({ k: "idea", g: "", t: "hi", l: "en", s: SES });
  ok(r.n === 200 && mails.length === 31, "report: a signed-in one still goes out when the typed ones are used up");
  await acct("acc2", "two@example.com", "T".repeat(43)); await acct("acc3", "three@example.com", "V".repeat(43));
  const last = await fresh();   // taken before the day is full: from then on the puzzle itself says 429
  for (let i = 0; i < 4; i++) await go({ k: "idea", g: "", t: "hi", l: "en", s: SES });
  for (let i = 0; i < 5; i++) await go({ k: "idea", g: "", t: "hi", l: "en", s: "T".repeat(43) });
  ok(mails.length === 40 && count("all") === 40, "report: 40 in all (" + mails.length + ")");
  r = await rq("POST", "/report", { ...last, k: "idea", g: "", t: "hi", l: "en", s: "V".repeat(43) });
  ok(r.n === 429 && r.j.why === "day" && mails.length === 40, "report: the 41st: 429 day");
  r = await rq("GET", "/report/puzzle");
  ok(r.n === 429 && r.j.why === "day", "report: with the day full the puzzle says so too");

  // A puzzle works once, also over UTC midnight (its used-mark has no day in the key)
  {
    const RealDate = Date; let fake = RealDate.parse("2031-05-05T23:58:00Z");
    globalThis.Date = class extends RealDate { constructor(...x) { super(...(x.length ? x : [fake])); } static now() { return fake; } };
    try {
      rdb.reportDay.clear(); const m0 = mails.length;
      const q = await fresh();
      r = await rq("POST", "/report", { ...note("night@example.com"), ...q });
      ok(r.n === 200 && mails.length === m0 + 1, "report: a puzzle at 23:58 works");
      fake = RealDate.parse("2031-05-06T00:03:00Z");
      r = await rq("POST", "/report", { ...note("night@example.com"), ...q });
      ok(r.n === 409 && r.j.why === "used" && mails.length === m0 + 1, "report: the same puzzle at 00:03 the next day: 409 used");
    } finally { globalThis.Date = RealDate; }
    rdb.reportDay.clear();
  }

  // The mail service says no
  rdb.reportDay.clear(); mails.length = 0;
  answer = () => new Response(JSON.stringify({ name: "application_error" }), { status: 500 });
  r = await go(note("fail@example.com"));
  ok(r.n === 502 && r.j.why === "mail" && count("all") === 0 && count("typed") === 0 && [...rdb.reportDay].filter(([k, v]) => /\|m:/.test(k) && v.n !== 0).length === 0, "report: the mail service says no: 502 and the counts are given back");
  answer = () => new Response(JSON.stringify({ name: "daily_quota_exceeded" }), { status: 429 });
  r = await go(note("quota@example.com"));
  ok(r.n === 429 && r.j.why === "day" && count("closed") === 1 && count("all") === 0 && count("typed") === 0, "report: the mail service's quota: 429 day, the counts are given back and the day is closed by its own marker");
  ok((await rq("GET", "/report/puzzle")).n === 429, "report: and the puzzle says so");
  answer = () => new Response("{}", { status: 200 });
  {
    rdb.reportDay.delete(today() + "|closed");
    const q = await fresh();   // taken while the day is open
    rdb.reportDay.set(today() + "|closed", { d: today(), n: 1 });
    mails.length = 0;
    const x = await rq("POST", "/report", { ...note("closed@example.com"), ...q });
    ok(x.n === 429 && x.j.why === "day" && mails.length === 0 && count("all") === 0, "report: a closed day refuses a report and sends no mail");
  }
  {
    // Another report closes the day between this one's counts and its call to the mail service: no call is made.
    rdb.reportDay.clear(); mails.length = 0;
    const q = await fresh();
    const real = rdb.prepare.bind(rdb);
    rdb.prepare = sql => {
      const st = real(sql);
      if (!/^INSERT INTO report_day/.test(sql)) return st;
      let args = [];
      const bind = st.bind.bind(st), run = st.run.bind(st);
      st.bind = (...a) => { args = a; return bind(...a); };
      st.run = async () => { const r = await run(); if (String(args[0]).endsWith("|all")) rdb.reportDay.set(today() + "|closed", { d: today(), n: 1 }); return r; };
      return st;
    };
    const x = await rq("POST", "/report", { ...note("race@example.com"), ...q });
    rdb.prepare = real;
    ok(x.n === 429 && x.j.why === "day" && mails.length === 0 && count("all") === 0 && count("typed") === 0 && count("closed") === 1, "report: a day closed while this report waited: 429, no mail, the counts given back");
  }
  // A failed report with the day nearly full: its refund works and does not close or reopen anything.
  rdb.reportDay.clear(); mails.length = 0;
  rdb.reportDay.set(today() + "|all", { d: today(), n: 39 });
  answer = () => new Response(JSON.stringify({ name: "application_error" }), { status: 500 });
  r = await go(note("edge@example.com"));
  ok(r.n === 502 && count("all") === 39 && count("closed") === 0, "report: a failed report at 39 of 40 gives its count back and closes nothing");
  answer = () => new Response("{}", { status: 200 });
  r = await go(note("edge@example.com"));
  ok(r.n === 200 && count("all") === 40, "report: the 40th one still goes out after that refund");
  // The mail service's quota while 40 ordinary counts exist: the refund works, the marker keeps the day shut.
  rdb.reportDay.clear(); rdb.reportDay.set(today() + "|all", { d: today(), n: 39 });
  const q3 = await fresh();   // taken before the day closes
  answer = () => new Response(JSON.stringify({ name: "daily_quota_exceeded" }), { status: 429 });
  r = await go(note("edge2@example.com"));
  ok(r.n === 429 && count("all") === 39 && count("closed") === 1, "report: the quota at the 40th: the count is given back, the marker stays");
  answer = () => new Response("{}", { status: 200 }); mails.length = 0;
  r = await rq("POST", "/report", { ...note("edge3@example.com"), ...q3 });
  ok(r.n === 429 && r.j.why === "day" && mails.length === 0, "report: the day stays closed although 39 of 40 are counted");
  answer = () => new Response("{}", { status: 200 });
  rdb.reportDay.clear();

  // The database is down
  mails.length = 0;
  const downDb = { prepare() { throw new Error("down"); }, batch() { throw new Error("down"); } };
  r = await rq("GET", "/report/puzzle", undefined, { ...renv, GROWNUPS: downDb });
  ok(r.n === 503 && r.j.why === "db" && mails.length === 0, "report: a database that fails: 503 db");

  // Nothing personal is kept or said
  ok(!said.join("").includes("@") && !JSON.stringify([...rdb.reportDay]).includes("@"), "report: no answer and no count row holds an address");
  ok(!JSON.stringify([...rdb.reportDay]).includes("example"), "report: the count rows hold no part of an address");

  // The nightly job
  rdb.reportDay.set("2000-01-01|all", { d: "2000-01-01", n: 3 }); rdb.reportDay.set(today() + "|all", { d: today(), n: 2 });
  await worker.scheduled({}, renv);
  ok(!rdb.reportDay.has("2000-01-01|all") && rdb.reportDay.has(today() + "|all"), "report: the nightly job deletes the counts of earlier days and keeps today's");

  // The address limit has its own counter
  const rl = { ...renv, LIMIT: limiter(100), LIMIT_REPORT: limiter(1) };
  const gp = ip => worker.fetch(new Request("https://sync.test/report/puzzle", { headers: { Origin: ORIGIN, "CF-Connecting-IP": ip } }), rl);
  const g1 = await gp("7.7.7.7"), g2 = await gp("7.7.7.7");
  ok(g1.status === 200 && g2.status === 429 && (await g2.text()) === "" && (await gp("8.8.8.8")).status === 200 && rl.LIMIT.seen.size === 0 && rl.LIMIT_REPORT.seen.get("7.7.7.7") === 2, "report: the address limit answers 429 with no body, counted apart from LIMIT");
  globalThis.fetch = realF;
}

globalThis.fetch = realFetch;

console.log(fails ? `${fails} failed` : "All sync server tests pass.");
process.exit(fails ? 1 : 0);
