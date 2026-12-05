// One row per family on the Family sync server, for the owner's own screen. Never run this on GitHub: the
// Actions log is public, and the Stay in touch emails at the end are personal.
//
//   cd ~/personal/work/loopy
//   npm ci --prefix sync --ignore-scripts   once: wrangler, the exact version from sync/package-lock.json
//   sync/node_modules/.bin/wrangler login   once; it opens the browser
//   node tools/sync-families.mjs
//
// It shows everything the server holds that names nobody: a 6-letter handle made from the random family id,
// the last save in your time zone, the days since, and the size of the locked copy. Then how many families
// saved today, this week, this month or longer ago, and the Stay in touch list (email, language, saved, and
// the family handle when the grown-up ticked "Also link my email to our Family sync", so you can see which
// family copy goes with which email). One line per email: grown-ups who signed in with Google come first,
// marked "checked" (Google checked the email); a typed email with the same address is not listed twice.
// The server cannot open a locked copy (it can open a kept family code only for an account that ticked keeping it, and this report never reads that), so there is no column for children, stars or games, on purpose.
// Run it from the repo root, not from sync/, so wrangler finds the databases by name.

import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { query, DAY, kb } from "./sync-d1.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const now = Date.now();
const when = ms => new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const ago = ms => { const d = Math.floor((now - ms) / DAY); return d === 0 ? "today" : d === 1 ? "1 day" : d + " days"; };
const pad = (s, n) => String(s).padEnd(n);

const rows = query("loopy-sync", "SELECT substr(id, 1, 6) AS f, t, length(b) AS bytes FROM families ORDER BY t DESC", root);
const out = [];
out.push("Families on the sync server: " + rows.length + " (" + when(now) + ")", "");
if (rows.length) {
  out.push(pad("Family", 8) + pad("Last save", 22) + pad("Ago", 10) + "Copy");
  for (const r of rows) out.push(pad(r.f, 8) + pad(when(Number(r.t)), 22) + pad(ago(Number(r.t)), 10) + kb(r.bytes));
  out.push("");
  const bucket = [["today", 1], ["this week", 7], ["this month", 30]];
  let left = rows.slice();
  for (const [name, days] of bucket) {
    const n = left.filter(r => now - Number(r.t) <= days * DAY).length;
    left = left.filter(r => now - Number(r.t) > days * DAY);
    out.push("Saved " + name + ": " + n);
  }
  out.push("Longer ago: " + left.length);
  out.push("All copies together: " + kb(rows.reduce((s, r) => s + Number(r.bytes), 0)));
  out.push("");
}
out.push("A family is a random id. The copy is locked on the family's devices, so this is all the server knows.", "");

let acc = [];
try { acc = query("loopy-grownups", "SELECT m, l, t, substr(f, 1, 6) AS f FROM accounts ORDER BY t DESC", root); }
catch (e) { acc = []; }   // no accounts table yet: nobody has signed in
let quiet = new Set();   // accounts that asked for no more news (sync/news.sql). null: the query failed, so nobody can be told apart
try {
  // An old database has no quiet table yet: nobody asked, so there is nothing to mark. Any other failure must not look like an empty list.
  if (query("loopy-grownups", "SELECT name FROM sqlite_master WHERE type='table' AND name='quiet'", root).length) {
    quiet = new Set(query("loopy-grownups", "SELECT m FROM accounts WHERE id IN (SELECT a FROM quiet)", root).map(r => r.m));
  }
} catch (e) {
  quiet = null;
  out.push("Warning: could not read who wants no more news (" + String(e.message || e).split("\n")[0] + "). Every signed-in grown-up is marked unknown below.", "");
}
let gr = [];
try { gr = query("loopy-grownups", "SELECT m, l, t, substr(f, 1, 6) AS f FROM grownups ORDER BY t DESC", root); }
catch (e) { out.push("Stay in touch list: could not read loopy-grownups (" + (e.message || e).split("\n")[0] + ")", ""); gr = null; }
if (gr) {
  const checked = new Set(acc.map(a => a.m));
  const typed = gr.filter(g => !checked.has(g.m));
  const all = acc.length + typed.length;
  out.push("Stay in touch list: " + all + (all ? ". These are personal: keep them on this screen." : ""));
  for (const a of acc) out.push("  " + pad(a.l, 4) + pad(when(Number(a.t)), 22) + pad(a.f || "-", 8) + a.m + "  (checked: signed in with Google)" + (quiet === null ? " (news state unknown)" : quiet.has(a.m) ? " (no more news)" : ""));
  for (const g of typed) out.push("  " + pad(g.l, 4) + pad(when(Number(g.t)), 22) + pad(g.f || "-", 8) + g.m);
  if (all) out.push("  The third column is the family handle from the list above, when the grown-up linked the email; - when not.");
  out.push("");
}
process.stdout.write(out.join("\n"));
