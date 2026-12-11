/* Loopy shared script: languages, color themes, easier-to-read font, age picker, sounds, stars and badges.
   Each part is its own block below. Load it in <head>. */

// Hide the page until the shared parts below are built, so nothing jumps when they fill in.
// The last block shows it again, even if a part fails.
document.documentElement.classList.add("loopy-building");

// Languages: English (default) and German. Pages add their own words with Loopy.addStrings,
// mark fixed text with data-t="key", and use Loopy.t("key", { name: value }) in scripts.
(function () {
  var KEY = "loopy.lang", LANGS = ["en", "de"];
  var lang = "en";
  // The saved choice wins. Before any choice, a German phone or browser starts loopy in German (nothing is saved
  // until the language pill is tapped, so loopy follows the device until then).
  try {
    var saved = localStorage.getItem(KEY);
    if (LANGS.indexOf(saved) !== -1) lang = saved;
    else if (saved === null && /^de(-|$)/i.test(navigator.language || "")) lang = "de";
  } catch (e) {}
  // A link with #lang=de or #lang=en (the invite text has one for each) opens in that language and keeps it,
  // like a tap on the language pill. The hint comes off the address.
  var named = /\/de\/$/.test(location.pathname) ? ["", "de"] : /^#lang=(en|de)$/.exec(location.hash);  // the German home page, /de/, is always German
  if (named) {
    lang = named[1];
    try { localStorage.setItem(KEY, lang); } catch (e) {}
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  }
  document.documentElement.lang = lang;
  var dict = { en: {}, de: {} };

  var Loopy = window.Loopy = window.Loopy || /** @type {Loopy} */ ({});
  Loopy.lang = lang;
  Loopy.addStrings = function (d) { LANGS.forEach(function (l) { if (d[l]) for (var k in d[l]) dict[l][k] = d[l][k]; }); };
  Loopy.t = function (key, vars) {
    var s = dict[lang][key];
    if (s === undefined) s = dict.en[key];
    if (s === undefined) return key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; });
    return s;
  };
  // Whole numbers are grouped by hand ("1,000" in English, "1.000" in German, the same as Intl gives): Intl's first
  // use costs about 15 ms on a phone (4x that on a cheap one) and the home page's star badges (10 to 5000) hit it.
  // Other numbers use one formatter per language.
  var numFmt = {};
  Loopy.num = function (n) {
    if (typeof n === "number" && n >= 0 && n < 1e15 && n % 1 === 0) return String(n).replace(/\B(?=(\d{3})+$)/g, lang === "de" ? "." : ",");
    var key = lang === "de" ? "de-DE" : "en-US";
    return (numFmt[key] || (numFmt[key] = new Intl.NumberFormat(key))).format(n);
  };
  // The signs of a sum the way the child's school writes them: + − × ÷ in English, + − · : in German.
  // Loopy.sign("mul") is the sign to show for this language. A saved sum (a mistake in the log) always keeps
  // × and ÷, whatever the language it was played in; Loopy.signs(text) shows it in this language's signs on
  // the Try again card and the grown-ups' page (DESIGN.md "3. Typography").
  Loopy.sign = function (op) { return Loopy.signs({ add: "+", sub: "−", mul: "×", div: "÷" }[op] || op); };
  Loopy.signs = function (text) { // a ratio "1 : 2" keeps its colon
    return typeof text !== "string" ? text : lang === "de" ? text.replace(/×/g, "·").replace(/÷/g, ":") : text.replace(/·/g, "×");
  };
  // Writes a sum into el ("7 · 8 =" or just the sign): the digits as text, each sign in a <span class="op"> so the
  // card shows it in the accent colour, the German dot with class "dot" so it is drawn a step bigger (DESIGN.md
  // "Problem card"). A sign counts only with a space or an edge on both sides, so −3 stays a number.
  Loopy.sum = function (el, text) {
    el.textContent = "";
    text.split(/(^|\s)([+−×÷·:])(?=\s|$)/).forEach(function (p, i) { // text, space, sign, text, space, sign, ...
      if (i % 3 === 2) el.appendChild(Loopy.el("span", p === "·" ? "op dot" : "op", p)); else el.append(p);
    });
    return el;
  };
  // Small helpers the parts below and the loopy-*.js files share.
  // A new element: Loopy.el("button", "kid-btn", "Dio"). cls and text may be left out.
  Loopy.el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  // A sane whole number from a saved value: 0 to max, else 0.
  Loopy.whole = function (n, max) { return typeof n === "number" && isFinite(n) && n >= 0 ? Math.min(Math.floor(n), max) : 0; };
  // Every game id, oldest first. Stars, the progress log, the last answers and backups keep only these.
  // A new game goes in here, the progress page list and the home page GAMES list.
  Loopy.GAMES = ["plus-minus", "times-share", "clock", "sound-spell", "daily-mix", "make-10", "bigger-smaller", "pizza-fractions", "coins-change", "word-match", "spell-it", "quick-facts", "where-is-it", "equation-balance", "flags-capitals", "times-sprint", "percent-ratio", "sentence-builder", "sort-it", "graphs-data", "box-multiply", "step-by-step", "spelling-quiz", "shapes-angles", "word-detective", "word-trail", "my-words", "calendar-dates", "number-patterns", "word-forms", "read-answer", "times-grid", "tens-ones", "enough-money", "which-way", "class-test", "measure-it", "chess-puzzles", "count-along", "colours"];
  Loopy.setLang = function (l) {
    if (LANGS.indexOf(l) === -1 || l === lang) return;
    try { localStorage.setItem(KEY, l); } catch (e) {}
    location.reload();
  };

  Loopy.addStrings({
    en: {
      theme: "Color theme", black: "Black", sunny: "Sunny", ocean: "Ocean", candy: "Candy", forest: "Forest", meadow: "Meadow", contrast: "High contrast",
      easyRead: "Easier to read", easyOn: "On", easyOff: "Off",
      ageGroup: "Age", ageLabel: "Age {n}", ageTop: "Age {n}+", younger: "Younger", older: "Older",
      soundOn: "Sound on", soundOff: "Sound off", settings: "Settings", language: "Language",
      starsEarned: "Stars earned",
      b10: "First Steps", b25: "Rising Star", b50: "Super Learner", b100: "Brain Builder", b150: "Star Collector", b200: "Bright Spark", b250: "Champion",
      b300: "Quick Thinker", b400: "Puzzle Pro", b500: "Legend", b750: "Hero", b1000: "loopy Master", b1500: "Grand Master", b2000: "Wizard", b3000: "Superstar", b5000: "Shooting Star",
      s10: "Hot Streak", s20: "On Fire", s50: "Unstoppable", e5: "Explorer", e10: "Adventurer", eAll: "World Traveller", brave: "Brave",
      streakText: "{n} in a row", gamesText: "{n} games played", braveText: "10 in a row above your age's level", bestStreak: "Best streak: {n}",
      howTo: "How to play {game}", howToText: "Steps for kids, levels and tips for grown-ups, in the loopy guide",
      newBadge: "New badge: {name}!", badgeText: "You have earned {n} stars. Keep going!",
      keepGoing: "Keep going", yay: "Yay!",
      inARow: "{n} in a row!", bestYet: "That's your best streak yet!", amazing: "Amazing work!",
      newBest: "New best streak: {n}!", keepItGoing: "Keep it going!",
      correct: "Correct!", correctRow: "Correct! {n} in a row!", notQuite: "Not quite.",
      score: "Score", streak: "Streak", home: "← loopy", resetScore: "Reset score",
      backHome: "Back to all games", last5: "Last 5", last5Aria: "Last 5 answers: {n} right", last5None: "Last 5 answers: none yet",
      kbdHint: "Keyboard works too: numbers, Backspace, Enter.",
      erase: "Erase", eraseAria: "Erase last digit", check: "Check", next: "Next", yourAnswer: "Your answer", both: "Both",
      skip: "Skip", setGame: "This game", setShared: "Age, look and sound"
    },
    de: {
      theme: "Farbthema", black: "Schwarz", sunny: "Sonnig", ocean: "Ozean", candy: "Bonbon", forest: "Wald", meadow: "Wiese", contrast: "Hoher Kontrast",
      easyRead: "Leichter lesen", easyOn: "An", easyOff: "Aus",
      ageGroup: "Alter", ageLabel: "Alter {n}", ageTop: "Alter {n}+", younger: "Jünger", older: "Älter",
      soundOn: "Ton an", soundOff: "Ton aus", settings: "Einstellungen", language: "Sprache",
      starsEarned: "Gesammelte Sterne",
      b10: "Erste Schritte", b25: "Aufsteiger", b50: "Super-Lerner", b100: "Denk-Profi", b150: "Sternesammler", b200: "Helles Köpfchen", b250: "Champion",
      b300: "Schnelldenker", b400: "Rätsel-Profi", b500: "Legende", b750: "Held", b1000: "loopy-Meister", b1500: "Großmeister", b2000: "Zauberer", b3000: "Superstar", b5000: "Sternschnuppe",
      s10: "Heiße Serie", s20: "Feuer und Flamme", s50: "Nicht zu stoppen", e5: "Entdecker", e10: "Abenteurer", eAll: "Weltenbummler", brave: "Mutig",
      streakText: "{n} hintereinander", gamesText: "{n} Spiele gespielt", braveText: "10 hintereinander über der Stufe deines Alters", bestStreak: "Beste Serie: {n}",
      howTo: "So spielst du {game}", howToText: "Schritte für Kinder, Stufen und Tipps für Erwachsene, in der loopy-Anleitung",
      newBadge: "Neues Abzeichen: {name}!", badgeText: "Du hast {n} Sterne gesammelt. Weiter so!",
      keepGoing: "Weiter so", yay: "Juhu!",
      inARow: "{n} richtig hintereinander!", bestYet: "Das ist deine beste Serie!", amazing: "Super gemacht!",
      newBest: "Neue beste Serie: {n}!", keepItGoing: "Mach weiter so!",
      correct: "Richtig!", correctRow: "Richtig! {n} hintereinander!", notQuite: "Nicht ganz.",
      score: "Punkte", streak: "Serie", home: "← loopy", resetScore: "Punkte zurücksetzen",
      backHome: "Zurück zu allen Spielen", last5: "Letzte 5", last5Aria: "Letzte 5 Antworten: {n} richtig", last5None: "Letzte 5 Antworten: noch keine",
      kbdHint: "Die Tastatur geht auch: Zahlen, Rücktaste, Enter.",
      erase: "Löschen", eraseAria: "Letzte Ziffer löschen", check: "Prüfen", next: "Weiter", yourAnswer: "Deine Antwort", both: "Beides",
      skip: "Überspringen", setGame: "Dieses Spiel", setShared: "Alter, Aussehen und Ton"
    }
  });

  function apply() {
    document.querySelectorAll("[data-t]").forEach(function (el) { el.textContent = Loopy.t(el.getAttribute("data-t")); });
    // A page title keeps its brand suffix (tools/seo.py writes data-sfx) after the translation above.
    var tt = document.querySelector("title[data-sfx]"); if (tt) tt.textContent += tt.getAttribute("data-sfx");
    document.querySelectorAll("[data-t-aria]").forEach(function (el) { el.setAttribute("aria-label", Loopy.t(el.getAttribute("data-t-aria"))); });
    document.querySelectorAll("[data-t-placeholder]").forEach(function (el) { el.setAttribute("placeholder", Loopy.t(el.getAttribute("data-t-placeholder"))); });
    var box = document.getElementById("lang-picker");
    if (box) {
      box.className = "lang-picker";
      box.setAttribute("role", "group");
      box.setAttribute("aria-label", Loopy.t("language"));
      box.innerHTML = "";
      [["en", "EN", "English"], ["de", "DE", "Deutsch"]].forEach(function (o) {
        var b = document.createElement("button");
        b.type = "button"; b.id = "lang-" + o[0]; b.textContent = o[1]; b.title = o[2];
        b.setAttribute("aria-pressed", String(o[0] === lang));
        b.addEventListener("click", function () { Loopy.setLang(o[0]); });
        box.appendChild(b);
      });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply);
  else apply();
})();

// Children: each child who plays on this device has their own age, stars, badges, streaks,
// progress and game settings. Theme, sound and language stay the same for everyone on the device.
// The list is kept in this browser's localStorage "loopy.kids" as
// { on: 1, next: 3, list: [{ id: 1, name: "Dio", pic: "🐰" }, { id: 2, name: "Dia", pic: "🦄" }] }.
// A new device starts with one child with no name. Devices that already have children (Dio and Dia
// from before) keep them. Grown-ups add, rename and remove kids in Settings (<div id="kid-settings">).
// Each child's own things are kept under "loopy.kid.<id>." + key. Use Loopy.store.get / set / remove
// instead of localStorage for anything that belongs to one child (scores, levels, settings in a game).
// <div id="kid-picker"></div> becomes the "Who is playing?" row, shown only with two or more children;
// add data-switch-only to hide add and edit.
(function () {
  var KEY = "loopy.kids", MAX = 6, LEN = 12, BIG_ID = 1000000;
  // A new device starts with one child with no name. Add more in Settings.
  var START = [{ id: 1, name: "", pic: "🐰" }];
  var PICS = ["🐰", "🦊", "🐼", "🐯", "🐸", "🦄", "🐙", "🦖", "🐝", "🐧", "🦁", "🐨"];
  // Keys saved before there were children. On the first visit they move to child 1, so no stars are lost.
  var OLD = /^(?:loopy\.(?:rewards|daily|log|recent|ageOffset|readAloud)$|(?:bs|cc|clockquiz|mk|pm100|pz|qf|si|ss|ts|wi|wm)\.)/;
  var Loopy = window.Loopy = window.Loopy || /** @type {Loopy} */ ({});

  Loopy.addStrings({
    en: {
      kidsGroup: "Who is playing?", kidN: "Player {n}", kidAdd: "Add a child", kidEditAria: "Change name, picture or age",
      kidSwitch: "Who is playing? Now: {name}", kidPlaying: "{name} is playing",
      kidNew: "New child", kidEdit: "Change {name}", kidName: "Name", kidNameHint: "Name or nickname", kidPic: "Picture",
      kidSave: "Save", kidCancel: "Cancel", kidRemove: "Remove",
      kidSure: "Tap again to remove {name} and all their stars", kidStars: "{name}'s stars",
      kidsHead: "Kids", kidsOne: "Add a child to give each one their own stars, levels and place in the games.",
      kidsMany: "Each child has their own stars, levels and place in the games.", kidChange: "Change {name}"
    },
    de: {
      kidsGroup: "Wer spielt?", kidN: "Kind {n}", kidAdd: "Kind hinzufügen", kidEditAria: "Name, Bild oder Alter ändern",
      kidSwitch: "Wer spielt? Gerade: {name}", kidPlaying: "{name} spielt",
      kidNew: "Neues Kind", kidEdit: "{name} ändern", kidName: "Name", kidNameHint: "Name oder Spitzname", kidPic: "Bild",
      kidSave: "Speichern", kidCancel: "Abbrechen", kidRemove: "Entfernen",
      kidSure: "Nochmal tippen: {name} mit allen Sternen entfernen", kidStars: "Sterne von {name}",
      kidsHead: "Kinder", kidsOne: "Füge ein Kind hinzu, damit jedes eigene Sterne, Stufen und seinen Platz in den Spielen hat.",
      kidsMany: "Jedes Kind hat eigene Sterne, Stufen und seinen Platz in den Spielen.", kidChange: "{name} ändern"
    }
  });

  // A name is plain text: no control characters, at most 12 letters (an emoji counts as one).
  function cleanName(s) {
    if (typeof s !== "string") return "";
    return Array.from(s.replace(/[\u0000-\u001f\u007f-\u009f<>]/g, "").trim()).slice(0, LEN).join("").trim();
  }
  var whole = function (n) { return n >= 1 && Loopy.whole(n, BIG_ID) === n; }; // a whole number from 1 to BIG_ID
  // Only real ids, known pictures and short names are kept, whatever the stored text says.
  function clean(raw) {
    var out = { on: 1, next: 2, list: [] };
    if (!raw || typeof raw !== "object") raw = {};
    if (Array.isArray(raw.list)) raw.list.forEach(function (k) {
      if (out.list.length >= MAX || !k || typeof k !== "object" || !whole(k.id)) return;
      if (out.list.some(function (x) { return x.id === k.id; })) return;
      out.list.push({ id: k.id, name: cleanName(k.name), pic: PICS.indexOf(k.pic) !== -1 ? k.pic : PICS[0] });
    });
    if (!out.list.length) out.list = START.map(function (k) { return { id: k.id, name: k.name, pic: k.pic }; });
    var top = Math.max.apply(null, out.list.map(function (k) { return k.id; }));
    out.next = Math.min(Math.max(whole(raw.next) ? raw.next : 0, top + 1), BIG_ID);
    out.on = out.list.some(function (k) { return k.id === raw.on; }) ? raw.on : out.list[0].id;
    return out;
  }
  function pre(id) { return "loopy.kid." + id + "."; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} if (Loopy.keep) Loopy.keep.soon(); }

  var data = clean(null), stored = null;
  try { stored = localStorage.getItem(KEY); data = clean(JSON.parse(stored)); } catch (e) {}
  if (stored === null) {
    // First visit since children came in: move what was saved before to child 1 (Dio).
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (OLD.test(k)) keys.push(k); }
      keys.forEach(function (k) {
        if (localStorage.getItem(pre(1) + k) === null) localStorage.setItem(pre(1) + k, localStorage.getItem(k));
        localStorage.removeItem(k);
      });
      save();
    } catch (e) {}
  }

  // Every save also asks Loopy.keep to copy to IndexedDB.
  var kept = function () { if (Loopy.keep) Loopy.keep.soon(); };
  // True from the moment a switch to another child starts until the page has reloaded. Nothing is saved
  // in that moment: a timer still running in the game (a round clock, a level ask) could otherwise write
  // the old child's numbers under the new child's key.
  var switching = false;
  Loopy.store = {
    get: function (k) { try { return localStorage.getItem(pre(data.on) + k); } catch (e) { return null; } },
    set: function (k, v) { if (switching) return; try { localStorage.setItem(pre(data.on) + k, String(v)); } catch (e) {} kept(); },
    remove: function (k) { if (switching) return; try { localStorage.removeItem(pre(data.on) + k); } catch (e) {} kept(); },
    // fn(text) runs when another window of loopy (a game and the home page, the home screen app and a browser
    // tab) saves this child's key k. A part that keeps its numbers in memory takes them in there, so its next
    // save builds on what the other window wrote and never writes an older copy over it.
    watch: function (k, fn) { (watchers[k] = watchers[k] || []).push(fn); }
  };
  var watchers = {};
  window.addEventListener("storage", function (e) {
    if (switching || !e.key || typeof e.newValue !== "string") return;
    // The children changed in another window (a child added, renamed or switched): start this page afresh, with
    // nothing saved from now on, so an old list of children never replaces the new one.
    if (e.key === KEY) { switching = true; location.reload(); return; }
    var p = pre(data.on);
    if (e.key.indexOf(p) !== 0) return;
    (watchers[e.key.slice(p.length)] || []).forEach(function (fn) { try { fn(e.newValue); } catch (x) {} });
  });

  function find(id) { return data.list.filter(function (k) { return k.id === id; })[0]; }
  function copy(k) { return { id: k.id, name: k.name, pic: k.pic }; }
  // Switching child reloads the page, so every part reads the new child's things from the start.
  // Saving is off from here until the reload (see switching above).
  function use(id) { if (!find(id)) return; switching = true; data.on = id; save(); location.reload(); }
  function create(name, pic) {
    if (data.list.length >= MAX) return null;
    var id = data.next++;
    data.list.push({ id: id, name: cleanName(name), pic: PICS.indexOf(pic) !== -1 ? pic : PICS[0] });
    save();
    return id;
  }

  Loopy.kids = {
    PICS: PICS, MAX: MAX, cleanName: cleanName,
    // True when this browser had no list of children when the page opened (a new device, or one whose
    // storage was cleared). Loopy.keep then looks for a copy in IndexedDB.
    fresh: stored === null,
    list: function () { return data.list.map(copy); },
    current: function () { return copy(find(data.on)); },
    // What to call a child: their name, or "Player 2" when they have none.
    label: function (k) { return k.name || Loopy.t("kidN", { n: data.list.map(function (x) { return x.id; }).indexOf(k.id) + 1 }); },
    use: use,
    // Makes id the child playing without reloading (Loopy.backup does this after loading one child).
    pick: function (id) { if (find(id)) { data.on = id; save(); } },
    // The localStorage key that holds key for child id (used by Loopy.backup).
    key: function (id, k) { return pre(id) + k; },
    // Adds a child without switching to them, and returns their id, or null when there are 6 already.
    create: create,
    // Adds a child and switches to them. age: the new child's age; saved as years from the default age,
    // like the age picker does.
    add: function (name, pic, age) {
      var id = create(name, pic);
      if (id === null) return;
      if (typeof age === "number" && Loopy.defaultAge) {
        try { localStorage.setItem(pre(id) + "loopy.ageOffset", String(Math.round(age) - Loopy.defaultAge())); } catch (e) {}
      }
      use(id);
    },
    // A child's age, whoever is playing: their saved years above or below the default age (see the age picker).
    ageOf: function (id) {
      var d = Loopy.defaultAge ? Loopy.defaultAge() : 8, off = 0;
      try { off = parseInt(localStorage.getItem(pre(id) + "loopy.ageOffset"), 10) || 0; } catch (e) {}
      return Math.max(3, Math.min(16, d + off));
    },
    edit: function (id, name, pic, age) {
      var k = find(id);
      if (!k) return;
      k.name = cleanName(name);
      if (PICS.indexOf(pic) !== -1) k.pic = pic;
      save();
      // The age is saved only when it changed, as years from the default age, only under this child's own key.
      if (typeof age === "number" && Loopy.defaultAge && Math.round(age) !== Loopy.kids.ageOf(id)) {
        try { localStorage.setItem(pre(id) + "loopy.ageOffset", String(Math.round(age) - Loopy.defaultAge())); } catch (e) {}
        kept();
      }
    },
    // Removes the child and everything saved for them. The last child can't be removed.
    remove: function (id) {
      if (data.list.length < 2 || !find(id)) return;
      try {
        var gone = [];
        for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(pre(id)) === 0) gone.push(k); }
        gone.forEach(function (k) { localStorage.removeItem(k); });
      } catch (e) {}
      data.list = data.list.filter(function (k) { return k.id !== id; });
      if (data.on === id) data.on = data.list[0].id;
      save();
      location.reload();
    }
  };

  var el = Loopy.el;
  function round(cls, label, text) {
    var b = el("button", "kid-round " + cls, text);
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.title = label;
    return b;
  }

  // The add and change box: a name, a picture and the age (the age picks how hard the games are).
  function open(kid) {
    var dlg = el("dialog", "kid-dialog"), pic = kid ? kid.pic : PICS[data.list.length % PICS.length];
    var age = kid ? Loopy.kids.ageOf(kid.id) : Loopy.defaultAge ? Loopy.defaultAge() : 8, age0 = age, armed = null;
    dlg.setAttribute("aria-labelledby", "kid-dialog-title");
    var form = el("form");
    form.method = "dialog";
    var h = el("h2", "", kid ? Loopy.t("kidEdit", { name: Loopy.kids.label(kid) }) : Loopy.t("kidNew"));
    h.id = "kid-dialog-title";
    form.appendChild(h);

    var label = el("label", "kid-field");
    label.appendChild(el("span", "", Loopy.t("kidName")));
    var input = el("input");
    input.type = "text"; input.maxLength = 24; input.autocomplete = "off";
    input.placeholder = Loopy.t("kidNameHint");
    input.value = kid ? kid.name : "";
    label.appendChild(input);
    form.appendChild(label);

    var pics = el("div", "kid-pics");
    pics.setAttribute("role", "group");
    pics.setAttribute("aria-label", Loopy.t("kidPic"));
    form.appendChild(el("span", "kid-label", Loopy.t("kidPic")));
    PICS.forEach(function (p) {
      var b = el("button", "", p);
      b.type = "button";
      b.setAttribute("aria-pressed", String(p === pic));
      b.addEventListener("click", function () {
        pic = p;
        pics.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      });
      pics.appendChild(b);
    });
    form.appendChild(pics);

    // The same − Age 8 + stepper as the age picker.
    var row = el("div", "age-picker");
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", Loopy.t("ageGroup"));
    var down = round("", Loopy.t("younger"), "−"), up = round("", Loopy.t("older"), "+"), show = el("span");
    down.className = up.className = "";
    show.setAttribute("aria-live", "polite");
    var sync = function () { show.textContent = Loopy.ageText(age); down.disabled = age <= 3; up.disabled = age >= 16; };
    down.addEventListener("click", function () { age = Math.max(3, age - 1); sync(); });
    up.addEventListener("click", function () { age = Math.min(16, age + 1); sync(); });
    row.appendChild(down); row.appendChild(show); row.appendChild(up);
    sync();
    form.appendChild(el("span", "kid-label", Loopy.t("ageGroup")));
    form.appendChild(row);

    var foot = el("div", "kid-foot");
    var ok = el("button", "kid-btn", Loopy.t("kidSave"));
    ok.type = "submit";
    var no = el("button", "kid-btn quiet", Loopy.t("kidCancel"));
    no.type = "button";
    no.addEventListener("click", function () { dlg.close(); });
    if (kid && data.list.length > 1) {
      var rm = el("button", "kid-btn danger", Loopy.t("kidRemove"));
      rm.type = "button";
      // Two taps, so a child's stars are not lost by mistake.
      rm.addEventListener("click", function () {
        if (armed) { clearTimeout(armed); Loopy.kids.remove(kid.id); return; }
        rm.textContent = Loopy.t("kidSure", { name: Loopy.kids.label(kid) });
        rm.classList.add("sure");
        armed = setTimeout(function () { armed = null; rm.textContent = Loopy.t("kidRemove"); rm.classList.remove("sure"); }, 4000);
      });
      foot.appendChild(rm);
    }
    foot.appendChild(no);
    foot.appendChild(ok);
    form.appendChild(foot);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (kid) { Loopy.kids.edit(kid.id, input.value, pic, age === age0 ? undefined : age); dlg.close(); location.reload(); }
      else Loopy.kids.add(input.value, pic, age);
    });
    dlg.appendChild(form);
    dlg.addEventListener("close", function () { dlg.remove(); });
    document.body.appendChild(dlg);
    dlg.showModal();
    if (!kid) input.focus();
  }

  function build() {
    var box = document.getElementById("kid-picker");
    if (!box) return;
    var only = box.hasAttribute("data-switch-only");
    // One child: no names anywhere. Kids are added in Settings.
    if (data.list.length < 2) { box.hidden = true; return; }
    box.className = "kid-picker";
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", Loopy.t("kidsGroup"));
    box.textContent = "";
    box.appendChild(el("span", "kid-ask", Loopy.t("kidsGroup")));
    data.list.forEach(function (k) {
      var b = el("button", "kid");
      b.type = "button";
      b.setAttribute("aria-pressed", String(k.id === data.on));
      b.appendChild(el("span", "kid-pic", k.pic)).setAttribute("aria-hidden", "true");
      b.appendChild(el("span", "", Loopy.kids.label(k)));
      b.addEventListener("click", function () { if (k.id !== data.on) use(k.id); });
      box.appendChild(b);
    });
    if (only || typeof HTMLDialogElement !== "function") return;
    var edit = round("edit", Loopy.t("kidEditAria"), "✎");
    edit.addEventListener("click", function () { open(find(data.on)); });
    box.appendChild(edit);
    if (data.list.length < MAX) {
      var add = round("add", Loopy.t("kidAdd"), "+");
      add.addEventListener("click", function () { open(null); });
      box.appendChild(add);
    }
  }

  // The "Who is playing?" sheet: one row per child, the child playing marked, then "Change name or
  // picture" and "Add a child". The child chip opens it on phones (home) and on every game page, so a
  // brother or sister can take over without going to the home page first. Tapping a child switches.
  // Is this child in Little mode (the same rule as Loopy.little.on, for a child who is not playing)?
  function inLittle(id) {
    var age = Loopy.kids.ageOf(id), v = null;
    try { v = localStorage.getItem(pre(id) + "loopy.little"); } catch (e) {}
    return age <= 5 && (v === "on" || (v !== "off" && age <= 4));
  }
  function switcher() {
    var little = document.documentElement.hasAttribute("data-little"), dlg = el("dialog", "kid-dialog kid-switch");
    dlg.setAttribute("aria-labelledby", "kid-switch-title");
    var form = el("form");
    form.method = "dialog";
    var h = el("h2", "", Loopy.t("kidsGroup"));
    h.id = "kid-switch-title";
    form.appendChild(h);
    var list = el("div", "kid-list");
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", Loopy.t("kidsGroup"));
    data.list.forEach(function (k) {
      // One line per child: the row that switches to them, and a round ✎ that changes their name, picture or age.
      var on = k.id === data.on, line = el("div", "kid-line"), b = el("button", "kid-row"), age = Loopy.ageText(Loopy.kids.ageOf(k.id));
      b.type = "button";
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", (on ? Loopy.t("kidPlaying", { name: Loopy.kids.label(k) }) : Loopy.kids.label(k)) + ", " + age);
      b.appendChild(el("span", "kid-pic", k.pic)).setAttribute("aria-hidden", "true");
      // The name with the age under it, so a long name has the whole row.
      var text = b.appendChild(el("span", "kid-row-text"));
      text.setAttribute("aria-hidden", "true");
      text.appendChild(el("span", "kid-row-name", Loopy.kids.label(k)));
      text.appendChild(el("span", "kid-row-age", age));
      if (on) b.appendChild(el("span", "kid-row-on", "✓")).setAttribute("aria-hidden", "true");
      b.addEventListener("click", function () {
        if (on) { dlg.close(); return; }
        // In Little mode, a child who is not in Little mode is a grown-up's step: the gate first.
        if (little && !inLittle(k.id)) Loopy.load("little").then(function () { Loopy.little.gate(function () { use(k.id); }); }, function () {});
        else use(k.id);
      });
      line.appendChild(b);
      // In Little mode the sheet only switches: no ✎ and no Add a child (those are for grown-ups).
      if (!little) {
        var pen = round("kid-line-edit", Loopy.t("kidChange", { name: Loopy.kids.label(k) }), "✎");
        pen.addEventListener("click", function () { dlg.close(); open(find(k.id)); });
        line.appendChild(pen);
      }
      list.appendChild(line);
    });
    form.appendChild(list);
    var foot = el("div", "kid-foot kid-switch-foot");
    if (data.list.length < MAX && !little) {
      var add = el("button", "kid-btn quiet", "+ " + Loopy.t("kidAdd"));
      add.type = "button";
      add.addEventListener("click", function () { dlg.close(); open(null); });
      foot.appendChild(add);
    }
    var no = el("button", "kid-btn quiet", Loopy.t("kidCancel"));
    no.type = "button";
    no.addEventListener("click", function () { dlg.close(); });
    foot.appendChild(no);
    form.appendChild(foot);
    dlg.appendChild(form);
    // A tap on the dark part outside the sheet closes it, like Esc.
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", function () { dlg.remove(); });
    document.body.appendChild(dlg);
    dlg.showModal();
    var now = list.querySelector('[aria-pressed="true"]');
    if (now) /** @type {HTMLElement} */ (now).focus();
  }

  // The "Kids" part of Settings: one row per child with ✎, then "Add a child".
  function settings() {
    var box = document.getElementById("kid-settings");
    if (!box || typeof HTMLDialogElement !== "function") return;
    box.className = "set-kids";
    box.textContent = "";
    var head = el("p", "set-head", Loopy.t("kidsHead"));
    box.appendChild(head);
    var rows = el("div", "kid-rows");
    data.list.forEach(function (k) {
      var b = el("button", "kid-row");
      b.type = "button";
      b.setAttribute("aria-label", Loopy.t("kidChange", { name: Loopy.kids.label(k) }));
      b.appendChild(el("span", "kid-pic", k.pic)).setAttribute("aria-hidden", "true");
      b.appendChild(el("span", "kid-row-name", Loopy.kids.label(k))).setAttribute("aria-hidden", "true");
      b.appendChild(el("span", "kid-row-edit", "✎")).setAttribute("aria-hidden", "true");
      b.addEventListener("click", function () { open(find(k.id)); });
      rows.appendChild(b);
    });
    if (data.list.length < MAX) {
      var add = el("button", "kid-row add");
      add.type = "button";
      add.appendChild(el("span", "kid-pic", "+")).setAttribute("aria-hidden", "true");
      add.appendChild(el("span", "kid-row-name", Loopy.t("kidAdd")));
      add.addEventListener("click", function () { open(null); });
      rows.appendChild(add);
    }
    box.appendChild(rows);
    box.appendChild(el("p", "kid-note", Loopy.t(data.list.length < 2 ? "kidsOne" : "kidsMany")));
  }
  // The child playing, next to ⚙ Settings on every page: their picture and name. A child with no
  // name (one child on a new device) shows only the picture. With one child, tapping it changes the
  // name or picture. With two or more children it gets a small ▾ and opens the "Who is playing?" sheet.
  // On the home page the chip is for phones (under 600px); tablets and up show the whole
  // "Who is playing?" row instead, and the home page's own style hides the chip there (.kid-chip.many).
  function chip() {
    var gear = document.getElementById("settings-toggle");
    if (!gear) return;
    var k = find(data.on), can = typeof HTMLDialogElement === "function", many = data.list.length > 1;
    // In Little mode a single child's chip opens nothing (changing the name is for grown-ups).
    var live = can && (many || !document.documentElement.hasAttribute("data-little"));
    var b = el(live ? "button" : "span", "kid-chip");
    b.appendChild(el("span", "kid-pic", k.pic)).setAttribute("aria-hidden", "true");
    if (k.name) b.appendChild(el("span", "kid-chip-name", k.name));
    else b.classList.add("pic-only");
    if (many) {
      b.classList.add("many");
      b.innerHTML += '<svg class="kid-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    }
    if (live) {
      /** @type {HTMLButtonElement} */ (b).type = "button";
      var name = Loopy.kids.label(k);
      b.setAttribute("aria-label", many ? Loopy.t("kidSwitch", { name: name }) : k.name ? Loopy.t("kidChange", { name: k.name }) : Loopy.t("kidEditAria"));
      b.setAttribute("aria-haspopup", "dialog");
      b.addEventListener("click", function () { if (many) switcher(); else open(find(data.on)); });
    } else if (!k.name && !can) b.hidden = true;
    if (!gear.closest(".bar-right")) {
      // Home: the star counter (when the page has one before ⚙), the chip and ⚙ Settings side by side
      // under the tagline, in the order of the game bar. On phones this is the one top row.
      var row = el("div", "kid-set-row"), star = gear.previousElementSibling;
      gear.parentNode.insertBefore(row, gear);
      if (star && star.classList.contains("star-chip")) row.appendChild(star);
      row.appendChild(b);
      row.appendChild(gear);
    } else gear.parentNode.insertBefore(b, gear);
  }
  function start() { build(); settings(); chip(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();

// Safe keeping: everything loopy saves ("loopy." keys in localStorage) is also copied to IndexedDB, a
// bigger browser store, and loopy asks the browser to keep it (persistent storage) once a child has
// stars, so it is not cleared by surprise when the device is low on space.
// localStorage stays the quick copy every page reads when it opens. If it was cleared but IndexedDB
// still has the copy, the copy comes back and the page reloads once. If IndexedDB is blocked (some
// private windows), loopy works from localStorage alone, as before.
// IndexedDB "loopy", store "kv": one row per localStorage key, the value as text.
(function () {
  var Loopy = window.Loopy, DB = "loopy", STORE = "kv", PRE = "loopy.", ASKED = "loopy.persistAsked";
  var db = null, ready = false, timer = null;
  // keep.done turns true once the IndexedDB copy was checked (and the page did not reload from it); the
  // event "loopy:kept" fires then. The home page waits for it before a first-visit welcome.
  var keep = Loopy.keep = /** @type {LoopyKeep} */ ({ db: false, persisted: false, done: false, soon: soon });
  var own = function (k) { return typeof k === "string" && k.indexOf(PRE) === 0; };
  function done() {
    if (keep.done) return;
    keep.done = true;
    try { window.dispatchEvent(new CustomEvent("loopy:kept")); } catch (e) {}
  }

  // null when the quick copy can't be read all the way through.
  function local() {
    var out = {};
    try {
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (own(k)) out[k] = localStorage.getItem(k); }
    } catch (e) { return null; }
    return out;
  }
  // Writes the whole quick copy to IndexedDB in one go, so the two always match.
  function copy() {
    timer = null;
    if (!db || !ready) return;
    try {
      var all = local();
      // A quick copy that can't be read, or has lost the list of children, never replaces the safe copy: the
      // safe copy is what brings everything back (see restore).
      if (!all || !all["loopy.kids"]) return;
      var tx = db.transaction(STORE, "readwrite"), st = tx.objectStore(STORE);
      st.clear();
      Object.keys(all).forEach(function (k) { st.put(all[k], k); });
    } catch (e) {}
  }
  // Called after something is saved. Many saves in a row make one copy.
  function soon() { if (db && ready && !timer) timer = setTimeout(copy, 400); }

  function ask() {
    var S = navigator.storage;
    if (!S || typeof S.persist !== "function") return;
    S.persisted().then(function (yes) {
      keep.persisted = yes;
      // Only once there is something worth keeping, and only once per device.
      var stars = Loopy.rewards ? Loopy.rewards.get().stars : 0;
      if (yes || (!stars && Loopy.kids.list().length < 2)) return;
      try { if (localStorage.getItem(ASKED)) return; localStorage.setItem(ASKED, "1"); } catch (e) { return; }
      return S.persist().then(function (got) { keep.persisted = got; });
    }).catch(function () {});
  }

  // Values from IndexedDB are only put back as loopy text keys; every part checks them again when it reads them.
  function restore(rows) {
    var n = 0;
    try {
      if (sessionStorage.getItem("loopy.restored")) return false;
      sessionStorage.setItem("loopy.restored", "1");
      Object.keys(rows).forEach(function (k) {
        if (own(k) && typeof rows[k] === "string" && rows[k].length <= 500000) { localStorage.setItem(k, rows[k]); n++; }
      });
    } catch (e) { return false; }
    return n > 0;
  }

  function start() {
    var req;
    try { req = indexedDB.open(DB, 1); } catch (e) { done(); return; }
    req.onupgradeneeded = function () { req.result.createObjectStore(STORE); };
    req.onerror = done;
    req.onblocked = done;
    req.onsuccess = function () {
      db = req.result;
      keep.db = true;
      var rows = {}, cur;
      try { cur = db.transaction(STORE, "readonly").objectStore(STORE).openCursor(); } catch (e) { done(); return; }
      cur.onerror = done;
      cur.onsuccess = function () {
        var c = cur.result;
        if (c) { rows[c.key] = c.value; c.continue(); return; }
        // localStorage lost its list of children but IndexedDB still has it: bring everything back.
        if (Loopy.kids.fresh && typeof rows["loopy.kids"] === "string" && restore(rows)) { location.reload(); return; }
        ready = true;
        copy();
        ask();
        done();
      };
    };
  }
  try { if (!window.indexedDB) { done(); return; } } catch (e) { done(); return; }
  // When the page is left, so the last saves are copied too.
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") copy(); });
  window.addEventListener("pagehide", copy);
  // After the page has loaded, so it does not slow the first paint.
  if (document.readyState === "complete") setTimeout(start, 0);
  else window.addEventListener("load", function () { setTimeout(start, 0); });
})();

// Carry on: each child's last game. A game page (one with a Last 5 row) saves its folder, e.g.
// "math/plus-minus/", per child in "loopy.last". The home page offers "Carry on" for it.
// Loopy.root is the site's address (where loopy.js is), used for links that open the home page.
(function () {
  var Loopy = window.Loopy, KEY = "loopy.last", PATH = /^[a-z0-9-]{1,30}\/[a-z0-9-]{1,40}\/$/;
  var me = /** @type {HTMLScriptElement} */ (document.currentScript);
  Loopy.root = me && me.src ? new URL(".", me.src).href : new URL(".", location.href).href;
  // Parts used now and then (Report a problem, the stars code, the worksheet) live in small files next to
  // loopy.js and load the first time they are needed, so every page starts with less code.
  // Loopy.load("report") is a promise that loopy-report.js is in (it loads the file once).
  /** @type {Record<string, Promise<void>>} */
  var parts = {};
  Loopy.load = function (name) {
    if (!parts[name]) parts[name] = new Promise(function (ok, no) {
      var s = document.createElement("script");
      s.src = Loopy.root + "loopy-" + name + ".js";
      s.onload = function () { ok(); };
      s.onerror = function () { delete parts[name]; s.remove(); no(new Error("loopy-" + name + ".js did not load")); };
      document.head.appendChild(s);
    });
    return parts[name];
  };
  // A saved folder when v is one (like "math/make-10"), else "".
  function cleanLast(v) { return typeof v === "string" && PATH.test(v) ? v : ""; }
  Loopy.last = {
    // The folder of the child's last game, or "" when there is none (or the saved text is not a folder).
    get: function () { return cleanLast(Loopy.store.get(KEY)); },
    clean: cleanLast
  };
  function mark() {
    // A game opened in a hidden frame (the grown-ups' practice sheet) is not where the child left off.
    if (!document.getElementById("last5") || window.top !== window) return;
    var here = new URL(".", location.href).href;
    if (here.indexOf(Loopy.root) !== 0) return;
    var rel = decodeURIComponent(here.slice(Loopy.root.length));
    if (PATH.test(rel) && Loopy.store.get(KEY) !== rel) Loopy.store.set(KEY, rel);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mark);
  else mark();
})();

// Family sync: off unless a grown-up turns it on in the home page's Settings (see src/loopy-sync.js).
// Loopy.syncHost is the family sync server (sync/README.md); empty means Family sync is not offered.
// tools/csp.py reads it from here and allows the pages to talk to that one server.
// When sync is on, loopy-sync.js loads after the page has shown and the browser is idle; when it is
// off, nothing more happens, so pages open exactly as fast as without it.
(function () {
  Loopy.syncHost = "loopy-sync.loopy-1e2.workers.dev";
  var on = false;
  // Also the way back from the sign-in card (#signin=back): loopy-sync.js says thank you.
  try { on = !!Loopy.syncHost && /"i":"[0-9a-f]{32}"|^#signin=back/.test(location.hash + (localStorage.getItem("loopy.sync") || "")); } catch (e) {}
  if (!on) return;
  var go = function () {
    var load = function () { Loopy.load("sync").catch(function () {}); };
    if (window.requestIdleCallback) requestIdleCallback(load, { timeout: 3000 }); else setTimeout(load, 500);
  };
  if (document.readyState === "complete") go(); else window.addEventListener("load", go);
})();

// Loopy themes: black is the default, the choice is remembered on this device.
(function () {
  var THEMES = [
    { id: "black",  name: "black",  bg: "#0a0a0c", dot: "#5b9dff" },
    { id: "sunny",  name: "sunny",  bg: "#fff8ec", dot: "#d4561f" },
    { id: "ocean",  name: "ocean",  bg: "#06263a", dot: "#4cc9f0" },
    { id: "candy",  name: "candy",  bg: "#fff0f6", dot: "#c2257a" },
    { id: "forest", name: "forest", bg: "#0f1f17", dot: "#8ce99a" },
    { id: "meadow", name: "meadow", bg: "#f6f9f7", dot: "#13744f" },
    { id: "contrast", name: "contrast", bg: "#000000", dot: "#ffffff" }
  ];
  var KEY = "loopy.theme";
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  // Clean (2026-11) became Meadow, the other calm light look: a saved "clean" moves over once.
  if (saved === "clean") { saved = "meadow"; try { localStorage.setItem(KEY, saved); } catch (e) {} }
  if (!THEMES.some(function (t) { return t.id === saved; })) saved = "black";
  document.documentElement.setAttribute("data-theme", saved);

  function build() {
    var box = document.getElementById("theme-picker");
    if (!box) return;
    box.className = "themes";
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", Loopy.t("theme"));
    THEMES.forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button";
      b.id = "theme-" + t.id;
      b.title = Loopy.t(t.name);
      b.setAttribute("aria-label", Loopy.t(t.name));
      b.style.setProperty("--sw-bg", t.bg);
      b.style.setProperty("--sw-dot", t.dot);
      b.addEventListener("click", function () {
        document.documentElement.setAttribute("data-theme", t.id);
        try { localStorage.setItem(KEY, t.id); } catch (e) {}
        sync();
      });
      box.appendChild(b);
    });
    sync();
  }
  function sync() {
    var cur = document.documentElement.getAttribute("data-theme");
    THEMES.forEach(function (t) {
      var b = document.getElementById("theme-" + t.id);
      if (b) b.setAttribute("aria-pressed", String(t.id === cur));
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();

// "Easier to read": one font with clear letter shapes (Atkinson Hyperlegible Next) for all text.
// An on/off pill after the color themes in Settings; the choice is remembered on this device.
// A page only loads the font file when it is on (see the end of loopy.css).
(function () {
  var KEY = "loopy.font";
  var on = false;
  try { on = localStorage.getItem(KEY) === "easy"; } catch (e) {}
  var root = document.documentElement;
  if (on) root.setAttribute("data-font", "easy");
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 16 2.5-7.3a1 1 1 0 1 1.9 0L22 16"/><path d="M15.7 14h5.6"/><path d="m2 16 4-9.7a.5.5 0 0 1 .9 0L11 16"/><path d="M3.3 13h6.4"/></svg>';
  function sync(b, state) {
    b.setAttribute("aria-pressed", String(on));
    state.textContent = Loopy.t(on ? "easyOn" : "easyOff");
  }
  function build() {
    var themes = document.getElementById("theme-picker");
    if (!themes || document.getElementById("font-toggle")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "font-toggle";
    b.className = "read-toggle";
    b.innerHTML = ICON;
    var label = document.createElement("span");
    label.textContent = Loopy.t("easyRead");
    b.appendChild(label);
    var state = document.createElement("b");
    state.setAttribute("aria-hidden", "true");
    b.appendChild(state);
    b.addEventListener("click", function () {
      on = !on;
      if (on) root.setAttribute("data-font", "easy"); else root.removeAttribute("data-font");
      try { localStorage.setItem(KEY, on ? "easy" : "normal"); } catch (e) {}
      sync(b, state);
    });
    themes.parentNode.insertBefore(b, themes.nextSibling);
    sync(b, state);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();

// Loopy age picker: games use the age to pick their difficulty.
// The default age comes from a birth month of August 2018 and goes up by itself each year.
(function () {
  var BIRTH_YEAR = 2018, BIRTH_MONTH = 8;
  var MIN = 3, MAX = 16, KEY = "loopy.ageOffset";
  var clamp = function (n) { return Math.max(MIN, Math.min(MAX, n)); };

  function defaultAge() {
    var d = new Date();
    var a = d.getFullYear() - BIRTH_YEAR;
    if (d.getMonth() + 1 < BIRTH_MONTH) a--;
    return clamp(a);
  }
  // A changed age is saved as years above or below the default, so it still goes up each birthday.
  var offset = parseInt(window.Loopy.store.get(KEY), 10) || 0;
  var age = clamp(defaultAge() + offset);

  var Loopy = window.Loopy = window.Loopy || /** @type {Loopy} */ ({});
  Loopy.defaultAge = defaultAge;
  Loopy.getAge = function () { return age; };
  // "Age 8", and "Age 16+" at the top step: 16 stands for 16 and older, the games have no harder level above it.
  Loopy.ageText = function (n) { return Loopy.t(n >= MAX ? "ageTop" : "ageLabel", { n: n }); };
  Loopy.setAge = function (n) {
    n = clamp(n);
    if (n === age) return;
    age = n;
    Loopy.store.set(KEY, String(age - defaultAge()));
    sync();
    window.dispatchEvent(new CustomEvent("loopy:age", { detail: age }));
  };

  function build() {
    var box = document.getElementById("age-picker");
    if (!box) return;
    box.className = "age-picker";
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", Loopy.t("ageGroup"));
    box.textContent = "";
    [["age-down", "younger", "\u2212"], ["age-label"], ["age-up", "older", "+"]].forEach(function (d) {
      var el = document.createElement(d.length > 1 ? "button" : "span");
      el.id = d[0];
      if (d.length > 1) { /** @type {HTMLButtonElement} */ (el).type = "button"; el.setAttribute("aria-label", Loopy.t(d[1])); el.textContent = d[2]; }
      else el.setAttribute("aria-live", "polite");
      box.appendChild(el);
    });
    document.getElementById("age-down").addEventListener("click", function () { Loopy.setAge(age - 1); });
    document.getElementById("age-up").addEventListener("click", function () { Loopy.setAge(age + 1); });
    sync();
  }
  function sync() {
    var l = document.getElementById("age-label");
    if (!l) return;
    l.textContent = Loopy.ageText(age);
    /** @type {HTMLButtonElement} */ (document.getElementById("age-down")).disabled = age <= MIN;
    /** @type {HTMLButtonElement} */ (document.getElementById("age-up")).disabled = age >= MAX;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();

// Little mode: a picture home and games for a child who cannot read yet (ages 3 to 5). On from age 3 and 4 by
// itself, offered at 5 (Settings, "Little home"), never from 6. Saved per child as "on" or "off"; anything else
// means by age, and an "on" kept from a younger age is ignored at 6 and up. <html data-little> is "home" on the
// home page (the normal page stays hidden until the Little home is built, src/loopy-little.js) and "on" on other
// pages. It is gone while a grown-up has the grown-up view open (sessionStorage "loopy.grownup", ten minutes).
(function () {
  var KEY = "loopy.little", html = document.documentElement, me = /** @type {HTMLScriptElement} */ (document.currentScript);
  var home = !!me && !!me.src && new URL(".", me.src).pathname === location.pathname.replace(/index\.html$/, "");
  function saved() { var v = Loopy.store.get(KEY); return v === "on" || v === "off" ? v : null; }
  function on() { var a = Loopy.getAge(), v = saved(); return a <= 5 && (v === "on" || (v === null && a <= 4)); }
  // The grown-up view lasts ten minutes from the stamp (a stamp from the future does not count).
  function left() { try { var d = Date.now() - (+sessionStorage.getItem("loopy.grownup") || 0); return d >= 0 && d < 6e5 ? 6e5 - d : 0; } catch (e) { return 0; } }
  function grown() { return left() > 0; }
  // Only the home and the Little games are for a child in Little mode; any other page goes back to the Little home.
  var LITTLE_PAGE = /\/(?:count-along|colours)\/(?:index\.html)?$/;
  function target() { return on() && !grown() ? (home ? "home" : "on") : ""; }
  function mark() {
    var m = target();
    if (m) html.setAttribute("data-little", m); else html.removeAttribute("data-little");
    return m;
  }
  // Something changed (the age, the choice here or in another window). The home page starts afresh when its look
  // flips, but not under an open sheet (the welcome sheet reloads when it closes).
  function change() {
    if (!home) mark();
    else if (target() !== (html.getAttribute("data-little") || "") && !document.querySelector("dialog[open]")) location.reload();
  }
  Loopy.little = { KEY: KEY, on: on, saved: saved, grown: grown, left: left, isHome: home, set: function (v) { Loopy.store.set(KEY, v === "on" ? "on" : "off"); change(); } };
  window.addEventListener("loopy:age", change);
  Loopy.store.watch(KEY, change);
  // A Little child gets no install banner (a grown-up's step); the home page also keeps the event for Settings.
  window.addEventListener("beforeinstallprompt", function (e) { if (html.hasAttribute("data-little")) e.preventDefault(); });
  var m0 = mark();
  if (m0 === "on" && !LITTLE_PAGE.test(location.pathname)) {
    // A normal page (a game, Progress, Help, the German home) is for grown-ups: Little mode goes to the Little home.
    location.replace(Loopy.root);
  } else if (m0 === "home") {
    // Never a blank page for a failed load: then the normal home shows. A part that is only slow is waited for,
    // so a Little child never gets the normal home with its Settings for a moment.
    Loopy.load("little").catch(function () { if (!document.getElementById("little-home")) { html.removeAttribute("data-little"); window.dispatchEvent(new Event("loopy:little")); } });
  }
})();

// Loopy sounds: short tones made in the browser (no files). The mute choice is remembered.
(function () {
  var KEY = "loopy.sound", on = true, ac = null, idle = 0;
  try { on = localStorage.getItem(KEY) !== "off"; } catch (e) {}
  // The sound chip sleeps a second after the last tone. On iPhones a voice read while it is awake
  // sounds muffled and broken, and sleeping saves battery. play() wakes it again.
  function rest() { clearTimeout(idle); idle = setTimeout(function () { try { if (ac.state === "running") ac.suspend(); } catch (e) {} }, 1200); }
  var TUNES = {
    right: [[660, 0, .12], [880, .09, .16]],
    wrong: [[330, 0, .16], [262, .13, .22]],
    cheer: [[523, 0, .12], [659, .1, .12], [784, .2, .2]],
    badge: [[523, 0, .12], [659, .1, .12], [784, .2, .12], [1047, .3, .35]]
  };
  function play(kind) {
    if (!on || !TUNES[kind]) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === "suspended") ac.resume();
      var t0 = ac.currentTime + 0.01;
      TUNES[kind].forEach(function (n) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = kind === "wrong" ? "sine" : "triangle";
        o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, t0 + n[1]);
        g.gain.exponentialRampToValueAtTime(kind === "wrong" ? 0.12 : 0.18, t0 + n[1] + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + n[2]);
        o.connect(g).connect(ac.destination);
        o.start(t0 + n[1]); o.stop(t0 + n[1] + n[2] + 0.05);
      });
      rest();
    } catch (e) {}
  }
  var ON_ICON = '<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4A.7.7 0 0 0 11 19.3z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.7"/>';
  var OFF_ICON = '<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4A.7.7 0 0 0 11 19.3z"/><path d="m16.5 14.5 5-5"/><path d="m16.5 9.5 5 5"/>';
  function sync() {
    var b = document.getElementById("sound-toggle");
    if (!b) return;
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (on ? ON_ICON : OFF_ICON) + "</svg>";
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", Loopy.t(on ? "soundOn" : "soundOff"));
    b.title = Loopy.t(on ? "soundOn" : "soundOff");
  }
  function build() {
    var b = /** @type {HTMLButtonElement} */ (document.getElementById("sound-toggle"));
    if (!b) return;
    b.type = "button";
    b.className = "sound-toggle";
    b.addEventListener("click", function () {
      on = !on;
      try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) {}
      sync();
      play("right");
    });
    sync();
  }
  var Loopy = window.Loopy = window.Loopy || /** @type {Loopy} */ ({});
  Loopy.sound = { play: play, isOn: function () { return on; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();

// Read aloud: a speaker button on the question reads it out with the device's own voice,
// in English or German to match the page. Nothing is downloaded. If the browser has no voice,
// neither the button nor the setting shows.
// "Read aloud" in Settings shows the button and reads each new question by itself (only while
// the sound is on). It starts on for ages 5 to 7 and off from age 8. A changed choice is remembered.
// A game calls Loopy.speech.question({ host: card, text: function () { return "What is 4 plus 3?"; } })
// once, then Loopy.speech.read() each time a new question shows. The button sits in the host's top
// right corner; with inline: true it sits after the host's text instead (for a one-line prompt).
// lang() (optional) gives "en" or "de" when the text is not in the page's language (a "Words in" setting).
(function () {
  var Loopy = window.Loopy;
  var KEY = "loopy.readAloud", OLDEST_ON = 7;
  var can = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  var choice = null, opts = null, btn = null, toggle = null, tapped = false, talking = null;
  var v = Loopy.store.get(KEY); if (v === "on" || v === "off") choice = v;
  var SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4A.7.7 0 0 0 11 19.3z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.7"/></svg>';

  Loopy.addStrings({
    en: { readAloud: "Read aloud", readOn: "On", readOff: "Off", readQuestion: "Read the question aloud", whatIs: "What is {q}?", orWord: "or" },
    de: { readAloud: "Vorlesen", readOn: "An", readOff: "Aus", readQuestion: "Frage vorlesen", whatIs: "Wie viel ist {q}?", orWord: "oder" }
  });

  function isOn() { return choice ? choice === "on" : Loopy.getAge() <= OLDEST_ON; }
  function voices() { try { return speechSynthesis.getVoices() || []; } catch (e) { return []; } }
  function hasVoice() { return can && voices().length > 0; }
  // An English or German voice for the page's language. Some phones write "de_DE" instead of "de-DE".
  function voiceFor(lang) {
    var list = voices().map(function (v) { return { v: v, l: String(v.lang).toLowerCase().replace("_", "-") }; });
    var mine = list.filter(function (x) { return x.l === lang || x.l.indexOf(lang + "-") === 0; });
    // A child in Little mode gets a voice that stays on the device when there is one: an online voice sends the words away.
    var local = mine.filter(function (x) { return x.v.localService; });
    if (local.length && Loopy.little && Loopy.little.on()) mine = local;
    var pick = mine.filter(function (x) { return x.v.default; })[0] || mine.filter(function (x) { return x.v.localService; })[0] || mine[0];
    return pick ? pick.v : null;
  }
  function say(text) {
    if (!hasVoice() || !text) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      var lang = opts && opts.lang ? opts.lang() : Loopy.lang;
      u.lang = lang === "de" ? "de-DE" : "en-US";
      var v = voiceFor(lang);
      if (v) u.voice = v;
      u.rate = 0.9;
      talking = u;
      if (btn) btn.classList.add("speaking");
      u.onend = u.onerror = function () { if (talking === u && btn) btn.classList.remove("speaking"); };
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  function sync() {
    var show = hasVoice();
    if (btn) btn.hidden = !show || !isOn();
    if (toggle) {
      toggle.hidden = !show;
      toggle.setAttribute("aria-pressed", String(isOn()));
      toggle.lastChild.textContent = Loopy.t(isOn() ? "readOn" : "readOff");
    }
  }
  // The Read aloud pill in Settings, right after the sound toggle: a speaker, "Read aloud" and an On or Off tag.
  function pill(onTap) {
    var sound = document.getElementById("sound-toggle");
    if (!sound) return null;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "read-toggle";
    b.className = "read-toggle";
    // No aria-label: the visible "Read aloud" names the button (the On/Off tag is aria-hidden; aria-pressed says the state).
    // WebKit's axe run flags a label that does not hold all the visible text, Chromium's does not; one name serves both.
    b.innerHTML = SPEAKER;
    var label = document.createElement("span");
    label.textContent = Loopy.t("readAloud");
    b.appendChild(label);
    var state = document.createElement("b");
    state.setAttribute("aria-hidden", "true");
    b.appendChild(state);
    b.addEventListener("click", onTap);
    sound.parentNode.insertBefore(b, sound.nextSibling);
    return b;
  }
  function build() {
    if (!opts || !can) return;
    // Browsers only let a page speak after a tap or key press.
    ["pointerdown", "keydown"].forEach(function (k) { document.addEventListener(k, function () { tapped = true; }, true); });
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "read-btn" + (opts.inline ? " inline" : "");
    btn.setAttribute("aria-label", Loopy.t("readQuestion"));
    btn.title = Loopy.t("readQuestion");
    btn.innerHTML = SPEAKER;
    btn.addEventListener("click", function () { say(opts.text()); });
    if (!opts.inline) opts.host.classList.add("read-host");
    opts.host.appendChild(btn);

    toggle = pill(function () {
      choice = isOn() ? "off" : "on";
      Loopy.store.set(KEY, choice);
      sync();
      if (isOn()) say(opts.text()); else speechSynthesis.cancel();
    });
    // Some browsers load their voices a moment after the page.
    try { speechSynthesis.addEventListener("voiceschanged", sync); } catch (e) {}
    window.addEventListener("loopy:age", sync);
    window.addEventListener("pagehide", function () { try { speechSynthesis.cancel(); } catch (e) {} });
    sync();
  }

  Loopy.speech = {
    // Reads text now with the voice for the page's language (Little mode's speaker buttons; they are a tap, so the browser allows it).
    say: say,
    question: function (o) {
      opts = o;
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
      else build();
    },
    // The same pill for a game that keeps its own read-aloud setting (Sound Spell, Spell It, Word Match):
    // o.isOn() says whether it is on, o.set(on) saves a change. Returns a function that refreshes the pill.
    toggle: function (o) {
      var b = can && pill(function () { o.set(!o.isOn()); refresh(); });
      function refresh() {
        if (!b) return;
        b.hidden = !hasVoice();
        b.setAttribute("aria-pressed", String(o.isOn()));
        b.lastChild.textContent = Loopy.t(o.isOn() ? "readOn" : "readOff");
      }
      try { speechSynthesis.addEventListener("voiceschanged", refresh); } catch (e) {}
      refresh();
      return refresh;
    },
    // Reads the new question by itself when Read aloud and the sound are on.
    read: function () {
      if (!opts || !btn) return;
      if (!isOn() || !Loopy.sound.isOn() || !tapped) { try { speechSynthesis.cancel(); } catch (e) {} return; }
      say(opts.text());
    }
  };
})();

// Loopy rewards: a star for every right answer, badges for star totals, confetti for streaks.
// More badges: for the best streak (10, 20, 50 in a row, in any game), for how many different games
// were played (5, 10, all), and "Brave" for 10 in a row on a level above the age's start level.
// Progress is kept in this browser's localStorage (no account, nothing sent anywhere) as
// { stars, best: { game: best streak }, played: [game, ...], brave: true, b, c }.
// Stars per device (since Dec 2026): c is { device id: stars earned on that device }, b the stars from before,
// and stars is always b + every c. Joining two copies (Family sync, a stars code, another tab) takes the bigger
// b and, device by device, the bigger count, so stars earned on two devices at the same time add up, and the
// same copy read twice adds nothing. A copy without c (saved before, or by a device not updated yet) only
// lifts the total to its own number, as the bigger number won before.
(function () {
  var KEY = "loopy.rewards";
  // Star badges: [stars, color number]. The name is the string "b" + stars.
  /** @type {any[]} */
  var BADGES = [[10, 3], [25, 1], [50, 2], [100, 4], [150, 5], [200, 3], [250, 5], [300, 1], [400, 2], [500, 1], [750, 4], [1000, 2], [1500, 3], [2000, 5], [3000, 1], [5000, 4]]
    .map(function (b) { return { stars: b[0], key: "b" + b[0], color: "--c" + b[1] }; });
  // More badges: [kind, how many, name key, color]. kind "streak" needs the best streak in any game,
  // "games" the number of different games played, "brave" the brave flag.
  /** @type {any[]} */
  var EXTRA = [["streak", 10, "s10", 4], ["streak", 20, "s20", 2], ["streak", 50, "s50", 1], ["games", 5, "e5", 3], ["games", 10, "e10", 5], ["games", 15, "eAll", 2], ["brave", 1, "brave", 1]]
    .map(function (b) { return { kind: b[0], n: b[1], key: b[2], color: "--c" + b[3] }; });
  var STREAKS = [5, 10, 15, 20, 30, 50];
  var STAR_PATH = "M11.5 2.3a.5.5 0 0 1 .9 0l2.3 4.7a2.1 2.1 0 0 0 1.6 1.2l5.2.8a.5.5 0 0 1 .3.9l-3.7 3.6a2.1 2.1 0 0 0-.6 1.9l.9 5.1a.5.5 0 0 1-.8.6l-4.6-2.4a2.1 2.1 0 0 0-2 0L6.4 21a.5.5 0 0 1-.8-.6l.9-5.1a2.1 2.1 0 0 0-.6-1.9L2.2 9.8a.5.5 0 0 1 .3-.9l5.2-.8a2.1 2.1 0 0 0 1.6-1.2z";

  var data = { stars: 0, best: {}, played: [], brave: false, b: 0, c: {} }, upOwed = false;
  var cheeredBest = {}; // one "new best" cheer per run
  var owed = []; // badges earned on the same answer as another card, cheered on the next right answer
  var last = null; // the last answer on this page, for "Report a problem"
  var MAX_STARS = 1000000, GAMES = window.Loopy.GAMES;
  var num = function (n) { return window.Loopy.whole(n, MAX_STARS); };
  // This device's id for c, made at its first star and kept for the whole device in "loopy.device".
  var MAX_DEV = 64, DEV = /^[0-9a-z]{6,12}$/, device = null;
  function me() {
    try { device = device || localStorage.getItem("loopy.device"); } catch (e) {}
    if (!DEV.test(device)) {
      device = (Math.random().toString(36) + "000000").slice(2, 12);
      try { localStorage.setItem("loopy.device", device); } catch (e) {}
    }
    return device;
  }
  var perDevice = function (c) { return !!c && typeof c === "object" && !Array.isArray(c); };
  // Only known games and sane numbers are kept, whatever the stored text says.
  function clean(raw) {
    var out = { stars: 0, best: {}, played: [], brave: false, b: 0, c: {} };
    if (!raw || typeof raw !== "object") return out;
    out.stars = num(raw.stars);
    var b = raw.best && typeof raw.best === "object" ? raw.best : {};
    GAMES.forEach(function (g) { if (b[g] !== undefined) out.best[g] = num(b[g]); });
    var p = Array.isArray(raw.played) ? raw.played : [];
    GAMES.forEach(function (g) { if (g !== "daily-mix" && p.indexOf(g) !== -1) out.played.push(g); });
    out.brave = raw.brave === true;
    // At most MAX_DEV devices: this one and the biggest counts. The stars of any left out stay in the total, as b grows to keep it.
    var c = perDevice(raw.c) ? raw.c : null, sum = 0;
    Object.keys(c || {}).filter(function (k) { return DEV.test(k) && num(c[k]); })
      .sort(function (x, y) { return (y === device ? 1 : 0) - (x === device ? 1 : 0) || num(c[y]) - num(c[x]); }).slice(0, MAX_DEV)
      .forEach(function (k) { out.c[k] = num(c[k]); sum += out.c[k]; });
    // Saved before stars per device (no c): every star so far is the base. stars never drops below what was saved.
    out.b = Math.max(c ? num(raw.b) : 0, out.stars - sum);
    out.stars = Math.min(out.b + sum, MAX_STARS);
    return out;
  }
  // Two copies of a child's rewards made one (see the top). mine is what this device has, got the other copy.
  // A copy without c only lifts the total to its own stars (clean grows b for that).
  function join(mine, got) {
    var out = clean(mine), g = clean(got);
    if (got && perDevice(got.c)) {
      out.b = Math.max(out.b, g.b);
      Object.keys(g.c).forEach(function (k) { out.c[k] = Math.max(out.c[k] || 0, g.c[k]); });
    }
    // The whole total before clean, so a count left out past MAX_DEV still stays in it.
    out.stars = Object.keys(out.c).reduce(function (n, k) { return n + out.c[k]; }, out.b);
    out.stars = Math.max(out.stars, g.stars);
    GAMES.forEach(function (k) { if (g.best[k] > (out.best[k] || 0)) out.best[k] = g.best[k]; });
    out.played = out.played.concat(g.played);
    out.brave = out.brave || g.brave;
    return clean(out);
  }
  try { data = clean(JSON.parse(window.Loopy.store.get(KEY))); } catch (e) {}
  function save() { window.Loopy.store.set(KEY, JSON.stringify(data)); }
  // Another window earned stars: take its numbers in, and keep the higher one of anything both know.
  function take(text) {
    data = join(data, JSON.parse(text));
    updateChips();
  }
  window.Loopy.store.watch(KEY, take);

  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Confetti drawn on a full-screen canvas that removes itself when done.
  function confetti(amount) {
    if (reduced) return;
    var c = document.createElement("canvas");
    c.className = "loopy-confetti";
    document.body.appendChild(c);
    var ctx = c.getContext("2d"), dpr = window.devicePixelRatio || 1;
    var W = c.width = innerWidth * dpr, H = c.height = innerHeight * dpr;
    var css = getComputedStyle(document.documentElement);
    var colors = ["--c1", "--c2", "--c3", "--c4", "--c5"].map(function (v) { return css.getPropertyValue(v).trim() || "#ffd23f"; });
    var bits = [];
    for (var i = 0; i < amount; i++) {
      var fromLeft = i % 2 === 0;
      bits.push({
        x: fromLeft ? 0 : W, y: H * 0.75,
        vx: (fromLeft ? 1 : -1) * (6 + Math.random() * 10) * dpr, vy: -(12 + Math.random() * 14) * dpr,
        w: (6 + Math.random() * 6) * dpr, h: (8 + Math.random() * 8) * dpr,
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, color: colors[i % colors.length], star: i % 6 === 0
      });
    }
    var start = performance.now();
    (function frame(t) {
      ctx.clearRect(0, 0, W, H);
      var alive = false;
      bits.forEach(function (b) {
        b.vy += 0.45 * dpr; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.r += b.vr;
        if (b.y < H + 40) alive = true;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.color;
        if (b.star) { var s = b.h / 12; ctx.scale(s, s); ctx.translate(-12, -12); ctx.fill(new Path2D(STAR_PATH)); }
        else ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.restore();
      });
      if (alive && t - start < 4500) requestAnimationFrame(frame); else c.remove();
    })(start);
  }

  // A big friendly message in the middle of the screen.
  // actions: buttons for a big card, e.g. [{ label: "Make it harder", fn: ... }]. A big card always has one.
  // calm: no confetti, for a card that is not a cheer (the "a bit easier" offer).
  function celebrate(title, text, big, actions, calm) {
    // Little mode: never a card with a button that covers the game, only a calm toast that fades by itself.
    if (document.documentElement.hasAttribute("data-little")) big = false;
    var old = document.querySelector(".loopy-cheer");
    if (old) old.remove();
    var el = document.createElement("div");
    el.className = "loopy-cheer" + (big ? " big" : "");
    el.setAttribute("role", "status");
    el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + STAR_PATH + '"/></svg><strong></strong><span></span>' +
      (big ? '<div class="cheer-actions"></div>' : "");
    el.querySelector("strong").textContent = title;
    el.querySelector("span").textContent = text;
    document.body.appendChild(el);
    var close = function () { el.classList.add("out"); setTimeout(function () { el.remove(); }, 250); };
    if (big) {
      // The card takes focus; when it closes, focus goes back to where the child was.
      var back = /** @type {HTMLButtonElement} */ (document.activeElement);
      close = function () {
        el.classList.add("out"); setTimeout(function () { el.remove(); }, 250);
        if (back && back !== document.body && document.contains(back) && !back.disabled) back.focus({ preventScroll: true });
      };
      var row = el.querySelector(".cheer-actions");
      (actions || [{ label: Loopy.t("yay") }]).forEach(function (a, i) {
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = a.label;
        if (i > 0) b.className = "quiet";
        b.addEventListener("click", function () { close(); if (a.fn) a.fn(); });
        row.appendChild(b);
      });
      /** @type {HTMLElement} */ (row.firstChild).focus({ preventScroll: true });
    }
    else setTimeout(close, 2200);
    if (!calm) confetti(big ? 160 : 70);
  }

  // Screen readers: after each answer, read the game's feedback line (or "Right!" / "Not quite.").
  // A hidden live region does this, so games do not need aria-live on their feedback, and the
  // tap hints that fill the line between problems are not read out every time.
  var said = null;
  function announce(right) {
    gate(1);   // every answer, right or wrong, comes through here: count it for the sign-in card
    if (!said) {
      said = document.createElement("div");
      said.className = "loopy-sr";
      said.setAttribute("aria-live", "polite");
      document.body.appendChild(said);
    }
    setTimeout(function () {
      var fb = document.getElementById("feedback");
      if (fb && fb.getAttribute("aria-live")) return; // the page reads its own feedback
      var text = fb ? fb.textContent.trim() : "";
      said.textContent = text || Loopy.t(right ? "correct" : "notQuite");
    }, 80);
  }

  BADGES.forEach(function (b) { Object.defineProperty(b, "name", { get: function () { return Loopy.t(b.key); } }); });
  EXTRA.forEach(function (b) {
    Object.defineProperty(b, "name", { get: function () { return Loopy.t(b.key); } });
    Object.defineProperty(b, "text", { get: function () { return Loopy.t(b.kind + "Text", { n: b.n }); } }); // what earns it
  });
  function badgeFor(stars) { var got = null; BADGES.forEach(function (b) { if (stars >= b.stars) got = b; }); return got; }
  function nextBadge(stars) { for (var i = 0; i < BADGES.length; i++) if (stars < BADGES[i].stars) return BADGES[i]; return null; }
  function bestStreak() { var m = 0; Object.keys(data.best).forEach(function (g) { m = Math.max(m, data.best[g]); }); return m; }
  // The games this child has played. A device from before this list had one fills it from the answer log once.
  function played() {
    if (!data.played.length && Loopy.log) {
      var days = Loopy.log.get().days, seen = {};
      Object.keys(days).forEach(function (d) { Object.keys(days[d]).forEach(function (g) { if (days[d][g][0] > 0) seen[g] = true; }); });
      data.played = GAMES.filter(function (g) { return g !== "daily-mix" && seen[g]; });
      if (data.played.length) save();
    }
    return data.played;
  }
  function hasExtra(b) {
    return b.kind === "streak" ? bestStreak() >= b.n : b.kind === "games" ? played().length >= b.n : data.brave;
  }
  function showBest(game) {
    var el = document.getElementById("set-best");
    if (el) el.textContent = Loopy.t("bestStreak", { n: data.best[game] || 0 });
  }

  function updateChips() {
    document.querySelectorAll("[data-loopy-stars]").forEach(function (n) { n.textContent = String(data.stars); });
    // The counter's name for screen readers says whose stars and how many: "Dio's stars: 12".
    document.querySelectorAll(".star-chip[data-stars-label]").forEach(function (c) { c.setAttribute("aria-label", c.getAttribute("data-stars-label") + ": " + data.stars); });
  }

  // "+1" star: flies from where the child tapped (or the feedback line) to the star counter,
  // so they see where their stars come from. With reduced motion the counter only bumps.
  var lastTap = null;
  document.addEventListener("pointerdown", function (e) { lastTap = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
  function bump(chip) { chip.classList.remove("bump"); void chip.offsetWidth; chip.classList.add("bump"); }
  function fly() {
    var chip = document.getElementById("star-chip");
    if (!chip || !chip.getClientRects().length) return;
    if (reduced) { bump(chip); return; }
    var from = lastTap && Date.now() - lastTap.t < 1500 ? lastTap : null;
    if (!from) {
      var box = document.getElementById("feedback") || document.activeElement;
      var r = box && box.getClientRects().length ? box.getBoundingClientRect() : null;
      from = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 };
    }
    var to = chip.getBoundingClientRect();
    var el = document.createElement("div");
    el.className = "loopy-plus";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = '+1 <svg viewBox="0 0 24 24"><path d="' + STAR_PATH + '"/></svg>';
    el.style.left = from.x + "px";
    el.style.top = from.y + "px";
    document.body.appendChild(el);
    void el.offsetWidth;
    el.style.left = (to.left + to.width / 2) + "px";
    el.style.top = (to.top + to.height / 2) + "px";
    el.style.scale = "0.6";
    el.style.opacity = "0";
    setTimeout(function () { el.remove(); bump(chip); }, 750);
  }

  // The sign-in card on loopykids.de (issue #415). GATE: "off", "soft" (Not now keeps playing) or "hard" (no way past it). GATE_HOST:
  // where it runs (that one name, not www). "loopy.gate" = { n: answers, next: ask at this many } is for the device (not per child, never synced) and is written
  // straight back, so two tabs need no watch. The card is in loopy-sync.js, which loads only when it is due; its gate() checks the
  // sign-in, whether the page is busy and whether the card is up, and does nothing if so (the next answer tries again).
  var GATE = "soft", GATE_HOST = "loopykids.de";
  // Without count nothing is counted: a hard game page that opens with a card due asks at once, so a reload does not get past it.
  function gate(count, g) {   // count: 1 for an answer, nothing for a hard game page opening; g: the saved numbers
    if (GATE === "off" || location.hostname !== GATE_HOST || window.top !== window || Loopy.little.on()) return;
    try { g = JSON.parse(localStorage.getItem("loopy.gate")); } catch (e) {}
    g = { n: Loopy.whole(g && g.n, 1e9) + (count ? 1 : 0), next: Loopy.whole(g && g.next, 1e9) || 5 };
    try { if (count) localStorage.setItem("loopy.gate", JSON.stringify(g)); } catch (e) { return; }
    // After the answer's feedback has shown.
    if (g.n >= g.next) setTimeout(function () { Loopy.load("sync").then(function () { Loopy.sync.gate(/** @type {"soft" | "hard"} */ (GATE)); }, function () {}); }, 1500);
  }

  var Loopy = window.Loopy = window.Loopy || /** @type {Loopy} */ ({});
  Loopy.rewards = {
    BADGES: BADGES, STAR_PATH: STAR_PATH,
    get: function () { return data; },
    clean: clean, join: join, // used by Loopy.backup and Family sync
    // The last answer on this page: { ok: true } or { ok: false, d: { q, a, y, k } }, or null before the first one.
    last: function () { return last; },
    badgeFor: badgeFor, nextBadge: nextBadge, confetti: confetti, celebrate: celebrate,
    // The streak, games and brave badges, each with got: true when earned.
    extra: function () { return EXTRA.map(function (b) { return { key: b.key, name: b.name, text: b.text, color: b.color, got: hasExtra(b) }; }); },
    bestStreak: bestStreak, played: played,
    // Call after a wrong answer, with the game's name.
    // detail: optional { q: "52 − 17", a: "35", y: "45", k: "sub-rg" } for the grown-ups' progress page (see Loopy.log).
    wrong: function (game, detail) {
      last = { ok: false, d: detail && typeof detail === "object" ? detail : null };
      if (Loopy.retry) Loopy.retry.missed(game, last.d);
      if (Loopy.recent) Loopy.recent.add(game, false);
      if (Loopy.log) Loopy.log.add(game, false, detail);
      Loopy.sound.play("wrong");
      announce(false);
      if (Loopy.hint) Loopy.hint.done();
      if (Loopy.levels) Loopy.levels.stuck(game);
    },
    // Call after each right answer with the current streak.
    // kind: what kind of problem it was ("sub-rg"), the same as k in a wrong detail, so the grown-ups' page
    // can count right answers per kind too. It may come third: correct("make-10", streak, "mk-100").
    // harder: leave out, and the game goes up a level by itself when the child is ready (Loopy.levels.up);
    // null turns that off for this answer, e.g. during a timed round.
    correct: function (game, streak, harder, kind) {
      if (typeof harder === "string") { kind = harder; harder = undefined; }
      if (harder === undefined && Loopy.levels) harder = Loopy.levels.harder();
      last = { ok: true, d: null };
      if (Loopy.retry) Loopy.retry.fixed(game);
      if (Loopy.recent) Loopy.recent.add(game, true);
      if (Loopy.log) Loopy.log.add(game, true, kind ? { k: kind } : null);
      // Read what is saved first: another window may have saved a star whose message has not arrived yet.
      try { var now = window.Loopy.store.get(KEY); if (now) take(now); } catch (e) { /* keep this window's numbers */ }
      var before = badgeFor(data.stars), had = EXTRA.map(hasExtra);
      var id = me();
      data.c[id] = (data.c[id] || 0) + 1;
      data.stars++;
      data = clean(data);
      if (streak <= 1) cheeredBest[game] = false;
      var newBest = streak > (data.best[game] || 0);
      if (newBest) { data.best[game] = streak; showBest(game); }
      if (game !== "daily-mix" && played().indexOf(game) === -1) data.played.push(game);
      if (streak === 10 && Loopy.levels) { var lv = Loopy.levels.get(); if (lv && lv.at > lv.base) data.brave = true; }
      save(); updateChips(); fly();
      announce(true);
      if (Loopy.hint) Loopy.hint.done();
      var after = badgeFor(data.stars);
      if (after && after !== before) owed.push([after.name, Loopy.t("badgeText", { n: data.stars })]);
      EXTRA.forEach(function (b, i) { if (!had[i] && hasExtra(b)) owed.push([b.name, b.text]); });
      // Ready for the next level: 10 in a row, or 18 of the last 20 right across visits (ripe, read once here).
      // A badge card that is showing at that moment (upOwed) only puts it off to the next right answer.
      var ripe = harder ? Loopy.levels.ripe(game) : 0, ready = harder && (streak % 10 === 0 || ripe);
      if (owed.length) {
        var b = owed.shift();
        if (ready) upOwed = true;
        Loopy.sound.play("badge");
        celebrate(Loopy.t("newBadge", { name: b[0] }), b[1], true);
      } else if (ready || (harder && upOwed)) {
        upOwed = false;
        Loopy.levels.up(streak % 10 === 0 || !ripe ? Loopy.t("inARow", { n: streak }) : Loopy.t("lastOf", { r: ripe, n: Loopy.recent.KEEP }));
      } else if (document.documentElement.hasAttribute("data-little")) {
        // No "5 in a row!" in Little mode: a child who cannot read gets the star and the tune.
        Loopy.sound.play("right");
      } else if (STREAKS.indexOf(streak) !== -1) {
        Loopy.sound.play("cheer");
        celebrate(Loopy.t("inARow", { n: streak }), Loopy.t(newBest ? "bestYet" : "amazing"), false);
      } else if (newBest && streak > 5 && !cheeredBest[game]) {
        cheeredBest[game] = true;
        Loopy.sound.play("cheer");
        celebrate(Loopy.t("newBest", { n: streak }), Loopy.t("keepItGoing"), false);
      } else {
        Loopy.sound.play("right");
      }
    }
  };

  // Star counter chip: <span id="star-chip"></span> becomes a star with the total. The home page has
  // two: a link in the top row (<a class="star-chip" href="#stars">, next to the child chip) that jumps
  // to the My stars shelf, and the one on the shelf. Every chip shows the same number.
  function build() {
    // A reload does not get past a hard card: any game page (its folder is in Loopy.GAMES, so Today's 10 and the class test too) asks at once.
    if (GATE === "hard" && RegExp("/(" + Loopy.GAMES.join("|") + ")/").test(location.pathname)) gate();
    var many = Loopy.kids.list().length > 1, k = many ? Loopy.kids.current() : null;
    document.querySelectorAll("#star-chip, .star-chip").forEach(function (chip) {
      chip.classList.add("star-chip");
      chip.setAttribute("data-stars-label", Loopy.t("starsEarned"));
      chip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + STAR_PATH + '"/></svg><b data-loopy-stars></b>';
      // With more than one child, the chip shows whose stars they are. In the top bar the child's
      // picture is already on the name chip next to Settings, so only the name for screen readers.
      // (The home page's own style hides the picture on phones for the same reason.)
      if (many) {
        var pic = document.createElement("span");
        pic.className = "kid-pic";
        pic.setAttribute("aria-hidden", "true");
        pic.textContent = k.pic;
        if (!chip.closest(".game-bar")) chip.insertBefore(pic, chip.firstChild);
        chip.setAttribute("data-stars-label", Loopy.t("kidStars", { name: Loopy.kids.label(k) }));
      }
    });
    updateChips();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();

// Levels: each game declares its ladder once, with Loopy.levels.init({ names, get, set, base }):
//   names   the levels in order, as string keys for Loopy.t, e.g. ["lvHalf", "lvQuarter", "lvFive", "lvOne"];
//           a level whose name has a number in it is a function that returns the text
//   get()   the level the child is on now, 0-based, read from the game's settings
//   set(i)  go to level i: change the settings, save them for this age, redraw
//   base()  the level the age picker starts at, 0-based (the grown-ups' page and badges use it)
// The score row's <div id="level"></div> becomes a "Level 2 of 4" pill. The game goes up a level by itself
// after 10 right in a row, or 18 of the last 20 right across visits (rewards.correct), with a "Back a step"
// button; after 3 wrong in the last 5 it offers an easier one, once a visit (rewards.wrong). A game calls
// Loopy.levels.render() after a level is picked by hand in Settings.
// One small per-child record per game, "loopy.levels" = { game: [level, level before, day it moved, age] },
// says where the child got to. The grown-ups' page reads it for "went up this week". When the age goes up
// (a birthday, or the age picker), a game opened for the first time at the new age starts from the level
// the child had reached, never lower. The per-age settings stay as they are.
(function () {
  var Loopy = window.Loopy, L = null, asked = false, carry = null, noted = "";
  var KEY = "loopy.levels", GOOD = 18, DAY = /^\d{4}-\d{2}-\d{2}$/;
  Loopy.addStrings({
    en: { levelOf: "Level {n} of {m}", levelShort: "Level {n}/{m}", levelAria: "Level {n} of {m}: {name}", nowLevel: "Now: {name}",
      levelUpNow: "Level up! ⬆", lastOf: "{r} of the last {n} right.", backStep: "Back a step", cleanRound: "A clean round!",
      tricky: "Tricky ones today?", trickyText: "Want it a bit easier for now?", easier: "A bit easier" },
    de: { levelOf: "Stufe {n} von {m}", levelShort: "Stufe {n}/{m}", levelAria: "Stufe {n} von {m}: {name}", nowLevel: "Jetzt: {name}",
      levelUpNow: "Stufe hoch! ⬆", lastOf: "{r} der letzten {n} richtig.", backStep: "Eine Stufe zurück", cleanRound: "Alles richtig!",
      tricky: "Heute knifflig?", trickyText: "Soll es erst mal etwas leichter sein?", easier: "Etwas leichter" }
  });
  var clamp = function (i) { return Math.max(0, Math.min(L.names.length - 1, i | 0)); };
  // On narrow phones the pill says "Level 3/5", so Last 5, the level and the streak fit one line.
  var narrow = /** @type {any} */ (window.matchMedia ? matchMedia("(max-width: 419px)") : { matches: false });
  if (narrow.addEventListener) narrow.addEventListener("change", function () { render(); });
  function at() { return clamp(L.get()); }
  function name(i) { var n = L.names[i]; return typeof n === "function" ? n() : Loopy.t(n); }
  function go(i) { L.set(clamp(i)); render(); }
  // The game on this page, from the Last 5 pill.
  function gameId() { var b = document.getElementById("last5"); return b ? b.getAttribute("data-game") : ""; }
  // The saved records, only the well-formed ones: [level, level before or null, "YYYY-MM-DD", age (since levels follow the child)].
  function seen() {
    var out = {};
    try {
      var v = JSON.parse(Loopy.store.get(KEY));
      if (v && typeof v === "object") Object.keys(v).forEach(function (g) {
        var r = v[g], ok = Array.isArray(r) && (r.length === 3 || r.length === 4) && Number.isInteger(r[0]) && r[0] >= 0 &&
          (r[1] === null || Number.isInteger(r[1])) && DAY.test(r[2] || "") && (r.length === 3 || (Number.isInteger(r[3]) && r[3] > 0));
        if (ok && /^[a-z0-9-]{2,20}$/.test(g)) out[g] = r;
      });
    } catch (e) {}
    return out;
  }
  // Keeps the record in step with the level on screen. A level change starts the game's Last 5 afresh,
  // so "18 of the last 20" counts only answers on the new level.
  function note() {
    var g = gameId(), i = at(), age = Loopy.getAge();
    if (!g || noted === i + "/" + age) return;
    noted = i + "/" + age;
    var all = seen(), old = all[g];
    if (old && old[0] === i && old[3] === age) return;
    var moved = !old || old[0] !== i;
    all[g] = moved ? [i, old ? old[0] : null, Loopy.dayKey(0), age] : [i, old[1], old[2], age];
    Loopy.store.set(KEY, JSON.stringify(all));
    if (moved && old && old.length === 4 && Loopy.recent) Loopy.recent.clear(g);
  }
  function render() {
    var box = document.getElementById("level");
    if (!L || !box) return;
    var i = at(), n = L.names.length;
    box.className = "pill pill-level";
    box.textContent = Loopy.t(narrow.matches ? "levelShort" : "levelOf", { n: i + 1, m: n });
    box.setAttribute("aria-label", Loopy.t("levelAria", { n: i + 1, m: n, name: name(i) }));
    var line = /** @type {any} */ (document.getElementById("set-level"));
    if (line && line.refresh) line.refresh();
    if (carry === null) note();
  }
  function harder() {
    if (!L) return null;
    var i = at();
    if (i >= L.names.length - 1) return null;
    return { label: Loopy.t("nowLevel", { name: name(i + 1) }), apply: function () { go(i + 1); }, undo: function () { go(i); } };
  }
  // Goes up one level and says so, with a way back. why: the reason, e.g. "10 in a row!". False on the top level.
  function up(why) {
    var h = harder();
    if (!h) return false;
    h.apply();
    Loopy.sound.play("badge");
    // quiet (Little mode): a toast with no buttons.
    Loopy.rewards.celebrate(Loopy.t("levelUpNow"), why + " " + h.label, !L.quiet, L.quiet ? undefined : [{ label: Loopy.t("yay") }, { label: Loopy.t("backStep"), fn: h.undo }]);
    return true;
  }
  function easier() {
    var i = at();
    Loopy.rewards.celebrate(Loopy.t("tricky"), Loopy.t("trickyText"), true,
      [{ label: Loopy.t("easier"), fn: function () { go(i - 1); } }, { label: Loopy.t("keepGoing") }], true);
  }
  Loopy.levels = {
    init: function (opts) {
      L = opts;
      // The age went up since the child reached a level above today's start: carry it over, once the
      // page's own setup is done (the game's set() needs its buttons and first question in place).
      var g = gameId(), rec = g ? seen()[g] : null;
      if (rec && rec.length === 4 && rec[3] < Loopy.getAge() && rec[0] > at()) carry = rec[0];
      render();
      if (carry !== null) setTimeout(function () { var i = carry; carry = null; go(i); }, 0);
    },
    render: render,
    harder: harder, up: up, seen: seen,
    // The right answers among the game's last 20 when 18 or more are right, else 0: ready for the next level.
    ripe: function (game) {
      if (!Loopy.recent) return 0;
      var r = Loopy.recent.get(game), n = 0;
      for (var i = 0; i < r.length; i++) n += r[i];
      return r.length >= Loopy.recent.KEEP && n >= GOOD ? n : 0;
    },
    // { at, of, base, name } for the level the child is on, or null when the page has no ladder.
    get: function () { return L ? { at: at(), of: L.names.length, base: L.base ? clamp(L.base()) : 0, name: name(at()) } : null; },
    // rewards.wrong calls this: offers an easier level once a visit, after 3 wrong in the last 5.
    stuck: function (game) {
      if (!L || L.quiet || asked || at() < 1 || !Loopy.recent) return;
      var r = Loopy.recent.get(game).slice(-5);
      if (r.length < 5 || r.filter(function (v) { return v === 0; }).length < 3) return;
      asked = true;
      setTimeout(easier, 700);
    },
    // A timed game calls this at the end of a round: "harder" goes up after a clean round, "easier" asks after a poor one.
    offer: function (kind) {
      if (!L) return;
      if (kind === "harder") up(Loopy.t("cleanRound"));
      else if (kind === "easier" && at() > 0 && !asked) { asked = true; easier(); }
    }
  };
})();

// Loopy day streak: finishing Today's 10 on days in a row. Badges at 3, 7 and 30 days.
// Only Today's 10 counts a day (since 17 Nov 2026; before, 10 right answers in any game counted too).
// Kept in this browser's localStorage as { last: "2026-10-15", streak: 3, best: 5 }. A day counted before stays counted.
(function () {
  var KEY = "loopy.daily", MAX = 100000;
  var DAY_BADGES = [{ days: 3, key: "d3", color: "--c2" }, { days: 7, key: "d7", color: "--c4" }, { days: 30, key: "d30", color: "--c3" }];
  var Loopy = window.Loopy = window.Loopy || /** @type {Loopy} */ ({});
  Loopy.addStrings({
    en: { d3: "On a Roll", d7: "Week Hero", d30: "Month Master", dayStreakBadge: "{n} days in a row! You play every day." },
    de: { d3: "Gut dabei", d7: "Wochen-Held", d30: "Monats-Meister", dayStreakBadge: "{n} Tage hintereinander! Du spielst jeden Tag." }
  });
  DAY_BADGES.forEach(function (b) { Object.defineProperty(b, "name", { get: function () { return Loopy.t(b.key); } }); });

  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  function dayKey(offset) {
    var d = new Date();
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (offset || 0));
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  var whole = function (n) { return Loopy.whole(n, MAX); };
  // Only a real date and sane numbers are kept, whatever the stored text says.
  function clean(raw) {
    var out = { last: "", streak: 0, best: 0 };
    if (!raw || typeof raw !== "object") return out;
    if (typeof raw.last === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.last)) out.last = raw.last;
    out.streak = out.last ? whole(raw.streak) : 0;
    out.best = Math.max(whole(raw.best), out.streak);
    return out;
  }
  var data = clean(null);
  try { data = clean(JSON.parse(Loopy.store.get(KEY))); } catch (e) {}
  // Another window finished Today's 10: take its day in.
  Loopy.store.watch(KEY, function (text) { var got = clean(JSON.parse(text)); got.best = Math.max(got.best, data.best); data = got; });

  // A day as "2026-10-15" in local time. offset: days from today, e.g. -1 for yesterday.
  Loopy.dayKey = dayKey;
  Loopy.daily = {
    BADGES: DAY_BADGES, clean: clean, // clean is used by Loopy.backup
    // streak: days in a row that are still alive (finished today or yesterday). doneToday: today's 10 is finished.
    get: function () {
      var alive = data.last === dayKey(0) || data.last === dayKey(-1);
      return { streak: alive ? data.streak : 0, best: data.best, doneToday: data.last === dayKey(0) };
    },
    // Call when Today's 10 is finished. Returns the streak and a new day badge, if one was just earned.
    finish: function () {
      var today = dayKey(0), before = data.best;
      if (data.last !== today) {
        data.streak = data.last === dayKey(-1) ? data.streak + 1 : 1;
        data.last = today;
        data.best = Math.max(data.best, data.streak);
        Loopy.store.set(KEY, JSON.stringify(data));
      }
      var badge = null;
      DAY_BADGES.forEach(function (b) { if (before < b.days && data.best >= b.days) badge = b; });
      return { streak: data.streak, badge: badge };
    }
  };
})();

// Answer log for the grown-ups' progress page: right and wrong answers per game per day (and, since 24 Oct 2026,
// per kind of problem too), and each wrong answer with the right one, for the last 30 days. It goes in the stars code (Loopy.backup) and is never sent anywhere.
// Kept in this browser's localStorage as
// { days: { "2026-10-15": { "plus-minus": [right, wrong] } }, wrong: [{ d: day, g: game, q, a: right answer, y: their answer, k: kind, r, f }] }.
// r (optional, since Try again) is the game's note of how to rebuild the problem; f counts the times it was answered right since.
(function () {
  var KEY = "loopy.log", DAYS = 30, MAX_WRONG = 300, MAX_N = 100000, LEN = 40, NOTE = 80;
  var GAMES = window.Loopy.GAMES;
  // What kind of problem it was, so the page can say what to practise. See Loopy.log.kind.
  var KIND = /^(?:(?:add|sub)(?:-rg)?|(?:mul|div)-(?:big|\d{1,2})|cl-(?:0|30|15|5|1|24)|ss-(?:start|end)|mk-(?:10|20|100|1000)|bs-(?:cmp|ord|rnd|dec|neg)|pz-(?:name|cmp|add)|cc-(?:small|count|ch10|ch)|wm-(?:animals|food|home|school)|si-[3-7]|qf-(?:space|animals|body)|wi-(?:cont|eu|euc|wd|wdc)|eb-(?:box|add|mul|two|both)|fc-(?:flag|cap)|pr-(?:frac|any|disc|ratio)|sb-(?:3|5|6|8)|so-(?:animal|living|matter|food|space|material|sense)|gd-(?:read|total|diff|mean|median|cmp)|bm-(?:small|one|three|two|big|dec)|st-(?:add|sub)|sq-(?:mine|loopy)|sh-(?:name|lines|area|angle|tri)|wd-[3-6]|wt-[357]|mw-(?:mine|loopy)|cd-(?:week|grid|count|month)|np-(?:step|back|double|grow|mix)|wf-(?:plural|past|comp|opp|art)|ra-(?:find|why|think)|tg-(?:fill|factor|split)|to-(?:read|num|draw|gd)|em-(?:count|yn|diff)|wy-(?:name|pick|why|true|fill)|mi-(?:read|cmp|conv|time|neg)|cp-(?:pieces|mate|win|defend|sac|open)|ca-(?:3|5|10)|co-(?:red|yellow|blue|green|orange|purple|pink|brown))$/;
  var DAY = /^\d{4}-\d{2}-\d{2}$/;
  var Loopy = window.Loopy = window.Loopy || /** @type {Loopy} */ ({});
  var whole = function (n) { return Loopy.whole(n, MAX_N); };
  var text = function (s) { return typeof s === "string" ? s.slice(0, LEN) : ""; };
  // Only known games, real dates in the last 30 days, sane numbers and short texts are kept, whatever the stored text says.
  function clean(raw) {
    var out = { days: {}, wrong: [] };
    if (!raw || typeof raw !== "object") return out;
    var oldest = Loopy.dayKey(1 - DAYS);
    var days = raw.days && typeof raw.days === "object" ? raw.days : {};
    Object.keys(days).forEach(function (d) {
      var row = days[d], keep = {}, any = false;
      if (!DAY.test(d) || d < oldest || !row || typeof row !== "object") return;
      GAMES.forEach(function (g) {
        var v = row[g];
        if (!Array.isArray(v) || v.length < 2 || v.length > 3) return;
        keep[g] = [whole(v[0]), whole(v[1])]; any = true;
        // Since 24 Oct 2026 a row may carry a third item: right and wrong counts per kind, { "add-rg": [7, 3] }.
        // Rows without it (older days) still count as before.
        var by = v[2], kinds = {}, got = false;
        if (by && typeof by === "object" && !Array.isArray(by)) Object.keys(by).forEach(function (k) {
          var c = by[k];
          if (KIND.test(k) && Array.isArray(c) && c.length === 2) { kinds[k] = [whole(c[0]), whole(c[1])]; got = true; }
        });
        if (got) keep[g].push(kinds);
      });
      if (any) out.days[d] = keep;
    });
    if (Array.isArray(raw.wrong)) raw.wrong.slice(-MAX_WRONG).forEach(function (w) {
      if (!w || typeof w !== "object" || typeof w.d !== "string" || !DAY.test(w.d) || w.d < oldest) return;
      if (GAMES.indexOf(w.g) === -1 || !text(w.q) || !text(w.a) || !KIND.test(w.k)) return;
      var row = { d: w.d, g: w.g, q: text(w.q), a: text(w.a), y: text(w.y), k: w.k };
      if (typeof w.r === "string" && w.r) row.r = w.r.slice(0, NOTE);
      if (w.f === 1 || w.f === 2) row.f = w.f;
      out.wrong.push(row);
    });
    return out;
  }
  var data = clean(null), mark = null; // mark: the text that is saved, as this window last saw it
  try { mark = Loopy.store.get(KEY); data = clean(JSON.parse(mark)); } catch (e) {}
  function save() { var text = JSON.stringify(data); Loopy.store.set(KEY, text); if (Loopy.store.get(KEY) === text) mark = text; } // mark moves only when this text is what is saved
  // Another window logged answers: take its log in, so the next answer here adds to it.
  Loopy.store.watch(KEY, function (text) { data = clean(JSON.parse(text)); mark = text; });
  // Before an answer is added: if the saved text is not what this window last saw, another window saved, so take it in.
  // If it is the same (also when a save here failed), the answers in memory stay.
  function reread() { try { var now = Loopy.store.get(KEY); if (now && now !== mark) { data = clean(JSON.parse(now)); mark = now; } } catch (e) { /* keep this window's log */ } }

  Loopy.log = {
    MAX_WRONG: MAX_WRONG, clean: clean, // used by Loopy.backup
    // A copy, so a page cannot change what is saved. The data is kept clean on the way in (see add).
    get: function () { return JSON.parse(JSON.stringify(data)); },
    // rewards.correct / wrong call this. detail: { q, a, y, k } for a wrong answer, see rewards.wrong;
    // { k } for a right one, so the grown-ups' page can say "7 of 10 right" per kind.
    add: function (game, ok, detail) {
      if (GAMES.indexOf(game) === -1) return;
      reread(); // another window's save may be on its way here and must not be written over
      var today = Loopy.dayKey(0), row = data.days[today] = data.days[today] || {};
      var c = row[game] = row[game] || [0, 0];
      c[ok ? 0 : 1] = whole(c[ok ? 0 : 1] + 1);
      var k = detail && typeof detail === "object" && typeof detail.k === "string" && KIND.test(detail.k) ? detail.k : "";
      if (k) {
        var by = c[2] = c[2] || {}, kc = by[k] = by[k] || [0, 0];
        kc[ok ? 0 : 1] = whole(kc[ok ? 0 : 1] + 1);
      }
      // The same checks as clean, on this one answer only.
      if (!ok && k && detail && text(detail.q) && text(detail.a)) {
        var w = { d: today, g: game, q: text(detail.q), a: text(detail.a), y: text(detail.y), k: k };
        if (typeof detail.r === "string" && detail.r) w.r = detail.r.slice(0, NOTE);
        data.wrong.push(w);
        if (data.wrong.length > MAX_WRONG) data.wrong.splice(0, data.wrong.length - MAX_WRONG);
      }
      save();
    },
    clear: function () { data = clean(null); Loopy.store.remove(KEY); },
    // Right and wrong per kind over these days (keys like "2026-10-24"), for one game or all:
    // { "add-rg": { r: 7, w: 3, games: { "plus-minus": 10 } } }. Days before 24 Oct 2026 have no counts.
    byKind: function (days, game) {
      var out = {};
      days.forEach(function (d) {
        var row = data.days[d];
        if (!row) return;
        Object.keys(row).forEach(function (g) {
          var by = row[g][2];
          if (!by || (game && g !== game)) return;
          Object.keys(by).forEach(function (k) {
            var e = out[k] = out[k] || { k: k, r: 0, w: 0, games: {} };
            e.r += by[k][0]; e.w += by[k][1];
            e.games[g] = (e.games[g] || 0) + by[k][0] + by[k][1];
          });
        });
      });
      return out;
    },
    // The kind of a sum: "add" or "sub" with "-rg" when it needs carrying or regrouping,
    // "mul-7" or "div-7" for a times table fact, "mul-big" or "div-big" for bigger numbers.
    kind: function (op, a, b) {
      if (op === "add" || op === "sub") {
        var rg = false;
        for (var p = 10; p <= 1e6; p *= 10) if (op === "add" ? a % p + b % p >= p : a % p < b % p) rg = true;
        return op + (rg ? "-rg" : "");
      }
      if (op === "mul") return a <= 12 && b <= 12 ? "mul-" + (a === 1 || a === 10 ? b : b === 1 || b === 10 ? a : Math.max(a, b)) : "mul-big";
      return b <= 12 && a / b <= 12 ? "div-" + b : "div-big";
    },
    // The kind of a clock time: o'clock, half past, quarter past or to, five-minute steps, single minutes.
    timeKind: function (m) { return "cl-" + (m === 0 ? 0 : m === 30 ? 30 : m % 15 === 0 ? 15 : m % 5 === 0 ? 5 : 1); },
    // The grown-ups' page opens a game as .../#practise=mul-7 (a kind, or "harder") so the game starts on
    // just that for this visit. Read once; the hint comes off the address so a reload starts normally.
    practise: function () {
      var m = /^#practise=([a-z0-9-]{1,10})$/.exec(location.hash), k = m ? m[1] : "";
      if (!k) return "";
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
      return k === "harder" || KIND.test(k) ? k : "";
    }
  };
  Loopy.log.hint = Loopy.log.practise();

  // Try again: a wrong answer from the last 7 days comes back as a question until it is answered right twice.
  // A game puts a short note in its wrong detail (r) that says how to rebuild the problem, and asks for its
  // questions through Loopy.retry.fresh. A Today's 10 note names the game that replays it: "plus-minus:add 52 17".
  var RETRY_DAYS = 7, EVERY = 5, FIXED = 2, handed = null, asked = 0;
  var first = location.hash === "#retry";
  if (first) try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  function owner(w) {
    var m = w.g === "daily-mix" ? /^([a-z0-9-]{2,20}):(.+)$/.exec(w.r) : null;
    return w.g === "daily-mix" ? (m ? { g: m[1], r: m[2] } : null) : { g: w.g, r: w.r };
  }
  // Mistakes still to fix, newest first, one per problem: [{ g, r, q, a, d }]. For one game, or all.
  function pending(game) {
    var oldest = Loopy.dayKey(1 - RETRY_DAYS), out = [], seen = {};
    for (var i = data.wrong.length - 1; i >= 0; i--) {
      var w = data.wrong[i], o = w.r && w.d >= oldest ? owner(w) : null;
      if (!o || (game && o.g !== game)) continue;
      var id = o.g + "|" + o.r;
      if (seen[id]) continue;
      seen[id] = true;
      if (!(w.f >= FIXED)) out.push({ g: o.g, r: o.r, q: w.q, a: w.a, d: w.d });
    }
    return out;
  }
  Loopy.retry = {
    DAYS: RETRY_DAYS, list: pending,
    // The game the Try again card opens: the one with the most to fix, the newest on a tie.
    game: function () {
      var n = {}, best = "";
      pending().forEach(function (p) { n[p.g] = (n[p.g] || 0) + 1; if (!best || n[p.g] > n[best]) best = p.g; });
      return best;
    },
    // In place of Loopy.fresh(recent, make, keep): rebuild(note) gives the problem for a logged note, or null.
    // Opened from the Try again card (#retry), the mistakes come first; otherwise every fifth question is one
    // while any is left. The problem gets again: true. The answer that follows marks it (rewards.correct / wrong).
    fresh: function (game, recent, make, rebuild, keep) {
      var q = null, list, i, note;
      asked++;
      if (first || asked % EVERY === 0) {
        list = pending(game);
        for (i = 0; i < list.length && !q; i++) {
          note = list[i].r;
          try { q = rebuild(note); } catch (e) { q = null; }
          if (!q || typeof q !== "object" || !q.key || recent.indexOf(q.key) !== -1) q = null;
        }
        if (!q) first = false;
      }
      if (!q) return Loopy.fresh(recent, make, keep);
      handed = { g: game, r: note };
      q.again = true;
      recent.push(q.key);
      while (recent.length > (keep || 10)) recent.shift();
      document.body.setAttribute("data-q", q.key);
      return q;
    },
    // A mix that builds its questions ahead (Class Test) asks once whether it was opened from the Try again card,
    // and names the note it is about to ask, so the answer that follows marks it (what fresh does for the other games).
    opened: function () { var f = first; first = false; return f; },
    hand: function (game, note) { handed = { g: game, r: note }; },
    // rewards.correct: the mistake handed out last was answered right (every row of that problem counts it).
    fixed: function (game) {
      if (handed && handed.g === game) {
        data.wrong.forEach(function (w) {
          var o = owner(w);
          if (o && o.g === game && o.r === handed.r) w.f = Math.min(FIXED, (w.f || 0) + 1);
        });
        save();
      }
      handed = null;
    },
    // rewards.wrong: a replayed mistake missed again keeps its note, so it stays on the list.
    missed: function (game, detail) {
      if (handed && handed.g === game && detail && !detail.r) detail.r = handed.r;
      handed = null;
    }
  };
})();

// Last 5 answers in a game: <div id="last5" data-game="plus-minus"></div> becomes five dots,
// green for right and red for wrong, newest on the right. rewards.correct / wrong fill it in.
// The last 20 are kept, so Loopy.levels can tell when the child is ready for the next level (18 of 20 right).
// Kept in this browser's localStorage as { "plus-minus": [1, 1, 0, 1, 1], ... }.
(function () {
  var KEY = "loopy.recent", N = 5, KEEP = 20, GAMES = window.Loopy.GAMES;
  var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  var CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
  var Loopy = window.Loopy = window.Loopy || /** @type {Loopy} */ ({});
  // Only known games and lists of up to twenty 0s and 1s are kept, whatever the stored text says.
  function clean(raw) {
    var out = {};
    if (!raw || typeof raw !== "object") return out;
    GAMES.forEach(function (g) {
      if (Array.isArray(raw[g])) out[g] = raw[g].filter(function (v) { return v === 0 || v === 1; }).slice(-KEEP);
    });
    return out;
  }
  var data = {}, mark = null; // mark: the text that is saved, as this window last saw it
  try { mark = Loopy.store.get(KEY); data = clean(JSON.parse(mark)); } catch (e) {}
  function save() { var text = JSON.stringify(data); Loopy.store.set(KEY, text); if (Loopy.store.get(KEY) === text) mark = text; } // mark moves only when this text is what is saved
  Loopy.store.watch(KEY, function (text) { data = clean(JSON.parse(text)); mark = text; render(); });

  function render() {
    var box = document.getElementById("last5");
    if (!box) return;
    var list = (data[box.getAttribute("data-game")] || []).slice(-N), html = "<span>" + Loopy.t("last5") + "</span>", right = 0;
    for (var i = 0; i < N; i++) {
      var v = list[i - (N - list.length)];
      if (v === 1) right++;
      html += v === undefined ? "<i></i>" : '<i class="' + (v ? "good" : "bad") + (i === N - 1 ? " new" : "") + '">' + (v ? TICK : CROSS) + "</i>";
    }
    box.innerHTML = html;
    box.setAttribute("aria-label", list.length ? Loopy.t("last5Aria", { n: right }) : Loopy.t("last5None"));
  }

  Loopy.recent = {
    KEEP: KEEP, clean: clean, // used by Loopy.backup
    // The last 20 answers, 1 for right and 0 for wrong, oldest first.
    get: function (game) { return (data[game] || []).slice(); },
    add: function (game, ok) {
      if (GAMES.indexOf(game) === -1) return;
      try { var now = Loopy.store.get(KEY); if (now && now !== mark) { data = clean(JSON.parse(now)); mark = now; } } catch (e) { /* keep this window's list */ }
      data[game] = (data[game] || []).concat(ok ? 1 : 0).slice(-KEEP);
      save(); render();
    },
    // Call from the game's "Reset score" button. Loopy.levels calls it when the level changes.
    clear: function (game) { delete data[game]; save(); render(); }
  };

  function build() {
    var box = document.getElementById("last5");
    if (box) { box.className = "pill last5"; box.setAttribute("role", "img"); }
    render();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();

// A new question that was not asked lately: Loopy.fresh(recent, make, keep).
// make() returns a question with a .key; recent is the game's own list of keys, newest last (kept here,
// at most keep long, 10 if not given). When there are too few questions to skip them all, the oldest
// may come back first, so the questions go round and the last one never comes straight back.
// The key also goes on <body data-q>, so the browser test (tools/e2e) can check for repeats.
window.Loopy.fresh = function (recent, make, keep) {
  var q, n, i, avoid;
  for (n = recent.length; n >= 0; n--) {
    avoid = recent.slice(recent.length - n);
    for (i = 0; i < 200; i++) { q = make(); if (avoid.indexOf(q.key) === -1) break; }
    if (avoid.indexOf(q.key) === -1) break;
  }
  recent.push(q.key);
  while (recent.length > (keep || 10)) recent.shift();
  document.body.setAttribute("data-q", q.key);
  return q;
};

// Back button:<a class="home-link" href="../../">&larr; loopy</a> becomes a big button
// with a back arrow and the loopy bunny logo.
(function () {
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
  var LOGO = '<svg class="back-logo" viewBox="-30 -1180 2773 1460" aria-hidden="true"><g><path fill="currentColor" transform="translate(0 0) scale(1 -1)" d="M239 -11Q143 -11 97.5 40.5Q52 92 52 196V624Q52 668 75 691Q98 714 140 714Q183 714 206.5 691Q230 668 230 624V202Q230 165 244.5 148Q259 131 282 131Q289 131 296.5 132.5Q304 134 313 135Q330 135 338.5 122Q347 109 347 69Q347 34 333 16.5Q319 -1 290 -6Q282 -7 267 -9Q252 -11 239 -11Z"/></g><g><ellipse cx="695" cy="-766" rx="110" ry="300" fill="#fff" stroke="currentColor" stroke-width="35" transform="rotate(-12 695 -512)"/><ellipse cx="695" cy="-766" rx="52" ry="220" fill="#3ddc84" transform="rotate(-12 695 -512)"/><ellipse cx="1204" cy="-766" rx="110" ry="300" fill="#fff" stroke="currentColor" stroke-width="35" transform="rotate(12 1204 -512)"/><ellipse cx="1204" cy="-766" rx="52" ry="220" fill="#3ddc84" transform="rotate(12 1204 -512)"/><clipPath id="lbk0"><path d="M460,-97 A240,240 0 1 1 837,-97 Q648,-193 460,-97Z"/></clipPath><path d="M460,-97 A240,240 0 1 1 837,-97 Q648,-193 460,-97Z" fill="#fff"/><g clip-path="url(#lbk0)"><circle cx="648" cy="-275" r="106" fill="#1d2a3f"/><circle cx="685" cy="-313" r="34" fill="#fff"/></g><path d="M460,-97 A240,240 0 1 1 837,-97 Q648,-193 460,-97Z" fill="none" stroke="currentColor" stroke-width="46" stroke-linejoin="round"/><clipPath id="lbk1"><path d="M1062,-97 A240,240 0 1 1 1439,-97 Q1250,-193 1062,-97Z"/></clipPath><path d="M1062,-97 A240,240 0 1 1 1439,-97 Q1250,-193 1062,-97Z" fill="#fff"/><g clip-path="url(#lbk1)"><circle cx="1250" cy="-275" r="106" fill="#1d2a3f"/><circle cx="1287" cy="-313" r="34" fill="#fff"/></g><path d="M1062,-97 A240,240 0 1 1 1439,-97 Q1250,-193 1062,-97Z" fill="none" stroke="currentColor" stroke-width="46" stroke-linejoin="round"/><path d="M811,-45 Q880,41 950,-11 Q1019,41 1088,-45" fill="none" stroke="currentColor" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/><rect x="876" y="-6" width="72" height="116" rx="21" fill="#fff" stroke="currentColor" stroke-width="21"/><rect x="952" y="-6" width="72" height="116" rx="21" fill="#fff" stroke="currentColor" stroke-width="21"/></g><g><path fill="currentColor" transform="translate(1552 0) scale(1 -1)" d="M140 -189Q98 -189 75 -166Q52 -143 52 -99V412Q52 455 74.5 478Q97 501 139 501Q182 501 204.5 478Q227 455 227 412V354L216 403Q230 448 274.5 475.5Q319 503 376 503Q440 503 488.5 472Q537 441 564 384Q591 327 591 246Q591 167 564 109Q537 51 488.5 20Q440 -11 376 -11Q321 -11 277 15Q233 41 218 83H230V-99Q230 -143 206.5 -166Q183 -189 140 -189ZM320 120Q347 120 367.5 133.5Q388 147 400 174.5Q412 202 412 246Q412 313 386 342.5Q360 372 320 372Q293 372 272 359Q251 346 239 318.5Q227 291 227 246Q227 180 253 150Q279 120 320 120Z"/></g><g><path fill="currentColor" transform="translate(2172 0) scale(1 -1)" d="M195 -189Q164 -189 145 -173Q126 -157 121.5 -131Q117 -105 130 -76L197 69V-3L26 388Q13 418 17.5 444Q22 470 44 485.5Q66 501 104 501Q136 501 155.5 486.5Q175 472 191 430L291 170H257L363 431Q379 472 399.5 486.5Q420 501 455 501Q485 501 503 485.5Q521 470 525 444Q529 418 516 388L289 -122Q271 -162 249.5 -175.5Q228 -189 195 -189Z"/></g></svg>';
  function build() {
    document.querySelectorAll("a.home-link").forEach(function (a) {
      a.classList.add("loopy-back");
      a.setAttribute("aria-label", Loopy.t("backHome"));
      a.innerHTML = '<span class="back-arrow">' + ARROW + "</span>" + LOGO;
    });
  }
  // The same logo for other places, e.g. the printed worksheet. cls is its class; ids is a
  // prefix for the clip paths inside, so two copies on one page do not share ids.
  Loopy.logo = function (cls, ids) {
    return LOGO.replace('class="back-logo"', 'class="' + cls + '"').replace(/lbk/g, ids);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();

// Settings button: shows or hides the panel with age, theme, sound and game levels.
// The panel is the same in every game: "This game" (the game's own levels, then Print worksheet)
// comes first, then "Age, look and sound" (the shared row), then Reset score at the bottom.
(function () {
  function head(key) {
    var h = document.createElement("p");
    h.className = "set-head";
    h.setAttribute("data-t", key);
    h.textContent = Loopy.t(key);
    return h;
  }
  function group(panel) {
    var shared = panel.querySelector(".controls"), foot = panel.querySelector(".panel-foot");
    if (!shared || shared.parentNode !== panel) return;
    var box = document.createElement("div");
    box.className = "set-shared";
    // Only a game with its own settings gets the "This game" heading (Today's 10 has none).
    var own = [].some.call(panel.children, function (c) { return c !== shared && c !== foot && c.id !== "kid-settings"; });
    box.appendChild(head("setShared"));
    panel.insertBefore(box, foot);
    box.appendChild(shared);
    if (own) panel.insertBefore(head("setGame"), panel.firstChild);
    // The best streak in this game, under "This game". Loopy.rewards keeps it fresh while playing.
    var last5 = document.getElementById("last5"), game = last5 && last5.getAttribute("data-game");
    if (own && game && Loopy.rewards) {
      var best = document.createElement("p");
      best.className = "set-best"; best.id = "set-best";
      best.textContent = Loopy.t("bestStreak", { n: Loopy.rewards.get().best[game] || 0 });
      panel.insertBefore(best, panel.children[1]);
      // The level the child is on, in the words of the level pill ("Level 3 of 6: Up to 1,000"), so the pill and
      // the rows below it match whatever the rows are called. Loopy.levels fills it and keeps it fresh.
      var lvl = /** @type {any} */ (document.createElement("p"));
      lvl.className = "set-best"; lvl.id = "set-level"; lvl.hidden = true;
      lvl.refresh = function () {
        var c = Loopy.levels && Loopy.levels.get();
        if (c) { lvl.textContent = Loopy.t("levelAria", { n: c.at + 1, m: c.of, name: c.name }); lvl.hidden = false; }
      };
      lvl.refresh();
      best.parentNode.insertBefore(lvl, best.nextSibling);
      best = lvl;
    }
    // "How to play": this game's page in the guide, under Best streak (Today's 10: at the top).
    var how = guideLink();
    if (how) panel.insertBefore(how, best ? best.nextSibling : own ? panel.children[1] : panel.firstChild);
  }
  // The link to a game's page in the guide (games/<subject>/<game>/, Today's 10: games/todays-10/), in the
  // page's language. Only on game pages: the folder must sit two deep under the site root.
  function guideLink() {
    var h1 = document.getElementById("title");
    if (!h1 || !document.querySelector(".game-bar")) return null;
    var root = new URL(Loopy.root).pathname, path = location.pathname.replace(/index\.html$/, "");
    if (path.indexOf(root) !== 0) return null;
    var rel = path.slice(root.length);
    if (!/^[a-z]+\/[a-z0-9-]+\/$/.test(rel)) return null;
    var a = document.createElement("a");
    a.className = "set-guide"; a.id = "set-guide";
    a.href = Loopy.root + "guide/" + (Loopy.lang === "de" ? "de/" : "") + "games/" + (rel === "mix/daily-mix/" ? "todays-10/" : rel);
    a.innerHTML = '<span class="set-guide-ic"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v16"/><path d="M20 19A2 2 0 0 0 22 17V5a2 2 0 0 0-2-2L16 3A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/></svg></span><span><b></b><small data-t="howToText"></small></span><span class="set-guide-go" aria-hidden="true">→</span>';
    a.querySelector("small").textContent = Loopy.t("howToText");
    // The title can change while playing ("Make 100" becomes "Make 1,000"), so the name is read when Settings opens.
    /** @type {any} */ (a).refresh = function () { a.querySelector("b").textContent = Loopy.t("howTo", { game: h1.textContent.trim() }); };
    /** @type {any} */ (a).refresh();
    return a;
  }
  var GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.7 4.1a2.3 2.3 0 0 1 4.7 0 2.3 2.3 0 0 0 3.3 1.9 2.3 2.3 0 0 1 2.3 4 2.3 2.3 0 0 0 0 3.8 2.3 2.3 0 0 1-2.3 4 2.3 2.3 0 0 0-3.3 1.9 2.3 2.3 0 0 1-4.7 0 2.3 2.3 0 0 0-3.3-1.9 2.3 2.3 0 0 1-2.3-4 2.3 2.3 0 0 0 0-3.8A2.3 2.3 0 0 1 6.3 6.1a2.3 2.3 0 0 0 3.3-1.9"/><circle cx="12" cy="12" r="3"/></svg>';
  function build() {
    var btn = document.getElementById("settings-toggle"), panel = document.getElementById("settings-panel");
    if (!btn || !panel) return;
    btn.className = "settings-toggle";
    btn.innerHTML = GEAR + "<span>" + Loopy.t("settings") + "</span>";
    // On small phones only the gear shows, so the button also needs its name for screen readers.
    btn.setAttribute("data-t-aria", "settings");
    btn.setAttribute("aria-label", Loopy.t("settings"));
    group(panel);
    var sync = function () { btn.setAttribute("aria-expanded", String(!panel.hidden)); };
    btn.addEventListener("click", function () {
      panel.hidden = !panel.hidden; sync();
      var how = /** @type {any} */ (document.getElementById("set-guide")), lv = /** @type {any} */ (document.getElementById("set-level"));
      if (how && !panel.hidden) how.refresh();
      if (lv && !panel.hidden) lv.refresh();
    });
    // "Level up" on the grown-ups' page opens the game with its levels showing.
    if (Loopy.log && Loopy.log.hint === "harder") panel.hidden = false;
    sync();
    // A named region, so screen readers can jump to it. Escape closes it and puts focus back on the button.
    panel.setAttribute("role", "region");
    panel.setAttribute("data-t-aria", "settings");
    panel.setAttribute("aria-label", Loopy.t("settings"));
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || panel.hidden || document.querySelector(".loopy-cheer.big")) return;
      var inside = panel.contains(document.activeElement) || document.activeElement === document.body;
      panel.hidden = true; sync();
      if (inside) btn.focus({ preventScroll: true });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();

// Report a problem: a small flag button in a game's top bar, and the same in Settings. It opens a box in two steps: what
// is wrong (a list of six), a note and a picture of the screen, then who is sending. "Send" mails it to loopy's owner
// through the family sync server (sync/report.js); nothing leaves before Send is tapped. The picture is made in the
// browser when the flag is tapped (the page is copied into an SVG and drawn on a canvas). Some browsers cannot make
// it; then the box says to take a screenshot with the device instead.
(function () {
  var FLAG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.3 2q2 0 3.1-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.5"/></svg>';
  Loopy.addStrings({
    en: { report: "Report a problem", rpWhat: "Problem or idea." },
    de: { report: "Problem melden", rpWhat: "Problem oder Idee." }
  });
  var el = Loopy.el;
  // The box, the picture and Send are in loopy-report.js, loaded the first time the flag is tapped.
  function open(btn) { Loopy.load("report").then(function () { Loopy.report.open(btn); }, function () {}); }

  // The flag sits before ⚙ Settings when the top bar has room. If not, the Settings button shows
  // only its gear; if that is still too wide, the flag hides, then the back button shows only its arrow,
  // then a long name of the child playing is cut short with "…", and last the name hides (the picture stays).
  // "Report a problem" in Settings is always there.
  function fit(head) {
    var steps = ["rp-tight", "rp-hide", "rp-nologo", "rp-short", "rp-noname"];
    steps.forEach(function (c) { head.classList.remove(c); });
    steps.forEach(function (c) { if (head.scrollWidth > head.clientWidth) head.classList.add(c); });
  }
  function build() {
    var head = document.querySelector(".game-bar"), bar = head && head.querySelector(".bar-right");
    var gear = document.getElementById("settings-toggle"), panel = document.getElementById("settings-panel");
    if (!bar || !window.HTMLDialogElement) return;
    var btn = el("button", "report-toggle");
    btn.type = "button";
    btn.innerHTML = FLAG;
    btn.setAttribute("data-t-aria", "report");
    btn.setAttribute("aria-label", Loopy.t("report"));
    btn.title = Loopy.t("report");
    btn.setAttribute("aria-haspopup", "dialog");
    btn.addEventListener("click", function () { open(btn); });
    bar.insertBefore(btn, gear && gear.parentNode === bar ? gear : null);
    if (panel) {
      var row = el("div", "print-row report-row");
      var more = el("button", "print-btn report-open");
      more.type = "button";
      more.innerHTML = FLAG;
      more.appendChild(el("span", "", Loopy.t("report")));
      more.setAttribute("aria-haspopup", "dialog");
      // Close Settings first, so the picture shows the game.
      more.addEventListener("click", function () { if (!panel.hidden && gear) gear.click(); open(gear || more); });
      row.appendChild(more);
      row.appendChild(el("p", "", Loopy.t("rpWhat")));
      panel.insertBefore(row, panel.querySelector(".set-shared") || panel.querySelector(".panel-foot"));
    }
    var refit = function () { fit(head); };
    refit();
    window.addEventListener("resize", refit);
    // The star counter grows with more stars; the fonts change the widths once they load.
    if (window.ResizeObserver) { var chip = document.getElementById("star-chip"); if (chip) new ResizeObserver(refit).observe(chip); }
    if (document.fonts) document.fonts.addEventListener("loadingdone", refit);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();

// Skip and Next: the button under the answers. Before an answer it is a small, quiet "Skip", so a
// child does not tap it by mistake; after an answer it is the big "Next". The same two words in every game.
// A game calls Loopy.nextButton(btn, answered) when a new problem shows (false) and after each answer (true).
Loopy.nextButton = function (btn, answered) {
  if (!btn) return;
  btn.textContent = Loopy.t(answered ? "next" : "skip");
  btn.classList.toggle("skip", !answered);
};

// Keyboard: after Next is pressed with the keyboard, focus moves to the first answer of the new
// problem. Otherwise focus stays on the button (now "Skip"), and a second Enter skips the problem.
// In the number and letter pads, Check turns into Next and is off until something is typed, so focus
// moves to the first key instead of getting lost.
(function () {
  var FIRST = '#choices button:not(:disabled), #answers button:not(:disabled), #map [tabindex="0"]';
  var PAD = "#pad button:not(:disabled), #letters button:not(:disabled), #words button:not(:disabled)";
  function after(from) {
    if (!from || (from.id !== "next" && from.id !== "k-go")) return;
    setTimeout(function () {
      var lost = document.activeElement === document.body || document.activeElement === from;
      var to = /** @type {HTMLElement} */ (null);
      if (from.id === "next" && lost) to = document.querySelector(FIRST);
      if (from.id === "k-go" && (from.disabled || document.activeElement === document.body)) to = document.querySelector(PAD);
      if (to && to.getClientRects().length) to.focus({ preventScroll: true });
    }, 0);
  }
  document.addEventListener("click", function (e) { var t = /** @type {any} */ (e.target); if (e.detail === 0) after(t.closest ? t.closest("#next, #k-go") : null); });
  document.addEventListener("keydown", function (e) { if (e.key === "Enter") after(document.activeElement); }, true);
  // On small screens a long explanation can scroll inside the feedback line. Then it must take
  // keyboard focus, so it can be scrolled without a mouse.
  function scrollable() {
    var fb = document.getElementById("feedback");
    if (!fb) return;
    if (fb.scrollHeight > fb.clientHeight || fb.scrollWidth > fb.clientWidth) fb.setAttribute("tabindex", "0");
    else fb.removeAttribute("tabindex");
  }
  function build() {
    var fb = document.getElementById("feedback");
    if (!fb || !window.MutationObserver) return;
    new MutationObserver(scrollable).observe(fb, { childList: true, subtree: true, characterData: true });
    window.addEventListener("resize", scrollable);
    // The line's size also changes when the layout settles or a font finishes loading.
    if (window.ResizeObserver) new ResizeObserver(scrollable).observe(fb);
    if (document.fonts) document.fonts.addEventListener("loadingdone", scrollable);
    scrollable();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();

// First-time hint: the first time a child opens a game, a bubble says what to tap. It sits where it hides
// no words and no button (see place()), fades by itself after 8 seconds, hides at the first tap or key
// press, and stops coming back once the child has answered there
// (Loopy.rewards calls Loopy.hint.done). The bubble itself lives in loopy-hint.js, which loads only for a game
// that has not had its hint yet. Kept per child in "loopy.seen" as a list of game folders.
(function () {
  var KEY = "loopy.seen", NAME = /^[a-z0-9-]{1,40}$/;
  var Loopy = window.Loopy;
  var seen = [];
  // Only short folder names are kept, whatever the stored text says.
  try {
    var raw = JSON.parse(Loopy.store.get(KEY));
    if (Array.isArray(raw)) seen = raw.filter(function (g) { return typeof g === "string" && NAME.test(g); }).slice(-40);
  } catch (e) {}
  // The game is the page's folder, e.g. "plus-minus" for math/plus-minus/.
  var game = location.pathname.replace(/index\.html$/, "").split("/").filter(Boolean).pop() || "";
  // Another window saw a game's hint: keep its list too.
  Loopy.store.watch(KEY, function (text) {
    var got = JSON.parse(text);
    if (Array.isArray(got)) seen = got.filter(function (g) { return typeof g === "string" && NAME.test(g) && seen.indexOf(g) === -1; }).concat(seen).slice(-40);
  });

  Loopy.hint = {
    fresh: function () { return NAME.test(game) && seen.indexOf(game) === -1; },
    done: function () {
      if (Loopy.hint.hide) Loopy.hint.hide();
      if (!Loopy.hint.fresh()) return;
      seen = seen.concat(game).slice(-40);
      Loopy.store.set(KEY, JSON.stringify(seen));
    }
  };
  // Wait until the page shows (loopy.js hides it while the shared parts build), then fetch the bubble's code.
  function start() { setTimeout(function () { if (Loopy.hint.fresh()) Loopy.load("hint").catch(function () {}); }, 350); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();

// The card fits its content (<main class="play fit">, see src/loopy.css): the answer grid, the number pad or the
// letter tiles may grow into the spare room, up to a cap per row. CSS cannot count a grid's rows, so this writes
// the row count (--rows) and the row gap (--rgap) on each grid: at the start, when the screen turns, and whenever
// a new question swaps the buttons.
(function () {
  var SEL = ".play.fit .choices, .play.fit .pad, .play.fit .letters:not(.kbd)";
  var play, queued = false;
  function count() {
    queued = false;
    var grids = play.querySelectorAll(SEL);
    for (var i = 0; i < grids.length; i++) {
      var el = grids[i], cs = getComputedStyle(el);
      if (cs.display !== "grid") continue;
      // The resolved value lists every row that is laid out, "84px 84px 84px".
      var rows = cs.gridTemplateRows.split(" ").filter(function (t) { return /px/.test(t); }).length || 1;
      el.style.setProperty("--rows", rows);
      el.style.setProperty("--rgap", /px/.test(cs.rowGap) ? cs.rowGap : "0px");
    }
  }
  // On a tablet the card fills the question side (issue #370) and its content grows to fill it: the biggest
  // --card-zoom step (0.7 to 2.6) at which nothing overflows. After an answer the step only goes down.
  var STEPS = [], tablet = matchMedia("(min-width: 600px) and (min-height: 600px)");
  for (var z = 7; z < 27; z++) STEPS.push(z / 10);
  function fits(card) {
    // A child that scrolls inside itself (the explanation line) is squeezed, not cut: it must not scroll.
    for (var c = card.firstElementChild; c; c = c.nextElementSibling) {
      if (c.scrollHeight > c.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(c).overflowY)) return false;
    }
    return card.scrollHeight <= card.clientHeight + 1 && card.scrollWidth <= card.clientWidth + 1;
  }
  function grow() {
    var card = play.querySelector(":scope > .problem-card"), st = card && card.style, lo = 0, hi = STEPS.length - 1;
    if (!card) return;
    // The first-time hint needs a free band in the card (the bubble sits inside its bottom edge).
    st.setProperty("--hint-room", document.querySelector(".loopy-hint") ? "56px" : "0px");
    if (!tablet.matches || document.querySelector("#settings-panel:not([hidden])")) return st.removeProperty("--card-zoom");
    if ((card.classList.contains("good") || card.classList.contains("bad")) && card.zoomAt != null) hi = Math.min(hi, card.zoomAt);
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      st.setProperty("--card-zoom", STEPS[mid]);
      if (fits(card)) lo = mid; else hi = mid - 1;
    }
    st.setProperty("--card-zoom", STEPS[card.zoomAt = lo]);
  }
  function soon() { if (!queued) { queued = true; requestAnimationFrame(function () { count(); grow(); }); } }
  // loopy.js loads in the head, before the page's markup.
  function start() {
    play = document.querySelector(".play.fit");
    if (!play) return;
    count(); grow();
    if (document.fonts) document.fonts.addEventListener("loadingdone", soon);
    window.addEventListener("loopy-fit", soon);
    var panel = document.getElementById("settings-panel");
    if (panel) new MutationObserver(soon).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
    window.addEventListener("resize", soon);
    new MutationObserver(soon).observe(play, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();

// Printable worksheet: a "Print worksheet" button in the game's Settings. It fills a sheet with
// 20 problems made with the game's current age and settings, then opens the browser's print
// dialog (which can also save a PDF). Page 1 has the problems with room to write, page 2 the answers.
// The sheet is hidden on screen; when printing, only the sheet shows (print.css, linked for print only).
// Filling the sheet is in loopy-sheet.js, loaded when the button is tapped or a moment after the game opened.
// A game calls Loopy.worksheet({ ... }) once:
//   title()   the heading, usually the game's name
//   level()   one line about the level, e.g. "Age 8 · Problems: Both"
//   how()     one line telling the child what to do
//   layout    "vert", "line", "clock" or "word": how the 20 problems are laid out
//   make(n)   n problems, from the game's own problem maker
//   cell(p)   a node that shows problem p with room to write
//   answer(p) the answer for the key, as text, e.g. "47 + 25 = 72"
//   total()   the score box total when the sheet has points (Class Test: 20 or 25), else the number of problems
//   quiet     true: no Print worksheet button in Settings (the grown-ups' page prints its own sheet)
(function () {
  var PRINTER = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/></svg>';
  Loopy.addStrings({
    en: { printSheet: "Print worksheet", printNote: "20 problems at this level. Answers on page 2.", printApp: "No print menu? Open loopy in Safari to print. The home screen app cannot print on iPhone." },
    de: { printSheet: "Arbeitsblatt drucken", printNote: "20 Aufgaben auf dieser Stufe. Lösungen auf Seite 2.", printApp: "Kein Druckmenü? Öffne loopy in Safari zum Drucken. Die App auf dem Home-Bildschirm kann auf dem iPhone nicht drucken." }
  });
  var state = { opts: null, sheet: null, filled: false }, linked = false;

  var el = Loopy.el;
  // The print styles are their own small file, fetched for print only, so they never hold up the page.
  function link() {
    if (linked) return;
    linked = true;
    var l = document.createElement("link");
    l.rel = "stylesheet"; l.media = "print"; l.href = Loopy.root + "print.css";
    document.head.appendChild(l);
  }
  // Straight from the tap when the filling part is already here (it loads a moment after the game opens):
  // phones may ignore a print that comes later. loopy opened from the home screen icon on iPhone has no
  // print menu, so the line under the button then says to open loopy in Safari.
  function print() {
    var go = function () { Loopy.sheet.fill(); window.print(); };
    if (Loopy.sheet) go(); else Loopy.load("sheet").then(go, function () {});
    var btn = document.getElementById("print-sheet"), note = btn && btn.parentNode.querySelector("p");
    if (navigator.standalone === true && note) note.textContent = Loopy.t("printApp");
  }

  Loopy.worksheet = function (o) {
    state.opts = o;
    var build = function () {
      link();
      document.documentElement.classList.add("loopy-print");
      state.sheet = el("section", "loopy-sheet");
      state.sheet.setAttribute("aria-hidden", "true");
      document.body.appendChild(state.sheet);
      // A moment after the game is up, the filling part loads in the background (from the saved copy once
      // the site has been visited), so printing from the browser's own menu also gives a worksheet.
      setTimeout(function () { Loopy.load("sheet").catch(function () {}); }, 3000);
      var panel = document.getElementById("settings-panel");
      if (!panel || o.quiet) return;
      var row = el("div", "print-row");
      var btn = el("button", "print-btn");
      btn.type = "button";
      btn.id = "print-sheet";
      btn.innerHTML = PRINTER;
      btn.appendChild(el("span", "", Loopy.t("printSheet")));
      btn.addEventListener("click", print);
      row.appendChild(btn);
      row.appendChild(el("p", "", Loopy.t("printNote")));
      // Above "Report a problem", the shared settings and the panel foot.
      panel.insertBefore(row, panel.querySelector(".report-row") || panel.querySelector(".set-shared") || panel.querySelector(".panel-foot"));
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
    else build();
  };
  Loopy.worksheet.state = state;
  // Printing from the browser's own menu also prints a fresh worksheet (once loopy-sheet.js is in).
  window.addEventListener("beforeprint", function () { if (state.opts && state.sheet && !state.filled && Loopy.sheet) Loopy.sheet.fill(); });
  window.addEventListener("afterprint", function () { state.filled = false; });
})();

// Stars code: moves stars, badges, day streak, progress, game levels and settings to another device.
// The real Loopy.backup is in loopy-backup.js, loaded the first time a code is made or read (home page).
// Until then these stand-ins load it and then do the same call. link and MAX_CODE need no loading.
(function () {
  var MAX_CODE = 40000;
  function later(name, orElse) {
    return function () {
      var args = arguments;
      return Loopy.load("backup").then(function () { return Loopy.backup[name].apply(null, args); }, function () {
        if (orElse === undefined) throw new Error("loopy-backup.js did not load");
        return orElse;
      });
    };
  }
  Loopy.backup = {
    exportCode: later("exportCode"), importCode: later("importCode", false), peek: later("peek", null),
    link: function (code) { return Loopy.root + "#load=" + code; },
    MAX_CODE: MAX_CODE
  };
})();

// Works offline: sw.js, next to this file, saves every page on the device after the first visit
// (see src/sw.js). Browsers only allow it on https and on localhost.
(function () {
  var me = /** @type {HTMLScriptElement} */ (document.currentScript);
  if (!me || !me.src || !window.isSecureContext || !("serviceWorker" in navigator)) return;
  var url = new URL("sw.js", me.src).href;
  window.addEventListener("load", function () { navigator.serviceWorker.register(url).catch(function () {}); });
})();

// The streak pill (🔥 n) in the score row shows only from a streak of 2, so a screen a child has just
// opened does not say "you have nothing". Each game writes the number into #streak; this watches it.
(function () {
  function hook() {
    var b = document.getElementById("streak"), pill = b && /** @type {HTMLElement} */ (b.closest(".pill-streak"));
    if (!pill) return;
    var update = function () { pill.hidden = !(parseInt(b.textContent, 10) >= 2); };
    new MutationObserver(update).observe(b, { childList: true, characterData: true, subtree: true });
    update();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
})();

// Show the page. This listener is added last, so it runs after every part above is built.
(function () {
  var show = function () {
    var h = document.documentElement, go = function () { h.classList.remove("loopy-building"); };
    // The Little home shows when it is built (or when it gave up: loopy:little, see Loopy.little).
    if (h.getAttribute("data-little") !== "home" || document.getElementById("little-home")) go();
    else window.addEventListener("loopy:little", go, { once: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", show);
  else show();
})();
