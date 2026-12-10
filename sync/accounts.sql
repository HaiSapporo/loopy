-- loopy "Sign in with Google": accounts for grown-ups. See sync/README.md. Same database as grownups.sql
-- (loopy-grownups, kept in the EU). Only CREATE ... IF NOT EXISTS, so running it again is safe. It changes no
-- grownups row: an account is a checked email next to the typed "Stay in touch" list, not a replacement.
-- accounts   id: random. m: the email Google checked, lower case, one account per email. l: language, en or de.
--            f: the family id when the grown-up ticked "Also link my email to our Family sync", else NULL (cleared
--            when the family copy goes). c: created, t: last sign-in (milliseconds). Deleted 2 years after t.
-- identities p: the provider (google), u: the provider's user number (its "sub"), a: the account. No name, no picture.
-- sessions   h: hash of a random token (the token itself stays on the device), a: the account, e: expires in 90 days.
-- signin_state  one row per sign-in on its way, deleted after 10 minutes. h: hash of the state sent to Google.
--            c: the page's challenge (hash of its secret v). b: hash of the short cookie. p: provider, r: where to
--            return, l: language, v: the PKCE verifier, n: the nonce. a: NULL while the grown-up is at Google,
--            '' while the answer is checked, the account id when done. e: expires.
-- signin_report  a sign-in that was started from Report a problem (the news list is not for it). h: the same hash as signin_state,
--            e: expires (10 minutes). Deleted at the next report sign-in and by the nightly job.
-- kept       "Keep our family code with my account" (issue #378). a: the account, f: the family id, x: the family code
--            sealed with AES-GCM under the Worker secret KEEP_KEY (extra data: the account and family, so a row moved to
--            another account does not open), t: when kept. One code per account. Without KEEP_KEY nothing is kept.
--            The Worker holds the key, so the server CAN open it. Deleted on untick, Delete my account, Turn off
--            everywhere, when the family copy expires and when the account does. Sign out keeps it.
CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, m TEXT NOT NULL UNIQUE, l TEXT NOT NULL, f TEXT, c INTEGER NOT NULL, t INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS identities (p TEXT NOT NULL, u TEXT NOT NULL, a TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (p, u));
CREATE INDEX IF NOT EXISTS identities_a ON identities (a);
-- One identity per provider on an account: two Google accounts with the same checked email cannot share one loopy account.
CREATE UNIQUE INDEX IF NOT EXISTS identities_ap ON identities (a, p);
CREATE TABLE IF NOT EXISTS sessions (h TEXT PRIMARY KEY, a TEXT NOT NULL, e INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_a ON sessions (a);
CREATE TABLE IF NOT EXISTS signin_state (h TEXT PRIMARY KEY, c TEXT NOT NULL UNIQUE, b TEXT NOT NULL, p TEXT NOT NULL, r TEXT NOT NULL, l TEXT NOT NULL, v TEXT NOT NULL, n TEXT NOT NULL, a TEXT, e INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS signin_state_e ON signin_state (e);
CREATE TABLE IF NOT EXISTS signin_report (h TEXT PRIMARY KEY, e INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS kept (a TEXT PRIMARY KEY, f TEXT NOT NULL, x TEXT NOT NULL, t INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS kept_f ON kept (f);
