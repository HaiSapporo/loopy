/* loopy: Family sync (Loopy.sync). loopy.js loads it only on a device where a grown-up turned it on, after
   the page has shown and the browser is idle. The home page's Settings also load it on a tap. */
// Every device keeps everything in this browser, as before, and pages never wait for the network.
// A locked copy of the stars code (all children) is kept on the family sync server (Loopy.syncHost, see
// sync/README.md). It is locked here with AES-GCM and a key made from the family code, so the server can't
// read it. The family code never leaves the device: the server only gets an id and a write key made from it,
// unless a signed-in grown-up ticks "Keep our family code with my account" (below): then the code is sent
// over TLS and the server keeps it sealed, so it CAN open the family copy. Off by default.
// Home page: read the copy when it changed, add it here (the stars code merge: it only adds, never takes
// away), and save the result back. Every page: save after something changed (20 seconds after a change,
// at most every 2 minutes), and when the page is left (if another device saved first, the copy is read and merged
// then, and the page reloads when it is shown again). New stars from another device show on the
// home page, which reloads once. A page nobody has touched for 5 minutes (no tap, click or key) also reads
// the copy, and again every 15 minutes up to an hour; it reloads once if something new came, so a tablet
// left open catches up. Never while loopy is hidden, while a box is open, or while Settings is in use (tapped in
// the last 5 minutes, or a field being typed in): Settings left open and untouched does not hold a page back.
// Kept in this browser's localStorage "loopy.sync", for the whole device and never in a stars code, as
// { c: family code, i: id, w: write key, k: lock key, e: hash of the copy last read or saved,
//   h: hash of the stars code last sent or got, t: time of the last sync, x: 1 when changes wait to be saved }.
(function () {
  var Loopy = window.Loopy, KEY = "loopy.sync", ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  var WAIT = 20000, GAP = 120000, TIME = 15000, IDLE = 300000, AGAIN = 900000, IDLE_MAX = 3600000;
  // ending: the pending "Turn off everywhere" delete; no round starts while it runs (a late save would make the copy again).
  /** @type {Promise<boolean> | null} */
  var ending = null;
  var st = read(), busy = null, timer = null, idleTimer = null, touched = Date.now(), tapped = Date.now(), openedAt = tapped, pushed = st ? st.t : 0, pulled = 0, dirty = false, status = st ? "idle" : "off", tell = [];

  // ---- saved state ----
  function read() {
    var s;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; }
    if (!s || typeof s !== "object" || !/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/.test(s.c) || !/^[0-9a-f]{32}$/.test(s.i)
      || !/^[A-Za-z0-9_-]{43}$/.test(s.w) || !/^[A-Za-z0-9+/]{43}=$/.test(s.k)) return null;
    return { c: s.c, i: s.i, w: s.w, k: s.k, e: /^[0-9a-f]{32}$/.test(s.e) ? s.e : "", h: /^[0-9a-f]{32}$/.test(s.h) ? s.h : "",
      t: typeof s.t === "number" && isFinite(s.t) ? s.t : 0, x: s.x === 1 ? 1 : 0 };
  }
  // who(): the home page hides "Move my stars to another device" while signed in with sync on, so it hears each change.
  function who() { try { window.dispatchEvent(new CustomEvent("loopy:who")); } catch (e) {} }
  function write() { var was = !!st; try { was = localStorage.getItem(KEY) !== null; if (st) localStorage.setItem(KEY, JSON.stringify(st)); else localStorage.removeItem(KEY); } catch (e) {} if (was !== !!st) who(); }
  function say(s) { status = s; tell.slice().forEach(function (f) { try { f(s); } catch (e) {} }); }

  // ---- the family code and the keys made from it ----
  // 16 letters and digits (80 bits), shown as 4 groups: "7K2M-QX9D-4HPT-W3RA". O counts as 0, I and L as 1.
  function clean(code) {
    var s = String(code || "").toUpperCase().replace(/[O]/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-Z]/g, "");
    if (s.length !== 16) return "";
    for (var i = 0; i < 16; i++) if (ABC.indexOf(s[i]) < 0) return "";
    return s.match(/.{4}/g).join("-");
  }
  // The first 4 letters of this device's family code: two devices that show different ones are in different families.
  function famTag() { return st && st.c ? clean(st.c).slice(0, 4) : ""; }
  function newCode() {
    var r = crypto.getRandomValues(new Uint8Array(16)), s = "";
    for (var i = 0; i < 16; i++) s += ABC[r[i] & 31];
    return clean(s);
  }
  var enc = function (s) { return new TextEncoder().encode(s); };
  function b64(bytes) { var s = ""; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
  function unb64(s) { var b = atob(s), out = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) out[i] = b.charCodeAt(i); return out; }
  function hex(bytes) { var s = ""; for (var i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16); return s; }
  function hash(text) { return crypto.subtle.digest("SHA-256", enc(text)).then(function (d) { return hex(new Uint8Array(d)).slice(0, 32); }); }
  // One slow step (PBKDF2) when a family is made or joined, then saved, so a page never repeats it.
  function derive(code) {
    return crypto.subtle.importKey("raw", enc(code), "PBKDF2", false, ["deriveBits"]).then(function (base) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc("loopy-family-sync-1"), iterations: 200000 }, base, 640);
    }).then(function (bits) {
      // Three separate parts: 16 bytes for the id, 32 for the write key, 32 for the lock key. The server gets the
      // first two and learns nothing about the third.
      var b = new Uint8Array(bits);
      return { c: code, i: hex(b.subarray(0, 16)), w: b64(b.subarray(16, 48)).slice(0, 43).replace(/\+/g, "-").replace(/\//g, "_"), k: b64(b.subarray(48, 80)) };
    });
  }
  function aes(s) { return crypto.subtle.importKey("raw", unb64(s.k), "AES-GCM", false, ["encrypt", "decrypt"]); }
  function lock(s, text) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return aes(s).then(function (key) { return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv, additionalData: enc(s.i) }, key, enc(text)); })
      .then(function (d) { return JSON.stringify({ v: 1, iv: b64(iv), d: b64(new Uint8Array(d)) }); });
  }
  function unlock(s, body) {
    var j = JSON.parse(body);
    if (!j || j.v !== 1) throw new Error("not a copy");
    return aes(s).then(function (key) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(j.iv), additionalData: enc(s.i) }, key, unb64(j.d)); })
      .then(function (d) { return new TextDecoder("utf-8", { fatal: true }).decode(d); });
  }

  // ---- the server: GET and text/plain POST only, so the browser sends no extra request first ----
  // send(path, body): a promise of { n: status (0 when the server can't be reached), j: the answer }.
  /** @returns {Promise<{n: number, j?: any}>} */
  function send(path, body) {
    var ctl = typeof AbortController === "function" ? new AbortController() : null, stop = setTimeout(function () { if (ctl) ctl.abort(); }, TIME);
    var opt = /** @type {RequestInit} */ ({ cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: ctl ? ctl.signal : undefined });
    if (body) { opt.method = "POST"; opt.headers = { "Content-Type": "text/plain" }; opt.body = JSON.stringify(body); opt.keepalive = opt.body.length < 60000; }
    // A dropped connection, a timeout or an answer that is not JSON all count as "could not reach" (n: 0).
    // The timer runs until the body is read too, so a stalled answer cannot hold a request open for good.
    return fetch("https://" + Loopy.syncHost + path, opt).then(function (r) {
      if (r.status !== 200 && r.status !== 412) return { n: r.status };
      return r.json().then(function (j) { return { n: r.status, j: j || {} }; });
    }).then(function (out) { clearTimeout(stop); return out; }, function () { clearTimeout(stop); return { n: 0 }; });
  }
  function call(s, query, body) { return send("/f/" + s.i + query, body); }
  var get = function (s) { return call(s, "?e=" + s.e); };
  var post = function (s, b) { return call(s, "?e=" + s.e, { k: s.w, b: b }); };

  // ---- one round: maybe read and merge, then save if this device has something new ----
  // A promise of { changed: true } when the copy brought something new to this device.
  var busyPull = false;   // the running round includes a read
  function round(pull) {
    // A read asked for while a write-only round runs waits for it and then reads (sharing a round that already reads).
    if (busy) return pull && !busyPull ? busy.then(function () { return round(pull); }) : busy;
    var s = st, changed = false, refused = false;
    if (!s || ending) return Promise.resolve({});
    say("busy");
    busyPull = !!pull;
    busy = (pull ? get(s).then(function (r) {
      if (r.n === 0) throw new Error("offline");
      if (r.n === 404 && s.e) throw new Error("gone");
      if (r.n === 204 || r.n === 404) return;      // nothing new (204), or no copy yet (404): maybe save below
      if (r.n !== 200) { if (r.n === 429) later(); throw new Error("error"); }   // too many, or a server error: no sync time
      pulled = Date.now();
      return unlock(s, r.j.b).then(function (code) {
        return Loopy.backup.exportCode(undefined, undefined, true).then(function (before) {
          return Loopy.backup.importCode(code, { quiet: true }).then(function () { return Loopy.backup.exportCode(undefined, undefined, true); }).then(function (after) {
            changed = after !== before;
            s.e = r.j.e;
            return hash(code).then(function (h) { if (!changed) s.h = h; });
          });
        });
      });
    }) : Promise.resolve()).then(function () {
      return Loopy.backup.exportCode().then(function (code) {
        return hash(code).then(function (h) {
          dirty = false;
          if (h === s.h && s.e) { s.x = 0; return; }
          return lock(s, code).then(function (b) { return post(s, b); }).then(function (r) {
            if (r.n === 200) { s.e = r.j.e; s.h = h; s.x = 0; pushed = Date.now(); return; }
            s.x = 1;
            if (r.n === 429) { later(); return; }
            if (r.n === 412 && !pull) { refused = true; return; }   // someone saved first: a read and merge comes first (see leave)
            if (r.n === 412) { s.e = r.j.e || ""; throw new Error("again"); }
            if (r.n === 0) throw new Error("offline");
            if (r.n === 403) throw new Error("gone");
          });
        });
      });
    }).then(function () {
      s.t = Date.now();
      if (st === s) write();
      say("idle");
      return { changed: changed, refused: refused };
    }, function (err) {
      if (st === s) write();
      var why = err && err.message;
      say(why === "offline" ? "offline" : why === "gone" ? "gone" : "error");
      return { changed: changed, again: why === "again" };
    }).then(function (res) {
      busy = null;
      // Another device saved in between: read once more and try again.
      if (/** @type {any} */ (res).again && pull !== 2) return round(2).then(function (r2) { return { changed: res.changed || r2.changed }; });
      return res;
    });
    return busy;
  }

  // ---- when to sync ----
  function later() {
    if (!st) return;
    clearTimeout(timer);
    var wait = Math.max(WAIT, GAP - (Date.now() - pushed));
    timer = setTimeout(function () { timer = null; round(false); }, wait);
  }
  function changedHere() {
    if (!st || dirty) return;
    dirty = true;
    if (!st.x) { st.x = 1; write(); }
    later();
  }
  // Every save in loopy goes through Loopy.keep.soon (the IndexedDB copy), so that is where a change is seen.
  if (Loopy.keep && typeof Loopy.keep.soon === "function") {
    var soon = Loopy.keep.soon;
    Loopy.keep.soon = function () { var r = soon.apply(this, arguments); changedHere(); return r; };
  }
  // A page that is being left saves what it has. If another device saved first (412), the copy is read and
  // merged now and the merge saved, so new stars are not stuck on this device until its next home visit. The
  // page in memory is then older than what is stored, so it reloads when it is shown again (stale).
  var stale = false, owed = false;   // owed: a read brought stars but the page could not reload yet
  function leave() {
    return round(false).then(function (r) {
      if (!r.refused || !st) return;
      return round(true).then(function (r2) { if (r2.changed) { stale = true; refresh(true); } });
    });
  }
  // The page in memory is older than what is stored: reload it once it is shown and nothing is open. quiet: a
  // merge that ended while the page is shown again, so not while a child is tapping (the 5 minute check does it then).
  function refresh(quiet) {
    if (!stale || document.visibilityState === "hidden" || busyHere() || (quiet && Date.now() - touched < 10000)) return false;
    stale = false;
    location.reload();
    return true;
  }
  document.addEventListener("visibilitychange", function () {
    if (!st) return;
    if (document.visibilityState === "hidden") { clearTimeout(idleTimer); if (dirty || st.x) { clearTimeout(timer); leave(); } }
    else if (!refresh()) { touch(); if (Loopy.syncPage === "home" && Date.now() - pulled > 60000) home(); }
  });

  // Someone is using the page, so it must not reload: a box (a dialog) is open, or Settings is open and in use. Settings
  // left open and untouched is not use: the page opens it by itself after a sign-in, and a grown-up may walk away from
  // it. Held back only while the last tap or key was less than 5 minutes ago, or while a field there has focus and text.
  function busyHere() {
    if (document.querySelector("dialog[open]") || ending) return true;   // ending: "Turn off everywhere" is waiting for the server
    var panel = document.getElementById("settings-panel");
    if (!panel || panel.hidden !== false) return false;
    if (Date.now() - tapped < IDLE - 2000) return true;
    var f = /** @type {any} */ (document.activeElement);
    return !!f && panel.contains(f) && /^(INPUT|TEXTAREA)$/.test(f.tagName) && !/^(checkbox|radio|button|range|submit)$/.test(f.type) && !!f.value;
  }
  // Read the copy; a change from another device reloads the page once, unless a box is open. asked: a grown-up
  // tapped Sync now, so the page reloads even with Settings open (it is the answer they asked for).
  function home(asked) {
    return round(true).then(function (r) {
      var again = false;
      try { again = Date.now() - Number(sessionStorage.getItem("loopy.syncReload") || 0) < 30000; } catch (e) {}
      if (r.changed) owed = true;
      if (owed && (asked || (!busyHere() && !again))) {
        owed = false;
        try { sessionStorage.setItem("loopy.syncReload", String(Date.now())); } catch (e) {}
        location.reload();
        return r;
      }
      return tidy(asked).then(function () { return r; });
    });
  }

  // Two children that are one child (found by their ids, or asked about): joined here, on the home page, when nothing is open.
  // joinNow: the pair's stars add up in "to", "from" goes, and the page reloads.
  function joinNow(from, to) {
    return Loopy.load("backup").then(function () { return /** @type {any} */ (Loopy.backup).joinKids(from, to); }).then(function (ok) {
      if (!ok) return false;
      if (Loopy.kids.current().id === from) Loopy.kids.pick(to);   // the child playing stays, unless it is the one that goes
      Loopy.kids.remove(from);   // reloads the page
      return true;
    });
  }
  // After a read on the home page: join children already known to be one; ask once about children that may be one.
  // asked: a grown-up tapped Sync now (Settings open is then not "in use").
  function tidy(asked) {
    if (!st || Loopy.syncPage !== "home" || document.visibilityState === "hidden" || (asked ? document.querySelector("dialog[open]") : busyHere())) return Promise.resolve();
    return Loopy.load("backup").then(function () { return /** @type {any} */ (Loopy.backup).reconcile({ sync: true }); }).then(function (r) {
      if (r.join) return joinNow(r.join[0], r.join[1]);
      var key = r.ask ? r.ask.join("-") : "", seen = "";
      try { seen = sessionStorage.getItem("loopy.pairAsk") || ""; } catch (e) {}
      if (!r.ask || seen === key || typeof HTMLDialogElement !== "function") return;
      try { sessionStorage.setItem("loopy.pairAsk", key); } catch (e) {}
      var list = Loopy.kids.list(), name = function (id) { var k = list.filter(function (x) { return x.id === id; })[0]; return k ? Loopy.kids.label(k) : ""; };
      var from = r.ask[0], to = r.ask[1];
      ask(Loopy.t("pairTitle"), function () { return joinNow(from, to).then(function (ok) { return ok ? "stay" : "syError"; }); }, "", {
        text: Loopy.t("pairText", { a: name(from), b: name(to) }), yes: "pairYes", no: "pairNo",
        onNo: function () { Loopy.load("backup").then(function () { return /** @type {any} */ (Loopy.backup).apart(from, to); }); }
      });
    }).catch(function () {});
  }

  // ---- after 5 minutes without a tap, click or key ----
  // The page's data in memory is replaced by the reload, so new stars are only read when the page may reload.
  function idle() {
    idleTimer = null;
    if (!st || document.visibilityState === "hidden") return;
    if (refresh()) return;
    if (busyHere()) round(false); else home();
    var away = Date.now() - touched;
    if (away + AGAIN <= IDLE_MAX) idleTimer = setTimeout(idle, AGAIN);
  }
  function touch() {
    touched = Date.now();
    clearTimeout(idleTimer);
    idleTimer = st && document.visibilityState !== "hidden" ? setTimeout(idle, IDLE) : null;
  }
  // tapped: the last real tap or key (touch() also runs when the page is shown again, which is not use).
  ["pointerdown", "keydown"].forEach(function (k) { document.addEventListener(k, function () { tapped = Date.now(); touch(); }, { capture: true, passive: true }); });

  function start() {
    if (!st) return;
    touch();
    if (Loopy.syncPage === "home") home();
    else if (st.x) later();
  }


  // ---- the Family sync part of ⚙ Settings on the home page (index.html makes the box) ----
  // Off: Turn on (a new family code) or Join with a code. On: the code, its QR code (scan it on the other
  // device to join), Sync now and Turn off. A link loopy/#family=CODE asks before joining.
  Loopy.addStrings({
    en: { syHead: "Family sync", syOff: "Keep the stars the same on all your family's devices, by themselves. Everything is locked on this device before it is sent. The server can't read it, unless you keep the family code with your account. No account needed.",
      syOn: "Turn on", syJoin: "Join with a code", syJoinGo: "Join", syCodeLabel: "Family code from your other device",
      syKept: "On, and kept with your account. On a new device, sign in and tap Join. You do not need the code.", syCodeShow: "Show the family code",
      syIs: "On. Your family code:", syScan: "On your other device, scan this or type the code under Family sync, Join with a code.",
      syNow: "Sync now", syNothing: "Nothing new from your other devices.",
      pairNote: "{a} and {b} may be the same child. Join them to see all the stars in one place.", pairJoin: "Join them as {name}", pairApart: "They are two kids",
      pairSure: "Tap again to join. Their stars add up and nothing is lost. You can undo it until the child has saved something new.",
      pairTitle: "Same child?", pairText: "{a} and {b} look like the same child. Join them? The stars add up and nothing is lost. You can undo it until the child has saved something new.",
      pairYes: "Join them", pairNo: "No, two kids", pairUndo: "Undo join", pairDone: "Joined {a} and {b}.", syStop: "Turn off", syForget: "Turn off everywhere",
      syForgetSure: "Tap again to turn off sync on every device and delete the family copy. Stars on each device stay.",
      syForgetLater: "The family copy could not be deleted just now. Sync stays on. Try again in a moment.",
      syFam: "Family {tag}.", keMove: "Join my account's family", keMoveTitle: "Join your account's family?",
      keMoveText: "This device is in family {tag}, and your account keeps another family. Join it? The stars from both add up and nothing is lost. Children that match are joined.",
      syWhen: "Last sync at {time}.", syBusy: "Syncing…", syOffline: "Waiting for the internet. Stars are safe on this device.",
      syGone: "The family copy was deleted on another device. Turn off, then turn on or join again.", syError: "Something went wrong. Stars are safe on this device.",
      syBad: "That is not a family code. It has 16 letters and numbers.", syNone: "No family has this code. Check it on the other device.",
      syNoNet: "loopy can't reach the sync server. Try again with internet.",
      syAskTitle: "Join this family?", syAskText: "Stars from the family's other devices are added here, and stars here are added there. Nothing is taken away.",
      syAskNo: "Not now", syAskYes: "Join",
      syShare: "Share the link", syShareText: "Open this link on your other device and the stars are there too:",
      syShared: "Link copied! Send it to the other device.", syShareNo: "Copying did not work. Scan the QR code instead." },
    de: { syHead: "Familien-Sync", syOff: "Halte die Sterne auf allen Geräten deiner Familie gleich, ganz von selbst. Alles wird auf diesem Gerät verschlossen, bevor es gesendet wird. Der Server kann es nicht lesen, außer du speicherst den Familien-Code bei deinem Konto. Kein Konto nötig.",
      syOn: "Einschalten", syJoin: "Mit Code beitreten", syJoinGo: "Beitreten", syCodeLabel: "Familien-Code von deinem anderen Gerät",
      syKept: "An, und bei deinem Konto gespeichert. Melde dich auf einem neuen Gerät an und tippe auf Beitreten. Den Code brauchst du nicht.", syCodeShow: "Familien-Code zeigen",
      syIs: "An. Euer Familien-Code:", syScan: "Scanne das auf deinem anderen Gerät oder tippe den Code dort unter Familien-Sync, Mit Code beitreten ein.",
      syNow: "Jetzt abgleichen", syNothing: "Nichts Neues von deinen anderen Geräten.",
      pairNote: "{a} und {b} sind vielleicht dasselbe Kind. Füge sie zusammen, dann sind alle Sterne an einem Ort.", pairJoin: "Zusammenfügen als {name}", pairApart: "Das sind zwei Kinder",
      pairSure: "Tippe noch einmal zum Zusammenfügen. Die Sterne werden zusammengezählt und nichts geht verloren. Du kannst es rückgängig machen, solange das Kind nichts Neues gespeichert hat.",
      pairTitle: "Dasselbe Kind?", pairText: "{a} und {b} sehen aus wie dasselbe Kind. Zusammenfügen? Die Sterne werden zusammengezählt und nichts geht verloren. Du kannst es rückgängig machen, solange das Kind nichts Neues gespeichert hat.",
      pairYes: "Zusammenfügen", pairNo: "Nein, zwei Kinder", pairUndo: "Zusammenfügen rückgängig machen", pairDone: "{a} und {b} zusammengefügt.", syStop: "Ausschalten", syForget: "Überall ausschalten",
      syForgetSure: "Tippe noch einmal, um den Sync auf allen Geräten auszuschalten und die Familien-Kopie zu löschen. Die Sterne auf jedem Gerät bleiben.",
      syForgetLater: "Die Familien-Kopie konnte gerade nicht gelöscht werden. Der Sync bleibt an. Versuche es gleich noch einmal.",
      syFam: "Familie {tag}.", keMove: "Der Familie meines Kontos beitreten", keMoveTitle: "Der Familie deines Kontos beitreten?",
      keMoveText: "Dieses Gerät ist in der Familie {tag}, und dein Konto speichert eine andere Familie. Beitreten? Die Sterne von beiden werden zusammengezählt und nichts geht verloren. Passende Kinder werden zusammengelegt.",
      syWhen: "Zuletzt abgeglichen um {time}.", syBusy: "Wird abgeglichen …", syOffline: "Wartet auf Internet. Die Sterne sind auf diesem Gerät sicher.",
      syGone: "Die Familien-Kopie wurde auf einem anderen Gerät gelöscht. Schalte aus und dann wieder ein oder tritt neu bei.", syError: "Etwas ist schiefgegangen. Die Sterne sind auf diesem Gerät sicher.",
      syBad: "Das ist kein Familien-Code. Er hat 16 Buchstaben und Zahlen.", syNone: "Keine Familie hat diesen Code. Prüfe ihn auf dem anderen Gerät.",
      syNoNet: "loopy erreicht den Sync-Server nicht. Versuche es mit Internet noch einmal.",
      syAskTitle: "Dieser Familie beitreten?", syAskText: "Sterne von den anderen Geräten der Familie kommen hierher, und Sterne von hier kommen dorthin. Nichts geht verloren.",
      syAskNo: "Nicht jetzt", syAskYes: "Beitreten",
      syShare: "Link teilen", syShareText: "Öffne diesen Link auf deinem anderen Gerät, dann sind die Sterne auch dort:",
      syShared: "Link kopiert! Schicke ihn an das andere Gerät.", syShareNo: "Kopieren ging nicht. Scanne stattdessen den QR-Code." }
  });

  // The family link (loopy/#family=CODE): the QR code and Share carry it. Opening it asks "Join this family?".
  function familyLink(code) { return Loopy.root + "#family=" + code.replace(/-/g, ""); }
  // A promise of the QR code of the family link as an <svg class="sync-qr">, or null.
  function qrSvg(code) {
    return Loopy.load("backup").then(function () {
      var q = Loopy.backup.qr(familyLink(code), 10);
      if (!q) return null;
      var ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), back = document.createElementNS(ns, "rect"), path = document.createElementNS(ns, "path"), span = q.n + 8;
      svg.setAttribute("viewBox", "-4 -4 " + span + " " + span);
      svg.setAttribute("class", "sync-qr");
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", Loopy.t("syScan"));
      [["x", -4], ["y", -4], ["width", span], ["height", span], ["fill", "#fff"]].forEach(function (a) { back.setAttribute(a[0], a[1]); });
      path.setAttribute("d", q.path); path.setAttribute("fill", "#000"); path.setAttribute("shape-rendering", "crispEdges");
      svg.append(back, path);
      return svg;
    }, function () { return null; });
  }
  // Share the family link: the phone's own share sheet where there is one, else the clipboard. Nothing
  // leaves the device but what the grown-up sends. A promise of "shared", "copied" or "no".
  function share() {
    if (!st) return Promise.resolve("no");
    var text = Loopy.t("syShareText"), url = familyLink(st.c);
    if (navigator.share) {
      return navigator.share({ text: text, url: url }).then(function () { return "shared"; }, function (e) {
        // Cancelled, or the share sheet could not open: then the clipboard, unless it was a cancel.
        return e && e.name === "AbortError" ? "shared" : copy();
      });
    }
    return copy();
    function copy() {
      if (!navigator.clipboard || !navigator.clipboard.writeText) return Promise.resolve("no");
      return navigator.clipboard.writeText(text + " " + url).then(function () { return "copied"; }, function () { return "no"; });
    }
  }
  // A Share pill: after a tap, msg says what happened (nothing for the share sheet, which speaks for itself).
  function sharePill(msg) {
    var b = Loopy.el("button", "kid-btn quiet", Loopy.t("syShare"));
    b.type = "button";
    b.addEventListener("click", function () {
      b.disabled = true;
      share().then(function (r) {
        b.disabled = false;
        if (r === "copied") msg.textContent = Loopy.t("syShared");
        else if (r === "no") msg.textContent = Loopy.t("syShareNo");
      });
    });
    return b;
  }

  // A box with a title, "Stars from the family's other devices ...", Not now and Join. Nothing happens until Join is tapped.
  // yes() runs then and answers a promise of "" (done, close the box), "stay" (the page is reloading) or a string key to show
  // in the box (it stays open and Join works again).
  // o (optional): { text, yes, no, onNo } to ask something else than "Join this family?".
  function ask(title, yes, extra, o) {
    if (typeof HTMLDialogElement !== "function") return;
    var t = Loopy.t, el = Loopy.el, dlg = el("dialog", "kid-dialog"), form = el("form"), h = el("h2", "", title), foot = el("div", "kid-foot"), say1 = el("span");
    var no = el("button", "kid-btn quiet", t(o && o.no || "syAskNo")), go = el("button", "kid-btn", t(o && o.yes || "syAskYes"));
    no.type = "button"; go.type = "submit";
    h.id = "sync-ask";
    dlg.setAttribute("aria-labelledby", "sync-ask");
    say1.setAttribute("aria-live", "polite");   // a span at the end of the last note: empty it takes no room, and a screen reader hears the text when it comes
    no.addEventListener("click", function () { if (o && o.onNo) o.onNo(); dlg.close(); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      go.disabled = true;
      yes().then(function (r) {
        if (r === "stay") return;
        // keGone, acGone and keAgain are final answers: Join would only ask again, so it goes.
        if (r) { say1.textContent = " " + t(r); if (r === "keGone" || r === "acGone" || r === "keAgain") go.hidden = true; else go.disabled = false; return; }
        dlg.close();
      }, function () { say1.textContent = " " + t("syError"); go.disabled = false; });
    });
    foot.append(no, go);
    var notes = [el("p", "kid-note", o && o.text || t("syAskText"))];
    if (extra) notes.push(el("p", "kid-note", extra));
    notes[notes.length - 1].appendChild(say1);
    form.append(h);
    form.append.apply(form, notes);
    form.append(foot);
    dlg.appendChild(form);
    dlg.addEventListener("close", function () { dlg.remove(); });
    document.body.appendChild(dlg);
    dlg.showModal();
  }

  // A new device just signed in, sync is off here and the account keeps a family code: ask once. Join gets the code
  // (POST /auth/code, only within 10 minutes of signing in), checks it is that family's, then joins as with a typed code.
  // Not now sends nothing. A device already in a family is never asked or switched.
  function keptAsk(a) {
    if (st || !a.k || !a.kp || Loopy.syncPage !== "home") return;
    ask(Loopy.t("keAsk"), function () { return joinKept(a, ""); }, Loopy.t("keFam", { id: a.k.slice(0, 4) }));
  }
  // The yes of both questions: from is the family id this device is in now ("" when sync is off). A promise of "" (done),
  // "stay" (reloading) or a string key.
  function joinKept(a, from) {
    return send("/auth/code", { s: a.s }).then(function (r) {
      if ((st ? st.i : "") !== from || sessionOf() !== a.s) return "";
      if (r.n === 0) return "syNoNet";
      if (r.n === 401) { writeAccount(null); if (refreshTouch) refreshTouch(); return "acGone"; }
      if (r.n === 403) return "keAgain";
      if (r.n === 429) return "stWait";
      var c = r.n === 200 && r.j ? clean(r.j.c) : "";
      // Another device replaced the kept family while this question was open: its code is valid, so keep it (no delete), just refresh.
      if (r.n === 200 && c && r.j.f !== a.k) { if (refreshTouch) refreshTouch(); return "keGone"; }
      if (r.n === 404 || (r.n === 200 && !c)) { if (r.n === 200) send("/auth/keep", { s: a.s, c: "" });   // a useless row: drop it
        var cur = readAccount(); if (cur) { cur.k = ""; writeAccount(cur); } if (refreshTouch) refreshTouch(); return "keGone"; }
      if (!c) return "syError";
      return derive(c).then(function (/** @type {any} */ d) {
        if (d.i !== r.j.f) { send("/auth/keep", { s: a.s, c: "" }); var bad = readAccount(); if (bad) { bad.k = ""; writeAccount(bad); } if (refreshTouch) refreshTouch(); return "keGone"; }   // the server cannot check this: the code must be that family's
        // A round that is running finishes first, so it cannot save into the family this device leaves.
        return Promise.resolve(busy).then(function () { return Loopy.sync.join(c); }).then(function (res) {
          if (res === "changed") { location.reload(); return "stay"; }
          if (res === "ok") { if (redrawSync) redrawSync(); if (refreshTouch) refreshTouch(); openUp(); return ""; }
          return res === "offline" ? "syNoNet" : "keGone";
        });
      });
    });
  }

  // Redraws the Family sync part of Settings, set while it is on screen.
  /** @type {(() => void) | null} */
  var redrawSync = null;
  function settings(box) {
    var t = Loopy.t, el = Loopy.el, body = el("div"), msg = el("p");
    function btn(text, cls) { var b = el("button", cls || "kid-btn", text); b.type = "button"; return b; }
    msg.setAttribute("aria-live", "polite");
    box.replaceChildren(el("p", "set-head", t("syHead")), body, msg);
    box.hidden = false;
    // Waits for the page to load, so a tap or a link never slows the first picture.
    /** @type {Promise<Event | void>} */
    var loaded = new Promise(function (r) { if (document.readyState === "complete") r(); else window.addEventListener("load", r, { once: true }); });
    function shown(s) {
      if (s === "busy") msg.textContent = t("syBusy");
      else if (s === "offline") msg.textContent = t("syOffline");
      else if (s === "gone") msg.textContent = t("syGone");
      else if (s === "error") msg.textContent = t("syError");
      else if (s === "idle") msg.textContent = st && st.t ? t("syWhen", { time: new Date(st.t).toLocaleTimeString(Loopy.lang, { hour: "2-digit", minute: "2-digit" }) }) + " " + t("syFam", { tag: famTag() }) : "";
    }
    tell.push(shown);

    // The Kids part of Settings: when two children may be one (Family sync on), "Join them as <name>" with two taps, and after
    // a join "Undo join" (until the joined child saves something new). Children already known to be one are joined by the page itself (tidy).
    var offerToken = 0;
    function joinOffer() {
      var kb = document.getElementById("kid-settings"), old = document.getElementById("kid-join"), mine = ++offerToken;
      if (old) old.remove();
      if (!kb) return;
      Loopy.load("backup").then(function () { return /** @type {any} */ (Loopy.backup).reconcile({ sync: !!st }); }).then(function (r) {
        var pair = r.ask || r.maybe;
        if (mine !== offerToken || (!pair && !r.undo) || document.getElementById("kid-join")) return;
        var wrap = el("div"), list = Loopy.kids.list(), name = function (id) { var k = list.filter(function (x) { return x.id === id; })[0]; return k ? Loopy.kids.label(k) : ""; };
        wrap.id = "kid-join";
        if (pair) {
          var from = pair[0], to = pair[1], note = el("p", "kid-note", t("pairNote", { a: name(from), b: name(to) })), foot = el("div", "kid-foot"), sure = false;
          var b = btn(t("pairJoin", { name: name(to) })), apart = btn(t("pairApart"), "kid-btn quiet");
          note.setAttribute("aria-live", "polite");
          b.addEventListener("click", function () {
            if (!sure) { sure = true; note.textContent = t("pairSure"); return; }
            b.disabled = true;
            joinNow(from, to).then(function (ok) { if (!ok) b.disabled = false; });
          });
          apart.addEventListener("click", function () { Loopy.load("backup").then(function () { return /** @type {any} */ (Loopy.backup).apart(from, to); }).then(joinOffer); });
          foot.append(apart, b);
          wrap.append(note, foot);
        }
        if (r.undo) {
          var line = el("p", "kid-note", t("pairDone", { a: r.undo.a || t("kidN", { n: 1 }), b: r.undo.b || t("kidN", { n: 2 }) })), un = el("div", "kid-foot"), back = btn(t("pairUndo"), "kid-btn quiet");
          back.addEventListener("click", function () {
            back.disabled = true;
            Loopy.load("backup").then(function () { return /** @type {any} */ (Loopy.backup).undo(); }).then(function (ok) {
              if (ok) { try { sessionStorage.removeItem("loopy.pairAsk"); } catch (e) {} location.reload(); } else back.disabled = false;
            });
          });
          un.append(back);
          wrap.append(line, un);
        }
        kb.append(wrap);
      }, function () {});
    }

    function draw() {
      var row = el("div", "kid-foot");
      joinOffer();
      body.replaceChildren();
      if (!st) {
        msg.textContent = "";
        var go = btn(t("syOn")), join = btn(t("syJoin"), "kid-btn quiet");
        var stuck = function () { msg.textContent = t("syNoNet"); go.disabled = join.disabled = false; };
        row.append(join, go);
        body.append(el("p", "", t("syOff")), row);
        go.addEventListener("click", function () {
          go.disabled = join.disabled = true;
          msg.textContent = t("syBusy");
          loaded.then(Loopy.sync.create).then(function (ok) { if (ok) draw(); else stuck(); }, stuck);
        });
        join.addEventListener("click", function () {
          var line = el("div", "sync-join"), input = el("input"), ok = btn(t("syJoinGo"));
          input.autocomplete = "off"; input.spellcheck = false; input.setAttribute("autocapitalize", "characters");
          input.placeholder = "XXXX-XXXX-XXXX-XXXX";
          input.setAttribute("aria-label", t("syCodeLabel"));
          line.append(input, ok);
          row.replaceWith(line);
          input.focus();
          ok.addEventListener("click", function () { joinWith(input.value, ok); });
          input.addEventListener("keydown", function (e) { if (e.key === "Enter") joinWith(input.value, ok); });
        });
        return;
      }
      var code = el("p", "sync-code", st.c), now = btn(t("syNow")), stop = btn(t("syStop"), "kid-btn quiet"), forget = btn(t("syForget"), "kid-btn danger"), sure = false;
      var end = el("div", "kid-foot");
      // Share sends the family link to the other device (the share sheet, or the clipboard).
      row.append(stop, sharePill(msg), now);
      end.append(forget);
      // Signed in and this family's code is kept with the account: a new device needs only the sign-in, so the code and its QR
      // code sit in a fold (still there for a device that does not sign in).
      var acc = readAccount();
      if (acc && acc.kp && acc.k === st.i) {
        var more = el("details", "sync-more");
        more.append(el("summary", "", t("syCodeShow")), code);
        body.append(el("p", "", t("syKept")), more, row, end);
      } else body.append(el("p", "", t("syIs")), code, row, end);
      shown(status === "off" ? "idle" : status);
      qrSvg(st.c).then(function (svg) { if (svg && code.isConnected) code.after(svg, el("p", "", t("syScan"))); });
      // A read that brought stars reloads the page. One that brought nothing says so, so the tap is not silent.
      now.addEventListener("click", function () {
        loaded.then(Loopy.sync.now).then(function (r) {
          if (r && !(/** @type {any} */ (r)).changed && status === "idle" && st && st.t && msg.isConnected) msg.textContent += " " + t("syNothing");
        });
      });
      stop.addEventListener("click", function () { Loopy.sync.off(false).then(draw); });
      forget.addEventListener("click", function () {
        if (!sure) { sure = true; forget.classList.add("sure"); msg.textContent = t("syForgetSure"); return; }
        forget.disabled = true;
        Loopy.sync.off(true).then(function (done) {
          forget.disabled = false;
          if (done) draw(); else msg.textContent = t("syForgetLater");
        });
      });
    }

    // A promise of what join said; the home page reloads when the family's stars came here.
    function joinWith(text, button) {
      if (button) button.disabled = true;
      msg.textContent = t("syBusy");
      return loaded.then(function () { return Loopy.sync.join(text); }).then(function (r) {
        if (button) button.disabled = false;
        if (r === "bad") msg.textContent = t("syBad");
        else if (r === "none") msg.textContent = t("syNone");
        else if (r === "offline") msg.textContent = t("syNoNet");
        else if (r === "changed") location.reload();
        else draw();
        return r;
      });
    }

    // A link from the QR code (loopy/#family=7K2MQX9D4HPTW3RA): ask first, then join.
    function fromLink() {
      var m = /^#family=([0-9A-Za-z-]{16,19})$/.exec(location.hash);
      if (!m) return;
      history.replaceState(null, "", location.pathname + location.search);
      if (st || typeof HTMLDialogElement !== "function") return;
      ask(t("syAskTitle"), function () {
        return joinWith(m[1]).then(function (r) {
          if (r === "changed") return "stay";
          var panel = document.getElementById("settings-panel"), gear = document.getElementById("settings-toggle");
          if (panel && panel.hidden && gear) gear.click();
          box.scrollIntoView({ block: "nearest" });
          return "";
        });
      });
    }

    draw();
    redrawSync = draw;
    fromLink();
    window.addEventListener("hashchange", fromLink);
  }

  // ---- the small family code part (the welcome sheet and the row under My stars, see loopy-hello.js) ----
  // panel(box, "create") turns sync on with a new code and shows the code, its QR code and Share. panel(box,
  // "join") shows the Join box; a right code shows the same. A promise of "on" (new family), "ok" (joined),
  // "changed" (joined and the family's stars came here: the page reloads) or "off" (the server could not
  // be reached, or sync was on already: the box says why, the caller shows its buttons again).
  function panel(box, mode) {
    var t = Loopy.t, el = Loopy.el, msg = el("p", "sync-msg");
    msg.setAttribute("aria-live", "polite");
    box.replaceChildren(msg);
    function on(r) {
      var code = el("p", "sync-code", st.c), row = el("div", "kid-foot");
      msg.textContent = "";
      row.appendChild(sharePill(msg));
      box.replaceChildren(el("p", "sync-line", t("syIs")), code, row, msg);
      return qrSvg(st.c).then(function (svg) { if (svg && code.isConnected) code.after(svg, el("p", "sync-line", t("syScan"))); return r; });
    }
    if (st) return on("on");
    if (mode === "join") return new Promise(function (resolve) {
      var line = el("div", "sync-join"), input = el("input"), ok = el("button", "kid-btn", t("syJoinGo"));
      ok.type = "button";
      input.autocomplete = "off"; input.spellcheck = false; input.setAttribute("autocapitalize", "characters");
      input.placeholder = "XXXX-XXXX-XXXX-XXXX";
      input.setAttribute("aria-label", t("syCodeLabel"));
      line.append(input, ok);
      box.prepend(line);
      input.focus();
      function go() {
        ok.disabled = true;
        msg.textContent = t("syBusy");
        Loopy.sync.join(input.value).then(function (r) {
          ok.disabled = false;
          if (r === "bad") { msg.textContent = t("syBad"); input.focus(); }
          else if (r === "none") { msg.textContent = t("syNone"); input.focus(); }
          else if (r === "offline") msg.textContent = t("syNoNet");
          else if (r === "changed") { msg.textContent = t("syBusy"); location.reload(); resolve("changed"); }
          else on("ok").then(resolve);
        });
      }
      ok.addEventListener("click", go);
      input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } });
    });
    msg.textContent = t("syBusy");
    return Loopy.sync.create().then(function (made) {
      if (made) return on("on");
      msg.textContent = t("syNoNet");
      return "off";
    }, function () { msg.textContent = t("syNoNet"); return "off"; });
  }

  // ---- "Grown-ups": sign in with Google, or leave an email. A part of ⚙ Settings on the home page above Family sync ----
  // Both are optional and for grown-ups only. Nothing is sent until a grown-up taps Sign in or Save.
  // Sign in with Google (issue #376): the button takes the whole tab to the sync server (Loopy.syncHost), which
  // runs the Google sign-in and sends the browser back to loopy/#signin=done (a status word, never a secret).
  // Before it leaves, this device makes a secret v and keeps it in "loopy.signin" as { p: provider, v, t: time }
  // for 10 minutes; only a hash of v goes along. On the way back POST /auth/session {v} trades v for a session,
  // once: 200 { p, s, m, t, f }, 409 (still at Google), 404 (failed or expired). The session is kept in
  // "loopy.account" as { p, s: session, m: email, t: last sign-in, f: family id or "", k: kept family id or "", kp: 1 when
  // keeping is on, n: when this device signed in }. Both keys are for the
  // whole device, never per child, never in a stars code. They are not saved with Loopy.keep.soon: loopy-sync.js
  // wraps that, and it would start a family sync save.
  // The email way: the email, the language and the time go to the same server (POST /g), which keeps them apart
  // from the family copies. This browser keeps "loopy.touch" as
  // { m: email, k: remove key, t: time saved, f: the family id it was linked to, or "" }: Remove sends the key, and the server
  // deletes the row. Never in a stars code, never per child, never shown in a game.
  // With Family sync on, a tick box, "Also link my email to our Family sync" (issue #169), sends the
  // family id (st.i) and write key (st.w) along, so the owner can see which family copy goes with which email
  // and nobody can link an email to a family that is not theirs. The copy stays locked (the lock key never goes). The box shows only while sync is on; Turn off everywhere drops the link on the server too.
  // The server answers 200 whether or not it took the link (an email saved first on another device keeps that
  // device's key, and the answer must not tell who is on the list), so the saved line says "unless ...".
  var TOUCH = "loopy.touch", ACC = "loopy.account", SIG = "loopy.signin", PENDING = 600000;
  // The ways to sign in. [] hides the button (one line to change if a way fails on a device).
  var WAYS = ["google"];
  var KEYRE = /^[A-Za-z0-9_-]{43}$/, MAILRE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, PROV = /^[a-z]{2,20}$/;
  Loopy.addStrings({
    en: { acHead: "Grown-ups",
      acText: "Optional. Sign in so your email is checked, and hear about new games, only when there is a new game, not for every change. Only grown-ups, please. Your child never sees this, and loopy stays free without it.",
      acGoogle: "Sign in with Google",
      acHow: "You go to Google's own page and come back. loopy's pages never load anything from Google. What loopy keeps is in the privacy note.",
      acOr: "or leave your email without signing in", acIn: "Signed in with Google", acSince: "{mail} · since {date}",
      acKeeps: "loopy keeps your email, your language, when you signed in and Google's number for you. Nothing about your child, and, only if you tick “Keep our family code with my account”, your family code, sealed.",
      acOut: "Sign out", acDel: "Delete my account", acDelSure: "Tap again to delete your account and your email at loopy. Stars and the family code stay.",
      acDeleted: "Your account is deleted.", acDone: "Signed in. Thank you!", acElse: "If you signed in in another window, go back there.", acWait: "One moment…",
      acLate: "You were already signed out, so nothing was deleted. Sign in again, then tap Delete my account.",
      acFrom: "loopy could not tell this came from its own page. Turn off any add-on that hides where you came from, or leave your email without signing in.",
      acNo: "Sign-in was cancelled. Nothing was saved.", acTaken: "This email already has a loopy account with another Google account. Sign in with that one, or leave your email below.", acMail: "Google could not confirm this email. Try another Google account.",
      keKeep: "Keep our family code with my account",
      keWhy: "Then a new device joins with one tap after you sign in. But loopy's server can then open your family copy, with your children's names and stars. Untick to delete it from the server at once.",
      keAsk: "Join your family's sync?", keFam: "The family number starts with {id}.", keGone: "The kept family code is gone or does not fit any more. Tick the box on a device that has sync on.",
      keOther: "This device is in another family's sync, so the kept code is not used here.", keAgain: "Your account keeps a family code. Sign out and sign in again here to join.",
      acOff: "Signing in with Google is not ready yet. You can leave your email below.", acGone: "You were signed out. Sign in again any time.",
      stText: "Leave your email if you would like to hear about new games, only when there is a new game, not for every change. Only grown-ups, please. It is never shown to your child and never sold. It is kept on loopy's own server in the EU. The one other place it goes is the mail service that delivers the note (Resend), for nothing else. You can remove it here at any time.",
      stLabel: "Your email", stAgree: "I am a grown-up and I agree to the ", stNote: "privacy note", stAgreeEnd: ".", stSave: "Save", stRemove: "Remove",
      stSaved: "Saved: {mail}. Thank you!", stDone: "Saved. Thank you!", stGone: "Removed.", stBad: "That does not look like an email.",
      stTick: "Please tick the box first.", stWait: "Please wait a moment, then try again.", stElse: "Removed from this device. If you saved it on another device too, remove it there as well.",
      stLink: "Also link my email to our Family sync", stLinkWhy: "Then loopy's maker can see which family copy goes with your email, for example to help when sync goes wrong. The copy stays locked: the server still cannot read stars or names, unless you also keep the family code with your account.",
      stLinked: "Linked to your Family sync, unless this email was saved first on another device. Remove and save again to unlink." },
    de: { acHead: "Für Erwachsene",
      acText: "Freiwillig. Melde dich an, damit deine E-Mail geprüft ist, und höre von neuen Spielen, nur wenn es ein neues Spiel gibt, nicht bei jeder Änderung. Nur für Erwachsene. Dein Kind sieht das nie, und loopy bleibt auch ohne kostenlos.",
      acGoogle: "Mit Google anmelden",
      acHow: "Du gehst auf Googles eigene Seite und kommst zurück. Die Seiten von loopy laden nichts von Google. Was loopy speichert, steht in der Datenschutzerklärung.",
      acOr: "oder E-Mail ohne Anmeldung hinterlassen", acIn: "Mit Google angemeldet", acSince: "{mail} · seit {date}",
      acKeeps: "loopy speichert deine E-Mail, deine Sprache, wann du dich angemeldet hast und Googles Nummer für dich. Nichts über dein Kind, und nur wenn du „Unseren Familien-Code bei meinem Konto speichern“ ankreuzt, euren Familien-Code, verschlossen.",
      acOut: "Abmelden", acDel: "Mein Konto löschen", acDelSure: "Tippe noch einmal, um dein Konto und deine E-Mail bei loopy zu löschen. Sterne und Familien-Code bleiben.",
      acDeleted: "Dein Konto ist gelöscht.", acDone: "Angemeldet. Danke!", acElse: "Hast du dich in einem anderen Fenster angemeldet, geh dorthin zurück.", acWait: "Einen Moment …",
      acLate: "Du warst schon abgemeldet, darum wurde nichts gelöscht. Melde dich wieder an und tippe dann auf Mein Konto löschen.",
      acFrom: "loopy konnte nicht erkennen, dass das von der eigenen Seite kam. Schalte Zusätze aus, die verbergen, woher du kommst, oder hinterlasse deine E-Mail ohne Anmeldung.",
      acNo: "Anmeldung abgebrochen. Nichts wurde gespeichert.", acTaken: "Diese E-Mail hat schon ein loopy-Konto mit einem anderen Google-Konto. Melde dich mit diesem an oder hinterlasse unten deine E-Mail.", acMail: "Google konnte diese E-Mail nicht bestätigen. Versuche ein anderes Google-Konto.",
      keKeep: "Unseren Familien-Code bei meinem Konto speichern",
      keWhy: "Dann tritt ein neues Gerät nach der Anmeldung mit einem Tipp bei. Aber der Server von loopy kann dann eure Familien-Kopie öffnen, mit den Namen und Sternen eurer Kinder. Nimm das Häkchen weg, um den Code sofort vom Server zu löschen.",
      keAsk: "Dem Familien-Sync beitreten?", keFam: "Die Familien-Nummer beginnt mit {id}.", keGone: "Der gespeicherte Familien-Code ist weg oder passt nicht mehr. Setze das Häkchen auf einem Gerät mit Sync.",
      keOther: "Dieses Gerät ist im Sync einer anderen Familie, darum wird der gespeicherte Code hier nicht benutzt.", keAgain: "Dein Konto speichert einen Familien-Code. Melde dich hier ab und wieder an, um beizutreten.",
      acOff: "Die Anmeldung mit Google ist noch nicht bereit. Du kannst unten deine E-Mail hinterlassen.", acGone: "Du wurdest abgemeldet. Melde dich jederzeit wieder an.",
      stText: "Hinterlasse deine E-Mail, wenn du von neuen Spielen hören möchtest, nur wenn es ein neues Spiel gibt, nicht bei jeder Änderung. Nur für Erwachsene. Sie wird deinem Kind nie gezeigt und nie verkauft. Sie liegt auf loopys eigenem Server in der EU. Der einzige andere Ort, an den sie geht, ist der Mail-Dienst, der die Nachricht zustellt (Resend), und das für nichts anderes. Du kannst sie hier jederzeit löschen.",
      stLabel: "Deine E-Mail", stAgree: "Ich bin erwachsen und stimme der ", stNote: "Datenschutzerklärung", stAgreeEnd: " zu.", stSave: "Speichern", stRemove: "Löschen",
      stSaved: "Gespeichert: {mail}. Danke!", stDone: "Gespeichert. Danke!", stGone: "Gelöscht.", stBad: "Das sieht nicht wie eine E-Mail aus.",
      stTick: "Bitte zuerst das Kästchen ankreuzen.", stWait: "Bitte warte kurz und versuche es noch einmal.", stElse: "Auf diesem Gerät gelöscht. Hast du sie auch auf einem anderen Gerät gespeichert, lösche sie dort ebenfalls.",
      stLink: "Meine E-Mail auch mit unserem Familien-Sync verknüpfen", stLinkWhy: "Dann sieht der Macher von loopy, welche Familien-Kopie zu deiner E-Mail gehört, zum Beispiel um zu helfen, wenn der Sync hakt. Die Kopie bleibt verschlossen: Der Server kann Sterne und Namen weiter nicht lesen, außer ihr speichert den Familien-Code auch bei eurem Konto.",
      stLinked: "Mit eurem Familien-Sync verknüpft, außer die E-Mail wurde zuerst auf einem anderen Gerät gespeichert. Zum Trennen löschen und neu speichern." }
  });
  // The sign-in card on loopykids.de (issue #415), see gate() below.
  Loopy.addStrings({
    en: { gaHead: "Ask a grown-up to sign in?", gaText: "Signing in is optional. loopy stays free and your stars stay on this device. We email you only when there is a new game.",
      gaLater: "Not now, keep playing", gaAgain: "We ask again after {n} more questions.",
      gaHardHead: "Time for a grown-up", gaHardText: "That was {n} questions, and your stars are saved. To keep playing, a grown-up signs in. loopy stays free. We email you only when there is a new game." },
    de: { gaHead: "Erwachsenen zum Anmelden fragen?", gaText: "Anmelden ist freiwillig. loopy bleibt kostenlos und die Sterne bleiben auf diesem Gerät. Wir schreiben dir nur, wenn es ein neues Spiel gibt.",
      gaLater: "Jetzt nicht, weiterspielen", gaAgain: "Wir fragen nach {n} weiteren Fragen noch einmal.",
      gaHardHead: "Zeit für einen Erwachsenen", gaHardText: "Das waren {n} Fragen, und deine Sterne sind gespeichert. Zum Weiterspielen meldet sich ein Erwachsener an. loopy bleibt kostenlos. Wir schreiben dir nur, wenn es ein neues Spiel gibt." }
  });
  function readTouch() {
    var s;
    try { s = JSON.parse(localStorage.getItem(TOUCH)); } catch (e) { return null; }
    if (!s || typeof s !== "object" || typeof s.m !== "string" || s.m.length > 254 || !MAILRE.test(s.m) || !KEYRE.test(s.k)) return null;
    return { m: s.m, k: s.k, t: typeof s.t === "number" && isFinite(s.t) ? s.t : 0, f: /^[0-9a-f]{32}$/.test(s.f) ? s.f : "" };
  }
  // The account of a signed-in grown-up, or null when s is not one (everything read from storage or the server is checked).
  function acctOf(s) {
    if (!s || typeof s !== "object" || typeof s.p !== "string" || typeof s.s !== "string" || !PROV.test(s.p) || !KEYRE.test(s.s) || typeof s.m !== "string" || s.m.length > 254 || !MAILRE.test(s.m)) return null;
    // k: the family id whose code the server keeps for this account ("" when none), kp: 1 when keeping is on, n: when this device signed in.
    return { p: s.p, s: s.s, m: s.m, t: typeof s.t === "number" && isFinite(s.t) ? s.t : 0, f: /^[0-9a-f]{32}$/.test(s.f) ? s.f : "",
      k: /^[0-9a-f]{32}$/.test(s.k) ? s.k : "", kp: s.kp === 1 ? 1 : 0, n: typeof s.n === "number" && isFinite(s.n) ? s.n : 0 };
  }
  function readAccount() {
    try { return acctOf(JSON.parse(localStorage.getItem(ACC))); } catch (e) { return null; }
  }
  function writeAccount(a) { try { if (a) localStorage.setItem(ACC, JSON.stringify(a)); else localStorage.removeItem(ACC); } catch (e) {} who(); }
  // A sign-in on its way, for 10 minutes; an older or odd one is dropped.
  function readSignin() {
    var s;
    try { s = JSON.parse(localStorage.getItem(SIG)); } catch (e) { return null; }
    var good = !!s && typeof s === "object" && typeof s.p === "string" && typeof s.v === "string" && typeof s.t === "number" && isFinite(s.t);
    var age = good ? Date.now() - s.t : 0;
    if (!good || !PROV.test(s.p) || !KEYRE.test(s.v) || age < -60000 || age > PENDING) {
      if (localStorage.getItem(SIG) !== null) writeSignin(null);
      return null;
    }
    var g = Loopy.last.clean(s.g);   // the game to go back to: a folder of this site, or nothing
    return g ? { p: s.p, v: s.v, t: s.t, g: g } : { p: s.p, v: s.v, t: s.t };
  }
  function writeSignin(s) { try { if (s) localStorage.setItem(SIG, JSON.stringify(s)); else localStorage.removeItem(SIG); } catch (e) {} }
  // A save whose answer was lost may have reached the server with its key, and a later 429 or error does not
  // say otherwise. So each email keeps its key, for as long as the page is open, until a save of it succeeds
  // (the server keeps the first key it saw), and Remove works afterwards.
  /** @type {Record<string, string>} */
  var tried = {};
  // Redraws the open Grown-ups part from storage, set while it is on screen (Turn off everywhere uses it).
  /** @type {((clear?: boolean) => void) | null} */
  var refreshTouch = null;
  // note: a message key waiting for the box (a sign-in result); the box says it once and opens Settings.
  var note = "", finishing = false;
  function writeTouch(s) { try { if (s) localStorage.setItem(TOUCH, JSON.stringify(s)); else localStorage.removeItem(TOUCH); } catch (e) {} }
  function newKey() {
    var r = crypto.getRandomValues(new Uint8Array(32));
    return b64(r).slice(0, 43).replace(/\+/g, "-").replace(/\//g, "_");
  }
  // Open ⚙ Settings and the grown-ups fold, so the result of a sign-in is in view.
  function openUp() {
    var panel = document.getElementById("settings-panel"), gear = document.getElementById("settings-toggle"), fold = /** @type {HTMLDetailsElement | null} */ (document.getElementById("grown-fold"));
    if (panel && panel.hidden && gear) gear.click();
    if (fold) fold.open = true;
  }
  function announce(key) {
    note = key;
    if (refreshTouch) { refreshTouch(); openUp(); }
  }
  // The sign-in button: keep v, then go to loopy's server, which sends the browser on to the provider.
  // The server refuses a start whose Referer is not loopy's own origin (it stops a link made by someone else), and
  // this page sends it: index.html says referrer strict-origin-when-cross-origin, so a move to the sync server
  // (another origin) carries the origin only. Keep that meta tag. A browser or add-on that strips the Referer
  // lands back here with #signin=from (its own line); the typed email still works.
  // g: optional, the folder of the game the gate card was on ("math/plus-minus/"); kept with v, and a good sign-in takes the tab back there.
  // why: "report" when it comes from Report a problem: the server then keeps a new account off the news list.
  function startSignin(p, g, why) {
    var v = newKey(), back = Loopy.last.clean(g);
    writeSignin(back ? { p: p, v: v, t: Date.now(), g: back } : { p: p, v: v, t: Date.now() });
    if (!readSignin()) return Promise.reject(new Error("no storage"));
    return crypto.subtle.digest("SHA-256", enc(v)).then(function (d) {
      var c = b64(new Uint8Array(d)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      location.assign("https://" + Loopy.syncHost + "/auth/" + p + "/start?c=" + c + "&r=" + encodeURIComponent(Loopy.root) + "&l=" + (Loopy.lang === "de" ? "de" : "en") + (why === "report" ? "&w=report" : ""));
    });
  }
  // The session token stored on this device ("" when signed out): what a request was sent with, to tell a late answer from a current one.
  function sessionOf() { var a = readAccount(); return a ? a.s : ""; }
  // Trade v for a session. explicit: the page was opened by the return link, so say what happened.
  function finish(explicit) {
    var p = readSignin();
    if (!p || finishing) return;
    finishing = true;
    var was = sessionOf();   // the session this device had when the trade began
    send("/auth/session", { v: p.v }).then(function (r) {
      finishing = false;
      var now = readSignin();
      if (now && now.v !== p.v) { if (refreshTouch) refreshTouch(); return; }   // a different sign-in is waiting here: this answer is not for it
      if (!now && r.n !== 200) { if (refreshTouch) refreshTouch(); return; }   // another tab of this device finished or dropped it
      if (r.n === 200) {
        if (now) writeSignin(null);   // v is spent on the server either way (when another tab got a 404 first, this good answer is still kept)
        // Another tab signed in or out meanwhile: this answer is not about the sign-in on screen, so it changes nothing.
        if (sessionOf() !== was) { if (refreshTouch) refreshTouch(); return; }
        var a = r.j ? acctOf({ p: r.j.p, s: r.j.s, m: r.j.m, t: r.j.t, f: r.j.f || "", k: r.j.k || "", kp: r.j.kp, n: Date.now() }) : null;
        if (a) {
          writeAccount(a);
          closeGate();
          // The gate card on a game sent the grown-up here: go back to that game (a kept family code asks its question here first).
          // Known limit: when that kept-family-code question is shown, the tab stays on the home page and the child taps the game again.
          // A report on its way back (loopy.report) always goes back to its game: the question can wait, the report is lost if it does not.
          var report = false;
          try { report = !!sessionStorage.getItem("loopy.report"); } catch (e) {}
          if (p.g && Loopy.syncPage === "home" && (st || !a.k || !a.kp || report)) { location.replace(Loopy.root + p.g + "#signin=back"); return; }
          announce("acDone"); keptAsk(a);
          // A device that already syncs reads the family copy now, so stars made elsewhere show up after signing in
          // instead of waiting for the next check. The page opened Settings itself, so that is not use: a reload may come.
          // A real tap since the page loaded (someone using Settings) still counts as use. A hidden page waits until it is shown.
          if (st && Loopy.syncPage === "home" && document.visibilityState !== "hidden") { if (tapped === openedAt) tapped = 0; home(); }
        } else announce("syError");
      } else if (r.n === 404) { writeSignin(null); try { sessionStorage.removeItem("loopy.report"); } catch (e) {} if (explicit) announce("syError"); }   // the sign-in is over: a report kept for it goes too
      else if (explicit) announce(r.n === 0 ? "syNoNet" : "stWait");   // 409: still at Google; the sign-in stays for the next time
    });
  }
  // The link back from the server: loopy/#signin=done|no|mail|taken|off|wait|from|err. A link with nothing waiting here
  // signs nobody in: only the device that holds v can trade it.
  function returned() {
    var m = /^#signin=(done|back|no|mail|taken|off|wait|from|err)$/.exec(location.hash);
    if (m) { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} }
    if (!m) { if (readSignin()) finish(false); return; }
    var word = m[1];
    // Back on the game the gate card was on: thank the grown-up, but only if this device really is signed in (a made-up link does nothing).
    // A report box that was on its way to Google (loopy.report in sessionStorage) opens again at its second step instead, with no thank-you.
    if (word === "back") {
      var cheer = function () { if (readAccount() && Loopy.rewards) Loopy.rewards.celebrate(Loopy.t("acDone"), "", false, undefined, true); };
      var draft = null;
      try { draft = sessionStorage.getItem("loopy.report"); } catch (e) {}
      if (draft) Loopy.load("report").then(function () { if (!Loopy.report.resume()) cheer(); }, cheer); else cheer();
      return;
    }
    if (word === "done") { if (readSignin()) finish(true); else announce("acElse"); return; }
    // A word that is not "done" says what to show and leaves a live sign-in alone: it ends by itself (the server
    // answers 404 once its row is gone, or after 10 minutes), so a stale or made-up link cannot cancel a real one.
    try { sessionStorage.removeItem("loopy.report"); } catch (e) {}   // the way to Google ended in an error: a report kept for it goes too
    announce({ no: "acNo", mail: "acMail", taken: "acTaken", off: "acOff", wait: "stWait", from: "acFrom", err: "syError" }[word]);
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState !== "hidden" && readSignin()) finish(false); });
  // Back to the page from the browser's cache (the back button after Google): redraw the box so no button stays greyed out.
  window.addEventListener("pageshow", function (e) { if (e.persisted && refreshTouch) refreshTouch(true); if (readSignin()) finish(false); });
  function dateText(t) {
    return t ? new Date(t).toLocaleDateString(Loopy.lang === "de" ? "de-DE" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
  }
  // Google's "G" mark (a brand picture: its four colours are the same in every theme, so they are fill attributes here), for the Settings button and the gate card.
  function gMark() {
    var ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 48 48"); svg.setAttribute("width", "1.5em"); svg.setAttribute("height", "1.5em"); svg.setAttribute("aria-hidden", "true");   // 1.5em: a bit taller than the button words
    [["#ffc107", "M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"],
      ["#ff3d00", "M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"],
      ["#4caf50", "M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"],
      ["#1976d2", "M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571.001-.001.002-.001.003-.002l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"]].forEach(function (a) {
      var p = document.createElementNS(ns, "path");
      p.setAttribute("fill", a[0]); p.setAttribute("d", a[1]);
      svg.appendChild(p);
    });
    return svg;
  }
  function touchPart(box) {
    var t = Loopy.t, saved = readTouch(), body = document.createElement("div"), msg = document.createElement("p");
    body.className = "touch-form";
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
    function btn(text, cls) { var b = el("button", cls || "kid-btn", text); b.type = "button"; return b; }
    msg.setAttribute("aria-live", "polite");
    box.replaceChildren(el("p", "set-head", t("acHead")), body, msg);
    box.hidden = false;
    refreshTouch = function (clear) {
      saved = readTouch(); draw();
      if (redrawSync) redrawSync();   // the Family sync part shows the code or a fold, by the account
      if (note) { msg.textContent = t(note); note = ""; }
      else if (clear) msg.textContent = "";   // back from the cache: an old "One moment…" must not stay
    };
    // Sign-in forgotten here (the server does not know this session any more).
    function forgotten(word) { writeAccount(null); note = word || "acGone"; refreshTouch(); }
    // The "Saved: ... Remove" line of a typed email.
    function savedLine() {
      var remove = btn(t("stRemove"), "kid-btn quiet"), row = el("div", "kid-foot");
      remove.addEventListener("click", function () {
        remove.disabled = true;
        send("/g?del=1", { m: saved.m, k: saved.k }).then(function (r) {
          remove.disabled = false;
          if (r.n === 0) { msg.textContent = t("syNoNet"); return; }
          // 429 (too many requests from this address) or a server error: nothing was deleted, so the email
          // and its remove key stay here for the next try.
          if (r.n !== 200 && r.n !== 404) { msg.textContent = t("stWait"); return; }
          // 404: no row with this email and this device's key. Either it is gone already, or the same
          // email was saved first on another device, which is the one that can delete it.
          var elsewhere = r.n !== 200;
          saved = null; writeTouch(null); draw();
          msg.textContent = elsewhere ? t("stElse") : t("stGone");
        });
      });
      row.appendChild(remove);
      body.append(el("p", "touch-saved", t("stSaved", { mail: saved.m })));
      if (saved.f) body.append(el("p", "", t("stLinked")));
      body.append(row);
    }
    // "Also link my email to our Family sync": only while sync is on, so the box never offers what it can't do.
    function linkBox(checked, mineToo, hide) {
      var linkLab = el("label", "touch-link"), linkTick = el("input"), linkWords = el("span"), linkWhy = el("span", "touch-sub", t("stLinkWhy"));
      linkTick.type = "checkbox"; linkTick.checked = checked; linkTick.setAttribute("aria-label", t("stLink")); linkWhy.id = "touch-link-why"; linkTick.setAttribute("aria-describedby", linkWhy.id);
      linkWords.append(t("stLink"), linkWhy);
      linkLab.append(linkTick, linkWords);
      linkLab.hidden = hide || !st;
      // Sync turned on or off below while the form is open: show or hide the link box, keep what was typed.
      // The observer lets go of itself once the form is redrawn (the box is no longer in the page's form).
      function watch() {
        if (linkLab.parentNode !== body) { var i = tell.indexOf(watch); if (i >= 0) tell.splice(i, 1); return; }
        linkLab.hidden = hide || !st;
        if (mineToo && !linkTick.disabled) { var a = readAccount(); linkTick.checked = !!(st && a && a.f === st.i); }   // the family changed: the tick follows the account's link
      }
      tell.push(watch);
      return { lab: linkLab, tick: linkTick };
    }
    // "Keep our family code with my account" (issue #378): only while sync is on here and keeping is on at the server.
    // A device in another family than the kept one shows a line instead and never switches.
    function keepBox() {
      var lab = el("label", "touch-link touch-keep"), tick = el("input"), words = el("span"), why = el("span", "touch-sub", t("keWhy")), note = el("p", ""), move = btn(t("keMove"), "kid-btn");
      tick.type = "checkbox"; tick.setAttribute("aria-label", t("keKeep")); why.id = "touch-keep-why"; tick.setAttribute("aria-describedby", why.id);
      words.append(t("keKeep"), why);
      lab.append(tick, words);
      function show() {
        var a = readAccount(), line = "";
        lab.hidden = true;
        if (a && a.kp) {
          // Sync on: the tick is always there (unticked when the kept code is another family's: ticking replaces it).
          // Sync off: it shows only while a code is kept, ticked, so unticking can delete it from any signed-in device.
          if (st) { lab.hidden = false; tick.checked = a.k === st.i; if (a.k && a.k !== st.i) line = "keOther"; }
          else if (a.k) { lab.hidden = false; tick.checked = true; if (a.n && Date.now() - a.n > PENDING) line = "keAgain"; }
        }
        note.textContent = line ? t(line) : "";
        note.hidden = !line;
        // Signed in only a moment ago (the server gives the code only for 10 minutes): one tap to the account's family.
        move.hidden = !(line === "keOther" && a && a.n && Date.now() - a.n <= PENDING);
        if (line === "keOther" && move.hidden) note.textContent += " " + t("keAgain");
      }
      move.addEventListener("click", function () {
        var a = readAccount();
        if (!a || !st || !a.k || a.k === st.i) return;
        var from = st.i;
        ask(t("keMoveTitle"), function () { return joinKept(a, from); }, t("keFam", { id: a.k.slice(0, 4) }), { text: t("keMoveText", { tag: famTag() }) });
      });
      function watch() {
        if (lab.parentNode !== body) { var i = tell.indexOf(watch); if (i >= 0) tell.splice(i, 1); return; }
        if (!tick.disabled) show();
      }
      tell.push(watch);
      show();
      tick.addEventListener("change", function () {
        var want = tick.checked, a = readAccount(), fam = st;
        if (!a || !a.kp || (want && !fam)) { tick.checked = !want; return; }   // unticking needs no sync here: it only deletes
        tick.disabled = true; msg.textContent = t("acWait");
        send("/auth/keep", want ? { s: a.s, f: fam.i, w: fam.w, c: fam.c } : { s: a.s, c: "" }).then(function (r) {
          tick.disabled = false;
          if (sessionOf() !== a.s) { refreshTouch(true); return; }
          if (r.n === 200) {
            msg.textContent = "";
            var cur = readAccount();
            if (cur) { cur.k = want && r.j && /^[0-9a-f]{32}$/.test(r.j.k) ? r.j.k : ""; writeAccount(cur); }
            show();
            if (redrawSync) redrawSync();   // the code folds away (or comes back) in Family sync
            return;
          }
          tick.checked = !want;
          if (r.n === 401) forgotten();
          else msg.textContent = r.n === 0 ? t("syNoNet") : r.n === 429 ? t("stWait") : t("syError");
        });
      });
      return { lab: lab, note: note, move: move };
    }
    function accountPart(acc) {
      var who = el("div", "acct-row"), av = el("span", "acct-av", acc.m.charAt(0).toUpperCase()), txt = el("div", "acct-who");
      av.setAttribute("aria-hidden", "true");
      txt.append(el("p", "acct-in", t("acIn")), el("p", "acct-sub", t("acSince", { mail: acc.m, date: dateText(acc.t) })));
      who.append(av, txt);
      // Keeping the family code with the account (when the server offers it) says more than the link, so a new link tick is not
      // offered next to it. One already set stays here, to be untied.
      var lk = linkBox(!!st && acc.f === st.i, true, !!acc.kp && !acc.f), out = btn(t("acOut"), "kid-btn quiet"), del = btn(t("acDel"), "kid-btn danger"), row = el("div", "kid-rows acct-foot"), sure = false;
      row.append(out, del);   // one row that wraps, as in the child dialog
      var kb = keepBox();
      body.append(who, lk.lab, kb.lab, kb.note, kb.move, el("p", "", t("acKeeps")), row);
      lk.tick.addEventListener("change", function () {
        var want = lk.tick.checked, a = readAccount();
        if (!a || !st) { lk.tick.checked = !want; return; }
        lk.tick.disabled = true; msg.textContent = t("acWait");
        send("/auth/me", want ? { s: a.s, f: st.i, w: st.w } : { s: a.s, f: "" }).then(function (r) {
          lk.tick.disabled = false;
          if (sessionOf() !== a.s) { refreshTouch(true); return; }   // signed out or in as someone else meanwhile: this answer is not for that account
          if (r.n === 200) {
            msg.textContent = "";
            var cur = readAccount();
            if (cur) { cur.f = r.j && /^[0-9a-f]{32}$/.test(r.j.f) ? r.j.f : ""; writeAccount(cur); lk.tick.checked = !!(st && cur.f && cur.f === st.i); }
            return;
          }
          lk.tick.checked = !want;
          if (r.n === 401) forgotten();
          else msg.textContent = r.n === 0 ? t("syNoNet") : r.n === 429 ? t("stWait") : t("syError");
        });
      });
      // Sign out always clears this device; the server's session ends by itself after 90 days (or now, when it can).
      out.addEventListener("click", function () {
        writeAccount(null);
        send("/auth/out", { s: acc.s });
        draw(); if (redrawSync) redrawSync(); msg.textContent = t("acGone");
      });
      del.addEventListener("click", function () {
        if (!sure) { sure = true; del.classList.add("sure"); msg.textContent = t("acDelSure"); return; }
        del.disabled = true; msg.textContent = t("acWait");
        send("/auth/delete", { s: acc.s }).then(function (r) {
          del.disabled = false;
          var now = sessionOf();
          if (now && now !== acc.s) { refreshTouch(true); return; }   // another account is signed in now: leave it alone
          if (r.n === 0) { msg.textContent = t("syNoNet"); return; }
          // 401: the server does not know this sign-in (any more), so nothing was deleted here: it is a sign-out, and it says so.
          if (r.n === 401) { forgotten("acLate"); return; }
          if (r.n !== 200) { msg.textContent = r.n === 429 ? t("stWait") : t("syError"); return; }
          // The server deleted the Stay in touch row with this email too, so the device forgets it.
          writeAccount(null);
          var tc = readTouch();
          if (tc && tc.m === acc.m) writeTouch(null);
          saved = readTouch(); draw();
          msg.textContent = t("acDeleted");
        });
      });
      if (saved) savedLine();
    }
    function draw() {
      var acc = readAccount(), ways = WAYS.indexOf("google") >= 0;
      body.replaceChildren();
      if (acc) { accountPart(acc); return; }
      var lab = el("label", "touch-agree"), tick = el("input"), link = el("a", "", t("stNote")), words = el("span");
      tick.type = "checkbox"; link.href = "privacy/"; link.target = "_blank"; link.rel = "noopener";
      words.append(t("stAgree"), link, t("stAgreeEnd"));
      lab.append(tick, words);
      body.append(el("p", "", t(ways ? "acText" : "stText")), lab);
      if (ways) {
        var go = btn("", "kid-btn quiet gbtn");
        go.append(gMark(), t("acGoogle"));
        go.addEventListener("click", function () {
          if (!tick.checked) { msg.textContent = t("stTick"); tick.focus(); return; }
          if (navigator.onLine === false) { msg.textContent = t("syNoNet"); return; }
          go.disabled = true; msg.textContent = t("acWait");
          startSignin("google").then(null, function () { go.disabled = false; msg.textContent = t("syError"); });
        });
        body.append(go, el("p", "", t("acHow")));
      }
      if (saved) { savedLine(); return; }
      if (ways) body.append(el("p", "touch-or", t("acOr")));
      var line = el("div", "sync-join"), input = el("input"), save = btn(t("stSave")), lk = linkBox(false);
      input.type = "email"; input.className = "touch-mail"; input.autocomplete = "email"; input.spellcheck = false;
      input.setAttribute("autocapitalize", "off"); input.placeholder = "name@example.com"; input.setAttribute("aria-label", t("stLabel"));
      var saveRow = el("div", "kid-foot");   // Save on its own row: the email box keeps the full width at 360px
      line.append(input); saveRow.append(save);
      body.append(line, lk.lab, saveRow);
      function save1() {
        var m = input.value.trim().toLowerCase();
        if (m.length > 254 || !MAILRE.test(m)) { msg.textContent = t("stBad"); input.focus(); return; }
        if (!tick.checked) { msg.textContent = t("stTick"); tick.focus(); return; }
        var k = tried[m] || newKey(), f = st && !lk.lab.hidden && lk.tick.checked ? st.i : "";
        /** @type {{m: string, l: string, k: string, f?: string, w?: string}} */
        var out = { m: m, l: Loopy.lang === "de" ? "de" : "en", k: k };
        if (f) { out.f = f; out.w = st.w; }   // the family's write key proves this device is in that family
        save.disabled = true; msg.textContent = t("acWait");
        send("/g", out).then(function (r) {
          save.disabled = false;
          if (r.n === 200) delete tried[m]; else tried[m] = k;
          if (r.n === 200) { saved = { m: m, k: k, t: Date.now(), f: f }; writeTouch(saved); draw(); msg.textContent = t("stDone"); }
          else if (r.n === 0) msg.textContent = t("syNoNet");
          else if (r.n === 429) msg.textContent = t("stWait");
          else if (r.n === 400) msg.textContent = t("stBad");
          else msg.textContent = t("syError");
        });
      }
      save.addEventListener("click", save1);
      input.addEventListener("keydown", function (e) { if (e.key === "Enter") save1(); });
    }
    draw();
    // Signed in: ask the server once per page whether the session still counts (401: forget it) and for the latest email and link.
    var mine = readAccount();
    if (mine) send("/auth/me", { s: mine.s }).then(function (r) {
      var cur = readAccount();
      if (!cur || cur.s !== mine.s) return;
      if (r.n === 401) { forgotten(); return; }
      if (r.n !== 200 || !r.j) return;
      if (cur.f !== mine.f || cur.k !== mine.k) return;   // the link or the kept code was changed after this was sent: the answer is older than that
      var a = acctOf({ p: cur.p, s: cur.s, m: r.j.m, t: r.j.t, f: r.j.f || "", k: r.j.k || "", kp: r.j.kp, n: cur.n });
      if (a && JSON.stringify(a) !== JSON.stringify(cur)) { writeAccount(a); refreshTouch(); }
    });
    if (note) { msg.textContent = t(note); note = ""; openUp(); }
  }

  // ---- The sign-in card on loopykids.de (issue #415) ----
  // loopy.js counts the answers in "loopy.gate" = { n: answers, next: ask at this many } (for the device, never per child, never
  // synced) and calls gate("soft" or "hard") when n reaches next. A grown-up is asked to sign in with Google. Soft: "Not now, keep playing" always
  // works, and the next ask is EVERY (5) answers later. Hard (one word in loopy.js): no way past the card.
  // gate() does nothing more than move next 40 answers on when this device is signed in (so loopy.js looks again only then), and
  // nothing when the card is up now. Soft, when the page is busy (a box, a cheer, a hint or
  // Settings is open) it waits: loopy.js calls it again after the next answer. Hard, it closes Settings and the hint, and tries
  // again in 1.5 s for a box or a cheer, so the card cannot be dodged. The card needs the internet only for the Google button.
  var GATE = "loopy.gate", SESSION_MS = 90 * 86400000, EVERY = 5, gateStop = null, gated = false;
  // The folder of the game on screen ("math/plus-minus/"), or "" (not a game page). startSignin checks it again.
  function here() {
    try { var u = new URL(".", location.href).href; return u.indexOf(Loopy.root) === 0 ? Loopy.last.clean(decodeURIComponent(u.slice(Loopy.root.length))) : ""; } catch (e) { return ""; }
  }
  // A finished sign-in (here, or in another window: loopy.account changes) closes the card for good.
  function closeGate() { if (gateStop) gateStop(); }
  window.addEventListener("storage", function (e) { if (e.key === ACC && readAccount()) closeGate(); });
  // The tick, the Google button and the line under them: one part for the sign-in card, the welcome sheet (loopy-hello.js) and
  // the report box. back: the folder of the game to return to after Google, or "" (the home page). own: a tick that is
  // already on the page (the report box has one tick for Send and for Google): the part then makes no tick of its own.
  function signinPart(back, own, why) {
    var t = Loopy.t, el = Loopy.el, part = el("div", "report-part"), msg = el("div", "kid-note");
    var lab = el("label", "touch-agree"), tick = own || el("input"), link = el("a", "", t("stNote")), words = el("span"), go = el("button", "kid-btn quiet gbtn");
    if (!own) {
      tick.type = "checkbox"; link.href = Loopy.root + "privacy/"; link.target = "_blank"; link.rel = "noopener";
      words.append(t("stAgree"), link, t("stAgreeEnd"));
      lab.append(tick, words);
    }
    go.type = "button"; go.append(gMark(), t("acGoogle"));
    msg.setAttribute("aria-live", "polite"); msg.hidden = true;   // hidden while empty: it takes no gap
    function say(key) { msg.textContent = t(key); msg.hidden = false; }
    // Back from Google by the back button (the page came from the cache): the button works again.
    window.addEventListener("pageshow", function (e) { if (e.persisted) { go.disabled = false; msg.hidden = true; msg.textContent = ""; } });
    go.addEventListener("click", function () {
      if (navigator.onLine === false) { say("syNoNet"); return; }
      if (!tick.checked) { say("stTick"); tick.focus(); return; }
      go.disabled = true; say("acWait");
      startSignin("google", back, why).then(null, function () { go.disabled = false; say("syError"); });
    });
    if (!own) part.append(lab);
    part.append(go, msg);
    return part;
  }
  function save(n, next) { try { localStorage.setItem(GATE, JSON.stringify({ n: n, next: next })); } catch (e) {} }
  function gate(mode) {
    var hard = mode === "hard";
    if (gated || typeof HTMLDialogElement !== "function") return;
    // Read the key again: another window may have asked meanwhile and moved next.
    var g = null;
    try { g = JSON.parse(localStorage.getItem(GATE)); } catch (e) {}
    var n = Loopy.whole(g && g.n, 1e9), next = Loopy.whole(g && g.next, 1e9) || 5;
    if (n < next) return;   // another window asked already
    var acc = readAccount();
    // Signed in: look again in 40 answers (and so at the end of the 90 days), not at every answer.
    if (acc && Date.now() - (acc.n || acc.t) < SESSION_MS) { save(n, n + 40); return; }
    var sp = document.getElementById("settings-panel");
    if (hard) {
      if (sp && !sp.hidden) { sp.hidden = true; var gear = document.getElementById("settings-toggle"); if (gear) gear.setAttribute("aria-expanded", "false"); }
      if (Loopy.hint && Loopy.hint.hide) Loopy.hint.hide();
      if (document.querySelector("dialog[open], .loopy-cheer, .loopy-hint") || document.visibilityState === "hidden") { setTimeout(function () { gate(mode); }, 1500); return; }
    } else {
      if (document.querySelector("dialog[open], .loopy-cheer, .loopy-hint") || (sp && !sp.hidden) || document.visibilityState === "hidden") return;
      next = n + EVERY;
      save(n, next);
    }
    gated = true;
    var t = Loopy.t, el = Loopy.el, back = document.activeElement, stay = hard;
    var dlg = el("dialog", "kid-dialog gate"), form = el("form"), h = el("h2", "", t(hard ? "gaHardHead" : "gaHead")), pic = el("span", "kid-pic", "🌟");
    h.id = "gate-head";
    dlg.setAttribute("aria-labelledby", "gate-head");
    pic.setAttribute("aria-hidden", "true");
    h.prepend(pic, " ");   // the picture sits in the heading (aria-hidden), so a short landscape card needs no rule for it
    // Two parts, side by side on a short landscape screen: the tick and the Google button, then Not now and its note.
    form.append(h, el("div", "", t(hard ? "gaHardText" : "gaText", { n: n })), signinPart(here()));
    if (!hard) {
      var later = el("button", "kid-btn quiet", t("gaLater")), foot = el("div", "kid-foot"), right = el("div", "report-part");
      later.type = "button";
      later.addEventListener("click", function () { dlg.close(); });
      foot.append(later);
      right.append(foot, el("div", "kid-note", t("gaAgain", { n: next - n })));
      form.append(right);
    }
    dlg.appendChild(form);
    // Hard: Esc is refused, and a card that still got closed (a second Esc in Chrome) opens again.
    dlg.addEventListener("cancel", function (e) { if (stay) e.preventDefault(); });
    dlg.addEventListener("close", function () {
      if (stay) { if (dlg.isConnected && !dlg.open) dlg.showModal(); return; }
      gateStop = null; dlg.remove(); gated = false;   // soft: the next card comes after EVERY more answers, on this page too
      if (back && back !== document.body && document.contains(back) && !(/** @type {HTMLButtonElement} */ (back)).disabled) /** @type {HTMLElement} */ (back).focus({ preventScroll: true });
    });
    gateStop = function () { stay = false; if (dlg.open) dlg.close(); };
    document.body.appendChild(dlg);
    dlg.showModal();
  }

  Loopy.sync = {
    // { on, code, time, status }: status is "off", "idle", "busy", "offline", "gone" (the copy was deleted
    // on another device) or "error".
    state: function () { return { on: !!st, code: st ? st.c : "", time: st ? st.t : 0, status: status }; },
    listen: function (f) { tell.push(f); },
    clean: clean,
    // Turn on with a new family code. A promise of true, or false when the server can't be reached.
    create: function () {
      return derive(newCode()).then(function (/** @type {any} */ s) {
        s.e = ""; s.h = ""; s.t = 0; s.x = 1;
        st = s;
        return round(false).then(function () {
          if (st && st.e) { touch(); return true; }
          st = null; write(); say("off");
          return false;
        });
      });
    },
    // Join with a family code from another device. A promise of "ok", "changed" (it brought stars here),
    // "none" (no family with this code), "bad" (not a code) or "offline".
    join: function (code) {
      var c = clean(code);
      if (!c) return Promise.resolve("bad");
      return derive(c).then(function (/** @type {any} */ s) {
        s.e = ""; s.h = ""; s.t = 0; s.x = 0;
        return get(s).then(function (r) {
          // Only a 404 means "no family with this code"; 429 (too many requests) or a server error is "try later".
          if (r.n === 0 || (r.n !== 200 && r.n !== 404)) return "offline";
          if (r.n !== 200) return "none";
          st = s;
          return round(true).then(function (res) {
            if (!st.e) { st = null; write(); say("off"); return "offline"; }
            touch();
            return res.changed ? "changed" : "ok";
          });
        });
      });
    },
    // Turn off on this device. forget: also delete the family's copy on the server (for every device).
    // With forget, the code and keys stay until the server says the copy is gone (200, or 404: already gone),
    // so a 429 or a dropped connection leaves sync on and Turn off everywhere can be tapped again. A round that
    // is running finishes first and no new one starts meanwhile: a save after the delete would make the copy again.
    off: function (forget) {
      var s = st;
      function clear() { st = null; write(); clearTimeout(timer); clearTimeout(idleTimer); say("off"); }
      if (!forget || !s) { clear(); return Promise.resolve(true); }
      if (ending) return ending;
      clearTimeout(timer); timer = null;
      ending = Promise.resolve(busy).then(function () { return call(s, "?del=1", { k: s.w }); }).then(function (r) {
        ending = null;
        if (r.n !== 200 && r.n !== 404) { if (st === s) later(); return false; }
        if (st === s) clear();          // Turn off was tapped meanwhile, or a new family made: leave that alone
        var tc = readTouch();           // the server dropped the Stay in touch links to this family: forget it here too
        if (tc && tc.f === s.i) { tc.f = ""; writeTouch(tc); }
        var ac = readAccount();         // the same for a signed-in account's link
        if (ac && (ac.f === s.i || ac.k === s.i)) { if (ac.f === s.i) ac.f = ""; if (ac.k === s.i) ac.k = ""; writeAccount(ac); }   // the server dropped the kept code too
        if (refreshTouch) refreshTouch();
        return true;
      });
      return ending;
    },
    // Sync now (the home page's "Sync now"): a promise of { changed }.
    now: function () { return Loopy.syncPage === "home" ? home(true) : round(true); },
    // Fills the Family sync part of ⚙ Settings on the home page (box: an empty element).
    settings: settings,
    // The small family code part for the welcome sheet and the row under My stars (see above).
    panel: panel,
    // The sign-in part (tick, Google button, line) for the welcome sheet: a part to put in a form, or null when no way to sign in is on.
    // Options: back: true comes back to the game on screen (the home page otherwise); tick: a checkbox the page already has, so
    // the part adds none (the report box).
    signinPart: function (o) { return WAYS.indexOf("google") >= 0 ? signinPart(o && o.back ? here() : "", o && o.tick, o && o.why) : null; },
    // The signed-in grown-up of this device, { m: email, s: session }, or null. The session is for the sync server only.
    account: function () { var a = readAccount(); return a ? { m: a.m, s: a.s } : null; },
    // The server said 401 for session s (Report a problem): this device forgets it, as Settings does.
    forget: function (s) { if (sessionOf() === s) writeAccount(null); },
    // Share the family link with the phone's share sheet or the clipboard.
    share: share,
    // Fills the "Grown-ups" part (sign in, or leave an email) of ⚙ Settings on the home page (box: an empty element).
    touch: touchPart,
    // The sign-in card of loopykids.de (see above). loopy.js calls it; true: done for this visit, false: busy, ask again later.
    gate: gate
  };

  start();
  returned();
})();
