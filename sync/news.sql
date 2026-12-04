-- loopy "Stay in touch": sending one note to the list, and unsubscribing. See sync/README.md and sync/news.js.
-- Same database as grownups.sql (loopy-grownups, kept in the EU). Only CREATE ... IF NOT EXISTS, so running it
-- again is safe. It changes no grownups or accounts row. Counts only: no row here holds an email.
-- news   one row per note that was really sent (a dry run and a test send write nothing).
--        id: the note's name, like "spring-2027" (a-z, 0-9 and -). h: hash of the English and German text, so the
--        same id with other text is refused. t: when the first page went out, u: when the last one did (milliseconds).
--        planned: how many emails the list held when the sending began. sent, failed: counts so far (an email the mail
--        service refused is counted as failed and skipped, never tried again).
--        p: the list being worked on, 1 = the typed list (grownups), 2 = signed-in accounts that are not on the typed list.
--        r: the last row number (rowid) done in that list. r moves only after a page has been sent (or, when part of a split
--        page went out and the rest was stopped, to the last mail handled), together with the counts. done: when the last page went out, else NULL.
--        x: a lease, the time (milliseconds) until which one call works on the page at the cursor; 0 means none. If the Worker dies
--        the lease runs out after 60 seconds and the next call sends the same page again with the same Idempotency-Key.
-- quiet  a signed-in account that asked to get no more notes. a: the account id (never the email), t: when.
--        An unsubscribe deletes the typed row but never the account, so the account is remembered here instead.
--        Deleted with the account ("Delete my account", and the nightly job for an account that is gone).
CREATE TABLE IF NOT EXISTS news (id TEXT PRIMARY KEY, h TEXT NOT NULL, t INTEGER NOT NULL, u INTEGER NOT NULL, planned INTEGER NOT NULL, sent INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0, p INTEGER NOT NULL DEFAULT 1, r INTEGER NOT NULL DEFAULT 0, done INTEGER, x INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS quiet (a TEXT NOT NULL PRIMARY KEY, t INTEGER NOT NULL);
