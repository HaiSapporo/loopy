// "Stay in touch": send one note to the list, and unsubscribe. Run by the Family sync Worker (sync/worker.js
// calls this for /g/send and /g/bye). Off until the owner sets the Worker secrets; with them missing every
// route here answers 503 and nothing else changes. See sync/README.md.
//
//   POST /g/send   Authorization: Bearer <SEND_KEY>. Body { id, mode, en: {subject, text}, de: {subject, text}, max }.
//                  id: a-z, 0-9 and -, up to 40. mode: "send" or "test"; anything else is a dry run. max: 1 to 100
//                  emails this call may send (the free mail plan allows 100 a day).
//                  dry:  200 { en, de, total, preview: {en, de} } how many people would get it. No mail, no log row.
//                  test: 200 { sent: 2 } one English and one German mail to MAIL_TEST only. No log row.
//                  send: 200 { id, sent, failed, planned, done, batch } one page of the list; call again until done.
//                  Every answer holds counts only, never an address. 503 { ready: false, missing: [names] },
//                  401 wrong key, 400 bad shape, 405, 413 body over 64 KB,
//                  409 { why: "done" | "text" | "busy" }, 429 { why: "quota" } (carry on tomorrow),
//                  502 { why: "mail", status } the mail service said no (nothing is lost: the page is tried again).
//   GET  /g/bye?m=&t=&l=   a page with one button. It deletes nothing, because mail scanners open links.
//   POST /g/bye?m=&t=&l=   the button, and the one-click unsubscribe of mail apps (RFC 8058): deletes the typed row,
//                          and remembers a signed-in account in the quiet table (the account stays). The same
//                          thank-you page whether or not the email was on the list, so nobody can read the list.
//
// Secrets (Worker secrets, never in this repo): SEND_KEY (the owner's key for /g/send, 32 characters or more),
// MAIL_KEY (signs the unsubscribe links, 32 or more), RESEND_API_KEY (the mail service, Resend), MAIL_TEST (the
// owner's own address for the test send). MAIL_FROM is the sender, a var in wrangler.toml (not secret).
//
// How a send stays safe: the list is read in pages by row number, and the place in the list lives in the news
// table, not with the caller. A call takes a 60-second lease on the cursor (compare and set), sends the page, and
// moves the cursor only after the mail service has answered, with the counts, in one statement. Two calls at once
// never work on the same page. If the Worker dies in between, the lease runs out and the next call sends the same
// page again with the same Idempotency-Key (the mail service ignores a repeat for 24 hours), so no page is skipped
// and none is mailed twice.
// A bad address makes the mail service refuse the whole page (422): the page is split in halves until the bad
// address stands alone, and only it is counted as failed. One page may use at most MAX_CALLS calls to the mail
// service, which keeps one call under the Worker's 50 subrequests. A page of 100 with one bad address needs 15.
// When several bad addresses use up that budget, the call stops (502) with what was settled kept, and the next call
// carries on from there, so no good address is ever counted as failed.
// Workers logs stay off (wrangler.toml): the unsubscribe link carries the email.

const ID = /^[0-9a-z-]{1,40}$/;
const GAME = /^[a-z0-9-]{1,40}\/[a-z0-9-]{1,40}$/;   // the new game's folder, <subject>/<game>
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const MAX_BODY = 64 * 1024;
const MAX_SUBJECT = 200;
const MAX_TEXT = 5000;
const MAX_MAIL = 254;
const MAX_CALLS = 30;           // calls to the mail service for one page, the splits included
const LEASE_MS = 60 * 1000;     // one call works on a page for at most this long
const WIDE = 10;                // a page of this many or more where every email failed is a mail problem, not bad addresses
const RESEND = "https://api.resend.com/emails/batch";

// The two pages of the list. rowid is the row number SQLite keeps. It grows with each new row, but SQLite may reuse the number of the newest row after it was deleted, so a row added later can be missed by a send already past it (a rare, harmless miss).
const PAGE1 = "SELECT rowid AS r, m, l FROM grownups WHERE rowid > ? ORDER BY rowid LIMIT ?";
const PAGE2 = "SELECT rowid AS r, m, l FROM accounts WHERE rowid > ? AND m NOT IN (SELECT m FROM grownups) AND id NOT IN (SELECT a FROM quiet) ORDER BY rowid LIMIT ?";
const COUNT1 = "SELECT l, COUNT(*) AS n FROM grownups GROUP BY l";
const COUNT2 = "SELECT l, COUNT(*) AS n FROM accounts WHERE m NOT IN (SELECT m FROM grownups) AND id NOT IN (SELECT a FROM quiet) GROUP BY l";

const enc = new TextEncoder();
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64url = t => { const x = t.replace(/-/g, "+").replace(/_/g, "/"); return Uint8Array.from(atob(x + "=".repeat((4 - x.length % 4) % 4)), c => c.charCodeAt(0)); };
const secret = v => (typeof v === "string" && v.length >= 32 ? v : "");   // shorter than 32 counts as not set
const lang = l => (l === "de" ? "de" : "en");

async function digest(text) { return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text))); }
// Equal texts, in the same time whatever the first difference: both are hashed to 32 bytes first.
async function same(a, b) {
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}
async function hmacKey(env) { return crypto.subtle.importKey("raw", enc.encode(secret(env.MAIL_KEY)), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]); }
const input = m => enc.encode("loopy-bye:" + m);
async function token(key, m) { return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, input(m)))); }
// verify() compares in constant time.
async function tokenOk(key, m, t) {
  if (!TOKEN.test(t)) return false;
  try { return await crypto.subtle.verify("HMAC", key, unb64url(t), input(m)); } catch (e) { return false; }
}

// One reason per list, in the words the screen uses (⚙ Settings, Grown-ups / Für Erwachsene).
const WORDS = {
  en: { typed: "You get this because you saved this email under Grown-ups in loopy's Settings.", acc: "You get this because you signed in to loopy with Google.", out: "Not you, or no more news? Unsubscribe here:" },
  de: { typed: "Du bekommst das, weil du diese E-Mail unter Für Erwachsene in den Einstellungen von loopy gespeichert hast.", acc: "Du bekommst das, weil du dich bei loopy mit Google angemeldet hast.", out: "Nicht du, oder keine News mehr? Hier abmelden:" }
};
// The line that links the new game, above the footer: the site's own address plus the game's folder.
const PLAY = { en: "Play it here:", de: "Hier spielen:" };
const play = (l, home, game) => (home ? "\n\n" + PLAY[l] + " " + home.replace(/\/?$/, "/") + game + "/" : "");
const footer = (l, link, kind) => "\n\n--\n" + WORDS[l][kind === "acc" ? "acc" : "typed"] + "\n" + WORDS[l].out + " " + link + "\n";
// Where the unsubscribe link points: NEWS_BYE (wrangler.toml: the site's own address, which routes /g/* to this Worker),
// or else the address this request came in on.
const byeOrigin = (env, url) => String(env.NEWS_BYE || "").trim().replace(/\/+$/, "") || url.origin;
const byeLink = (origin, m, t, l) => origin + "/g/bye?m=" + encodeURIComponent(m) + "&t=" + t + "&l=" + l;

function mail(env, note, m, l, link, prefix, kind) {
  return {
    from: env.MAIL_FROM, to: [m], subject: prefix + note[l].subject, text: note[l].text + footer(l, link, kind),
    headers: { "List-Unsubscribe": "<" + link + ">", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
  };
}

// One call to Resend's batch route. The header x-batch-validation: permissive is from Resend's docs and was NOT tried
// against the live API: the 422 split below stays as the fallback for a service that still refuses a whole page.
// One call to Resend's batch route. ok: sent; "split": 422, a bad address (nothing was sent); "quota": 429 daily or
// monthly (do not retry); "mail": anything else, with the status. A rate limit waits 2 seconds and tries once more.
async function resend(env, list, key) {
  for (let again = 0; again < 2; again++) {
    let res;
    try {
      res = await fetch(RESEND, { method: "POST", headers: { "Authorization": "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json", "Idempotency-Key": key, "x-batch-validation": "permissive" }, body: JSON.stringify(list) });
    } catch (e) { return { s: "mail", status: 0 }; }
    if (res.ok) {
      // Permissive batch validation: the good mails go out and "errors" names the bad ones by index. Counted as failed.
      let bad = 0;
      try { const j = await res.json(); if (j && Array.isArray(j.errors)) bad = new Set(j.errors.map(e => e && e.index).filter(i => Number.isInteger(i) && i >= 0 && i < list.length)).size; } catch (e) { /* no body */ }
      return { s: "ok", bad };
    }
    let name = "";
    try { name = String((await res.json()).name || ""); } catch (e) { /* no body */ }
    if (res.status === 429) {
      if (/quota/.test(name)) return { s: "quota" };
      if (again === 0) { await new Promise(r => setTimeout(r, Math.min(2000, Number(env.MAIL_RETRY_MS ?? 2000) || 0))); continue; }
    }
    if (res.status === 422 && name !== "invalid_from_address") return { s: "split" };
    return { s: "mail", status: res.status };
  }
  return { s: "mail", status: 429 };
}

// A page of emails: sent, or split in halves while the mail service refuses it for a bad address. Returns
// { sent, failed, handled } or { stop: "quota" | "mail", status, sent, failed, handled }. handled is how many mails
// from the start of the list are settled (sent or failed): the halves go in order, so a later stop keeps them.
// The key of a half is the page's key plus where it sits. used counts the calls made for this page.
async function deliver(env, list, key, at = "", used = { n: 0 }) {
  if (used.n >= MAX_CALLS) return { stop: "mail", status: 422, sent: 0, failed: 0, handled: 0 };
  used.n++;
  const r = await resend(env, list, key + at);
  if (r.s === "ok") return { sent: list.length - r.bad, failed: r.bad, handled: list.length };
  if (r.s !== "split") return { stop: r.s, status: r.status, sent: 0, failed: 0, handled: 0 };
  if (list.length === 1) return { sent: 0, failed: 1, handled: 1 };
  const h = Math.ceil(list.length / 2);
  const a = await deliver(env, list.slice(0, h), key, at + "a", used);
  if (a.stop) return a;
  const b = await deliver(env, list.slice(h), key, at + "b", used);
  const sum = { sent: a.sent + b.sent, failed: a.failed + b.failed, handled: a.handled + b.handled };
  return b.stop ? { ...sum, stop: b.stop, status: b.status } : sum;
}

function shape(body) {
  if (!body || typeof body !== "object") return null;
  const mode = body.mode === "send" || body.mode === "test" ? body.mode : "dry";
  if (typeof body.id !== "string" || !ID.test(body.id)) return null;
  // News is for a new game only: the note names its folder, and every mail links it.
  if (typeof body.game !== "string" || !GAME.test(body.game)) return null;
  const note = {};
  for (const l of ["en", "de"]) {
    const n = body[l];
    if (!n || typeof n.subject !== "string" || typeof n.text !== "string") return null;
    const s = n.subject.trim(), t = n.text.trim();
    if (!s || s.length > MAX_SUBJECT || /[\r\n]/.test(s) || !t || t.length > MAX_TEXT) return null;
    note[l] = { subject: s, text: t };
  }
  let max = 100;
  if (body.max !== undefined) {
    if (!Number.isInteger(body.max) || body.max < 1 || body.max > 100) return null;
    max = body.max;
  }
  return { id: body.id, game: body.game, mode, note, max };
}

const NEED = { dry: ["SEND_KEY"], test: ["MAIL_KEY", "MAIL_TEST", "RESEND_API_KEY", "MAIL_FROM", "SEND_KEY"], send: ["MAIL_KEY", "RESEND_API_KEY", "MAIL_FROM", "SEND_KEY"] };
// SEND_KEY and MAIL_KEY must be 32 characters or more; the mail service's key and the sender only need to be there.
const have = (env, name) => (name === "MAIL_TEST" ? EMAIL.test(String(env.MAIL_TEST || "").trim())
  : name === "MAIL_FROM" || name === "RESEND_API_KEY" ? typeof env[name] === "string" && env[name].trim() !== "" : secret(env[name]) !== "");

async function counts(db) {
  const n = { en: 0, de: 0 };
  for (const q of [COUNT1, COUNT2]) for (const r of (await db.prepare(q).all()).results || []) n[lang(r.l)] += Number(r.n);
  return n;
}

export async function news(req, url, env, head, send) {
  if (url.pathname === "/g/bye") return bye(req, url, env, head, send);
  if (req.method !== "POST") return send(405);
  // Nothing is revealed before the owner's key checks out: without SEND_KEY only that name is listed.
  if (!have(env, "SEND_KEY")) return send(503, { ready: false, missing: ["SEND_KEY"] });
  const given = /^Bearer (.+)$/.exec(req.headers.get("Authorization") || "");
  if (!given || !await same(given[1], secret(env.SEND_KEY))) return send(401);
  if (Number(req.headers.get("Content-Length") || 0) > MAX_BODY) return send(413);
  const raw = await req.text();
  if (raw.length > MAX_BODY) return send(413);
  let body;
  try { body = JSON.parse(raw); } catch (e) { return send(400); }
  const s = shape(body);
  if (!s) return send(400);
  // The link joins the text here, so the preview, the test and the real mail, and the "same text" check, all see it.
  const home = siteHome(env);
  for (const l of ["en", "de"]) s.note[l].text += play(l, home, s.game);
  const missing = NEED[s.mode].filter(n => !have(env, n));
  if (!env.GROWNUPS) missing.push("GROWNUPS");
  if (missing.length) return send(503, { ready: false, missing });
  try {
    if (s.mode === "dry") return await dry(url, env, send, s);
    if (s.mode === "test") return await test(url, env, send, s);
    return await live(url, env, send, s);
  } catch (e) { return send(503, { why: "db" }); }
}

async function dry(url, env, send, s) {
  const n = await counts(env.GROWNUPS);
  const preview = {};
  for (const l of ["en", "de"]) preview[l] = { subject: s.note[l].subject, text: s.note[l].text + footer(l, byeLink(byeOrigin(env, url), "name@example.org", "x".repeat(43), l)) };
  return send(200, { en: n.en, de: n.de, total: n.en + n.de, preview });
}

async function test(url, env, send, s) {
  const key = await hmacKey(env);
  const m = String(env.MAIL_TEST).trim().toLowerCase();
  const list = [];
  for (const l of ["en", "de"]) list.push(mail(env, s.note, m, l, byeLink(byeOrigin(env, url), m, await token(key, m), l), "[test] ", "typed"));
  const r = await deliver(env, list, "loopy-test-" + s.id + "-" + Date.now());
  if (r.stop === "quota") return send(429, { why: "quota" });
  if (r.stop || r.failed) return send(502, { why: "mail", status: r.status || 422 });
  return send(200, { sent: 2 });
}

async function live(url, env, send, s) {
  const db = env.GROWNUPS;
  const h = await sha256hex(JSON.stringify([s.note.en.subject, s.note.en.text, s.note.de.subject, s.note.de.text]));
  let row = await db.prepare("SELECT h, planned, sent, failed, p, r, done FROM news WHERE id = ?").bind(s.id).first();
  if (!row) {
    const n = await counts(db);
    await db.prepare("INSERT INTO news (id, h, t, u, planned) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING").bind(s.id, h, Date.now(), Date.now(), n.en + n.de).run();
    row = await db.prepare("SELECT h, planned, sent, failed, p, r, done FROM news WHERE id = ?").bind(s.id).first();
    if (!row) return send(503, { why: "db" });
  }
  if (row.h !== h) return send(409, { why: "text" });
  if (row.done) return send(409, { why: "done" });

  // Take a short lease on the cursor: only one call works on a page at a time. If the Worker dies, the lease runs out
  // after LEASE_MS and the next call sends the same page again with the same Idempotency-Key.
  const now = Date.now();
  const lease = await db.prepare("UPDATE news SET x = ?, u = ? WHERE id = ? AND x < ? AND p = ? AND r = ? AND done IS NULL")
    .bind(now + LEASE_MS, now, s.id, now, row.p, row.r).run();
  if (!lease.meta || lease.meta.changes !== 1) return send(409, { why: "busy" });
  const release = () => db.prepare("UPDATE news SET x = 0 WHERE id = ? AND p = ? AND r = ?").bind(s.id, row.p, row.r).run();
  // The cursor moves only after the mail service has answered, with the counts, in one statement. It still has to
  // be where this call read it: a call that lost its lease and was overtaken changes nothing and answers busy.
  const settle = async (p, r, done, o) => {
    const x = await db.prepare("UPDATE news SET p = ?, r = ?, done = ?, sent = sent + ?, failed = failed + ?, x = 0, u = ? WHERE id = ? AND p = ? AND r = ? AND done IS NULL")
      .bind(p, r, done, o.sent, o.failed, Date.now(), s.id, row.p, row.r).run();
    return x.meta && x.meta.changes === 1;
  };

  const raw = (await db.prepare(row.p === 1 ? PAGE1 : PAGE2).bind(row.r, s.max).all()).results || [];
  const last = raw.length ? raw[raw.length - 1].r : row.r;
  const ends = raw.length < s.max;                 // fewer than asked for: this list is drained
  const finished = ends && row.p === 2;
  const np = ends ? 2 : row.p, nr = ends && !finished ? 0 : last;
  const list = raw.filter(x => typeof x.m === "string" && x.m.length <= MAX_MAIL && EMAIL.test(x.m));
  let out = { sent: 0, failed: 0 };
  if (list.length) {
    const key = await hmacKey(env);
    const mails = [];
    for (const x of list) { const l = lang(x.l); mails.push(mail(env, s.note, x.m, l, byeLink(byeOrigin(env, url), x.m, await token(key, x.m), l), "", row.p === 2 ? "acc" : "typed")); }
    out = await deliver(env, mails, "loopy-" + s.id + "-" + row.p + "-" + row.r);
    if (out.stop) {
      // A stop after part of a split page: that part is settled, the cursor moves to the last mail handled and the
      // rest follows next time. Nothing went out: only the lease is given back.
      if (out.handled > 0) { if (!await settle(row.p, list[out.handled - 1].r, null, out)) return send(409, { why: "busy" }); }
      else await release();
      return out.stop === "quota" ? send(429, { why: "quota" }) : send(502, { why: "mail", status: out.status || 422 });
    }
    if (out.sent === 0 && out.failed >= WIDE) { await release(); return send(502, { why: "mail", status: 422 }); }
  }
  if (!await settle(np, nr, finished ? Date.now() : null, out)) return send(409, { why: "busy" });
  return send(200, { id: s.id, sent: row.sent + out.sent, failed: row.failed + out.failed, planned: row.planned, done: finished, batch: raw.length });
}

async function sha256hex(text) { return [...await digest(text)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 32); }

// ---- unsubscribe ----

// The loopy logo, the same drawing as Loopy.logo() in src/loopy.js (sync/test.mjs fails if the two differ). It takes
// the page's text colour, so it is white on black and black on white.
const LOGO = '<svg class="logo" viewBox="-30 -1180 2773 1460" aria-hidden="true"><g><path fill="currentColor" transform="translate(0 0) scale(1 -1)" d="M239 -11Q143 -11 97.5 40.5Q52 92 52 196V624Q52 668 75 691Q98 714 140 714Q183 714 206.5 691Q230 668 230 624V202Q230 165 244.5 148Q259 131 282 131Q289 131 296.5 132.5Q304 134 313 135Q330 135 338.5 122Q347 109 347 69Q347 34 333 16.5Q319 -1 290 -6Q282 -7 267 -9Q252 -11 239 -11Z"/></g><g><ellipse cx="695" cy="-766" rx="110" ry="300" fill="#fff" stroke="currentColor" stroke-width="35" transform="rotate(-12 695 -512)"/><ellipse cx="695" cy="-766" rx="52" ry="220" fill="#3ddc84" transform="rotate(-12 695 -512)"/><ellipse cx="1204" cy="-766" rx="110" ry="300" fill="#fff" stroke="currentColor" stroke-width="35" transform="rotate(12 1204 -512)"/><ellipse cx="1204" cy="-766" rx="52" ry="220" fill="#3ddc84" transform="rotate(12 1204 -512)"/><clipPath id="lbk0"><path d="M460,-97 A240,240 0 1 1 837,-97 Q648,-193 460,-97Z"/></clipPath><path d="M460,-97 A240,240 0 1 1 837,-97 Q648,-193 460,-97Z" fill="#fff"/><g clip-path="url(#lbk0)"><circle cx="648" cy="-275" r="106" fill="#1d2a3f"/><circle cx="685" cy="-313" r="34" fill="#fff"/></g><path d="M460,-97 A240,240 0 1 1 837,-97 Q648,-193 460,-97Z" fill="none" stroke="currentColor" stroke-width="46" stroke-linejoin="round"/><clipPath id="lbk1"><path d="M1062,-97 A240,240 0 1 1 1439,-97 Q1250,-193 1062,-97Z"/></clipPath><path d="M1062,-97 A240,240 0 1 1 1439,-97 Q1250,-193 1062,-97Z" fill="#fff"/><g clip-path="url(#lbk1)"><circle cx="1250" cy="-275" r="106" fill="#1d2a3f"/><circle cx="1287" cy="-313" r="34" fill="#fff"/></g><path d="M1062,-97 A240,240 0 1 1 1439,-97 Q1250,-193 1062,-97Z" fill="none" stroke="currentColor" stroke-width="46" stroke-linejoin="round"/><path d="M811,-45 Q880,41 950,-11 Q1019,41 1088,-45" fill="none" stroke="currentColor" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/><rect x="876" y="-6" width="72" height="116" rx="21" fill="#fff" stroke="currentColor" stroke-width="21"/><rect x="952" y="-6" width="72" height="116" rx="21" fill="#fff" stroke="currentColor" stroke-width="21"/></g><g><path fill="currentColor" transform="translate(1552 0) scale(1 -1)" d="M140 -189Q98 -189 75 -166Q52 -143 52 -99V412Q52 455 74.5 478Q97 501 139 501Q182 501 204.5 478Q227 455 227 412V354L216 403Q230 448 274.5 475.5Q319 503 376 503Q440 503 488.5 472Q537 441 564 384Q591 327 591 246Q591 167 564 109Q537 51 488.5 20Q440 -11 376 -11Q321 -11 277 15Q233 41 218 83H230V-99Q230 -143 206.5 -166Q183 -189 140 -189ZM320 120Q347 120 367.5 133.5Q388 147 400 174.5Q412 202 412 246Q412 313 386 342.5Q360 372 320 372Q293 372 272 359Q251 346 239 318.5Q227 291 227 246Q227 180 253 150Q279 120 320 120Z"/></g><g><path fill="currentColor" transform="translate(2172 0) scale(1 -1)" d="M195 -189Q164 -189 145 -173Q126 -157 121.5 -131Q117 -105 130 -76L197 69V-3L26 388Q13 418 17.5 444Q22 470 44 485.5Q66 501 104 501Q136 501 155.5 486.5Q175 472 191 430L291 170H257L363 431Q379 472 399.5 486.5Q420 501 455 501Q485 501 503 485.5Q521 470 525 444Q529 418 516 388L289 -122Q271 -162 249.5 -175.5Q228 -189 195 -189Z"/></g></svg>';
const STYLE = "body{font:18px/1.5 system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#000;color:#fff}"
  + "main{max-width:26rem;padding:1.5rem;text-align:center}h1{font-size:1.5rem;margin:0 0 .75rem}p{margin:0 0 1.25rem}"
  + "button,a.b{display:inline-block;box-sizing:border-box;font:inherit;font-weight:700;min-height:44px;padding:.6rem 1.5rem;border:0;border-radius:.75rem;background:#fff;color:#000;cursor:pointer;text-decoration:none}"
  + ".logo{display:block;width:9rem;max-width:60%;height:auto;margin:0 auto 1.25rem}"
  + "@media (prefers-color-scheme:light){body{background:#fff;color:#000}button,a.b{background:#000;color:#fff}}";
const PAGES = {
  en: {
    ask: ["Stop the news from loopy?", "Tap the button and this email address gets no more news from loopy.", "Stop the news"],
    done: ["Done", "This email address gets no more news from loopy. Thank you for playing."],
    bad: ["This link does not work", "Open it again from the email. If it still fails, write to us from the Help page."],
    off: ["Not ready yet", "Please try again later."],
    home: "Back to loopy", help: "Open the Help page"
  },
  de: {
    ask: ["Keine News mehr von loopy?", "Tippe auf den Knopf, dann bekommt diese E-Mail-Adresse keine News mehr von loopy.", "Keine News mehr"],
    done: ["Erledigt", "Diese E-Mail-Adresse bekommt keine News mehr von loopy. Danke fürs Spielen."],
    bad: ["Dieser Link geht nicht", "Öffne ihn noch einmal aus der E-Mail. Wenn es wieder nicht geht, schreib uns über die Hilfe-Seite."],
    off: ["Noch nicht bereit", "Bitte versuch es später noch einmal."],
    home: "Zurück zu loopy", help: "Zur Hilfe-Seite"
  }
};
let styleHash = null;
async function pageHeaders(head) {
  styleHash = styleHash || b64url(await digest(STYLE)).replace(/-/g, "+").replace(/_/g, "/") + "=";
  return {
    ...head, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; style-src 'sha256-" + styleHash + "'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
  };
}
// The site's own address (NEWS_HOME, wrangler.toml); without it the first address in HOMES.
const siteHome = env => String(env.NEWS_HOME || "").trim() || String(env.HOMES || "").split(",").map(x => x.trim()).filter(Boolean)[0];
const esc = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
async function html(env, head, status, l, kind, action) {
  const w = PAGES[l], [h1, p, b] = w[kind];
  const home = siteHome(env);
  const helpHref = home && kind === "bad" ? home.replace(/\/?$/, "/") + "help/" : "";
  const body = helpHref ? '<a class="b" href="' + esc(helpHref) + '">' + esc(w.help) + "</a>" : action ? '<form method="post" action="' + esc(action) + '"><button type="submit">' + esc(b) + "</button></form>"
    : home ? '<a class="b" href="' + esc(home) + '">' + esc(w.home) + "</a>" : "";
  const page = '<!doctype html><html lang="' + l + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + "<title>" + esc(h1) + " - loopy</title><style>" + STYLE + "</style></head><body><main>" + LOGO + "<h1>" + esc(h1) + "</h1><p>" + esc(p) + "</p>" + body + "</main></body></html>";
  return new Response(page, { status, headers: await pageHeaders(head) });
}

async function bye(req, url, env, head, send) {
  if (req.method !== "GET" && req.method !== "POST") return send(405);
  const l = lang(url.searchParams.get("l"));
  if (!secret(env.MAIL_KEY) || !env.GROWNUPS) return html(env, head, 503, l, "off");
  if (req.method === "POST" && Number(req.headers.get("Content-Length") || 0) > 2000) return send(413);
  const m = url.searchParams.get("m") || "", t = url.searchParams.get("t") || "";
  if (!m || m.length > MAX_MAIL || m !== m.toLowerCase() || !EMAIL.test(m) || !await tokenOk(await hmacKey(env), m, t)) return html(env, head, 400, l, "bad");
  if (req.method === "GET") return html(env, head, 200, l, "ask", "/g/bye?m=" + encodeURIComponent(m) + "&t=" + t + "&l=" + l);
  try {
    await env.GROWNUPS.batch([
      env.GROWNUPS.prepare("DELETE FROM grownups WHERE m = ?").bind(m),
      env.GROWNUPS.prepare("INSERT INTO quiet (a, t) SELECT id, ? FROM accounts WHERE m = ? ON CONFLICT(a) DO NOTHING").bind(Date.now(), m)
    ]);
  } catch (e) { return html(env, head, 503, l, "off"); }
  return html(env, head, 200, l, "done");
}
