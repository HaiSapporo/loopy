// "Report a problem" by mail: a grown-up sends one note (and, if they tick it, one screen picture) from the Help
// page, and it goes to the owner's inbox. Run by the Family sync Worker (sync/worker.js calls this for /report and
// /report/puzzle). Off until the owner sets the Worker secrets and vars; with any missing both routes answer 503
// and nothing else changes. See sync/README.md.
//
//   GET  /report/puzzle   200 { c, d }. A small sum for the browser to do before it may send (a proof of work, so a
//                         script cannot cheaply send thousands). c is a signed challenge, d the number of zero bits
//                         the browser must find: n so that SHA-256(c + ":" + n) starts with d zero bits.
//   POST /report          body (text/plain JSON, up to 600 KB): { c, n, k, g, t, l, s | m, p? }.
//                         c, n: the puzzle and its answer (digits, up to 10). k: one of six kinds. g: the page's
//                         folder, like math/plus-minus, or "". t: the note, up to 3000 characters. l: en or de.
//                         Exactly one of s (a signed-in session) or m (a typed email, up to 254). p: a PNG picture as
//                         base64, no "data:" start, up to 400,000 characters.
//   Answers: 200 { ok: true }. 400 { why: "shape" | "email" }. 401 { why: "session" }. 403 { why: "origin" | "puzzle" }.
//            405. 409 { why: "used" }. 413 { why: "big" }. 429 (the address limit, no body) | { why: "you" } (5 a day
//            for one email or account) | { why: "day" } (40 a day in all, 30 of them typed, or the mail service's
//            own quota). 502 { why: "mail" } (the mail service said no; nothing is counted). 503 { why: "off" | "db" }.
//   Every answer is JSON { why } or { ok }, never an address. A page that is not in ORIGINS gets 403 and no CORS header.
//
// What goes out: one plain-text mail to REPORT_TO only (never an address from the request, no cc or bcc), with the
// grown-up's email as Reply-To. Never HTML. The picture is attached as loopy-<game>.png.
//
// Counts live in report_day (sync/reports.sql), one row per day and key, and the nightly job deletes old rows:
//   p:<hash of c>        1   a puzzle works once (409 after, even over midnight; no day in the key, its d is the day it was used)
//   <day>|m:<HMAC of the email> or <day>|a:<account id>   5   one sender a day
//   <day>|typed  30   typed emails in all, so a flood of typed ones leaves room for signed-in grown-ups
//   <day>|all    40   everything (the free mail plan allows 100 a day, and news needs room)
// Each count is one atomic statement (INSERT ... ON CONFLICT DO UPDATE ... WHERE n < cap); 0 changes means the cap
// is reached. When the mail service says no, the sender, typed and total counts are given back (one retry; a refund
// that still fails keeps the count until the nightly clean-up). When it says its quota is used, the counts are given
// back and a separate marker row <day>|closed (never refunded) shuts the day. Signed-in reports store the account id
// in the counter row; typed ones store only an HMAC of the email.
//
// Secrets and vars: GROWNUPS (the database), RESEND_API_KEY, MAIL_KEY (32 characters or more; it also signs the
// puzzle, so there is no new secret), REPORT_TO (the inbox), REPORT_FROM (the sender; empty means MAIL_FROM) and
// REPORT_BITS (the puzzle's size, 10 to 20, default 15). No logging in this file: nothing here may print an address.
import { sendOne } from "./news.js";
import { sessionAccount, sha } from "./auth.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const GAME = /^[a-z0-9-]{1,40}\/[a-z0-9-]{1,40}$/;
const PUZZLE = /^(\d{10,16})\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/;
const PNG_START = "iVBORw0KGgo";
const BAD64 = /[^A-Za-z0-9+/=]/;   // one cheap pass; the "=" rule is checked apart, so no backtracking on 400 KB
const MAX_BODY = 600 * 1024;
const MAX_NOTE = 3000;
const MAX_PICTURE = 400000;
const MAX_MAIL = 254;
const PUZZLE_MS = 10 * 60 * 1000;   // a puzzle works for 10 minutes
const SKEW_MS = 5000;               // clocks of two Cloudflare places can differ a little
const CAP_YOU = 5, CAP_TYPED = 30, CAP_ALL = 40;

// The six kinds and their English names (the mail's subject uses the English name whatever language the page was in).
const KINDS = {
  question: "The question is wrong",
  answer: "The answer seems wrong",
  looks: "Something looks wrong",
  broken: "Something does not work",
  level: "Too hard or too easy",
  idea: "An idea, a question or a thank you"
};

const enc = new TextEncoder();
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64url = t => { const x = t.replace(/-/g, "+").replace(/_/g, "/"); return Uint8Array.from(atob(x + "=".repeat((4 - x.length % 4) % 4)), c => c.charCodeAt(0)); };
const secret = v => (typeof v === "string" && v.length >= 32 ? v : "");   // shorter than 32 counts as not set
const text = v => (typeof v === "string" ? v.trim() : "");

const sender = env => text(env.REPORT_FROM) || text(env.MAIL_FROM);
const ready = env => !!env.GROWNUPS && text(env.RESEND_API_KEY) !== "" && secret(env.MAIL_KEY) !== "" && EMAIL.test(text(env.REPORT_TO)) && sender(env) !== "";
const bits = env => Math.min(20, Math.max(10, Math.trunc(Number(env.REPORT_BITS)) || 15));

function hmacKey(env) { return crypto.subtle.importKey("raw", enc.encode(secret(env.MAIL_KEY)), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]); }
const puzzleData = (ms, rand) => enc.encode("loopy-puzzle:" + ms + "." + rand);

async function puzzleOk(env, c, n) {
  const m = PUZZLE.exec(c);
  if (!m) return false;
  const age = Date.now() - Number(m[1]);
  if (age > PUZZLE_MS || age < -SKEW_MS) return false;
  let good = false;
  try { good = await crypto.subtle.verify("HMAC", await hmacKey(env), unb64url(m[3]), puzzleData(m[1], m[2])); } catch (e) { return false; }
  if (!good) return false;
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(c + ":" + n)));
  const d = bits(env);
  for (let i = 0; i < d; i++) if (h[i >> 3] & (0x80 >> (i & 7))) return false;
  return true;
}

// A real PNG's shape, read from the decoded bytes: the signature, IHDR first (13 bytes, each side 1 to 4096), chunks that fit
// end to end, at least one IDAT, and IEND last. The CRCs are not checked; the mail service and the reader's viewer do that.
function pngOk(b64) {
  let bin;
  try { bin = atob(b64); } catch (e) { return false; }
  const n = bin.length;
  if (n < 50 || bin.slice(0, 8) !== "\x89PNG\r\n\x1a\n") return false;
  const u32 = i => ((bin.charCodeAt(i) << 24) | (bin.charCodeAt(i + 1) << 16) | (bin.charCodeAt(i + 2) << 8) | bin.charCodeAt(i + 3)) >>> 0;
  let i = 8, first = true, idat = false;
  while (i + 12 <= n) {
    const len = u32(i), type = bin.slice(i + 4, i + 8);
    if (len > n || i + 12 + len > n) return false;
    if (first) {
      if (type !== "IHDR" || len !== 13) return false;
      const w = u32(i + 8), h = u32(i + 12);
      if (w < 1 || w > 4096 || h < 1 || h > 4096) return false;
      first = false;
    } else if (type === "IDAT") idat = true;
    i += 12 + len;
    if (type === "IEND") return idat && len === 0 && i === n;
  }
  return false;
}

// Checks the shape once and returns the clean values, or { err: "shape" | "email" | "big" }.
function shape(b) {
  if (!b || typeof b !== "object" || Array.isArray(b)) return { err: "shape" };
  if (typeof b.c !== "string" || typeof b.n !== "string" || !/^\d{1,10}$/.test(b.n)) return { err: "shape" };
  if (typeof b.k !== "string" || !Object.prototype.hasOwnProperty.call(KINDS, b.k)) return { err: "shape" };
  if (typeof b.g !== "string" || (b.g !== "" && !GAME.test(b.g))) return { err: "shape" };
  if (typeof b.t !== "string" || b.t.length > MAX_NOTE) return { err: "shape" };
  if (b.l !== "en" && b.l !== "de") return { err: "shape" };
  if ((b.s === undefined) === (b.m === undefined)) return { err: "shape" };   // exactly one of the two
  let m = "";
  if (b.m !== undefined) {
    if (typeof b.m !== "string") return { err: "shape" };
    m = b.m.trim().toLowerCase();
    if (m.length > MAX_MAIL || !EMAIL.test(m)) return { err: "email" };
  } else if (typeof b.s !== "string") return { err: "shape" };
  let p = "";
  if (b.p !== undefined && b.p !== "") {
    if (typeof b.p !== "string") return { err: "shape" };
    if (b.p.length > MAX_PICTURE) return { err: "big" };
    let e = b.p.length;
    while (e > 0 && e > b.p.length - 2 && b.p[e - 1] === "=") e--;   // up to two "=" at the very end
    const core = b.p.slice(0, e);
    if (!b.p.startsWith(PNG_START) || BAD64.test(core) || core.includes("=") || !pngOk(b.p)) return { err: "shape" };
    p = b.p;
  }
  if (b.t.trim() === "" && !p) return { err: "shape" };   // nothing to say
  return { c: b.c, n: b.n, k: b.k, g: b.g, t: b.t, l: b.l, s: b.s, m, p };
}

// Takes one count. true when it was taken, false when the cap is reached.
async function take(db, k, day, cap) {
  const r = await db.prepare("INSERT INTO report_day (k, d, n) VALUES (?, ?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1 WHERE n < ?").bind(k, day, cap).run();
  return !!r.meta && r.meta.changes === 1;
}
async function giveBack(db, keys) {
  // keys is emptied first, so a later throw cannot give the same count back twice
  for (const k of keys.splice(0)) {
    for (let i = 0; i < 2; i++) {   // one retry; a refund that still fails keeps the count until the nightly clean-up
      try { await db.prepare("UPDATE report_day SET n = n - 1 WHERE k = ? AND n > 0").bind(k).run(); break; } catch (e) { /* try once more, then leave it */ }
    }
  }
}
// The mail service's quota closes the day with its own marker row, apart from the counts, so refunds never reopen it.
async function closed(db, day) {
  const row = await db.prepare("SELECT n FROM report_day WHERE k = ?").bind(day + "|closed").first();
  return !!row && row.n >= 1;
}

function mail(env, o, from) {
  const bytes = Math.floor(o.p.length * 3 / 4) - (o.p.endsWith("==") ? 2 : o.p.endsWith("=") ? 1 : 0);
  const name = "loopy-" + (o.g ? o.g.split("/")[1] : "home") + ".png";
  const lines = [
    "From: " + from.m + (from.checked ? " (Google-checked)" : " (email not checked: do not mail it automatically)"),
    "Language: " + (o.l === "de" ? "German" : "English"),
    "",
    "Note:",
    o.t.replace(/\*\*/g, "").trim()
  ];
  if (o.p) lines.push("", "Attached: " + name + " (" + Math.max(1, Math.round(bytes / 1024)) + " KB)");
  const out = {
    from: sender(env), to: [text(env.REPORT_TO)], reply_to: from.m,
    subject: "[loopy problem] " + (o.g || "home") + ": " + KINDS[o.k],
    text: lines.join("\n")
  };
  if (o.p) out.attachments = [{ filename: name, content: o.p }];
  return out;
}

// Reads the body up to max bytes; null when it is bigger (the reader is cancelled), whatever Content-Length said.
async function readCapped(req, max) {
  if (!req.body) return "";
  const reader = req.body.getReader(), dec = new TextDecoder();
  let n = 0, out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > max) { try { await reader.cancel(); } catch (e) { /* already closed */ } return null; }
    out += dec.decode(value, { stream: true });
  }
  return out + dec.decode();
}

export async function report(req, url, env, head, send) {
  // Only loopy's own pages: another site gets 403 and, because head has no CORS header then, cannot read it.
  if (!head["Access-Control-Allow-Origin"]) return send(403, { why: "origin" });
  const puzzle = url.pathname === "/report/puzzle";
  if (req.method !== (puzzle ? "GET" : "POST")) return send(405);
  if (!ready(env)) return send(503, { why: "off" });
  const db = env.GROWNUPS;

  if (puzzle) {
    try {
      const pday = new Date().toISOString().slice(0, 10);
      const row = await db.prepare("SELECT n FROM report_day WHERE k = ?").bind(pday + "|all").first();
      if ((row && row.n >= CAP_ALL) || await closed(db, pday)) return send(429, { why: "day" });
    } catch (e) { return send(503, { why: "db" }); }
    const rand = b64url(crypto.getRandomValues(new Uint8Array(16)));
    const ms = String(Date.now());
    const mac = b64url(new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(env), puzzleData(ms, rand))));
    return send(200, { c: ms + "." + rand + "." + mac, d: bits(env) });
  }

  if (Number(req.headers.get("Content-Length") || 0) > MAX_BODY) return send(413, { why: "big" });
  const raw = await readCapped(req, MAX_BODY);
  if (raw === null) return send(413, { why: "big" });
  let body;
  try { body = JSON.parse(raw); } catch (e) { return send(400, { why: "shape" }); }
  const o = shape(body);
  if (o.err) return send(o.err === "big" ? 413 : 400, { why: o.err });
  if (!await puzzleOk(env, o.c, o.n)) return send(403, { why: "puzzle" });

  let from, keys = [];
  try {
    // A signed-in grown-up: the email is the one Google checked, and counts go to the account.
    let who;
    if (o.s !== undefined) {
      const acc = await sessionAccount(db, o.s);
      if (!acc) return send(401, { why: "session" });
      from = { m: acc.m, checked: true };
      who = "a:" + acc.id;
    } else {
      from = { m: o.m, checked: false };
      who = "m:" + b64url(new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode("loopy-report-mail:" + o.m))));
    }
    const hash = await sha("loopy-report-puzzle:" + o.c);
    // One day for every reservation and refund of this submission (it may cross midnight while we wait).
    const day = new Date().toISOString().slice(0, 10);
    if (await closed(db, day)) return send(429, { why: "day" });
    // The order matters: a puzzle works once, then the sender's own cap, then the shared caps.
    if (!await take(db, "p:" + hash, day, 1)) return send(409, { why: "used" });
    if (!await take(db, day + "|" + who, day, CAP_YOU)) return send(429, { why: "you" });
    keys.push(day + "|" + who);
    if (!from.checked) {
      if (!await take(db, day + "|typed", day, CAP_TYPED)) { await giveBack(db, keys); return send(429, { why: "day" }); }
      keys.push(day + "|typed");
    }
    if (!await take(db, day + "|all", day, CAP_ALL)) { await giveBack(db, keys); return send(429, { why: "day" }); }
    keys.push(day + "|all");

    // Another report may have closed the day since the first look: no new call to the mail service then.
    if (await closed(db, day)) { await giveBack(db, keys); return send(429, { why: "day" }); }
    const r = await sendOne(env, mail(env, o, from), "loopy-report-" + hash);
    if (r.s === "ok") return send(200, { ok: true });
    if (r.s === "quota") {
      // The mail service's own daily or monthly quota is used: close the day with the marker first (so a report that comes
      // while the counts are given back finds it closed), then give every count back.
      await db.prepare("INSERT INTO report_day (k, d, n) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET n = MAX(n, ?)").bind(day + "|closed", day, 1, 1).run();
      await giveBack(db, keys);
      return send(429, { why: "day" });
    }
    await giveBack(db, keys);
    return send(502, { why: "mail" });
  } catch (e) {
    await giveBack(db, keys);
    return send(503, { why: "db" });
  }
}
