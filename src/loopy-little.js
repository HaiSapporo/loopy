/* loopy: Little mode, the part that loads only where it is needed (Loopy.load("little"), or a script tag in a
   Little game). The switch itself (Loopy.little.on(), <html data-little>) is in loopy.js.
   What is here:
   - Loopy.little.build: the picture home for a child who cannot read yet (the home page calls it),
   - Loopy.little.gate: the grown-up gate, a ring to press and hold for 3 seconds (no reading, no sum),
   - the "Little home" row in the home page's Settings (ages 3 to 5) and the way back from the grown-up view,
   - Loopy.little.ui: the shared pieces of a Little game (speaker, dots, cheer, soft, noVoice),
   - the lock that takes the place of Settings on a Little game page.
   It also loads little.css (every rule of the look is there, by class; no style attributes). */
(function () {
  var Loopy = window.Loopy, L = Loopy.little, html = document.documentElement, el = Loopy.el, t = Loopy.t;
  if (!L || L.ui) return;

  Loopy.addStrings({
    en: { littleHome: "Little home", littleBack: "Back to Little home", grownUps: "For grown-ups",
      gateHold: "Press and hold the circle for 3 seconds to open Settings.",
      littleHi: "Hi {name}! What shall we play?", littleHi0: "Hi! What shall we play?", littleHear: "Hear it again",
      littleDots: "{n} of {m}", littleTry: "Try again!", littleWell: "Well done!", littleNoVoice: "This device has no voice, so the little games show pictures only." },
    de: { littleHome: "Start für die Kleinen", littleBack: "Zurück zum Kleinen-Start", grownUps: "Für Erwachsene",
      gateHold: "Kreis 3 Sekunden gedrückt halten, um die Einstellungen zu öffnen.",
      littleHi: "Hallo {name}! Was spielen wir?", littleHi0: "Hallo! Was spielen wir?", littleHear: "Nochmal anhören",
      littleDots: "{n} von {m}", littleTry: "Versuch es nochmal!", littleWell: "Super gemacht!", littleNoVoice: "Dieses Gerät hat keine Stimme, darum zeigen die Spiele für die Kleinen nur Bilder." }
  });

  var HOLD = 3000, RING = 377; // 3 seconds; the ring's length (2 * pi * 60)
  var icon = function (inner) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + inner + "</svg>"; };
  var SPEAKER = icon('<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4A.7.7 0 0 0 11 19.3z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.7"/>');
  var LOCK = icon('<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>');
  var SMILE = icon('<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/>');

  // ---- little.css ----
  // The games load it with a link tag in the head; the home page loads it here. ready: a promise that it is in.
  function css() {
    var link = /** @type {HTMLLinkElement} */ (document.querySelector('link[href$="little.css"]'));
    return /** @type {Promise<void>} */ (new Promise(function (ok, no) {
      if (link && link.sheet) { ok(); return; }
      if (!link) {
        link = /** @type {HTMLLinkElement} */ (el("link"));
        link.rel = "stylesheet";
        link.href = Loopy.root + "little.css";
        document.head.appendChild(link);
      }
      link.addEventListener("load", function () { ok(); });
      link.addEventListener("error", function () { no(new Error("little.css did not load")); });
    }));
  }
  L.ready = css();
  L.ready.catch(function () {});

  // ---- the voice ----
  // A browser lets a page speak only after a tap. tapped turns true with the first tap or key press on the page; the
  // first tap also speaks one silent word, which wakes the voice on iPhones.
  var tapped = false;
  ["pointerdown", "keydown"].forEach(function (k) {
    document.addEventListener(k, function () {
      if (tapped) return;
      tapped = true;
      document.querySelectorAll(".lt-say").forEach(function (b) { b.classList.remove("lt-idle"); });
      try { var u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } catch (e) {}
    }, true);
  });
  function noVoice() { try { return !("speechSynthesis" in window) || !speechSynthesis.getVoices().length; } catch (e) { return true; } }
  // A speaker button's own tap always speaks; the reading that follows by itself (read, say) needs a first tap and the sound on.
  function speak(text) { if (text && !noVoice()) Loopy.speech.say(text); }
  function auto(text) { if (tapped && Loopy.sound.isOn()) speak(text); }
  // Shows or hides what only makes sense with a voice, now and when the browser has loaded its voices.
  function watchVoice(fn) {
    fn();
    try { speechSynthesis.addEventListener("voiceschanged", fn); } catch (e) {}
  }

  // ---- the pieces of a Little game ----
  L.ui = {
    // A big round speaker in host. Its first tap lets the page speak; it reads textFn(), the question, each time it is tapped.
    speaker: function (host, textFn) {
      var b = /** @type {HTMLButtonElement} */ (el("button", "lt-say" + (tapped ? "" : " lt-idle")));
      b.type = "button";
      b.innerHTML = SPEAKER;
      b.setAttribute("aria-label", t("littleHear"));
      b.title = t("littleHear");
      b.addEventListener("click", function () { tapped = true; b.classList.remove("lt-idle"); speak(textFn()); });
      host.appendChild(b);
      watchVoice(function () { b.hidden = noVoice(); });
      return { btn: b, read: function () { auto(textFn()); }, say: auto };
    },
    // n round dots; set(k) fills the first k (the questions done).
    dots: function (host, n) {
      var box = el("div", "lt-dots"), all = [];
      box.setAttribute("role", "img");
      for (var i = 0; i < n; i++) all.push(box.appendChild(el("i")));
      host.appendChild(box);
      var api = {
        box: box,
        set: function (k) {
          all.forEach(function (d, j) { d.classList.toggle("on", j < k); });
          box.setAttribute("aria-label", t("littleDots", { n: k, m: n }));
        }
      };
      api.set(0);
      return api;
    },
    // A burst for a right answer (the star and the tune come from Loopy.rewards.correct). text is read when the voice is on.
    cheer: function (text) {
      Loopy.rewards.confetti(50);
      if (text) auto(text);
    },
    // A wrong answer fades and tips a little, never red. soft(btn, true) puts it back.
    soft: function (btn, off) {
      btn.classList.toggle("lt-soft", !off);
      if (off) btn.removeAttribute("aria-disabled"); else btn.setAttribute("aria-disabled", "true");
    },
    noVoice: noVoice
  };

  // ---- the grown-up gate: press and hold the ring for 3 seconds ----
  L.gate = function (onOpen) {
    if (document.querySelector(".lt-gate")) return;
    var dlg = /** @type {HTMLDialogElement} */ (el("dialog", "kid-dialog lt-gate")), form = el("form");
    form.method = "dialog";
    dlg.setAttribute("aria-labelledby", "lt-gate-h");
    var h = el("h2", "", t("grownUps")), p = el("p", "kid-note", t("gateHold"));
    h.id = "lt-gate-h"; p.id = "lt-gate-p";
    var ring = /** @type {HTMLButtonElement} */ (el("button", "lt-ring"));
    ring.type = "button";
    ring.setAttribute("aria-label", t("grownUps"));
    ring.setAttribute("aria-describedby", "lt-gate-p");
    ring.innerHTML = '<svg viewBox="0 0 140 140" aria-hidden="true"><circle class="lt-track" cx="70" cy="70" r="60"/><circle class="lt-prog" cx="70" cy="70" r="60" stroke-dasharray="' + RING + '" stroke-dashoffset="' + RING + '"/></svg><span class="lt-ring-ic">' + LOCK + "</span>";
    var prog = ring.querySelector(".lt-prog");
    var no = el("button", "kid-btn quiet", t("kidCancel"));
    no.type = "button";
    no.addEventListener("click", function () { dlg.close(); });
    form.append(h, ring, p, no);
    dlg.appendChild(form);

    // The hold: a timer is the truth, the animation frames only draw the ring. Letting go early starts it over.
    var timer = 0, raf = 0, from = 0, by = "";
    function stop() {
      clearTimeout(timer); cancelAnimationFrame(raf);
      timer = 0; by = "";
      ring.classList.remove("holding");
      prog.setAttribute("stroke-dashoffset", String(RING));
    }
    function draw() {
      var k = Math.min(1, (performance.now() - from) / HOLD);
      prog.setAttribute("stroke-dashoffset", String(Math.round(RING * (1 - k))));
      if (k < 1) raf = requestAnimationFrame(draw);
    }
    function start(who) {
      if (timer) return;
      by = who; from = performance.now();
      ring.classList.add("holding");
      timer = setTimeout(function () { stop(); dlg.close(); (onOpen || L.openGrown)(); }, HOLD);
      draw();
    }
    ring.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      e.preventDefault();
      try { ring.setPointerCapture(e.pointerId); } catch (x) {}
      start("p" + e.pointerId);
    });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (k) {
      ring.addEventListener(k, function (e) { if (by === "p" + /** @type {PointerEvent} */ (e).pointerId) stop(); });
    });
    // A keyboard holds Enter or Space.
    ring.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      if (!e.repeat) start("k");
    });
    ring.addEventListener("keyup", function (e) { if (by === "k" && (e.key === "Enter" || e.key === " ")) stop(); });
    ring.addEventListener("blur", stop);
    // A long press opens the phone's own menu (iOS, Android): not here.
    ring.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    dlg.addEventListener("close", function () { stop(); dlg.remove(); });
    document.body.appendChild(dlg);
    dlg.showModal();
  };

  // The grown-up view: the home page with Settings open, for ten minutes or until "Back to Little home". The lock on a
  // game page comes here too (to the home page, not to that game's Settings).
  L.openGrown = function () {
    try { sessionStorage.setItem("loopy.grownup", String(Date.now())); } catch (e) {}
    if (L.isHome) location.reload(); else location.href = Loopy.root;
  };
  function lock() {
    var b = /** @type {HTMLButtonElement} */ (el("button", "lt-lock"));
    b.type = "button";
    b.innerHTML = LOCK;
    b.setAttribute("aria-label", t("grownUps"));
    b.setAttribute("aria-haspopup", "dialog");
    b.addEventListener("click", function () { L.gate(); });
    return b;
  }

  // ---- a Little game page: a lock where Settings was ----
  function gamePage() {
    var gear = document.getElementById("settings-toggle");
    if (L.isHome || !gear || !html.hasAttribute("data-little") || document.querySelector(".lt-lock")) return;
    gear.parentNode.insertBefore(lock(), gear);
    html.classList.add("lt-locked");
  }

  // ---- the home page ----
  // The grown-up view: "Back to Little home" at the top, Settings open, and in Settings the Little home row (ages 3 to 5).
  function grownView() {
    var wrap = document.querySelector(".wrap"), gear = document.getElementById("settings-toggle"), panel = document.getElementById("settings-panel");
    var back = /** @type {HTMLButtonElement} */ (el("button", "kid-btn lt-back", t("littleBack")));
    back.type = "button";
    back.addEventListener("click", function () {
      try { sessionStorage.removeItem("loopy.grownup"); } catch (e) {}
      location.reload();
    });
    if (wrap) wrap.insertBefore(back, wrap.firstChild);
    var show = function () { back.hidden = !L.on(); };
    show();
    window.addEventListener("loopy:age", show);
    window.addEventListener("loopy:little-set", show);
    // The ten minutes end by themselves: the flag goes and the page starts again as the Little home, unless a sheet is open (then it waits).
    var over = function () {
      var more = L.left();
      if (more > 0) { setTimeout(over, Math.min(more, 3e4) + 20); return; }
      if (document.querySelector("dialog[open]")) { setTimeout(over, 5e3); return; }
      try { sessionStorage.removeItem("loopy.grownup"); } catch (e) {}
      location.reload();
    };
    setTimeout(over, L.left() + 20);
    if (gear && panel && panel.hidden) gear.click();
  }
  function settingsRow() {
    var sound = document.getElementById("sound-toggle");
    if (!sound || document.getElementById("little-toggle")) return;
    var b = /** @type {HTMLButtonElement} */ (el("button", "read-toggle"));
    b.type = "button";
    b.id = "little-toggle";
    b.innerHTML = SMILE;
    b.appendChild(el("span", "", t("littleHome")));
    var state = el("b");
    state.setAttribute("aria-hidden", "true");
    b.appendChild(state);
    var note = el("p", "kid-note lt-novoice", t("littleNoVoice"));
    var sync = function () {
      var age = Loopy.getAge();
      b.hidden = age > 5;
      b.setAttribute("aria-pressed", String(L.on()));
      state.textContent = t(L.on() ? "readOn" : "readOff");
      note.hidden = b.hidden || !noVoice();
    };
    b.addEventListener("click", function () { L.set(L.on() ? "off" : "on"); sync(); window.dispatchEvent(new Event("loopy:little-set")); });
    sound.parentNode.insertBefore(note, sound.nextSibling);
    sound.parentNode.insertBefore(b, sound.nextSibling);
    window.addEventListener("loopy:age", sync);
    watchVoice(sync);
  }
  function homePage() {
    settingsRow();
    if (L.on() && L.grown()) grownView();
  }

  // The Little home itself. o: { games: the home page's GAMES, pic(g): the picture as svg text, name(g): the game's name }.
  // Games for ages 3 to 4 are shown (the ones for older children read); with none of those yet, the ones from age 5, so
  // the home is never empty.
  L.build = function (o) {
    if (html.getAttribute("data-little") !== "home" || document.getElementById("little-home")) return Promise.resolve();
    return L.ready.then(function () {
      var games = o.games.filter(function (g) { return g.ages[0] <= 4; });
      if (!games.length) games = o.games.filter(function (g) { return g.ages[0] <= 5; });
      var kid = Loopy.kids.current(), box = el("div", "lt-home"), bar = el("div", "lt-bar");
      box.id = "little-home";
      box.setAttribute("role", "main");
      box.appendChild(el("h1", "loopy-sr", t("littleHome")));
      // The top row: the logo, the stars, who is playing and the lock.
      var logo = el("span", "lt-logo");
      logo.innerHTML = Loopy.logo("lt-logo-svg", "ltl");
      var stars = el("span", "star-chip lt-stars");
      stars.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + Loopy.rewards.STAR_PATH + '"/></svg><b></b>';
      stars.querySelector("b").textContent = Loopy.num(Loopy.rewards.get().stars);
      stars.setAttribute("role", "img");
      stars.setAttribute("aria-label", t("starsEarned") + ": " + Loopy.rewards.get().stars);
      // With two or more children the chip opens "Who is playing?" (switching only); with one it opens nothing.
      var many = Loopy.kids.list().length > 1, who = /** @type {HTMLElement} */ (el(many ? "button" : "span", "lt-kid"));
      who.appendChild(el("span", "lt-kid-pic", kid.pic)).setAttribute("aria-hidden", "true");
      if (kid.name) who.appendChild(el("span", "lt-kid-name", kid.name));
      if (many) {
        /** @type {HTMLButtonElement} */ (who).type = "button";
        who.setAttribute("aria-haspopup", "dialog");
        who.setAttribute("aria-label", t("kidSwitch", { name: Loopy.kids.label(kid) }));
        who.addEventListener("click", function () {
          var real = /** @type {HTMLElement} */ (document.querySelector(".kid-set-row .kid-chip"));
          if (real) real.click();
        });
      }
      var right = el("div", "lt-right");
      right.append(stars, who, lock());
      bar.append(logo, right);

      // The greeting: the speaker says it.
      var hi = el("div", "lt-hi"), text = kid.name ? t("littleHi", { name: kid.name }) : t("littleHi0");
      L.ui.speaker(hi, function () { return text; });
      hi.appendChild(el("p", "", text));

      // The tiles: a picture and the name. A tap says the name, then the game opens.
      var grid = el("nav", "lt-grid" + (games.length > 6 ? " many" : ""));
      grid.setAttribute("aria-label", t("littleHome"));
      games.forEach(function (g, i) {
        var a = /** @type {HTMLAnchorElement} */ (el("a", "lt-tile lt-t" + (i % 5 + 1))), name = o.name(g);
        a.href = g.path;
        a.innerHTML = '<span class="lt-pic" aria-hidden="true"></span><span class="lt-name"></span>';
        a.querySelector(".lt-pic").innerHTML = o.pic(g);
        a.querySelector(".lt-name").textContent = name;
        a.addEventListener("click", function (e) {
          if (e.ctrlKey || e.metaKey || e.shiftKey || noVoice()) return;
          e.preventDefault();
          speak(name);
          setTimeout(function () { location.href = a.href; }, 700);
        });
        grid.appendChild(a);
      });
      box.append(bar, hi, grid);
      document.body.appendChild(box);
      window.dispatchEvent(new Event("loopy:little"));
    }, function () {
      // No look, no Little home: the normal home shows.
      html.removeAttribute("data-little");
      window.dispatchEvent(new Event("loopy:little"));
    });
  };

  // ---- start ----
  var ready = function () { if (L.isHome) homePage(); else gamePage(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
  else ready();
})();
