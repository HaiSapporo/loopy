/* loopy: the first-time hint bubble (Loopy.hint). loopy.js loads it only on a game the child has not answered in yet. */
// A bubble says what to tap. It sits where it hides no words and no button (see place()), fades by itself after
// 8 seconds and hides at the first tap or key press. Loopy.hint.done (in loopy.js) hides it and keeps the game's name.
(function () {
  var Loopy = window.Loopy;
  var AREAS = [["#letters", "hintLetters"], ["#words", "hintWords"], ["#pad", "hintPad"], ["#map", "hintMap"], ["#choices.lt-ans", "hintSpeaker", ".lt-say"], ["#choices", "hintChoices"], ["#answers", "hintChoices"], ["#board", "hintBoard"]];
  var bubble = null, target = null, fadeTimer = null, words = "";

  Loopy.addStrings({
    en: { hintSpeaker: "Tap the speaker, then the answer!", hintChoices: "Tap the right answer!", hintPad: "Tap the numbers, then Check!",
      hintLetters: "Tap the letters to spell the word!", hintWords: "Tap the words in order!", hintMap: "Tap the right place on the map!" },
    de: { hintSpeaker: "Tippe auf den Lautsprecher, dann auf die Antwort!", hintChoices: "Tippe auf die richtige Antwort!", hintPad: "Tippe die Zahlen, dann Prüfen!",
      hintLetters: "Tippe die Buchstaben für das Wort!", hintWords: "Tippe die Wörter der Reihe nach an!", hintMap: "Tippe die richtige Stelle auf der Karte an!" }
  });

  function hide() {
    if (bubble) bubble.remove();
    bubble = null;
    clearTimeout(fadeTimer);
    if (target) target.style.marginTop = "";
    window.removeEventListener("resize", place);
    window.dispatchEvent(new Event("loopy-fit"));
  }
  // Where the bubble may sit. Each spot is tried in turn and the first one that lies over no words and no
  // button wins, so the bubble never hides an answer, a key or a letter a child needs to see:
  //   1. just above the answers (the usual place);
  //   2. inside the problem card's bottom edge, then 3. its top edge (the cards keep an empty band there), or
  //      under a card that fits its content and sits mid-column, with the hand pointing sideways;
  //   4. under a part of the side column, pointing up (Word Trail: between the words and Clue);
  //   5. a row of its own above the answers, by shrinking the card (portrait only, and only when the card
  //      and its explanation line still show everything), else over the side column's last button (Clue, Skip);
  //   6. across the gap between the card and the keys, over the keys' top edges but not their numbers,
  //      first as it is, then slimmer and with no arrow (look());
  //   7. over the first row of keys, as a last resort. On the map it always sits inside the map's bottom edge.
  function place() {
    if (!bubble) return;
    look(false);
    target.style.marginTop = "";
    var r = target.getBoundingClientRect();
    if (!r.width) { hide(); return; }
    var h = bubble.offsetHeight, x = r.left + r.width / 2;
    if (target.id === "map") { put(x, r.bottom - 12); return; }
    // The problem card: the one the answers sit in (Word Trail), else the first block of the play area.
    var play = document.querySelector(".play") || document.body;
    var card = target.closest(".problem-card") || play.firstElementChild;
    if (card === target || (card && card.contains(target) && !target.closest(".problem-card"))) card = null;
    var c = card ? card.getBoundingClientRect() : null;
    if (put(x, Math.max(r.top - 14, 70)) && clear()) return spot(1);
    if (c && put(c.left + c.width / 2, c.bottom - 12) && clear()) return spot(2);
    // At the card's top the arrow would point at the picture, not at the answers: no arrow, 👇 instead.
    if (c && put(c.left + c.width / 2, c.top + 12 + h) && clear()) { look(false, true); return spot(3); }
    // Under a card that fits its content and sits mid-column (a phone on its side): no arrow, the hand points
    // at the answers beside it.
    if (c && put(c.left + c.width / 2, c.bottom + 12 + h) && clear()) { look(false, true); return spot(3); }
    if (c) { look(true); if (put(c.left + c.width / 2, c.bottom + 8 + bubble.offsetHeight) && clear()) return spot(3); look(false); }
    var side = document.querySelector(".side");
    if (side) for (var i = 0; i < side.children.length - 1; i++) {
      var kid = side.children[i], k = kid.getBoundingClientRect();
      if (k.height && put(k.left + k.width / 2, k.bottom + 12, true) && clear()) return spot(4);
    }
    if (card && !card.contains(target) && innerHeight > innerWidth) {
      target.style.marginTop = (h + 14) + "px";
      r = target.getBoundingClientRect();
      // The explanation line scrolls inside itself, so the card's own height does not show a cut line.
      var fb = document.getElementById("feedback");
      if (card.scrollHeight <= card.clientHeight + 1 && !(fb && fb.scrollHeight > fb.clientHeight + 1) && put(x, r.top - 10) && clear()) return spot(5);
      target.style.marginTop = "";
      r = target.getBoundingClientRect();
    }
    // Over the side column's last button (Clue in Word Trail): better than over the letters themselves.
    var tail = side && side.lastElementChild;
    while (tail && (tail === target || !tail.getClientRects().length)) tail = tail.previousElementSibling;
    if (tail && !tail.contains(target)) { var t = tail.getBoundingClientRect(); if (put(t.left + t.width / 2, t.top + 10 + h) && clear(tail)) return spot(5); }
    // Across the gap between the card and the keys: over the keys' top edges, never over what a key says.
    var key = card && !card.contains(target) && target.querySelector("button");
    if (key) {
      var top = ink(key)[0] ? ink(key)[0].top : r.top;
      if (put(x, top - 14) && clear(null, target)) return spot(6);
      look(true);
      if (put(x, top) && clear(null, target)) return spot(6); // down to the number's own room: a short phone has no more
      look(false);
    }
    put(x, r.top + 10 + h);
    spot(7);
  }
  // The usual bubble, the tight one (slimmer and with no arrow) or the plain one (the usual size with no
  // arrow). With no arrow, a hand points at the keys or answers instead: down, or sideways when they sit
  // beside the bubble (a phone on its side).
  function look(tight, plain) {
    bubble.classList.toggle("tight", tight);
    bubble.classList.toggle("plain", !!plain);
    var turn = 0;
    if (tight || plain) {
      var b = bubble.getBoundingClientRect(), t = target.getBoundingClientRect();
      turn = t.left >= b.right - 2 ? 90 : t.right <= b.left + 2 ? -90 : 180;
    }
    bubble.innerHTML = '<svg class="lu" viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(' + turn + ' 12 12)"><path d="M22 14a8 8 0 0 1-8 8"/><path d="M18 11v-1a2 2 0 0 0-2-2 2 2 0 0 0-2 2"/><path d="M14 10V9a2 2 0 0 0-2-2 2 2 0 0 0-2 2v1"/><path d="M10 9.5V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v10"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.3l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/></g></svg>';
    bubble.append(" " + words);
  }
  // Where a key's own words or number sit, without the room around them.
  function ink(el) {
    var range = document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects();
  }
  // Which spot won, for the play test and the screenshots (data-spot on the bubble).
  function spot(n) { bubble.dataset.spot = n; }
  // Moves the bubble so its arrow tip is at (x, top): the arrow points down, or up when up is set.
  function put(x, top, up) {
    bubble.classList.toggle("up", !!up);
    bubble.style.left = x + "px";
    bubble.style.top = top + "px";
    var b = bubble.getBoundingClientRect();
    // The html padding is the phone's own top and bottom bar (--safe-top and --safe-bottom); the bubble stays off them.
    var cs = getComputedStyle(document.documentElement);
    return b.top >= (parseFloat(cs.paddingTop) || 0) && b.bottom <= innerHeight - (parseFloat(cs.paddingBottom) || 0);
  }
  // True when the bubble, where it is now, lies over no words and no button: not the question, the
  // explanation line, the hand legend, the Last 5 and level pills, and not a key, an answer or a letter.
  // Every element with text of its own, and every control, is checked once.
  // With keys set, a key in there counts only where its number is, so the bubble may lie over its edge.
  function clear(except, keys) {
    var b = bubble.getBoundingClientRect(), all = document.body.getElementsByTagName("*");
    for (var i = 0; i < all.length; i++) {
      var el = all[i], hit = false;
      if (el === bubble || (except && except.contains(el))) continue;
      if (/^(BUTTON|A|INPUT|SELECT|SUMMARY)$/.test(el.tagName) || el.getAttribute("role") === "button") hit = true;
      for (var n = el.firstChild; n && !hit; n = n.nextSibling) hit = n.nodeType === 3 && /\S/.test(/** @type {any} */ (n).data);
      if (!hit) continue;
      var rs = keys && keys.contains(el) ? ink(el) : el.getClientRects();
      for (var j = 0; j < rs.length; j++) {
        var r = rs[j];
        if (r.width > 2 && r.height > 2 && r.bottom > b.top + 2 && r.top < b.bottom - 2 && r.right > b.left + 2 && r.left < b.right - 2 &&
            getComputedStyle(el).visibility !== "hidden") return false;
      }
    }
    return true;
  }
  function show() {
    if (!Loopy.hint.fresh()) return;
    // A third item is a second thing that must show too (the speaker of a Little game: no voice, no speaker, and the hint says "Tap the right answer!").
    var shown = function (q) { var n = document.querySelector(q); return n && n.getClientRects().length; };
    var pick = AREAS.filter(function (a) { return shown(a[0]) && (!a[2] || shown(a[2])); })[0];
    if (!pick) return;
    target = document.querySelector(pick[0]);
    bubble = document.createElement("div");
    bubble.className = "loopy-hint";
    bubble.setAttribute("aria-hidden", "true"); // the game's own prompt says the same for screen readers
    words = Loopy.t(pick[1]);
    document.body.appendChild(bubble);
    window.dispatchEvent(new Event("loopy-fit"));
    place();
    // The card can still settle after the first placement (fonts, pictures that size to the room), so look again.
    setTimeout(place, 400);
    setTimeout(place, 1200);
    window.addEventListener("resize", place);
    ["pointerdown", "keydown"].forEach(function (k) { document.addEventListener(k, hide, { capture: true, once: true }); });
    // After a while it fades by itself, so a child who is still looking gets the whole screen back.
    fadeTimer = setTimeout(function () {
      if (!bubble) return;
      bubble.classList.add("fade");
      fadeTimer = setTimeout(hide, 700);
    }, 8000);
  }
  Loopy.hint.hide = hide;
  show();
})();
