/* loopy: Report a problem, the box. Loaded by loopy.js (Loopy.load("report")) the first time the flag is
   tapped, so every page starts without it. The flag button itself and its Settings row are in loopy.js. */
// Report a problem: the box behind the flag button, in two steps.
// Step 1: what is wrong (a list of six), a one-line note, and the picture of the screen with a tick to send it along.
// Step 2: who is sending, one grown-up tick, then Send. Send mails the report to loopy's owner through the family sync
// server (Loopy.syncHost; the route is sync/report.js). First GET /report/puzzle, a small sum the page solves with SHA-256,
// then one POST. Nothing goes to that server before Send is tapped: opening the box reads only loopy's own files.
// A signed-in grown-up sends as that account; otherwise a typed email, or "Sign in with Google": the tab goes to Google and
// comes back to the same game with #signin=back (loopy-sync.js), and the box opens again at step 2 from "loopy.report" in
// sessionStorage (used only within 10 minutes; deleted when read, when the box opens or closes, or when the tab closes). With no sync server, or when its part does not load, there is no Send:
// Copy text and a link that opens the mail app. A child's name never leaves the device: each name from Loopy.kids.list() is
// "…" in the text, the note and the picture. The picture is made in the browser when the flag is tapped (the page is copied
// into an SVG and drawn on a canvas, 1000 px on the long side at most). Some browsers cannot make it; then the box says to
// take a screenshot with the device instead.
(function () {
  var MAIL = "info@loopykids.de", MAILRE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, PNG = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
  var NOTE = 500, SHOWN = 400, BIG = 400000, LONG = 1000, WAIT = 30000, KEEP = 600000, DRAFT = "loopy.report";
  // The six kinds: the id the server knows, the fixed English name (the mail is read in English), the label's string key.
  var KINDS = [["question", "The question is wrong", "rpQuestion"], ["answer", "The answer seems wrong", "rpAnswer"],
    ["looks", "Something looks wrong", "rpLooks"], ["broken", "Something does not work", "rpBroken"],
    ["level", "Too hard or too easy", "rpLevel"], ["idea", "An idea, a question or a thank you", "rpIdea"]];
  // The tick and its words (stAgree, stNote, stAgreeEnd), the typed-email message (stBad) and the tick message (stTick) come from loopy-sync.js, which is loaded before Send is offered.
  Loopy.addStrings({
    en: {
      reportPick: "What is wrong?", rpChoose: "Choose one…", rpQuestion: "The question is wrong", rpAnswer: "The answer seems wrong",
      rpLooks: "Something looks wrong", rpBroken: "Something does not work", rpLevel: "Too hard or too easy", rpIdea: "Idea, question or thanks",
      rpNote: "Anything else? (optional)", rpH: "Tell us a little more", rpHquestion: "What is wrong with it?",
      rpHanswer: "E.g. 7 + 5 should be 12", rpHlooks: "E.g. a word is cut off", rpHbroken: "Sound, Read aloud, stars…",
      rpHlevel: "E.g. too easy at level 3", rpHidea: "Idea, question or thanks",
      rpPicture: "Picture of the screen", rpMaking: "Making a picture…", rpSendPic: "Send the picture", rpSave: "Save picture",
      rpNoPic: "No picture on this device. Take a screenshot with your device's buttons instead.", rpBig: "The picture is too big to send, so it is left out.",
      rpPickFirst: "Pick one first.", rpCancel: "Close", rpBack: "Back", rpCopy: "Copy text", rpCopied: "Copied",
      rpWho: "This goes by email to loopy's owner: your note, details of this page and the picture, if it is on. Please write no child's name.",
      rpNoSend: "loopy cannot send this from here. Copy the text and email it to loopy's owner. Please write no child's name.",
      rpAs: "Sending as {mail}", rpMail: "Your email, so we can answer", rpSend: "Send", rpSending: "Sending…",
      rpSent: "Sent. Thank you!", rpFail: "Not sent. Please try again.", rpMany: "loopy got many reports today. Try again tomorrow.",
      rpOut: "You were signed out. Type your email, or sign in again.", rpEmail: "Or by email:",
      rpUnsure: "We could not tell if it arrived. If you send it again, it may arrive twice.",
      rpKeep: "Your report could not be kept for Google. Type your email instead."
    },
    de: {
      reportPick: "Was ist falsch?", rpChoose: "Bitte wählen…", rpQuestion: "Die Aufgabe ist falsch", rpAnswer: "Die Lösung scheint falsch",
      rpLooks: "Etwas sieht falsch aus", rpBroken: "Etwas funktioniert nicht", rpLevel: "Zu schwer oder zu leicht", rpIdea: "Idee, Frage oder Dank",
      rpNote: "Noch etwas? (freiwillig)", rpH: "Erzähl uns etwas mehr", rpHquestion: "Was ist falsch daran?",
      rpHanswer: "Z. B. 7 + 5 sollte 12 sein", rpHlooks: "Z. B. Wort abgeschnitten", rpHbroken: "Ton, Vorlesen, Sterne…",
      rpHlevel: "Z. B. Stufe 3 zu leicht", rpHidea: "Deine Idee, Frage, Dank",
      rpPicture: "Bild vom Bildschirm", rpMaking: "Bild wird gemacht…", rpSendPic: "Bild mitsenden", rpSave: "Bild speichern",
      rpNoPic: "Auf diesem Gerät gibt es kein Bild. Mach stattdessen ein Bildschirmfoto mit den Tasten deines Geräts.", rpBig: "Das Bild ist zu groß zum Senden und bleibt weg.",
      rpPickFirst: "Wähl zuerst etwas aus.", rpCancel: "Schließen", rpBack: "Zurück", rpCopy: "Text kopieren", rpCopied: "Kopiert",
      rpWho: "Das geht per E-Mail an den Besitzer von loopy: Notiz, Angaben zur Seite und das Bild, wenn es an ist. Schreib bitte keinen Kindernamen.",
      rpNoSend: "loopy kann das von hier nicht senden. Kopiere den Text und schick ihn per E-Mail an den Besitzer von loopy. Schreib bitte keinen Kindernamen.",
      rpAs: "Senden als {mail}", rpMail: "Deine E-Mail zum Antworten", rpSend: "Senden", rpSending: "Wird gesendet…",
      rpSent: "Gesendet. Danke!", rpFail: "Nicht gesendet. Bitte versuche es noch einmal.", rpMany: "loopy hat heute viele Meldungen. Versuche es morgen noch einmal.",
      rpOut: "Du wurdest abgemeldet. Gib deine E-Mail ein oder melde dich neu an.", rpEmail: "Oder per E-Mail:",
      rpUnsure: "Wir konnten nicht sehen, ob sie angekommen ist. Wenn du noch einmal sendest, kommt sie vielleicht doppelt an.",
      rpKeep: "Deine Meldung konnte für Google nicht gemerkt werden. Gib stattdessen deine E-Mail ein."
    }
  });

  var el = Loopy.el;
  var flat = function (s, max) { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > max ? s.slice(0, max - 1) + "…" : s; };
  var kindOf = function (id) { return KINDS.filter(function (k) { return k[0] === id; })[0] || null; };

  // loopy's version: the VERSION in sw.js, which changes whenever any file of the site changes.
  var version = null;
  function getVersion() {
    if (version || !window.fetch) return Promise.resolve(version);
    return fetch(Loopy.root + "sw.js").then(function (r) { return r.text(); }).then(function (t) {
      var m = /VERSION="([0-9a-f]{6,32})"/.exec(t);
      version = m ? m[1] : null;
      return version;
    }).catch(function () { return null; });
  }

  // A child's name never leaves the device: a function that turns each name of Loopy.kids.list() (and each word of it, and each part of a name with a
  // hyphen, as a whole word, with an s after it: "Mias"; one letter too) into "…".
  function hider() {
    var names = [];
    Loopy.kids.list().forEach(function (k) {
      String(k.name || "").normalize("NFC").split(/\s+/).forEach(function (w) {
        [w].concat(w.split("-")).forEach(function (p) { if (p && names.indexOf(p) < 0) names.push(p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")); });
      });
    });
    if (!names.length) return function (s) { return String(s); };
    names.sort(function (a, b) { return b.length - a.length; });
    var re = new RegExp("(^|[^\\p{L}\\p{N}])(?:" + names.join("|") + ")s?(?![\\p{L}\\p{N}])", "giu");
    return function (s) { return String(s).normalize("NFC").replace(re, "$1…"); };   // NFC both sides: "Zoë" typed as one letter or as e + dots is the same name
  }
  // The folder of this page, like "math/plus-minus", or "" when it is not a game's page.
  function folder() {
    try {
      if (location.href.indexOf(Loopy.root) !== 0) return "";
      var rel = decodeURIComponent(new URL(".", location.href).href.slice(Loopy.root.length));
      return Loopy.last.clean(rel) ? rel.slice(0, -1) : "";
    } catch (e) { return ""; }
  }
  function lastLine() {
    var last = Loopy.rewards && Loopy.rewards.last ? Loopy.rewards.last() : null, d = last && last.d;
    return last ? (last.ok ? "right" : d ? "wrong. Question: " + flat(d.q, 60) + ". Game says: " + flat(d.a, 60) + ". Answered: " + flat(d.y, 60) : "wrong") : "";
  }

  // What the mail says: the choice, the note, the game, what is on screen, the last answer and the settings.
  // Fixed words are in English for whoever reads it. The child's name is never in it.
  function details(state, kind, note) {
    var lines = ["Problem: " + kind[1]];
    if (note) lines.push("Note: " + note);
    lines.push("Game: " + state.game + " (" + location.pathname + ")", "On screen: " + (state.screen || "-"));
    if (state.last) lines.push("Last answer: " + state.last);
    lines.push("Age: " + (Loopy.getAge ? Loopy.getAge() : "-") + " · Language: " + Loopy.lang +
      " · Theme: " + (document.documentElement.getAttribute("data-theme") || "-") +
      " · Easier to read: " + (document.documentElement.getAttribute("data-font") === "easy" ? "on" : "off"));
    lines.push("Screen: " + state.w + " × " + state.h + (state.w > state.h ? " landscape" : " portrait") + " · Browser: " + flat(navigator.userAgent, 200));
    lines.push("loopy version: " + (version || "-"));
    return state.hide(lines.join("\n")).slice(0, 3000);
  }

  // The report on its way to Google: kept in sessionStorage, used only within 10 minutes and for this game only, and deleted when read
  // (also when the box opens or closes, and when a sign-in ends in an error word, in loopy-sync.js; the browser drops it with the tab).
  function drop() { try { sessionStorage.removeItem(DRAFT); } catch (e) {} }
  function put(o) { try { sessionStorage.setItem(DRAFT, JSON.stringify(o)); return true; } catch (e) { return false; } }
  function take() {
    var o = null;
    try { o = JSON.parse(sessionStorage.getItem(DRAFT)); } catch (e) {}
    drop();
    if (!o || typeof o !== "object" || typeof o.t !== "number") return null;
    var age = Date.now() - o.t;
    if (!(age > -60000 && age < KEEP) || o.g !== folder() || !kindOf(o.k) || typeof o.note !== "string" || o.note.length > NOTE ||
      typeof o.s !== "string" || o.s.length > SHOWN || typeof o.a !== "string" || o.a.length > 400) return null;
    if (o.pic !== undefined && (typeof o.pic !== "string" || o.pic.length > BIG + 30 || !PNG.test(o.pic))) return null;
    return o;
  }

  // A request to the sync server: a promise of { n: the status (0: not reached), j: the answer's JSON or null }.
  function call(path, body) {
    var ctl = typeof AbortController === "function" ? new AbortController() : null, stop = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
    var opt = /** @type {RequestInit} */ ({ cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: ctl ? ctl.signal : undefined });
    if (body) { opt.method = "POST"; opt.headers = { "Content-Type": "text/plain" }; opt.body = JSON.stringify(body); }
    return fetch("https://" + Loopy.syncHost + path, opt).then(function (r) {
      return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {} return { n: r.status, j: j }; });
    }).then(function (o) { clearTimeout(stop); return o; }, function () { clearTimeout(stop); return { n: 0, j: null }; });
  }
  // The small sum: find n so the first d bits of SHA-256(c + ":" + n) are zero. 256 tries at a time, a pause between so the page
  // stays alive. null after 30 seconds, or when d is not 1 to 20 (the server asks for 10 to 20).
  function solve(c, d) {
    if (typeof d !== "number" || !(d >= 1 && d <= 20) || Math.floor(d) !== d || !window.crypto || !crypto.subtle) return Promise.resolve(null);
    var enc = new TextEncoder(), end = Date.now() + WAIT, n = 0, whole = d >> 3, mask = (0xff00 >> (d & 7)) & 0xff;
    function good(h) { for (var i = 0; i < whole; i++) if (h[i]) return false; return !(h[whole] & mask); }
    function batch() {
      if (Date.now() > end) return Promise.resolve(null);
      var jobs = [];
      for (var i = 0; i < 256; i++) jobs.push(crypto.subtle.digest("SHA-256", enc.encode(c + ":" + (n + i))));
      return Promise.all(jobs).then(function (hs) {
        for (var i = 0; i < hs.length; i++) if (good(new Uint8Array(hs[i]))) return String(n + i);
        n += 256;
        return new Promise(function (ok) { setTimeout(ok, 0); }).then(batch);
      });
    }
    return batch().catch(function () { return null; });
  }
  // The puzzle, its answer, then the report. A puzzle the server calls wrong (403) is replaced once.
  function post(body, again) {
    return call("/report/puzzle").then(function (p) {
      var j = p.j;
      if (p.n !== 200 || !j || typeof j.c !== "string") return p;
      return solve(j.c, j.d).then(function (n) {
        if (n === null) return { n: 0, j: null };
        body.c = j.c; body.n = n;
        // Reached the server or not: n 0 here means the answer is unknown (the mail may have gone), not "not sent".
        return call("/report", body).then(function (r) { var o = /** @type {{ n: number, j: any, unsure?: boolean }} */ (r); if (o.n === 0) o.unsure = true; return o; });
      });
    }).then(function (r) { return r.n === 403 && r.j && r.j.why === "puzzle" && !again ? post(body, true) : r; });
  }

  // The picture. The page is copied as it is when the flag is tapped, with the site's styles and
  // fonts inside, into an SVG <foreignObject>, then drawn on a canvas and saved as a PNG.
  // Every file it reads comes from loopy itself. Resolves to a PNG data: URL, or null if the browser can't.
  function copyPage(hide) {
    var root = document.documentElement, body = /** @type {HTMLElement} */ (document.body.cloneNode(true));
    body.querySelectorAll("script, noscript, dialog, .loopy-confetti").forEach(function (n) { n.remove(); });
    // Typed text lives in the input, not in the copy.
    var from = document.body.querySelectorAll("input"), to = body.querySelectorAll("input");
    for (var i = 0; i < from.length && i < to.length; i++) to[i].setAttribute("value", hide(from[i].value));
    // A child's name is drawn as "…" (the chip, a greeting, a typed word).
    var walk = document.createTreeWalker(body, NodeFilter.SHOW_TEXT), texts = [], t;
    while ((t = walk.nextNode())) texts.push(t);
    texts.forEach(function (n) { n.nodeValue = hide(n.nodeValue); });
    body.querySelectorAll("[aria-label], [title], [alt], [data-stars-label]").forEach(function (n) {
      ["aria-label", "title", "alt", "data-stars-label"].forEach(function (a) { var v = n.getAttribute(a); if (v) n.setAttribute(a, hide(v)); });
    });
    return { body: body, w: innerWidth, h: innerHeight, x: scrollX, y: scrollY, max: LONG,
      attrs: ["data-theme", "data-font", "lang"].map(function (a) { return [a, root.getAttribute(a)]; }), cls: root.className };
  }
  function fontData(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw r; return r.blob(); }).then(function (b) {
      return new Promise(function (ok, no) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = no; f.readAsDataURL(b); });
    });
  }
  function styles() {
    var easy = document.documentElement.getAttribute("data-font") === "easy", css = [], fonts = [];
    Array.prototype.forEach.call(document.styleSheets, function (sheet) {
      var rules; try { rules = sheet.cssRules; } catch (e) { return; }
      Array.prototype.forEach.call(rules, function (r) {
        var t = r.cssText;
        if (r.type !== 5) return css.push(t); // 5: @font-face
        // Only the fonts this page shows: the -latin files, and Atkinson only when "Easier to read" is on.
        var m = /url\("?([^")]+-latin\.woff2)"?\)/.exec(t);
        if (!m || (!easy && /Atkinson/.test(t))) return;
        var url = new URL(m[1], sheet.href || location.href).href;
        fonts.push(fontData(url).then(function (data) { return t.replace(m[0], 'url("' + data + '")'); }, function () { return ""; }));
      });
    });
    // Inside the picture the page is a <div>, so :root, html and body rules point at stand-ins.
    var text = css.join("\n").replace(/:root/g, ".lp-root").replace(/(^|[\s,>+~(}])html(?=[\s,.:\[{>+~)])/g, "$1.lp-root")
      .replace(/(^|[\s,>+~(}])body(?=[\s,.:\[{>+~)])/g, "$1.lp-body");
    return Promise.all(fonts).then(function (f) { return f.join("\n") + "\n" + text; });
  }
  function picture(copy) {
    if (!window.XMLSerializer || !window.fetch) return Promise.resolve(null);
    return styles().then(function (css) {
      var wrap = el("div", "lp-root " + copy.cls);
      copy.attrs.forEach(function (a) { if (a[1] !== null) wrap.setAttribute(a[0], a[1]); });
      var body = el("div", "lp-body " + (document.body.className || ""));
      while (copy.body.firstChild) body.appendChild(copy.body.firstChild);
      // The picture shows the part of the page that was on screen.
      var shift = ".lp-root{width:" + copy.w + "px;height:" + copy.h + "px;overflow:hidden}" +
        (copy.x || copy.y ? ".lp-root>.lp-body{transform:translate(" + -copy.x + "px," + -copy.y + "px)}" : "") +
        (copy.pad ? ".lp-root>.lp-body{padding:16px;margin:0;min-height:0}" : "") +
        (copy.white ? ".lp-root,.lp-root>.lp-body{background:#fff}" : "");
      wrap.appendChild(el("style", "", css + "\n" + shift));
      wrap.appendChild(body);
      var html = new XMLSerializer().serializeToString(wrap);
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + copy.w + '" height="' + copy.h + '"><foreignObject width="100%" height="100%">' + html + "</foreignObject></svg>";
      return new Promise(function (ok) {
        var img = new Image(), scale = Math.min(2, window.devicePixelRatio || 1, copy.max ? copy.max / Math.max(copy.w, copy.h) : 2);
        img.onload = function () {
          try {
            var c = document.createElement("canvas");
            c.width = Math.round(copy.w * scale); c.height = Math.round(copy.h * scale);
            var g = c.getContext("2d");
            g.scale(scale, scale);
            g.drawImage(img, 0, 0);
            ok(c.toDataURL("image/png"));
          } catch (e) { ok(null); } // Some browsers do not allow reading back a drawn SVG.
        };
        img.onerror = function () { ok(null); };
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      });
    }).catch(function () { return null; });
  }

  // A picture of one part of the page, w × h, with 16px around it: the grown-ups' weekly card.
  // white: true puts it on white, for the picture that is printed.
  function snap(node, w, h, white) {
    var root = document.documentElement, body = el("div");
    body.appendChild(node.cloneNode(true));
    return picture({ body: body, w: w, h: h, x: 0, y: 0, pad: true, white: white,
      attrs: ["data-theme", "data-font", "lang"].map(function (a) { return [a, root.getAttribute(a)]; }), cls: root.className });
  }

  function open(btn, d) {
    var card = document.getElementById("card") || document.querySelector("main");
    var h1 = document.querySelector("h1");
    var hide = hider();
    var state = { game: flat(h1 ? h1.textContent : document.title, 60), w: innerWidth, h: innerHeight, hide: hide,
      screen: d ? d.s : hide(flat(card ? card.innerText : "", SHOWN)), last: d ? d.a : hide(lastLine()) };
    var shot = d ? Promise.resolve(d.pic || null) : picture(copyPage(hide));
    var kind = null, shotUrl = "", big = false, sendPic = true, sending = false, shownAs = "", left = false;   // left: step 1 was left once
    getVersion();
    // Send needs the sync server's part (the account, Google). It loads now; the box does not wait for it.
    var ready = Loopy.syncHost && !Loopy.sync ? Loopy.load("sync").then(null, function () {}) : Promise.resolve();
    var off = false;   // the server said it is switched off (503): from then on this box is the "cannot send" one
    var canSend = function () { return !off && !!(Loopy.syncHost && Loopy.sync && Loopy.sync.account); };
    var button = function (key, cls) { var b = el("button", cls, Loopy.t(key)); b.type = "button"; return b; };

    var dlg = el("dialog", "kid-dialog report-dialog");
    dlg.setAttribute("aria-labelledby", "report-title");
    var form = el("form");
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    var head = el("h2", "", Loopy.t("report"));
    head.id = "report-title";
    form.appendChild(head);

    // Step 1. Two columns on short landscape screens: the list and the note, then the picture and the buttons.
    var one = el("div", "report-step"), a1 = el("div", "report-part"), b1 = el("div", "report-part");
    var sel = el("select", "report-select"), pickLab = el("label", "kid-field"), pickMsg = el("p", "report-pick");
    pickMsg.setAttribute("aria-live", "polite");
    pickLab.append(el("span", "", Loopy.t("reportPick")), sel);
    var option = function (v, key) { var o = el("option", "", Loopy.t(key)); o.value = v; sel.append(o); };
    option("", "rpChoose");
    KINDS.forEach(function (k) { option(k[0], k[2]); });
    var noteLab = el("label", "kid-field"), input = el("input", "report-note");   // the class has no style: it is the hook the tests use
    input.type = "text"; input.maxLength = NOTE; input.autocomplete = "off";
    noteLab.append(el("span", "", Loopy.t("rpNote")), input);
    function pick() { kind = kindOf(sel.value); pickMsg.textContent = ""; input.placeholder = Loopy.t("rpH" + (kind ? kind[0] : "")); }
    sel.addEventListener("change", pick);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); toTwo(); } });
    pick();
    a1.append(pickLab, pickMsg, noteLab);

    // The picture: a small preview, the tick to send it along, and Save picture.
    var pics = el("div", "report-pic"), status = el("p", "", Loopy.t("rpMaking")), side = el("div", "report-side");
    pics.setAttribute("role", "group");
    pics.setAttribute("aria-label", Loopy.t("rpPicture"));
    status.setAttribute("aria-live", "polite");
    pics.appendChild(status);
    shot.then(function (url) {
      if (!dlg.isConnected) return;
      if (!url) { status.textContent = Loopy.t("rpNoPic"); return; }
      shotUrl = url;
      big = url.length - 22 > BIG;   // 22: "data:image/png;base64,"
      var img = el("img"), save = el("a", "kid-btn quiet", Loopy.t("rpSave"));
      img.src = url; img.alt = Loopy.t("rpPicture");
      save.href = url;
      save.download = "loopy-" + location.pathname.split("/").filter(Boolean).pop() + ".png";
      if (big) side.append(el("p", "kid-note", Loopy.t("rpBig")));
      else {
        var lab = el("label", "touch-agree"), tick = el("input");
        tick.type = "checkbox"; tick.checked = sendPic = !left || !!d;   // a picture that is ready only after Next was never seen: it stays off until the grown-up ticks it
        tick.addEventListener("change", function () { sendPic = tick.checked; });
        lab.append(tick, el("span", "", Loopy.t("rpSendPic")));
        side.append(lab);
      }
      side.append(save);
      pics.replaceChildren(img, side);
    });
    if (!d || d.pic) b1.append(pics);
    var foot1 = el("div", "kid-foot"), close1 = button("rpCancel", "kid-btn quiet"), next = button("next", "kid-btn");
    close1.addEventListener("click", function () { dlg.close(); });
    next.disabled = true;   // until the sync part is ready (Send needs it), so a tap is never silent
    ready.then(function () { next.disabled = false; });
    next.addEventListener("click", function () { toTwo(); });
    foot1.append(close1, next);
    b1.append(foot1);
    one.append(a1, b1);

    // Step 2: who gets it, the grown-up tick, who is sending (the signed-in email, or a typed one and Google), Send.
    var two = el("div", "report-step"), a2 = el("div", "report-part"), b2 = el("div", "report-part");
    var info = el("p", "report-warn"), agree = el("input"), agreeLab = el("label", "touch-agree"), slotA = el("div", "report-part"), slotB = el("div", "report-part");
    var mailLab = el("label", "kid-field"), mailIn = el("input"), as = el("p", "report-as"), google = null;
    var result = el("p", "kid-note report-result"), mailRow = el("p", "kid-note"), mailLink = el("a", "", MAIL);
    var foot2 = el("div", "kid-foot"), back = button("rpBack", "kid-btn quiet"), copy = button("rpCopy", "kid-btn quiet"), go = button("rpSend", "kid-btn");
    var done = el("div", "kid-foot"), close2 = button("rpCancel", "kid-btn");
    agree.type = "checkbox";
    mailIn.type = "email"; mailIn.autocomplete = "email"; mailIn.spellcheck = false; mailIn.placeholder = "name@example.com";
    mailIn.setAttribute("autocapitalize", "off");
    mailIn.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submit(); } });
    mailLab.append(el("span", "", Loopy.t("rpMail")), mailIn);
    result.setAttribute("aria-live", "polite");
    mailRow.append(Loopy.t("rpEmail") + " ", mailLink);
    done.hidden = true;
    // The Google button's click comes here first: keep the report, so the box can open again after the grown-up is back.
    slotB.addEventListener("click", function (e) {
      if (!agree.checked || !(e.target instanceof Element) || !e.target.closest(".gbtn")) return;
      var o = { k: kind[0], note: hide(flat(input.value, NOTE)), t: Date.now(), g: folder(), s: state.screen, a: state.last };
      if (shotUrl && sendPic && !big) o.pic = shotUrl;
      // Not even the text can be kept: do not leave for Google, a report that cannot come back would be lost.
      if (!put(o)) { delete o.pic; if (!put(o)) { e.preventDefault(); e.stopPropagation(); say("rpKeep"); } }
    }, true);
    foot2.append(back);
    if (navigator.clipboard) foot2.append(copy);
    foot2.append(go);
    done.append(close2);
    a2.append(info, agreeLab, slotA);
    b2.append(slotB, result, mailRow, foot2, done);
    two.append(a2, b2);
    two.hidden = true;

    function textNow() { return details(state, kind, hide(flat(input.value, NOTE))); }
    function mailHref() {
      return "mailto:" + MAIL + "?subject=" + encodeURIComponent("[loopy problem] " + (folder() || "home") + ": " + kind[1]) + "&body=" + encodeURIComponent(textNow().slice(0, 1800));
    }
    // One line under the buttons; mail: also the link that opens the mail app.
    function say(key, mail) {
      result.textContent = key ? Loopy.t(key) : "";
      mailRow.hidden = !mail;
      if (mail) mailLink.href = mailHref();
    }
    // Who is sending: the signed-in grown-up, or a typed email with Google under it.
    function draw2() {
      var can = canSend(), acc = can ? Loopy.sync.account() : null;
      shownAs = acc ? acc.s : "";
      info.textContent = Loopy.t(can ? "rpWho" : "rpNoSend");
      agreeLab.hidden = go.hidden = !can;
      slotA.replaceChildren();
      slotB.hidden = !can || !!acc;
      if (!can) return;
      if (!agreeLab.firstChild) {
        var link = el("a", "", Loopy.t("stNote")), words = el("span");
        link.href = Loopy.root + "privacy/"; link.target = "_blank"; link.rel = "noopener";
        words.append(Loopy.t("stAgree"), link, Loopy.t("stAgreeEnd"));
        agreeLab.append(agree, words);
        google = Loopy.sync.signinPart({ back: true, tick: agree, why: "report" });
        if (google) slotB.append(el("p", "kid-note kid-ask", Loopy.t("orWord")), google);
      }
      if (acc) as.textContent = Loopy.t("rpAs", { mail: acc.m });
      slotA.append(acc ? as : mailLab);
      if (!google) slotB.hidden = true;
    }
    function toTwo() {
      left = true;
      if (!kind) { pickMsg.textContent = Loopy.t("rpPickFirst"); sel.focus(); return; }
      ready.then(function () {
        draw2();
        say("", !canSend());
        one.hidden = true; two.hidden = false;
        (canSend() ? agree : back).focus();
      });
    }
    function toOne() { two.hidden = true; one.hidden = false; sel.focus(); }
    back.addEventListener("click", toOne);
    close2.addEventListener("click", function () { dlg.close(); });
    copy.addEventListener("click", function () {
      var text = textNow();
      var ok = function () { copy.textContent = Loopy.t("rpCopied"); setTimeout(function () { copy.textContent = Loopy.t("rpCopy"); }, 2000); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, function () {});
    });
    go.addEventListener("click", submit);
    function submit() {
      if (sending || !canSend()) return;
      var acc = Loopy.sync.account();
      // Signed in or out since the box was drawn (another window): show who it would go as before anything is sent.
      if ((acc ? acc.s : "") !== shownAs) { draw2(); say(acc ? "" : "rpOut"); return; }
      if (!agree.checked) { say("stTick"); agree.focus(); return; }
      var typed = acc ? "" : mailIn.value.trim();
      if (!acc && (typed.length > 254 || !MAILRE.test(typed))) { say("stBad"); mailIn.focus(); return; }
      var body = { k: kind[0], g: folder(), t: textNow(), l: Loopy.lang === "de" ? "de" : "en" };
      if (acc) body.s = acc.s; else body.m = typed;
      if (shotUrl && sendPic && !big) body.p = shotUrl.slice(shotUrl.indexOf(",") + 1);
      sending = true; go.disabled = back.disabled = true; say("rpSending");
      post(body, false).then(function (r) {
        sending = false; go.disabled = back.disabled = false;
        var why = r.j && r.j.why;
        if (r.n === 200 && r.j && r.j.ok === true) {
          a2.hidden = slotB.hidden = foot2.hidden = true; done.hidden = false;
          say("rpSent");
          close2.focus();
        } else if (r.n === 401 && acc) { Loopy.sync.forget(acc.s); draw2(); say("rpOut"); }
        else if (r.n === 400 && why === "email") say("stBad");
        else if (r.n === 429 && (why === "day" || why === "you")) say("rpMany", true);
        else if (r.n === 503 && why === "off") { off = true; draw2(); say("", true); back.focus(); }
        else say(r.unsure ? "rpUnsure" : "rpFail", true);
      });
    }

    form.append(one, two);
    dlg.appendChild(form);
    dlg.addEventListener("close", function () {
      drop();
      dlg.remove();
      btn.focus({ preventScroll: true });
    });
    document.body.appendChild(dlg);
    dlg.showModal();
    if (d) { sel.value = d.k; pick(); input.value = d.note; toTwo(); ready.then(function () { agree.checked = true; }); } else sel.focus();   // the grown-up ticked before leaving (the draft is saved only then)
  }

  // Back from Google (loopy-sync.js calls this): open the box again at step 2 with the report that was kept. false when there is none.
  function resume() {
    var d = take(), btn = document.querySelector(".report-toggle");
    // On a narrow top bar the flag is hidden (it cannot take focus): the gear is what the box came from then, as in Settings.
    if (btn && /** @type {HTMLElement} */ (btn).offsetParent === null) btn = document.getElementById("settings-toggle") || btn;
    if (!d || !btn || !window.HTMLDialogElement) return false;
    open(/** @type {HTMLElement} */ (btn), d);
    return true;
  }

  Loopy.report = { open: function (btn) { drop(); open(btn); }, snap: snap, resume: resume };
})();
