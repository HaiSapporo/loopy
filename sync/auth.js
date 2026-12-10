// "Sign in with Google" for grown-ups, run by the Family sync Worker (sync/worker.js calls this for /auth/*).
// The Worker does the whole OpenID Connect flow, so no loopy page loads anything from Google. An account is a
// checked email (plus an optional family link and, only if ticked, the family code sealed under KEEP_KEY) in the
// GROWNUPS database (EU). A stolen session can store a code of the thief's own family (/auth/keep has no freshness
// rule, so the tick works days after sign-in); a new device is then asked to join it, but never joins without a
// tap. See sync/README.md.
//
//   GET  /auth/<p>/start?c=&r=&l=[&w=report]   c: challenge, the hash of a secret v the page keeps. r: where to return (must be
//                                   one entry of HOMES). l: en or de. w=report: started from Report a problem, so a NEW account
//                                   it makes is "no more news" from the start. 302 to the provider and a short cookie
//   GET  /auth/<p>/callback         from the provider: checks state, cookie and ID token, then 303 to
//                                   r#signin=done|no|mail|taken|err (a status word, never a secret; /start adds from, wait and off)
//   POST /auth/session {v}          the page trades v for a session, once: 200 {p,s,m,t,f,k,kp}, 409 still at the
//                                   provider, 404 unknown, used or expired, 503 the session could not be kept (the v is
//                                   spent: sign in again). An account keeps its 10 newest sessions; an 11th device
//                                   signs out the oldest.
//   POST /auth/me {s} | {s,f,w} | {s,f:""}   200 {p,m,t,f,k,kp} (k: the kept family id or null, kp: 1 when keeping is on;
//                                   never the code); link or unlink the family (needs its write key)
//   POST /auth/keep {s,f,w,c} | {s,c:""}   "Keep our family code with my account" (issue #378), off unless the
//                                   Worker secret KEEP_KEY is set (32 random bytes, base64). Keeps the family code
//                                   sealed (AES-GCM, KEEP_KEY, the account and family as extra data) in the kept table.
//                                   200 {k}, 400 shapes, 401, 403 (not the family's write key), 503 no KEEP_KEY.
//                                   c:"" deletes the row (works without KEEP_KEY too). The Worker holds the key, so the
//                                   server CAN open the code, and so can anyone who can deploy the Worker.
//   POST /auth/code {s}             200 {c,f} the kept code, only within 10 minutes of this session's sign-in
//                                   (403 after that: sign in again), 404 nothing kept (or the family is gone, or the
//                                   row does not open: it is deleted), 503 no KEEP_KEY. Never logged.
//   POST /auth/out {s}              sign out this one session. It KEEPS the kept code: other devices must not break
//   POST /auth/delete {s}           delete the account, its identities, sessions and kept family code, and the Stay in touch row
//                                   with the same email (the provider checked the email), and its "no more news" note
//
// Why the extra steps: no secret is ever in a URL (v is traded at POST /auth/session), and the short
// __Host-signin cookie set at /start and required at /callback ties the answer to the browser that began it.
// That alone does not stop a start link made by someone else (the attacker keeps v, the parent signs in, the
// attacker trades v). So /start also needs a Referer whose origin is one of ORIGINS: loopy's own page sends it
// (its referrer policy is strict-origin-when-cross-origin), a link from a mail or another site does not, and
// is sent home with #signin=from, with no row and no cookie. A browser or add-on that strips the Referer blocks
// the Google button; the typed email still works.
// What that check is and is not: browser storage is per origin, so every page on https://amalrajvinoth.github.io
// (every Pages repo of this account) can read loopy.account and passes the Referer check. It stops links made by
// other people, not scripts. An open redirect or XSS in any other Pages repo of this account would bring the login
// CSRF back, so keep no other Pages repo with user content or open redirects on this account until loopy has its
// own domain (each domain then gets its own storage).
// /start writes a row to D1 before anyone has proved who they are. Each start has its own lower limit
// (LIMIT_AUTH_START, 6 a minute per address) and the row lives 10 minutes. One address cannot add more than that,
// but many addresses can still add up. A possible later hardening: seal the state under a Worker secret and
// write nothing until the callback.
// The client secret is the Worker secret GOOGLE_CLIENT_SECRET; the client id is the var GOOGLE_CLIENT_ID.
// A provider is on only when both are set. The ID token comes straight from the token endpoint over TLS,
// so its signature is not checked (OpenID Connect Core 3.1.3.7); iss, aud, azp, exp and nonce are. Neither
// token is stored or logged.

const ID = /^[0-9a-f]{32}$/;
const KEY = /^[A-Za-z0-9_-]{43}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_MAIL = 254;
const MAX_SUB = 255;
const MAX_ACCOUNTS = 50000;
const MAX_SESSIONS = 10;           // newest sessions kept per account
const STATE_MS = 10 * 60 * 1000;
// Careful: /auth/code works out when a session was made as e - SESSION_MS (e is the expiry). Change this and that age is wrong.
const SESSION_MS = 90 * 86400000;
const KEEP_ACCOUNT_DAYS = 730;     // an account is deleted 2 years after its last sign-in
const COOKIE = "__Host-signin";
const FRESH_MS = 10 * 60 * 1000;   // /auth/code works only this long after the session was made
const CODE = /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/;

// A provider is one entry. emailOk says whether the provider has checked the email: an account is linked by
// email only when it did (Microsoft's email claim is not verified by default, so it needs its own emailOk).
const PROVIDERS = {
  google: {
    auth: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    iss: ["https://accounts.google.com", "accounts.google.com"],
    id: env => String(env.GOOGLE_CLIENT_ID || ""),
    secret: env => String(env.GOOGLE_CLIENT_SECRET || ""),
    emailOk: c => c.email_verified === true || c.email_verified === "true"
  }
};

export async function sha(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rand = n => b64(crypto.getRandomValues(new Uint8Array(n)));
const challenge = async v => b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v))));
const homes = env => String(env.HOMES || "").split(",").map(s => s.trim()).filter(Boolean);
const cookie = (value, age) => COOKIE + "=" + value + "; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=" + age;

// The kept family code (issue #378). KEEP_KEY missing or not 32 bytes: keeping is off, nothing is ever stored in plain.
const unb64 = t => { const x = t.replace(/-/g, "+").replace(/_/g, "/"); return Uint8Array.from(atob(x + "=".repeat((4 - x.length % 4) % 4)), ch => ch.charCodeAt(0)); };
async function keepKey(env) {
  try {
    const raw = unb64(String(env.KEEP_KEY || "").trim());
    if (raw.length !== 32) return null;
    return await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  } catch (e) { return null; }
}
const aad = (a, f) => new TextEncoder().encode("loopy-keep-1|" + a + "|" + f);
async function seal(key, code, a, f) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad(a, f) }, key, new TextEncoder().encode(code));
  return "1." + b64(iv) + "." + b64(new Uint8Array(ct));
}
// The code, or null when the row does not open (another key, another account or family, or damaged).
async function unseal(key, x, a, f) {
  try {
    const p = String(x).split(".");
    if (p.length !== 3 || p[0] !== "1") return null;
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(p[1]), additionalData: aad(a, f) }, key, unb64(p[2]));
    const c = new TextDecoder().decode(pt);
    return CODE.test(c) ? c : null;
  } catch (e) { return null; }
}

function claimsOf(idToken) {
  try {
    const p = String(idToken).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(p + "=".repeat((4 - p.length % 4) % 4));
    const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, ch => ch.charCodeAt(0))));
    return j && typeof j === "object" ? j : null;
  } catch (e) { return null; }
}

// Too many requests from one address. For the sign-in start the grown-up lands back on the page with a
// short "wait" note instead of a bare error.
export function busy(env, url, head, send) {
  const h = homes(env);
  if (!/^\/auth\/[^/]+\/(start|callback)$/.test(url.pathname) || !h.length) return send(429);
  return new Response(null, { status: 302, headers: { ...head, Location: h[0] + "#signin=wait", "Set-Cookie": cookie("", 0) } });
}

export async function auth(req, url, env, head, send) {
  const db = env.GROWNUPS;
  const home = homes(env);
  const go = (status, loc, setCookie) => new Response(null,
    { status, headers: { ...head, Location: loc, ...(setCookie ? { "Set-Cookie": setCookie } : {}) } });
  const text = (status, msg) => new Response(msg, { status, headers: { ...head, "Content-Type": "text/plain" } });
  const parts = url.pathname.split("/");   // "", "auth", ...
  if (!db) {
    // No accounts database: the sign-in start and return end on the page with a short note, not a bare error page.
    if (parts.length === 4 && (parts[3] === "start" || parts[3] === "callback") && req.method === "GET" && home.length) {
      const r = url.searchParams.get("r") || "";
      return go(302, (parts[3] === "start" && home.includes(r) ? r : home[0]) + "#signin=off", cookie("", 0));
    }
    return send(503);
  }

  if (parts.length === 4 && (parts[3] === "start" || parts[3] === "callback")) {
    const prov = Object.hasOwn(PROVIDERS, parts[2]) ? PROVIDERS[parts[2]] : null;
    if (!prov) return send(404);
    if (req.method !== "GET") return send(405);
    return parts[3] === "start" ? start(parts[2], prov) : callback(parts[2], prov);
  }
  if (parts.length === 3 && ["session", "me", "out", "delete", "keep", "code"].includes(parts[2])) {
    if (req.method !== "POST") return send(405);
    return post(parts[2]);
  }
  return send(404);

  async function start(p, prov) {
    // Only loopy's own page may start a sign-in (see the top of this file): the Referer's origin must be one of ORIGINS.
    if (!home.length) return text(400, "Bad request");
    let from = "";
    try { from = new URL(req.headers.get("Referer") || "").origin; } catch (e) { from = ""; }
    const allowed = String(env.ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
    if (!from || from === "null" || !allowed.includes(from)) return go(302, home[0] + "#signin=from");
    const c = url.searchParams.get("c") || "", r = url.searchParams.get("r") || "";
    const l = url.searchParams.get("l") === "de" ? "de" : "en";
    if (!KEY.test(c)) return text(400, "Bad request");
    if (!home.includes(r)) return text(400, "Bad request");   // never a redirect to an unlisted address
    const clientId = prov.id(env), secret = prov.secret(env);
    if (!clientId || !secret) return go(302, r + "#signin=off");
    const now = Date.now();
    // Old rows go here (a row lives 10 minutes). There is no count of all rows: it would read the whole table on
    // every start. Nothing here proves who is asking yet, so a start is limited more tightly (LIMIT_AUTH_START).
    const state = rand(32), nonce = rand(32), verifier = rand(32), mine = rand(32);
    try {
      const sh = await sha("loopy-state:" + state);
      await db.prepare("DELETE FROM signin_state WHERE e < ?").bind(now).run();
      await db.prepare("INSERT INTO signin_state (h, c, b, p, r, l, v, n, a, e) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)")
        .bind(sh, c, await sha("loopy-cookie:" + mine), p, r, l, verifier, nonce, now + STATE_MS).run();
      // Started from Report a problem: an account this sign-in makes is not put on the news list (see the callback).
      if (url.searchParams.get("w") === "report") {
        await db.prepare("DELETE FROM signin_report WHERE e < ?").bind(now).run();
        await db.prepare("INSERT INTO signin_report (h, e) VALUES (?, ?)").bind(sh, now + STATE_MS).run();
      }
    } catch (e) { return go(302, r + "#signin=err"); }   // the same challenge twice, or the database is down
    const q = new URLSearchParams({
      client_id: clientId, redirect_uri: url.origin + "/auth/" + p + "/callback", response_type: "code",
      scope: "openid email", state, nonce, code_challenge: await challenge(verifier), code_challenge_method: "S256",
      prompt: "select_account", hl: l
    });
    return go(302, prov.auth + "?" + q.toString(), cookie(mine, 600));
  }

  async function callback(p, prov) {
    const clear = cookie("", 0);
    const fail = (status, r, word) => go(status, (r || home[0] || "") + "#signin=" + word, clear);
    if (!home.length) return text(400, "Bad request");
    const state = url.searchParams.get("state") || "";
    const mine = /(?:^|;\s*)__Host-signin=([A-Za-z0-9_-]+)/.exec(req.headers.get("Cookie") || "");
    if (!KEY.test(state) || !mine) return fail(303, "", "err");
    const h = await sha("loopy-state:" + state);
    let row = null;
    // A finished sign-in: drop the row (if the delete fails the row expires in 10 minutes) and go home with the word.
    const done = async word => {
      try { await db.prepare("DELETE FROM signin_state WHERE h = ?").bind(h).run(); } catch (e) { /* the row expires on its own */ }
      return fail(303, row && row.r, word);
    };
    try {
      row = await db.prepare("SELECT b, p, r, l, v, n, a, e FROM signin_state WHERE h = ?").bind(h).first();
      if (!row || row.p !== p || row.e < Date.now() || row.a !== null || row.b !== await sha("loopy-cookie:" + mine[1])) return fail(303, "", "err");
      const err = url.searchParams.get("error");
      if (err) return await done(err === "access_denied" ? "no" : "err");
      const code = url.searchParams.get("code") || "";
      if (!code || code.length > 2000) return await done("err");
      // Started from Report a problem? Read it now, with the checked state: a row that expires while the token call waits must not change the answer.
      const forReport = !!await db.prepare("SELECT h FROM signin_report WHERE h = ?").bind(h).first();
      // Claim the row before the token call, so one state is used once.
      const claim = await db.prepare("UPDATE signin_state SET a = '' WHERE h = ? AND a IS NULL AND e > ?").bind(h, Date.now()).run();
      if (!claim.meta || claim.meta.changes !== 1) return fail(303, "", "err");
      const clientId = prov.id(env), secret = prov.secret(env);
      if (!clientId || !secret) return await done("off");
      const res = await fetch(prov.token, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ code, client_id: clientId, client_secret: secret, redirect_uri: url.origin + "/auth/" + p + "/callback",
          grant_type: "authorization_code", code_verifier: row.v }).toString()
      });
      if (!res.ok) return await done("err");
      const tok = await res.json();
      const c = tok && typeof tok.id_token === "string" ? claimsOf(tok.id_token) : null;
      const now = Date.now();
      if (!c || !prov.iss.includes(c.iss) || c.nonce !== row.n) return await done("err");
      if (!(c.aud === clientId || (Array.isArray(c.aud) && c.aud.includes(clientId)))) return await done("err");
      if (c.azp !== undefined && c.azp !== clientId) return await done("err");
      if (typeof c.exp !== "number" || c.exp * 1000 <= now) return await done("err");
      if (typeof c.sub !== "string" || !c.sub || c.sub.length > MAX_SUB) return await done("err");
      const m = typeof c.email === "string" ? c.email.trim().toLowerCase() : "";
      if (!m || m.length > MAX_MAIL || !EMAIL.test(m)) return await done("mail");
      if (!prov.emailOk(c)) return await done("mail");

      let acc = null;
      const idn = await db.prepare("SELECT a FROM identities WHERE p = ? AND u = ?").bind(p, c.sub).first();
      if (idn) {
        acc = await db.prepare("SELECT id, m, t, f FROM accounts WHERE id = ?").bind(idn.a).first();
        // The account was deleted during an earlier sign-in: the identity left behind must not lock this person out.
        if (!acc) await db.prepare("DELETE FROM identities WHERE p = ? AND u = ? AND a = ?").bind(p, c.sub, idn.a).run();
      }
      if (!acc) {
        acc = await db.prepare("SELECT id, m, t, f FROM accounts WHERE m = ?").bind(m).first();
        if (acc) {
          // Linked by email only across different providers. The same provider with a new sub on an address that
          // already has an account fails closed: nothing changes (no session, link or identity is touched), so an
          // account id is never handed to someone else and no in-flight request can act on a stale owner.
          const old = await db.prepare("SELECT u FROM identities WHERE a = ? AND p = ?").bind(acc.id, p).first();
          if (old && old.u !== c.sub) return await done("taken");
        }
      }
      if (acc) {
        // The identity goes first: the unique index on (a, p) refuses a second Google account on this loopy
        // account, and then nothing else has changed (the UNIQUE error ends in #signin=err below).
        const idr = await db.prepare("INSERT INTO identities (p, u, a, t) VALUES (?, ?, ?, ?) ON CONFLICT(p, u) DO UPDATE SET t = excluded.t WHERE a = excluded.a")
          .bind(p, c.sub, acc.id, now).run();
        if (!idr.meta || idr.meta.changes !== 1) return await done("err");
        const up = await db.prepare("UPDATE accounts SET t = ?, l = ? WHERE id = ?").bind(now, row.l, acc.id).run();
        if (!up.meta || up.meta.changes !== 1) {
          // Deleted while this sign-in was running: keep nothing of it.
          await db.prepare("DELETE FROM identities WHERE p = ? AND u = ? AND a = ?").bind(p, c.sub, acc.id).run();
          return await done("err");
        }
        if (acc.m !== m) {
          const taken = await db.prepare("SELECT id FROM accounts WHERE m = ? AND id <> ?").bind(m, acc.id).first();
          if (!taken) await db.prepare("UPDATE accounts SET m = ? WHERE id = ?").bind(m, acc.id).run();
        }
      } else {
        const n = await db.prepare("SELECT COUNT(*) AS n FROM accounts").first();
        if (n && n.n >= MAX_ACCOUNTS) return await done("err");
        acc = { id: rand(16) };
        // A sign-in that only wanted to send a report: the new account is "no more news" from the start (the grown-up can
        // still say yes by saving the email under Stay in touch). One batch, so the nightly clean-up never sees the note without its account.
        const insAcc = db.prepare("INSERT INTO accounts (id, m, l, f, c, t) VALUES (?, ?, ?, NULL, ?, ?)").bind(acc.id, m, row.l, now, now);
        if (forReport) await db.batch([insAcc, db.prepare("INSERT INTO quiet (a, t) VALUES (?, ?)").bind(acc.id, now)]);
        else await insAcc.run();
        const idr = await db.prepare("INSERT INTO identities (p, u, a, t) VALUES (?, ?, ?, ?) ON CONFLICT(p, u) DO UPDATE SET t = excluded.t WHERE a = excluded.a")
          .bind(p, c.sub, acc.id, now).run();
        if (!idr.meta || idr.meta.changes !== 1) {
          await db.prepare("DELETE FROM accounts WHERE id = ?").bind(acc.id).run();
          return await done("err");
        }
      }
      const set = await db.prepare("UPDATE signin_state SET a = ? WHERE h = ? AND a = ''").bind(acc.id, h).run();
      if (!set.meta || set.meta.changes !== 1) return await done("err");
      return fail(303, row.r, "done");
    } catch (e) { return await done("err"); }
  }

  // k: the family id the account keeps its code for (null when none, or when keeping is off), kp: 1 when keeping is on. Never the code.
  async function kinfo(a) {
    if (!await keepKey(env)) return { k: null, kp: 0 };
    try {
      const row = await db.prepare("SELECT f FROM kept WHERE a = ?").bind(a).first();
      return { k: row && ID.test(row.f) ? row.f : null, kp: 1 };
    } catch (e) { return { k: null, kp: 1 }; }   // a database error must not turn a good sign-in into a 500
  }

  async function post(what) {
    const len = Number(req.headers.get("Content-Length") || 0);
    if (len > 2000) return send(413);
    const raw = await req.text();
    if (raw.length > 2000) return send(413);
    let body;
    try { body = JSON.parse(raw); } catch (e) { return send(400); }
    if (!body || typeof body !== "object") return send(400);
    const now = Date.now();

    if (what === "session") {
      if (typeof body.v !== "string" || !KEY.test(body.v)) return send(400);
      const row = await db.prepare("SELECT h, p, a, e FROM signin_state WHERE c = ?").bind(await challenge(body.v)).first();
      if (!row || row.e < now) return send(404);
      if (!row.a) return send(409);   // still at the provider (or being checked)
      // Delete first and check it: only one request can trade this v.
      const del = await db.prepare("DELETE FROM signin_state WHERE h = ? AND a = ?").bind(row.h, row.a).run();
      if (!del.meta || del.meta.changes !== 1) return send(404);
      const acc = await db.prepare("SELECT id, m, t, f FROM accounts WHERE id = ?").bind(row.a).first();
      if (!acc) return send(404);
      const s = rand(32);
      const sid = await sha("loopy-session:" + s);
      try {
        await db.prepare("INSERT INTO sessions (h, a, e) VALUES (?, ?, ?)").bind(sid, acc.id, now + SESSION_MS).run();
        // Keep the newest by issue time (e = issue time + SESSION_MS); equal times are told apart by the hash.
        const mine = await db.prepare("SELECT h FROM sessions WHERE a = ? ORDER BY e DESC, h DESC").bind(acc.id).all();
        const rows = mine.results || [];
        const extra = rows.slice(MAX_SESSIONS);
        if (extra.length) await db.batch(extra.map(x => db.prepare("DELETE FROM sessions WHERE h = ?").bind(x.h)));
        // Success only if this session survived the prune; otherwise keep nothing.
        if (!rows.slice(0, MAX_SESSIONS).some(x => x.h === sid)) throw new Error("pruned");
        const live = await db.prepare("SELECT h FROM sessions WHERE h = ?").bind(sid).first();
        if (!live) throw new Error("pruned");
      } catch (e) {
        try { await db.prepare("DELETE FROM sessions WHERE h = ?").bind(sid).run(); } catch (e2) { /* nothing more to do */ }
        return send(503);
      }
      return send(200, { p: row.p, s, m: acc.m, t: acc.t, f: acc.f || null, ...await kinfo(acc.id) });
    }

    if (typeof body.s !== "string" || !KEY.test(body.s)) return send(400);
    const sh = await sha("loopy-session:" + body.s);
    if (what === "out") {
      await db.prepare("DELETE FROM sessions WHERE h = ?").bind(sh).run();
      return send(200, {});
    }
    const ses = await db.prepare("SELECT a, e FROM sessions WHERE h = ?").bind(sh).first();
    const acc = ses && ses.e > now ? await db.prepare("SELECT id, m, t, f FROM accounts WHERE id = ?").bind(ses.a).first() : null;
    if (!acc) {
      if (ses) await db.prepare("DELETE FROM sessions WHERE h = ?").bind(sh).run();
      return send(401);
    }

    if (what === "delete") {
      await db.batch([
        db.prepare("DELETE FROM sessions WHERE a = ?").bind(acc.id),
        db.prepare("DELETE FROM identities WHERE a = ?").bind(acc.id),
        db.prepare("DELETE FROM signin_state WHERE a = ?").bind(acc.id),
        db.prepare("DELETE FROM kept WHERE a = ?").bind(acc.id),
        db.prepare("DELETE FROM quiet WHERE a = ?").bind(acc.id),
        db.prepare("DELETE FROM grownups WHERE m = ?").bind(acc.m),
        db.prepare("DELETE FROM accounts WHERE id = ?").bind(acc.id)
      ]);
      return send(200, {});
    }

    if (what === "keep") {
      // Untick: delete the row. This works without KEEP_KEY too, so a row can always be removed.
      if (body.c === "") { await db.prepare("DELETE FROM kept WHERE a = ?").bind(acc.id).run(); return send(200, { k: null }); }
      const key = await keepKey(env);
      if (!key) return send(503);
      if (typeof body.f !== "string" || !ID.test(body.f) || typeof body.w !== "string" || !KEY.test(body.w) || typeof body.c !== "string" || !CODE.test(body.c)) return send(400);
      // Only a device that holds the family's write key may keep a code for it (as /auth/me does for the link).
      // The server cannot check that c belongs to this family (the id comes from a slow PBKDF2); the page checks it at join.
      const fam = await env.DB.prepare("SELECT k FROM families WHERE id = ?").bind(body.f).first();
      if (!fam || fam.k !== await sha("loopy-key:" + body.w)) return send(403);
      const x = await seal(key, body.c, acc.id, body.f);
      // In one statement, and only while the account still exists: a delete between the session check and here keeps no row.
      const put = await db.prepare("INSERT INTO kept (a, f, x, t) SELECT id, ?, ?, ? FROM accounts WHERE id = ? ON CONFLICT(a) DO UPDATE SET f = excluded.f, x = excluded.x, t = excluded.t")
        .bind(body.f, x, now, acc.id).run();
      if (!put.meta || put.meta.changes !== 1) return send(404);
      return send(200, { k: body.f });
    }

    if (what === "code") {
      const key = await keepKey(env);
      if (!key) return send(503);
      const made = ses.e - SESSION_MS;   // when this session was made
      if (made > now || now - made > FRESH_MS) return send(403);   // only just after signing in
      const row = await db.prepare("SELECT f, x FROM kept WHERE a = ?").bind(acc.id).first();
      if (!row) return send(404);
      const fam = ID.test(row.f) ? await env.DB.prepare("SELECT k FROM families WHERE id = ?").bind(row.f).first() : null;
      const c = fam ? await unseal(key, row.x, acc.id, row.f) : null;
      if (!c) { await db.prepare("DELETE FROM kept WHERE a = ?").bind(acc.id).run(); return send(404); }
      return send(200, { c, f: row.f });
    }

    let f = acc.f || null;
    if (body.f !== undefined) {
      if (body.f === "") f = null;
      else {
        if (typeof body.f !== "string" || !ID.test(body.f) || typeof body.w !== "string" || !KEY.test(body.w)) return send(400);
        // Only a device that holds the family's write key may link the account to that family (as /g does).
        const fam = await env.DB.prepare("SELECT k FROM families WHERE id = ?").bind(body.f).first();
        if (!fam || fam.k !== await sha("loopy-key:" + body.w)) return send(403);
        f = body.f;
      }
      await db.prepare("UPDATE accounts SET f = ? WHERE id = ?").bind(f, acc.id).run();
    }
    const idn = await db.prepare("SELECT p FROM identities WHERE a = ?").bind(acc.id).first();
    return send(200, { p: idn ? idn.p : "google", m: acc.m, t: acc.t, f, ...await kinfo(acc.id) });
  }
}

// A session to its account, for sync/report.js: { id, m } or null. The same check POST /auth/me makes (a known,
// unexpired session of an account that still exists). It changes nothing; the nightly job removes old sessions.
export async function sessionAccount(db, s) {
  if (typeof s !== "string" || !KEY.test(s)) return null;
  const ses = await db.prepare("SELECT a, e FROM sessions WHERE h = ?").bind(await sha("loopy-session:" + s)).first();
  if (!ses || ses.e <= Date.now()) return null;
  const acc = await db.prepare("SELECT id, m FROM accounts WHERE id = ?").bind(ses.a).first();
  return acc ? { id: acc.id, m: acc.m } : null;
}

// Once a day (called by the scheduled job in worker.js): expired sign-ins and sessions go, and accounts with
// no sign-in for 2 years, with their identities and sessions.
// Twelve statements in one batch however many accounts are old (the free plan allows about 50 queries a run);
// the accounts row goes last, after the rows that point at it.
export async function nightly(db, now) {
  const cut = now - KEEP_ACCOUNT_DAYS * 86400000;
  const old = "(SELECT id FROM accounts WHERE t < ?)";
  await db.batch([
    db.prepare("DELETE FROM signin_state WHERE e < ?").bind(now),
    db.prepare("DELETE FROM signin_report WHERE e < ?").bind(now),
    db.prepare("DELETE FROM identities WHERE a NOT IN (SELECT id FROM accounts)").bind(),   // left by a delete during a sign-in
    db.prepare("DELETE FROM sessions WHERE a NOT IN (SELECT id FROM accounts)").bind(),
    db.prepare("DELETE FROM sessions WHERE e < ?").bind(now),
    db.prepare("DELETE FROM sessions WHERE a IN " + old).bind(cut),
    db.prepare("DELETE FROM identities WHERE a IN " + old).bind(cut),
    db.prepare("DELETE FROM signin_state WHERE a IN " + old).bind(cut),
    db.prepare("DELETE FROM kept WHERE a NOT IN (SELECT id FROM accounts)").bind(),
    db.prepare("DELETE FROM kept WHERE a IN " + old).bind(cut),
    db.prepare("DELETE FROM accounts WHERE t < ?").bind(cut),
    db.prepare("DELETE FROM quiet WHERE a NOT IN (SELECT id FROM accounts)").bind()   // "no more news" notes of accounts that are gone (sync/news.sql)
  ]);
}
