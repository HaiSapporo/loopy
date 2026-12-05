// Send one note to the Stay in touch list, from the owner's side. Run by .github/workflows/news.yml (and by hand).
// It reads a note from docs/news/<id>.md, asks the sync Worker (sync/news.js) to send it page by page, and prints
// counts only: no emails, no text. The Actions log is public, so it must stay that way.
//
//   NEWS_SEND_KEY=<the Worker's SEND_KEY> node tools/sync-news.mjs docs/news/<id>.md [--mode dry|test|send] [--max N]
//
//   --mode  dry (default): count who would get it. test: one English and one German mail to the owner only.
//           send: the real thing. Anything else is a dry run.
//   --max   the most emails this run sends, 1 to 100 (default 100: the free mail plan allows 100 a day)
//   NEWS_HOST   another Worker host (default: Loopy.syncHost in src/loopy.js)
//
// The note file (docs/news/README.md) must start with "game: <subject>/<game>", a game folder that exists:
// news goes out only for a new game, never for every change.
// The id is the file name without .md.
// A quota answer (429) stops the run with "carry on tomorrow": run it again after midnight UTC, it picks up where it stopped.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILE = /^docs\/news\/([0-9a-z-]{1,40})\.md$/;
const MAX_CALLS = 60;

// The note: a first line "game: <subject>/<game>" (the folder of the new game it is about), then two parts,
// "=== en ===" and "=== de ===". In each part the first line is "Subject: ...", then the text.
export function parseNote(text) {
  const parts = String(text).replace(/\r\n/g, "\n").split(/^=== (en|de) ===[ \t]*$/m);
  const out = {};
  const g = /^game:[ \t]*(\S+)[ \t]*$/m.exec(parts[0]);
  if (g) out.game = g[1];
  for (let i = 1; i < parts.length; i += 2) {
    if (out[parts[i]]) throw new Error("The part \"" + parts[i] + "\" is there twice.");
    const m = /^\s*Subject:[ \t]*(.+)\n([\s\S]*)$/.exec(parts[i + 1]);
    if (!m || !m[2].trim()) throw new Error("The part \"" + parts[i] + "\" needs a first line \"Subject: ...\" and then the text.");
    out[parts[i]] = { subject: m[1].trim(), text: m[2].trim() };
  }
  if (!out.en || !out.de) throw new Error("The note needs both parts: \"=== en ===\" and \"=== de ===\".");
  return out;
}

export function syncHost(source) {
  const m = /Loopy\.syncHost\s*=\s*"([a-z0-9.-]+)"/.exec(source);
  if (!m) throw new Error("No Loopy.syncHost in src/loopy.js.");
  return m[1];
}

// What a 503 says: the names of what is missing, or that the database did not answer.
const notReady = j => (Array.isArray(j.missing) && j.missing.length ? "Not ready. Still missing: " + j.missing.join(", ") : j.why === "db" ? "The database did not answer. Run it again in a minute." : "Not ready.");

// Runs the whole thing. say(line) prints; fetchFn and sleep can be replaced in tests. Returns the exit code.
export async function run({ file, mode = "dry", max = 100, key, host, read = f => readFileSync(join(root, f), "utf8"), exists = f => existsSync(join(root, f)), fetchFn = fetch, say = console.log }) {
  const f = FILE.exec(file || "");
  if (!f) { say("The note must be a file like docs/news/<id>.md (a-z, 0-9 and -)."); return 1; }
  if (!key) { say("NEWS_SEND_KEY is not set."); return 1; }
  max = Number(max);
  if (!Number.isInteger(max) || max < 1 || max > 100) { say("--max must be a whole number from 1 to 100."); return 1; }
  mode = mode === "send" || mode === "test" ? mode : "dry";
  let note;
  let text;
  try { text = read(file); } catch (e) {
    say(e && e.code === "ENOENT" ? "There is no note file " + file + ". Type the whole path of a note that is in docs/news/, like docs/news/chess-puzzles.md (in Send news it must be on main)." : e.message);
    return 1;
  }
  try { note = parseNote(text); } catch (e) { say(e.message); return 1; }
  // News goes out only for a new game: the note must name a game folder that is really there.
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(note.game || "") || !exists(note.game + "/index.html")) {
    say("News goes out only for a new game. Add a first line to the note, like \"game: math/plus-minus\", that names the game's folder (<subject>/<game>) as it is in the repo." + (note.game ? " \"" + note.game.slice(0, 60) + "\" is not a game folder." : ""));
    return 1;
  }
  const base = "https://" + (host || syncHost(read("src/loopy.js")));
  const call = async left => {
    const res = await fetchFn(base + "/g/send", { method: "POST", headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ id: f[1], game: note.game, mode, en: note.en, de: note.de, max: left }) });
    let j = null;
    try { j = await res.json(); } catch (e) { /* no body */ }
    return { n: res.status, j: j || {} };
  };

  if (mode !== "send") {
    const r = await call(max);
    if (r.n === 503) { say(notReady(r.j)); return 1; }
    if (r.n === 401) { say("The key was not accepted."); return 1; }
    if (r.n !== 200) { say("The server answered " + r.n + "."); return 1; }
    say(mode === "test" ? "Test sent for the game " + note.game + ": " + r.j.sent + " mails to the test address." : "Dry run for the game " + note.game + ": " + r.j.en + " English, " + r.j.de + " German, " + r.j.total + " in all. Nothing was sent.");
    return 0;
  }

  let left = max, used = 0, last = null;
  for (let i = 0; i < MAX_CALLS && left > 0; i++) {
    const r = await call(left);
    if (r.n === 429 && r.j.why === "quota") { say("Mail quota reached. Sent " + used + " in this run. Carry on tomorrow: run it again."); return 0; }
    if (r.n === 409 && r.j.why === "done") { say("This note was already sent to everyone."); return 0; }
    if (r.n === 409 && r.j.why === "text") { say("This id was sent before with other text. Use a new id."); return 1; }
    if (r.n === 409) { say("Another send is running. Try again in a minute."); return 1; }
    if (r.n === 503) { say(notReady(r.j)); return 1; }
    if (r.n === 401) { say("The key was not accepted."); return 1; }
    if (r.n === 502) { say("The mail service said no (status " + r.j.status + "). Nothing was lost; run it again."); return 1; }
    if (r.n !== 200) { say("The server answered " + r.n + "."); return 1; }
    last = r.j;
    used += last.batch;
    left -= last.batch;
    say("Page done: " + last.sent + " sent, " + last.failed + " failed, of " + last.planned + " planned.");
    if (last.done) { say("Finished. " + last.sent + " sent, " + last.failed + " failed, of " + last.planned + " planned."); return 0; }
  }
  say("Stopped after " + used + " in this run (max " + max + "). " + (last ? last.sent + " sent so far, " + last.failed + " failed, of " + last.planned + " planned. " : "") + "Run it again to carry on.");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const opt = n => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : undefined; };
  process.exitCode = await run({ file: args[0],
    mode: opt("mode"), max: opt("max") === undefined ? 100 : opt("max"), key: process.env.NEWS_SEND_KEY, host: process.env.NEWS_HOST });
}
