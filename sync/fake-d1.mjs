// A small stand-in for Cloudflare D1, with just the queries sync/worker.js makes, for the tests
// (sync/test.mjs and tools/e2e/sync.mjs). Rows live in Maps: rows (families), stats, grownups, and for sign-in accounts, identities, sessions and states, and kept (family codes kept with an account), news (notes being sent), quiet (accounts that want no more notes), reportIn (sign-ins started from Report a problem) and reportDay (the counts of Report a problem).
// Row numbers (rowid) for the news paging live in their own Map, so a row in grownups or accounts keeps exactly its columns.
// One fake stands in for both databases (DB and GROWNUPS).
export function fakeD1() {
  const rows = new Map(), stats = new Map(), grownups = new Map(), accounts = new Map(), identities = new Map(), sessions = new Map(), states = new Map(), kept = new Map(), news = new Map(), quiet = new Map(), reportDay = new Map(), reportIn = new Map();
  // SQLite's rowid: the next number for a row seen the first time (rows are numbered in the order they were added).
  const nums = { g: new Map(), a: new Map() }; let next = 0;
  const rowid = (kind, table) => { for (const k of table.keys()) if (!nums[kind].has(k)) nums[kind].set(k, ++next); return k => nums[kind].get(k); };
  const run = (sql, a) => {
    if (/^SELECT e, b FROM families WHERE id = \?$/.test(sql)) { const r = rows.get(a[0]); return { first: r ? { e: r.e, b: r.b } : null }; }
    if (/^SELECT e, k, t FROM families WHERE id = \?$/.test(sql)) { const r = rows.get(a[0]); return { first: r ? { e: r.e, k: r.k, t: r.t } : null }; }
    if (/^SELECT e FROM families WHERE id = \?$/.test(sql)) { const r = rows.get(a[0]); return { first: r ? { e: r.e } : null }; }
    if (/^SELECT k FROM families WHERE id = \?$/.test(sql)) { const r = rows.get(a[0]); return { first: r ? { k: r.k } : null }; }
    if (/^SELECT id FROM families WHERE t < \?$/.test(sql)) { return { all: [...rows].filter(([, r]) => r.t < a[0]).map(([id]) => ({ id })) }; }
    if (/^DELETE FROM families WHERE id = \? AND k = \?$/.test(sql)) { const r = rows.get(a[0]); const hit = r && r.k === a[1]; if (hit) rows.delete(a[0]); return { changes: hit ? 1 : 0 }; }
    if (/^UPDATE families SET e = \?, b = \?, t = \? WHERE id = \? AND e = \?$/.test(sql)) {
      const r = rows.get(a[3]); if (!r || r.e !== a[4]) return { changes: 0 };
      Object.assign(r, { e: a[0], b: a[1], t: a[2] }); return { changes: 1 };
    }
    if (/^INSERT INTO families \(id, k, e, b, t\) VALUES \(\?, \?, \?, \?, \?\) ON CONFLICT\(id\) DO NOTHING$/.test(sql)) {
      if (rows.has(a[0])) return { changes: 0 };
      rows.set(a[0], { k: a[1], e: a[2], b: a[3], t: a[4] }); return { changes: 1 };
    }
    if (/^SELECT id FROM families WHERE t < \? LIMIT 693$/.test(sql)) { return { all: [...rows].filter(([, r]) => r.t < a[0]).slice(0, 693).map(([id]) => ({ id })) }; }
    if (/^DELETE FROM families WHERE t < \? AND id IN \((\?, )*\?\)$/.test(sql)) { if (a.length > 100) throw new Error("too many ?"); let n = 0; for (const id of a.slice(1)) { const r = rows.get(id); if (r && r.t < a[0]) { rows.delete(id); n++; } } return { changes: n }; }
    if (/^UPDATE grownups SET f = NULL WHERE f IN \((\?, )*\?\)$/.test(sql)) { if (a.length > 100) throw new Error("too many ?"); let n = 0; for (const r of grownups.values()) if (a.includes(r.f)) { r.f = null; n++; } return { changes: n }; }
    if (/^UPDATE accounts SET f = NULL WHERE f IN \((\?, )*\?\)$/.test(sql)) { if (a.length > 100) throw new Error("too many ?"); let n = 0; for (const r of accounts.values()) if (a.includes(r.f)) { r.f = null; n++; } return { changes: n }; }
    if (/^DELETE FROM families WHERE t < \?$/.test(sql)) { let n = 0; for (const [id, r] of rows) if (r.t < a[0]) { rows.delete(id); n++; } return { changes: n }; }
    if (/^SELECT id FROM accounts WHERE m = \? AND id <> \?$/.test(sql)) { for (const [id, r] of accounts) if (r.m === a[0] && id !== a[1]) return { first: { id } }; return { first: null }; }
    if (/^SELECT COUNT\(\*\) AS f, .* FROM families$/.test(sql)) {
      let f = 0, a7 = 0, a30 = 0, bytes = 0;
      for (const r of rows.values()) { f++; if (r.t > a[0]) a7++; if (r.t > a[1]) a30++; bytes += r.b.length; }
      return { first: { f, a7, a30, bytes } };
    }
    if (/^INSERT INTO stats .* ON CONFLICT\(day\) DO UPDATE/.test(sql)) { stats.set(a[0], { day: a[0], families: a[1], active7: a[2], active30: a[3], bytes: a[4] }); return { changes: 1 }; }
    if (/^SELECT day, families, active7, active30, bytes FROM stats ORDER BY day DESC LIMIT \?$/.test(sql)) {
      return { all: [...stats.values()].sort((x, y) => (x.day < y.day ? 1 : -1)).slice(0, a[0]) };
    }
    if (/^SELECT k, t FROM grownups WHERE m = \?$/.test(sql)) { const r = grownups.get(a[0]); return { first: r ? { k: r.k, t: r.t } : null }; }
    if (/^DELETE FROM grownups WHERE m = \? AND k = \?$/.test(sql)) { const r = grownups.get(a[0]); const hit = r && r.k === a[1]; if (hit) grownups.delete(a[0]); return { changes: hit ? 1 : 0 }; }
    if (/^UPDATE grownups SET l = \?, t = \?, f = \? WHERE m = \? AND k = \?$/.test(sql)) { const r = grownups.get(a[3]); if (!r || r.k !== a[4]) return { changes: 0 }; Object.assign(r, { l: a[0], t: a[1], f: a[2] }); return { changes: 1 }; }
    if (/^UPDATE grownups SET f = NULL WHERE f = \?$/.test(sql)) { let n = 0; for (const r of grownups.values()) if (r.f === a[0]) { r.f = null; n++; } return { changes: n }; }
    if (/^SELECT COUNT\(\*\) AS n FROM grownups$/.test(sql)) return { first: { n: grownups.size } };
    if (/^INSERT INTO grownups \(m, k, l, t, f\) VALUES \(\?, \?, \?, \?, \?\) ON CONFLICT\(m\) DO NOTHING$/.test(sql)) {
      if (grownups.has(a[0])) return { changes: 0 };
      grownups.set(a[0], { k: a[1], l: a[2], t: a[3], f: a[4] }); return { changes: 1 };
    }
    if (/^DELETE FROM grownups WHERE t < \?$/.test(sql)) { let n = 0; for (const [m, r] of grownups) if (r.t < a[0]) { grownups.delete(m); n++; } return { changes: n }; }
    if (/^DELETE FROM grownups WHERE m = \?$/.test(sql)) { return { changes: grownups.delete(a[0]) ? 1 : 0 }; }
    if (/^UPDATE accounts SET f = NULL WHERE f = \?$/.test(sql)) { let n = 0; for (const r of accounts.values()) if (r.f === a[0]) { r.f = null; n++; } return { changes: n }; }
    if (/^INSERT INTO signin_state \(h, c, b, p, r, l, v, n, a, e\) VALUES \(\?, \?, \?, \?, \?, \?, \?, \?, NULL, \?\)$/.test(sql)) {
      if (states.has(a[0]) || [...states.values()].some(r => r.c === a[1])) throw new Error("UNIQUE constraint failed: signin_state");
      states.set(a[0], { c: a[1], b: a[2], p: a[3], r: a[4], l: a[5], v: a[6], n: a[7], a: null, e: a[8] }); return { changes: 1 };
    }
    if (/^SELECT b, p, r, l, v, n, a, e FROM signin_state WHERE h = \?$/.test(sql)) { const r = states.get(a[0]); return { first: r ? { b: r.b, p: r.p, r: r.r, l: r.l, v: r.v, n: r.n, a: r.a, e: r.e } : null }; }
    if (/^SELECT h, p, a, e FROM signin_state WHERE c = \?$/.test(sql)) { for (const [h, r] of states) if (r.c === a[0]) return { first: { h, p: r.p, a: r.a, e: r.e } }; return { first: null }; }
    if (/^DELETE FROM signin_state WHERE h = \?$/.test(sql)) { return { changes: states.delete(a[0]) ? 1 : 0 }; }
    if (/^DELETE FROM signin_state WHERE h = \? AND a = \?$/.test(sql)) { const r = states.get(a[0]); const hit = r && r.a === a[1]; if (hit) states.delete(a[0]); return { changes: hit ? 1 : 0 }; }
    if (/^UPDATE signin_state SET a = '' WHERE h = \? AND a IS NULL AND e > \?$/.test(sql)) { const r = states.get(a[0]); const hit = r && r.a === null && r.e > a[1]; if (hit) r.a = ""; return { changes: hit ? 1 : 0 }; }
    if (/^UPDATE signin_state SET a = \? WHERE h = \? AND a = ''$/.test(sql)) { const r = states.get(a[1]); const hit = r && r.a === ""; if (hit) r.a = a[0]; return { changes: hit ? 1 : 0 }; }
    if (/^DELETE FROM signin_state WHERE a = \?$/.test(sql)) { let n = 0; for (const [h, r] of states) if (r.a === a[0]) { states.delete(h); n++; } return { changes: n }; }
    if (/^DELETE FROM signin_state WHERE e < \?$/.test(sql)) { let n = 0; for (const [h, r] of states) if (r.e < a[0]) { states.delete(h); n++; } return { changes: n }; }
    if (/^SELECT a FROM identities WHERE p = \? AND u = \?$/.test(sql)) { const r = identities.get(a[0] + "|" + a[1]); return { first: r ? { a: r.a } : null }; }
    if (/^SELECT p FROM identities WHERE a = \?$/.test(sql)) { for (const [k, r] of identities) if (r.a === a[0]) return { first: { p: k.split("|")[0] } }; return { first: null }; }
    if (/^INSERT INTO identities \(p, u, a, t\) VALUES \(\?, \?, \?, \?\) ON CONFLICT\(p, u\) DO UPDATE SET t = excluded.t WHERE a = excluded.a$/.test(sql)) {
      const k = a[0] + "|" + a[1], r = identities.get(k);
      if (r && r.a !== a[2]) return { changes: 0 };
      // The unique index identities_ap (a, p): one identity per provider on an account.
      for (const [k2, x] of identities) if (k2 !== k && x.a === a[2] && k2.split("|")[0] === a[0]) throw new Error("UNIQUE constraint failed: identities.a, identities.p");
      identities.set(k, { a: a[2], t: a[3] }); return { changes: 1 };
    }
    if (/^DELETE FROM identities WHERE p = \? AND u = \? AND a = \?$/.test(sql)) { const k = a[0] + "|" + a[1], r = identities.get(k); const hit = r && r.a === a[2]; if (hit) identities.delete(k); return { changes: hit ? 1 : 0 }; }
    if (/^DELETE FROM identities WHERE a NOT IN \(SELECT id FROM accounts\)$/.test(sql)) { let n = 0; for (const [k, r] of identities) if (!accounts.has(r.a)) { identities.delete(k); n++; } return { changes: n }; }
    if (/^DELETE FROM sessions WHERE a NOT IN \(SELECT id FROM accounts\)$/.test(sql)) { let n = 0; for (const [h, r] of sessions) if (!accounts.has(r.a)) { sessions.delete(h); n++; } return { changes: n }; }
    if (/^DELETE FROM identities WHERE a = \?$/.test(sql)) { let n = 0; for (const [k, r] of identities) if (r.a === a[0]) { identities.delete(k); n++; } return { changes: n }; }
    if (/^SELECT id, m FROM accounts WHERE id = \?$/.test(sql)) { const r = accounts.get(a[0]); return { first: r ? { id: a[0], m: r.m } : null }; }
    if (/^SELECT id, m, t, f FROM accounts WHERE id = \?$/.test(sql)) { const r = accounts.get(a[0]); return { first: r ? { id: a[0], m: r.m, t: r.t, f: r.f } : null }; }
    if (/^SELECT id, m, t, f FROM accounts WHERE m = \?$/.test(sql)) { for (const [id, r] of accounts) if (r.m === a[0]) return { first: { id, m: r.m, t: r.t, f: r.f } }; return { first: null }; }
    if (/^SELECT COUNT\(\*\) AS n FROM accounts$/.test(sql)) return { first: { n: accounts.size } };
    if (/^INSERT INTO accounts \(id, m, l, f, c, t\) VALUES \(\?, \?, \?, NULL, \?, \?\)$/.test(sql)) {
      if (accounts.has(a[0]) || [...accounts.values()].some(r => r.m === a[1])) throw new Error("UNIQUE constraint failed: accounts.m");
      accounts.set(a[0], { m: a[1], l: a[2], f: null, c: a[3], t: a[4] }); return { changes: 1 };
    }
    if (/^UPDATE accounts SET t = \?, l = \? WHERE id = \?$/.test(sql)) { const r = accounts.get(a[2]); if (!r) return { changes: 0 }; Object.assign(r, { t: a[0], l: a[1] }); return { changes: 1 }; }
    if (/^UPDATE accounts SET m = \? WHERE id = \?$/.test(sql)) {
      const r = accounts.get(a[1]); if (!r) return { changes: 0 };
      if ([...accounts].some(([id, x]) => id !== a[1] && x.m === a[0])) throw new Error("UNIQUE constraint failed: accounts.m");
      r.m = a[0]; return { changes: 1 };
    }
    if (/^UPDATE accounts SET f = \? WHERE id = \?$/.test(sql)) { const r = accounts.get(a[1]); if (!r) return { changes: 0 }; r.f = a[0]; return { changes: 1 }; }
    if (/^DELETE FROM sessions WHERE a IN \(SELECT id FROM accounts WHERE t < \?\)$/.test(sql)) { const old = new Set([...accounts].filter(([, r]) => r.t < a[0]).map(([id]) => id)); let n = 0; for (const [h, r] of sessions) if (old.has(r.a)) { sessions.delete(h); n++; } return { changes: n }; }
    if (/^DELETE FROM identities WHERE a IN \(SELECT id FROM accounts WHERE t < \?\)$/.test(sql)) { const old = new Set([...accounts].filter(([, r]) => r.t < a[0]).map(([id]) => id)); let n = 0; for (const [k, r] of identities) if (old.has(r.a)) { identities.delete(k); n++; } return { changes: n }; }
    if (/^DELETE FROM signin_state WHERE a IN \(SELECT id FROM accounts WHERE t < \?\)$/.test(sql)) { const old = new Set([...accounts].filter(([, r]) => r.t < a[0]).map(([id]) => id)); let n = 0; for (const [h, r] of states) if (old.has(r.a)) { states.delete(h); n++; } return { changes: n }; }
    if (/^DELETE FROM accounts WHERE t < \?$/.test(sql)) { let n = 0; for (const [id, r] of accounts) if (r.t < a[0]) { accounts.delete(id); n++; } return { changes: n }; }
    if (/^SELECT u FROM identities WHERE a = \? AND p = \?$/.test(sql)) { for (const [k, r] of identities) if (r.a === a[0] && k.split("|")[0] === a[1]) return { first: { u: k.slice(k.indexOf("|") + 1) } }; return { first: null }; }
    if (/^SELECT id FROM accounts WHERE t < \?$/.test(sql)) { return { all: [...accounts].filter(([, r]) => r.t < a[0]).map(([id]) => ({ id })) }; }
    if (/^DELETE FROM accounts WHERE id = \?$/.test(sql)) { return { changes: accounts.delete(a[0]) ? 1 : 0 }; }
    if (/^INSERT INTO sessions \(h, a, e\) VALUES \(\?, \?, \?\)$/.test(sql)) { sessions.set(a[0], { a: a[1], e: a[2] }); return { changes: 1 }; }
    if (/^SELECT a, e FROM sessions WHERE h = \?$/.test(sql)) { const r = sessions.get(a[0]); return { first: r ? { a: r.a, e: r.e } : null }; }
    if (/^SELECT h FROM sessions WHERE a = \? ORDER BY e DESC, h DESC$/.test(sql)) { return { all: [...sessions].filter(([, r]) => r.a === a[0]).sort((x, y) => y[1].e - x[1].e || (x[0] < y[0] ? 1 : -1)).map(([h]) => ({ h })) }; }
    if (/^SELECT h FROM sessions WHERE h = \?$/.test(sql)) { return { first: sessions.has(a[0]) ? { h: a[0] } : null }; }
    if (/^DELETE FROM sessions WHERE h = \?$/.test(sql)) { return { changes: sessions.delete(a[0]) ? 1 : 0 }; }
    if (/^DELETE FROM sessions WHERE a = \?$/.test(sql)) { let n = 0; for (const [h, r] of sessions) if (r.a === a[0]) { sessions.delete(h); n++; } return { changes: n }; }
    if (/^DELETE FROM sessions WHERE e < \?$/.test(sql)) { let n = 0; for (const [h, r] of sessions) if (r.e < a[0]) { sessions.delete(h); n++; } return { changes: n }; }
    if (/^SELECT f FROM kept WHERE a = \?$/.test(sql)) { const r = kept.get(a[0]); return { first: r ? { f: r.f } : null }; }
    if (/^SELECT f, x FROM kept WHERE a = \?$/.test(sql)) { const r = kept.get(a[0]); return { first: r ? { f: r.f, x: r.x } : null }; }
    if (/^INSERT INTO kept \(a, f, x, t\) SELECT id, \?, \?, \? FROM accounts WHERE id = \? ON CONFLICT\(a\) DO UPDATE SET f = excluded.f, x = excluded.x, t = excluded.t$/.test(sql)) { if (!accounts.has(a[3])) return { changes: 0 }; kept.set(a[3], { f: a[0], x: a[1], t: a[2] }); return { changes: 1 }; }
    if (/^INSERT INTO kept \(a, f, x, t\) VALUES \(\?, \?, \?, \?\) ON CONFLICT\(a\) DO UPDATE SET f = excluded.f, x = excluded.x, t = excluded.t$/.test(sql)) { kept.set(a[0], { f: a[1], x: a[2], t: a[3] }); return { changes: 1 }; }
    if (/^DELETE FROM kept WHERE a = \?$/.test(sql)) { return { changes: kept.delete(a[0]) ? 1 : 0 }; }
    if (/^DELETE FROM kept WHERE f = \?$/.test(sql)) { let n = 0; for (const [k, r] of kept) if (r.f === a[0]) { kept.delete(k); n++; } return { changes: n }; }
    if (/^DELETE FROM kept WHERE f IN \((\?, )*\?\)$/.test(sql)) { if (a.length > 100) throw new Error("too many ?"); let n = 0; for (const [k, r] of kept) if (a.includes(r.f)) { kept.delete(k); n++; } return { changes: n }; }
    if (/^DELETE FROM kept WHERE a NOT IN \(SELECT id FROM accounts\)$/.test(sql)) { let n = 0; for (const k of [...kept.keys()]) if (!accounts.has(k)) { kept.delete(k); n++; } return { changes: n }; }
    if (/^DELETE FROM kept WHERE a IN \(SELECT id FROM accounts WHERE t < \?\)$/.test(sql)) { let n = 0; for (const k of [...kept.keys()]) { const r = accounts.get(k); if (r && r.t < a[0]) { kept.delete(k); n++; } } return { changes: n }; }
    if (/^SELECT l, COUNT\(\*\) AS n FROM grownups GROUP BY l$/.test(sql)) { const c = {}; for (const r of grownups.values()) c[r.l] = (c[r.l] || 0) + 1; return { all: Object.keys(c).map(l => ({ l, n: c[l] })) }; }
    if (/^SELECT l, COUNT\(\*\) AS n FROM accounts WHERE m NOT IN \(SELECT m FROM grownups\) AND id NOT IN \(SELECT a FROM quiet\) GROUP BY l$/.test(sql)) { const c = {}; for (const [id, r] of accounts) if (!grownups.has(r.m) && !quiet.has(id)) c[r.l] = (c[r.l] || 0) + 1; return { all: Object.keys(c).map(l => ({ l, n: c[l] })) }; }
    if (/^SELECT rowid AS r, m, l FROM grownups WHERE rowid > \? ORDER BY rowid LIMIT \?$/.test(sql)) {
      const n = rowid("g", grownups); return { all: [...grownups].map(([m, r]) => ({ r: n(m), m, l: r.l })).filter(x => x.r > a[0]).sort((x, y) => x.r - y.r).slice(0, a[1]) };
    }
    if (/^SELECT rowid AS r, m, l FROM accounts WHERE rowid > \? AND m NOT IN \(SELECT m FROM grownups\) AND id NOT IN \(SELECT a FROM quiet\) ORDER BY rowid LIMIT \?$/.test(sql)) {
      const n = rowid("a", accounts); return { all: [...accounts].filter(([id, r]) => !grownups.has(r.m) && !quiet.has(id)).map(([id, r]) => ({ r: n(id), m: r.m, l: r.l })).filter(x => x.r > a[0]).sort((x, y) => x.r - y.r).slice(0, a[1]) };
    }
    if (/^SELECT h, planned, sent, failed, p, r, done FROM news WHERE id = \?$/.test(sql)) { const r = news.get(a[0]); return { first: r ? { h: r.h, planned: r.planned, sent: r.sent, failed: r.failed, p: r.p, r: r.r, done: r.done } : null }; }
    if (/^INSERT INTO news \(id, h, t, u, planned\) VALUES \(\?, \?, \?, \?, \?\) ON CONFLICT\(id\) DO NOTHING$/.test(sql)) {
      if (news.has(a[0])) return { changes: 0 };
      news.set(a[0], { h: a[1], t: a[2], u: a[3], planned: a[4], sent: 0, failed: 0, p: 1, r: 0, done: null, x: 0 }); return { changes: 1 };
    }
    if (/^UPDATE news SET x = \?, u = \? WHERE id = \? AND x < \? AND p = \? AND r = \? AND done IS NULL$/.test(sql)) {
      const r = news.get(a[2]); const hit = r && r.x < a[3] && r.p === a[4] && r.r === a[5] && r.done === null;
      if (hit) Object.assign(r, { x: a[0], u: a[1] }); return { changes: hit ? 1 : 0 };
    }
    if (/^UPDATE news SET x = 0 WHERE id = \? AND p = \? AND r = \?$/.test(sql)) { const r = news.get(a[0]); const hit = r && r.p === a[1] && r.r === a[2]; if (hit) r.x = 0; return { changes: hit ? 1 : 0 }; }
    if (/^UPDATE news SET p = \?, r = \?, done = \?, sent = sent \+ \?, failed = failed \+ \?, x = 0, u = \? WHERE id = \? AND p = \? AND r = \? AND done IS NULL$/.test(sql)) {
      const r = news.get(a[6]); const hit = r && r.p === a[7] && r.r === a[8] && r.done === null;
      if (hit) Object.assign(r, { p: a[0], r: a[1], done: a[2], sent: r.sent + a[3], failed: r.failed + a[4], x: 0, u: a[5] }); return { changes: hit ? 1 : 0 };
    }
    if (/^INSERT INTO quiet \(a, t\) SELECT id, \? FROM accounts WHERE m = \? ON CONFLICT\(a\) DO NOTHING$/.test(sql)) { let n = 0; for (const [id, r] of accounts) if (r.m === a[1] && !quiet.has(id)) { quiet.set(id, { t: a[0] }); n++; } return { changes: n }; }
    if (/^DELETE FROM quiet WHERE a = \?$/.test(sql)) { return { changes: quiet.delete(a[0]) ? 1 : 0 }; }
    if (/^DELETE FROM quiet WHERE a NOT IN \(SELECT id FROM accounts\)$/.test(sql)) { let n = 0; for (const k of [...quiet.keys()]) if (!accounts.has(k)) { quiet.delete(k); n++; } return { changes: n }; }
    // "Report a problem" counts (sync/report.js and sync/reports.sql): one row per day and key.
    if (/^SELECT n FROM report_day WHERE k = \?$/.test(sql)) { const r = reportDay.get(a[0]); return { first: r ? { n: r.n } : null }; }
    if (/^INSERT INTO report_day \(k, d, n\) VALUES \(\?, \?, 1\) ON CONFLICT\(k\) DO UPDATE SET n = n \+ 1 WHERE n < \?$/.test(sql)) {
      const r = reportDay.get(a[0]);
      if (!r) { reportDay.set(a[0], { d: a[1], n: 1 }); return { changes: 1 }; }
      if (r.n < a[2]) { r.n++; return { changes: 1 }; }
      return { changes: 0 };
    }
    if (/^UPDATE report_day SET n = n - 1 WHERE k = \? AND n > 0$/.test(sql)) { const r = reportDay.get(a[0]); const hit = r && r.n > 0; if (hit) r.n--; return { changes: hit ? 1 : 0 }; }
    if (/^INSERT INTO report_day \(k, d, n\) VALUES \(\?, \?, \?\) ON CONFLICT\(k\) DO UPDATE SET n = MAX\(n, \?\)$/.test(sql)) {
      const r = reportDay.get(a[0]); if (r) r.n = Math.max(r.n, a[3]); else reportDay.set(a[0], { d: a[1], n: a[2] }); return { changes: 1 };
    }
    if (/^INSERT INTO signin_report \(h, e\) VALUES \(\?, \?\)$/.test(sql)) { if (reportIn.has(a[0])) throw new Error("UNIQUE constraint failed: signin_report"); reportIn.set(a[0], { e: a[1] }); return { changes: 1 }; }
    if (/^SELECT h FROM signin_report WHERE h = \?$/.test(sql)) { return { first: reportIn.has(a[0]) ? { h: a[0] } : null }; }
    if (/^DELETE FROM signin_report WHERE e < \?$/.test(sql)) { let n = 0; for (const [h, r] of reportIn) if (r.e < a[0]) { reportIn.delete(h); n++; } return { changes: n }; }
    if (/^INSERT INTO quiet \(a, t\) VALUES \(\?, \?\)$/.test(sql)) { if (quiet.has(a[0])) throw new Error("UNIQUE constraint failed: quiet"); quiet.set(a[0], { t: a[1] }); return { changes: 1 }; }
    if (/^DELETE FROM report_day WHERE d < \?$/.test(sql)) { let n = 0; for (const [k, r] of reportDay) if (r.d < a[0]) { reportDay.delete(k); n++; } return { changes: n }; }
    throw new Error("fake D1 does not know: " + sql);
  };
  return {
    rows, stats, grownups, accounts, identities, sessions, states, kept, news, quiet, reportDay, reportIn,
    prepare(sql) {
      let args = [];
      const q = {
        bind(...a) { args = a; return q; },
        async first() { return run(sql, args).first ?? null; },
        async all() { return { results: run(sql, args).all ?? [] }; },
        async run() { const r = run(sql, args); return { meta: { changes: r.changes ?? 0 } }; }
      };
      return q;
    },
    // D1's batch: the statements one after the other (a stand-in; the real one is one transaction).
    async batch(list) { const out = []; for (const q of list) out.push(await q.run()); return out; }
  };
}
