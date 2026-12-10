-- "Report a problem" counts (sync/report.js), in loopy-grownups. One row per day and key; the nightly job deletes
-- the rows of earlier days. k is like "2026-12-07|all", "|typed", "|p:<hash of a puzzle>" or "|m:<HMAC of an email>";
-- never an address. Only IF NOT EXISTS, so the deploy job can run it every time.
CREATE TABLE IF NOT EXISTS report_day (k TEXT PRIMARY KEY, d TEXT NOT NULL, n INTEGER NOT NULL);
