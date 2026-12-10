# Family sync server

Family sync keeps a family's stars the same on all their devices, by themselves. This folder is the small server it uses: a Cloudflare Worker with a D1 database, on Cloudflare's free plan. It is not part of the site, and Pages does not publish it.

The plan and the options it was picked from: [docs/plans/remote-sync/](../docs/plans/remote-sync/README.md). Roadmap issue: #131.

## How it works

- **Off by default.** A device sends nothing until a grown-up taps **Turn on** or **Join with a code** in ⚙ Settings on the home page. With sync off and no sign-in waiting, `loopy-sync.js` is never loaded, so the site is exactly as fast as before.
- **One family code.** Turn on makes a 16-letter family code, such as `7K2M-QX9D-4HPT-W3RA`. Another device joins by typing it or by scanning its QR code.
- **Locked before it leaves.** The device makes three things from the code (PBKDF2-SHA256, 200,000 rounds): the family's id, a write key, and the key that locks the data (AES-GCM). It sends only the locked copy. The server never sees the code and cannot read the copy, unless a signed-in grown-up ticks **Keep our family code with my account** (see below, off by default).
- **The pages never wait.** Stars are saved in the browser first, as always. The home page reads the family copy after it has loaded, adds what is new (the same merge as a stars code: nothing is taken away, and stars are counted per device, so stars earned on two devices at the same time add up; see `join` in `src/loopy.js`) and sends this device's copy back. It reloads once if the copy brought something new. A game page sends its new stars 20 seconds after a change, at most every 2 minutes, and when the game is left.
- **A device left open catches up.** After 5 minutes with no tap, click or key, any page reads the family copy and reloads once if something new came. While nobody touches it, it checks again every 15 minutes, for up to an hour. It never does this while loopy is hidden, while a box is open, or while Settings is in use (a tap or key in the last 5 minutes, or a focused field with text in it). Settings left open and untouched does not hold a page back: a sign-in opens it by itself, and a grown-up may walk away from it. A sign-in on a device that syncs reads the copy at once. That is at most 4 reads an idle hour, and a read with nothing new is a few bytes.
- **Old copies go.** A family copy not saved for 400 days is deleted every night.
- **Counts, no names.** The same nightly job writes one row into a `stats` table: the day, how many families there are, how many saved in the last 7 and 30 days, and the size of all copies together. `GET /stats` answers the last 90 rows. No ids, no names, no emails.

## Stay in touch

A grown-up can leave their email in ⚙ Settings on the home page (above Family sync), to hear about new games. Nothing is sent until they tap **Save**. The email, the language (`en` or `de`) and the time go to this same Worker (`POST /g`) and into a **second database**, `loopy-grownups`, made in the EU (`--location weur`), apart from the family copies. The device makes a random remove key and keeps it in the browser (`loopy.touch`); the server keeps only a hash of it, so only that device can delete the row (**Remove**, `POST /g?del=1`). The key never changes once an email is saved, so posting someone else's email cannot take their row over, and the server answers the same whether an email is on the list or not. The owner can delete rows by hand in the D1 Console. An email is deleted 2 years after it was saved. The site's privacy note (`privacy/`) says all this to parents.

**Linked to the family, on request** (issue #169). With Family sync on, the Stay in touch part shows a second tick box, **Also link my email to our Family sync**. Ticked, the save carries the family id (`f`) and the family's write key (`w`, checked against the family row, so only a device in that family can link to it), and the row keeps the id in the `f` column, so the owner can see which locked family copy goes with which email (`tools/sync-families.mjs` prints the family's 6-letter handle next to the email). The copy stays locked, so that still tells nothing about stars or names (unless the family code is kept with an account, below). A save without the tick sets `f` back to NULL, and so does deleting the family copy (`POST /f/<id>?del=1`) or the nightly job when a copy expires. The tick box is not shown while sync is off. The column was added after the table existed: the deploy job runs `grownups-link.sql` once when it is missing.

## Sign in with Google

A grown-up can also sign in with Google (issue #376). The Worker runs the whole sign-in (`auth.js`), so no loopy page loads anything from Google (the button sends the browser to Google's own page, and while a sign-in is waiting `loopy-sync.js` loads even with Family sync off). An account is a checked email, the language, when they last signed in and, if they tick it, the family link. It lives in the same EU database (`loopy-grownups`), in four tables made by `accounts.sql`: `accounts`, `identities` (provider and the provider's user number), `sessions` and `signin_state`. One loopy account can have only one Google account (a unique index on the account and provider). No name, no picture and no Google token is kept. The accounts **extend** the Stay in touch list: signing in changes no `grownups` row. **Delete my account** removes the account, its identities and sessions, and the `grownups` row with the same email (Google checked the email). The family copy is not touched.

How a sign-in goes:

1. The page makes a secret `v` and keeps it on the device. It sends only `c`, the hash of `v`, to `GET /auth/google/start?c=&r=&l=`. The request must carry a `Referer` whose origin is one of `ORIGINS` (loopy's home page sends its origin; a link from a mail or another site sends none), otherwise it goes home with `#signin=from`, with no row and no cookie. That stops a start link made by someone else, not a script. Browser storage is per origin, so every page on `https://amalrajvinoth.github.io` (every Pages repo of this account) can read `loopy.account` and passes this check; an open redirect or XSS in any other Pages repo of this account would bring the login CSRF back, so keep no other Pages repo with user content or open redirects on this account until loopy has its own domain (each domain then gets its own storage). A browser or add-on that strips the `Referer` blocks the button; the typed email still works. `r` must be exactly one entry of `HOMES` in `wrangler.toml`, so nothing can be sent to another address. The Worker stores the one-time values (as hashes) for 10 minutes, sets the short cookie `__Host-signin` (HttpOnly, Secure, SameSite=Lax) and goes to Google.
2. Google comes back to `GET /auth/google/callback`. The Worker needs the cookie (so the way back belongs to the browser that began), claims the state once, trades the code for the ID token server to server with the client secret and the PKCE verifier, and checks `iss`, `aud`, `azp`, `exp`, the nonce and that Google checked the email. Then it goes to `<home>#signin=done` (or `no`, `mail`, `taken`, `err`, `wait`, `off`): a status word, never a secret.
3. The page trades `v` for a session at `POST /auth/session`. That works once. `409` means the grown-up is still at Google. The session token is only in the device's storage, 90 days, and the server keeps its hash. No secret is ever in a URL or in history.

Without `GOOGLE_CLIENT_ID` or the secret `GOOGLE_CLIENT_SECRET` the start goes to `#signin=off` and nothing else changes. Without the `GROWNUPS` database the start and the callback go home with `#signin=off`, and the other `/auth` routes answer `503`. There is no cap on waiting sign-ins. One address makes at most 6 starts a minute (`LIMIT_AUTH_START`); each start writes a row with its indexes before anyone has proved who they are, and deletes it later (a start deletes expired rows, the nightly job too). Many addresses can still add up. A possible later hardening: seal the state under a Worker secret and write nothing until the callback. The nightly job deletes finished sign-in rows, old sessions, identities and sessions whose account is gone, and accounts with no sign-in for 2 years; deleting a family copy, and the job when a copy expires, clear an account's family link (`accounts.f`).

To add Google (the repo owner): in the Google Cloud console make a Web application client with the redirect `https://loopy-sync.loopy-1e2.workers.dev/auth/google/callback`, put its **Client ID** in `GOOGLE_CLIENT_ID` in `wrangler.toml` (a var set only in the dashboard is overwritten by the next deploy), and add the **Client secret** as the Worker secret `GOOGLE_CLIENT_SECRET` in the Cloudflare dashboard, before the merge. Never write the secret in the repo or a chat. Keep Workers logs off: the callback address carries `state`. A later provider is one more entry in `PROVIDERS` in `auth.js`, with its own `emailOk`.

### Keep the family code with an account (issue #378)

Off unless the Worker secret `KEEP_KEY` is set: 32 random bytes, base64 (`openssl rand -base64 32`, set in the Cloudflare dashboard, never in the repo). A signed-in grown-up with Family sync on can tick **Keep our family code with my account**. The page sends the code to `POST /auth/keep`; the Worker seals it (AES-GCM, `KEEP_KEY`, with the account and family id as extra data) and keeps one row per account in the `kept` table (`a` account, `f` family id, `x` sealed code, `t` time). A new device that signs in with sync off is asked once ("Join your family's sync?"); only on **Join** does it call `POST /auth/code` (only within 10 minutes of sign-in), check that the code makes the family id it was given, and join as with a typed code. A device already in another family is never asked and never switched.

**Limit:** `/auth/keep` has no freshness rule on purpose (the tick must work days after signing in). So a stolen session can store a code of the thief's own family, and the owner's next new device would be asked to join it. A device never joins without a tap.

**To switch it off:** remove the secret `KEEP_KEY` and run `DELETE FROM kept` in the `loopy-grownups` D1 (the rows stay there otherwise, sealed but unused).

The Worker holds the key, so **the server can open the code and so the family copy**, and so can anyone who can deploy the Worker. That is why it is opt-in. The server cannot check that the code belongs to the family (the id comes from a slow PBKDF2); the page checks it at join. Sign out keeps the row; untick, **Delete my account**, **Turn off everywhere**, the family copy expiring (the nightly job, up to 693 copies a night) and the account expiring delete it. Changing `KEEP_KEY` makes old rows fail to open: they are deleted when read. No route logs a code, and no code is ever in a URL.

To read the list, one line per email, accounts first (**checked**) and the typed rows after them. In **loopy-grownups**, Console:

```sql
SELECT m AS email, l AS lang, substr(f, 1, 6) AS family, datetime(t / 1000, 'unixepoch') AS signed_in, 'checked' AS how FROM accounts
UNION ALL
SELECT m, l, substr(f, 1, 6), datetime(t / 1000, 'unixepoch'), 'typed' FROM grownups WHERE m NOT IN (SELECT m FROM accounts)
ORDER BY 4 DESC;
SELECT (SELECT COUNT(*) FROM accounts) AS signed_in, (SELECT COUNT(*) FROM grownups) AS typed;
```

To read the list: Cloudflare dashboard, **Storage & Databases**, **D1**, **loopy-grownups**, **Console**:

```sql
SELECT m AS email, l AS lang, substr(f, 1, 6) AS family, datetime(t / 1000, 'unixepoch') AS saved FROM grownups ORDER BY t DESC;
SELECT COUNT(*) AS grownups FROM grownups;
```

And the counts, in **loopy-sync**:

```sql
SELECT * FROM stats ORDER BY day DESC;
```

## Send news to the list (issue #346)

The owner can send one note to the Stay in touch list, in each person's language, through [Resend](https://resend.com) (free plan: 100 mails a day, 3,000 a month). It is off until the secrets below are set: every new route then answers `503` and nothing else changes.

**Set it up (the repo owner, once).**

1. Make a Resend account, add and check the sending domain, and make an API key.
2. In `wrangler.toml` set `MAIL_FROM` to the sender, such as `loopy <news@your-domain>`. It is a var because a var set only in the dashboard is overwritten by the next deploy. `NEWS_HOME` (also a var) is the site address the unsubscribe page's buttons go back to, now `https://loopykids.de/`; empty means the first address in `HOMES`. It is also where the unsubscribe link in every mail points, so the link shows the site's address and not the Worker's. That needs a Worker route `loopykids.de/g/bye*` on the Worker `loopy-sync` (Cloudflare dashboard, Workers & Routes). Without the route the link does not work. With `NEWS_HOME` empty the link stays on the Worker's own address.
3. In the Cloudflare dashboard add these Worker secrets (never in the repo or a chat): `RESEND_API_KEY`, `MAIL_KEY` (signs the unsubscribe links, 32 characters or more, `openssl rand -base64 32`), `SEND_KEY` (your key for `/g/send`, 32 characters or more) and `MAIL_TEST` (your own address, for the test send).
4. In GitHub add the repository secret `NEWS_SEND_KEY`, the same value as `SEND_KEY`.
5. Merge. The deploy job runs `news.sql` (tables `news` and `quiet`) before it deploys.

Changing `MAIL_KEY` makes every old unsubscribe link fail, so keep it. So does removing the route `loopykids.de/g/bye*`, or moving loopykids.de off Cloudflare: keep the route as long as old mails may be opened. `MAIL_FROM` must be a mailbox you read: the mails carry no Reply-To, so a reply goes to the sender address.

**Send a note.** Notes go out only for a new game, not for every change: the note starts with a `game:` line (a game folder that exists), and the tool refuses it otherwise. The note text is up to 5000 characters. On the day of a test send, use `max` 98: the test mails count toward the day's 100. Write `docs/news/<id>.md` (`docs/news/README.md` says how). Actions tab, **Send news**, **Run workflow**: first `dry` (counts), then `test` (one English and one German mail to you), then `send`. A run sends at most `max` mails (up to 100); on the free plan run it once a day until it says it is finished. The job log holds counts only.

**How it works.** `POST /g/send` (`news.js`) needs `Authorization: Bearer <SEND_KEY>`. A dry run counts both lists (an email in both counts once, an account that unsubscribed is left out). A real send reads the list in pages by row number, keeps its place in the `news` table, and takes a 60-second lease on the cursor before it sends a page, so two calls never work on one page. The cursor moves only after Resend has answered, in the same statement that adds the counts. A page goes to Resend as one batch (up to 100 mails) with an Idempotency-Key. The batch asks Resend for permissive validation (`x-batch-validation: permissive`, from Resend's docs, not yet tried against the live API): good mails go out and bad ones come back by index, counted as `failed`. If the service refuses a whole page anyway (422), the page is split in halves until the bad address stands alone and only it is counted as `failed`. One page uses at most 30 mail-service calls (one bad address takes 15). If several bad addresses use them up, the call answers 502 with what was settled kept, and the next call carries on. A daily or monthly quota answer (429) stops with the cursor where it was (or after the part that went out): carry on tomorrow. The same id with other text is refused, and a finished id cannot be sent again. Each mail is plain text with the person's language, a footer and a `List-Unsubscribe` header with one-click POST (RFC 8058).

**The game link.** `POST /g/send` needs `game` (`<subject>/<game>`, which `tools/sync-news.mjs` takes from the note's first line). The Worker adds one line to the end of each language's text, "Play it here: <NEWS_HOME><subject>/<game>/" (German "Hier spielen: ..."), above the footer. Without `NEWS_HOME` it uses the first address in `HOMES`. The line is added before the preview, the test and the real send, and before the "same text" check, so all three show the same mail.

**Unsubscribe.** The link is `GET /g/bye?m=&t=&l=`; `t` is an HMAC of the email under `MAIL_KEY`. The page shows one button and deletes nothing (mail scanners open links). The button, and a mail app's one-click, send `POST /g/bye`: it deletes the typed row and adds a signed-in account's id to `quiet`, so the account stays but gets no more notes. The page is the same whether or not the email was on the list. `Delete my account` and the nightly job clear `quiet`.

**Limits.** A grown-up who is on both lists (typed and signed in) gets the note once, because the signed-in copy is skipped while the typed email is on the list. If that person removes the typed email in the short time between the two lists of one send (the typed list goes first), the signed-in copy is sent and they get the note twice. Nothing is stored per person to prevent it, on purpose: a log of who got which mail would be one more list of emails. If the Worker stops in the middle of a call, the lease runs out after 60 seconds. The next call then sends the same page again with the same Idempotency-Key, so no page is skipped. Resend keeps a key for 24 hours, so a call that is repeated after more than a day could mail that page twice. The key is made from the note, the list and the place in it, so carry on with the same `max` after a stop, or Resend refuses the page (502) until the day is over. SQLite can reuse the row number of the newest row after it was deleted, so a person who signs up in that moment can miss one send. A person on both lists (typed and signed in) gets the typed list's mail only, once, with the typed list's footer. A stop after part of a split page keeps the part that went out. The Workers logs are off (the link has the email): keep them off.

## Report a problem by mail (issue #410)

A grown-up can send the owner a note about a problem, with a screen picture (on by default; the grown-up can untick it). It uses the same mail service (Resend) and the same secrets as the news, and is off (`503`) until `GROWNUPS`, `RESEND_API_KEY`, `MAIL_KEY` (32 characters or more), `REPORT_TO` and a sender are set. `REPORT_TO`, `REPORT_FROM` and `REPORT_BITS` are vars in `wrangler.toml`. `REPORT_TO` is the owner's inbox. It is the only address a report is mailed to; an address in the request is never used. `REPORT_FROM` is the sender, on a domain Resend has checked (empty means `MAIL_FROM`). The table `report_day` is made by `reports.sql`, which the deploy job runs before it deploys. A Google sign-in started from the box (`/auth/google/start` with `w=report`) keeps a row in `signin_report` for 10 minutes, and a NEW account that sign-in makes is put on the `quiet` list from the start, so a reporter does not get the news; an existing account is not changed.

**A small sum first.** `GET /report/puzzle` gives `c`, a challenge signed with `MAIL_KEY` (no new secret, nothing stored), and `d`, the number of zero bits (`REPORT_BITS`, 10 to 20, default 15). The page finds `n` so that the first `d` bits of SHA-256 of `c:n` are zero and sends both. A puzzle works once, for 10 minutes, also over midnight. This makes a script pay a little for each report; it is not a lock.

**Caps** (counted in `report_day`, one row per day and key, deleted by the nightly job): 5 reports a day for one email or account, 30 typed emails a day in all, 40 in all. The free mail plan allows 100 mails a day, and news needs room. A refusal because of a cap changes no other count. When Resend says no (`502`), the sender, typed and total counts are given back. The refund is tried twice. A refund that still fails keeps the count until the nightly clean-up. When Resend says its own quota is used, the counts are given back and a separate row `<day>|closed` shuts the day. Refunds never touch it. A signed-in report stores the account id in the counter row. A typed-email report stores only an HMAC of the email under `MAIL_KEY`, never the address. Both rows hold the day and counts, and the nightly job removes them. The address limit is `LIMIT_REPORT`, 6 a minute per address: one report is two requests.

**Who can call it.** `ORIGINS` only stops a browser on another site. A script can fake the header. The puzzle and the caps are what slow a script. It is on as soon as it deploys if `RESEND_API_KEY` and `MAIL_KEY` are set, because `REPORT_TO` is in `wrangler.toml`.

**What is kept.** Resend keeps a copy of each mail (note, picture, reply address) for a short time. Loopy's database keeps only counts and an HMAC. The mail stays in the owner's inbox until the owner deletes it.

**Set it up.** Do these before the merge.
1. `info@loopykids.de` must receive mail. Send it a test.
2. Turn off any auto-reply, vacation reply or forwarding rule on that inbox. It would answer the `Reply-To`, so it would mail any address a stranger typed.
3. `REPORT_FROM` must be on the domain Resend has checked.
4. Set `GROWNUPS`, `RESEND_API_KEY` and `MAIL_KEY` (32 characters or more). `REPORT_TO` is already in `wrangler.toml`.
5. Check the Resend field names with the first real report.

**The mail.** One plain-text mail to `REPORT_TO`, `reply_to` the grown-up's email, subject `[loopy problem] <game folder or home>: <English name of the kind>`. The first line says `Google-checked` for a signed-in grown-up, or `email not checked: do not mail it automatically` for a typed one: anyone can type any address, so a typed one is only a reply address. A fixed `Note:` line comes before the note, so a fake `From:` line typed inside it is plainly part of the note. The picture is attached as `loopy-<game>.png`. The request fields were written from Resend's API reference as remembered (`reply_to`, and `attachments` with `filename` and base64 `content`): check them against the live API with the first real report. Nothing in `report.js` logs, and the Worker's logs stay off.

## See how many families use it

Four ways, all counts only on GitHub. Nobody can see who: the server has no names, no family codes and no IP addresses.

1. **The Monday issue.** Every Monday at 05:23 UTC the **Family sync usage** job (`.github/workflows/sync-usage.yml`, report in `tools/sync-usage.mjs`) counts families and grown-ups and writes the latest numbers into one open issue titled **Family sync and grown-ups** (label `usage`, assigned to the owner), next to the **Forks and stars** issue. The table has a Now and a Last week column: families with sync on, saved in the last day, week and month, quiet for 30 days, the size of all copies, grown-ups on the Stay in touch list by language, and one number a week for the last 8 weeks. When a family turned sync on, a family went quiet, or a grown-up joined the list, the job adds the report as a comment, so the owner gets an email. Nothing new, no comment. The issue text keeps last week's counts in a hidden line (`<!-- loopy-sync-counts ... -->`); close the issue any time and the next run opens a new one. Run it any time: Actions tab, **Family sync usage**, **Run workflow**. The Summary of the run shows the same report. It uses the same two secrets as the deploy job. The issue, the log and the Summary are public, so they print no emails and no ids. `node tools/sync-usage.test.mjs` tests the report with a stand-in database.
2. **One row per family, on your own screen.** `tools/sync-families.mjs` prints, for each family, a 6-letter handle made from the random id, the last save in your time zone, the days since, and the size of the locked copy; then how many saved today, this week, this month or longer ago; then the Stay in touch list (email, language, saved, and the family handle when the grown-up linked it). Run it from the repo root on your own computer, never on GitHub, because the emails are personal:

   ```sh
   cd ~/personal/work/loopy
   npm ci --prefix sync --ignore-scripts   # once: wrangler, the exact version from the lock file
   sync/node_modules/.bin/wrangler login   # once; it opens the browser
   node tools/sync-families.mjs
   ```

   There is no column for children, stars or games, on purpose: the server cannot open a locked copy (unless the family code is kept with an account; the report never reads that).
3. **In a browser.** `https://loopy-sync.loopy-1e2.workers.dev/stats` lists the nightly rows.
4. **In the Cloudflare dashboard.** The SQL queries above, in the D1 Console.

## What the server answers

| Request | Answer |
| --- | --- |
| `GET /f/<id>?e=<hash>` | `200 {e, b}` the locked copy and its hash, `204` when it has not changed since `<hash>`, `404` when there is none |
| `POST /f/<id>?e=<hash>` with `{k, b}` | `200 {e}` saved. `412 {e}` another device saved first: read again, merge, try again. `403` wrong write key. `429` less than 10 seconds since the last save. `413` too big. `400` not a locked copy |
| `POST /f/<id>?del=1` with `{k}` | Deletes the family copy. A Stay in touch email linked to it loses the link (its `f` is set to NULL), and a family code kept with an account for it is deleted |
| `GET /stats` | The last 90 nightly rows of counts: `[{day, families, active7, active30, bytes}]` |
| any, too often | `429` after 60 requests a minute from one address (6 a minute for `POST /g`). A family copy keeps everything on the device and tries again later. A Stay in touch save is not kept; the page says to wait a moment and tap Save again. See **Free plan limits** |
| `POST /g` with `{m, l, k, f?, w?}` | Saves a grown-up's email `m` with language `l` and remove key `k`; `f` (the family id, 32 hex) with `w` (the family's write key) only when the grown-up ticked **Also link my email to our Family sync**, and a save without `f` drops an earlier link. `200 {}`. `400` not an email or not a family id. `403` no family with that id, or `w` is not its write key. `429` the same device saved it less than 10 seconds ago. `503` no emails database. An email already on the list keeps its first key: a save with another key changes nothing and still answers `200`, so nobody can take a row over or find out who is on the list |
| `GET /auth/google/start?c=&r=&l=` | `302` to Google (and the short cookie). `400` when `c` is not 43 characters or `r` is not in `HOMES`. `404` unknown provider. `302` to `#signin=from` when the `Referer` is missing or is not from `ORIGINS`. `302` to `#signin=off` when the client id or secret is missing or there is no accounts database, `#signin=wait` when the limit is hit (the callback too). The page also knows `done`, `no`, `mail`, `err`, `off`, `wait` and `from` |
| `GET /auth/google/callback?code=&state=` | `303` to `r#signin=done`, `no`, `mail` (Google could not confirm the email), `taken` (the email already has an account with another Google account: nothing is changed) or `err`. Needs the cookie set at the start |
| `POST /auth/session` with `{v}` | `200 {p, s, m, t, f, k, kp}` once: provider, session token, email, last sign-in, family id or `null`. `409` still at Google. `404` unknown, used or expired. `503` the session could not be kept: the `v` is spent, sign in again. An account keeps its 10 newest sessions, so an 11th device signs out the oldest |
| `POST /auth/me` with `{s}`, `{s, f, w}` or `{s, f: ""}` | `200 {p, m, t, f, k, kp}` (`k`: the family id the account keeps its code for or `null`, `kp`: `1` when keeping is on; never the code). A family link needs the family's write key `w`: `403` when wrong. `401` unknown or expired session |
| `POST /auth/out` with `{s}` | `200`. Signs out that one session. A kept family code stays (other devices must not break) |
| `POST /auth/keep` with `{s, f, w, c}` or `{s, c: ""}` | Keeps the family code `c` (`XXXX-XXXX-XXXX-XXXX`) of family `f` with the account, sealed under `KEEP_KEY`: `200 {k}`. `400` bad shape, `401` bad session, `403` when `w` is not the family's write key or the family is not there, `503` when `KEEP_KEY` is missing or not 32 bytes. One code per account, the last tick wins. `c: ""` deletes it (and works without `KEEP_KEY`) |
| `POST /auth/code` with `{s}` | `200 {c, f}`: the kept code, only within 10 minutes of that session's sign-in (`403` after that). `401` bad session, `404` nothing kept (also when the family copy is gone or the row does not open: it is deleted then), `503` no `KEEP_KEY`. Never cached, never logged |
| `POST /auth/delete` with `{s}` | `200`. Deletes the account, its identities, sessions and kept family code, and the `grownups` row with the same email. `401` bad session |
| `POST /g/send` with the owner's key | One note to the list: dry, test or send. See **Send news to the list** |
| `GET` and `POST /g/bye?m=&t=&l=` | The unsubscribe page and its button. See **Send news to the list** |
| `GET /report/puzzle` | `200 {c, d}`: a signed puzzle and its size. `403 {why: "origin"}`, `405`, `429` (the address limit, no body, or `{why: "day"}` when the day is full), `503 {why: "off" or "db"}`. See **Report a problem by mail** |
| `POST /report` with `{c, n, k, g, t, l, s or m, p?}` | `200 {ok: true}`: one mail to the owner. `400 {why: "shape" or "email"}`, `401 {why: "session"}`, `403 {why: "origin" or "puzzle"}`, `405`, `409 {why: "used"}`, `413 {why: "big"}`, `429` (no body, or `{why: "you" or "day"}`), `502 {why: "mail"}`, `503 {why: "off" or "db"}`. Every answer is `{why}` or `{ok}`, never an address |
| `POST /g?del=1` with `{m, k}` | Deletes that email. `200` deleted. `404` no row with this email and this key: unknown, or saved first from another device (the same answer for both, on purpose) |

Requests are plain `GET` and `POST` with `text/plain`, so the browser sends them without an extra check first (no CORS preflight). Only the pages in `ORIGINS` (`wrangler.toml`) may read the answers. A copy is at most 70 KB. The server keeps a hash of the write key, never the key.

## Files

| File | What it is |
| --- | --- |
| `worker.js` | The server |
| `schema.sql` | The tables `families` and `stats` in `loopy-sync` |
| `grownups.sql` | The table `grownups` in `loopy-grownups` (EU) |
| `accounts.sql` | The tables `accounts`, `identities`, `sessions`, `signin_state`, `signin_report` and `kept` in `loopy-grownups` (EU): Sign in with Google and the kept family code. Only `IF NOT EXISTS`, so the deploy job runs it every time |
| `auth.js` | Sign in with Google: the routes under `/auth/`, the list of providers and the nightly clean-up |
| `news.sql` | The tables `news` (one row per note sent) and `quiet` (accounts that want no more notes) in `loopy-grownups`. Only `IF NOT EXISTS`, run on every deploy |
| `news.js` | Sending a note and the unsubscribe page: `/g/send` and `/g/bye` |
| `reports.sql` | The table `report_day` (the counts of Report a problem) in `loopy-grownups`. Only `IF NOT EXISTS`, run on every deploy |
| `report.js` | Report a problem by mail: `/report/puzzle` and `/report` |
| `grownups-link.sql` | Adds the `f` column (the linked family id) to a `grownups` table made before it existed; the deploy job runs it once when the column is missing |
| `wrangler.toml` | Cloudflare settings. `DATABASE_ID` and `GROWNUPS_ID` are filled in by the deploy job |
| `package.json`, `package-lock.json` | wrangler, the deploy tool, pinned to one exact version with every package it needs. The deploy job and the Monday usage job install it with `npm ci --prefix sync --ignore-scripts`; Dependabot proposes updates after a 7-day wait, and a major version waits for a person |
| `test.mjs`, `fake-d1.mjs` | Tests with a stand-in database: `node sync/test.mjs` (CI runs it on every change) |
| `../tools/sync-usage.mjs` | The Monday report the **Family sync usage** job posts to the **Family sync and grown-ups** issue (counts only); `../tools/sync-usage.test.mjs` tests it |
| `../tools/sync-families.mjs` | One row per family and the Stay in touch list (signed-in grown-ups first, marked checked), for the owner's own screen |
| `../tools/sync-news.mjs` | The owner's side of a send: reads `docs/news/<id>.md` and calls `/g/send` (run by `.github/workflows/news.yml`); tested in `test.mjs` |
| `../tools/sync-d1.mjs` | The D1 query helper both scripts share |

The browser side is `src/loopy-sync.js` and the Family sync part of ⚙ Settings in `index.html`. `tools/e2e/sync.mjs` tests both with this server and two browser profiles.

## Free plan limits

Cloudflare's free plan allows 100,000 requests a day, and D1 allows 100,000 saves and 5 million reads a day with 5 GB of space. A family that plays every day uses a few dozen requests. So the free plan covers thousands of families.

One address may make 60 requests a minute (6 a minute to Stay in touch, 20 a minute to `/auth`, `LIMIT_AUTH`, and 6 a minute to the sign-in start, `LIMIT_AUTH_START`); past that the server answers `429` until the minute is over (`[[ratelimits]]` in `wrangler.toml`, Cloudflare's rate-limiting binding, free). A family's devices on one Wi-Fi use a few a minute, so they never see it. A flood from one computer is cut to 60 database requests a minute, or 6 new rows a minute in the Stay in touch list. For one address the sign-in start adds at most 6 rows a minute; many addresses can still add up. The requests under the limit still go through, and a missing or failing binding lets everything through (`tooMany` returns false then), so the limit slows a flood down rather than stopping it. The check runs inside the Worker, so each `429` still counts as one of the day's 100,000 Worker requests; keeping a flood off that allowance needs a rule in front of the Worker, which Cloudflare offers for a domain of its own (planned with loopykids.de). The count is per Cloudflare location, so it is roughly 60, not exact. A family copy that gets a `429` stays in the browser and the device tries again later (`src/loopy-sync.js` treats it like a short outage). Turn off everywhere keeps the code and keys until the server answers `200` or `404`, so after a `429` the page says to try again in a moment. A Stay in touch email that gets a `429` is not saved; the page asks to wait a moment and tap Save again.

## Set it up (the repo owner, once)

1. Make a free account at dash.cloudflare.com.
2. Open **Workers & Pages** once and pick a workers.dev name, for example `amal`. The server's address will be `loopy-sync.amal.workers.dev`.
3. Make an API token with only what the deploy needs: profile icon, **My Profile**, **API Tokens**, **Create Token**, **Create Custom Token**. Add four **Account** permissions: **Workers Scripts: Edit**, **D1: Edit**, **Cloudflare Pages: Edit** (the site's own address, README "Two addresses") and **Account Settings: Read**. Under Account Resources include only your account. Add no zone permissions and no IP filter (GitHub's runners change address). **Continue to summary**, **Create Token**, and copy it.
4. Copy the **Account ID** from the right side of the Workers & Pages overview.
5. In GitHub: **Settings**, **Secrets and variables**, **Actions**, **New repository secret**. Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
6. Run the **Family sync server** workflow (Actions tab, **Run workflow**), or push a change to `sync/`. It makes the `loopy-sync` database the first time (and `loopy-grownups` in the EU), sets up their tables (`accounts.sql` runs on every deploy) and deploys the server.
7. Turn it on in the site: set `Loopy.syncHost = "loopy-sync.<name>.workers.dev";` in `src/loopy.js`, then run `python3 tools/build.py` and `python3 tools/csp.py`. The page policy now allows that one address. Until this step, the site shows nothing about Family sync and sends nothing. Done for loopy on 22 Oct 2026: the server is `loopy-sync.loopy-1e2.workers.dev`.

## Try it on your computer

```sh
npm ci --prefix sync --ignore-scripts     # once: wrangler, the exact version from the lock file
cd sync
node_modules/.bin/wrangler d1 execute loopy-sync --local --file schema.sql
node_modules/.bin/wrangler d1 execute loopy-grownups --local --file grownups.sql
node_modules/.bin/wrangler d1 execute loopy-grownups --local --file accounts.sql
node_modules/.bin/wrangler d1 execute loopy-grownups --local --file news.sql
node_modules/.bin/wrangler d1 execute loopy-grownups --local --file reports.sql
node_modules/.bin/wrangler d1 execute loopy-grownups --local --command "SELECT f FROM grownups LIMIT 0" > /dev/null 2>&1 \
  || node_modules/.bin/wrangler d1 execute loopy-grownups --local --file grownups-link.sql   # a local table from before the f column
node_modules/.bin/wrangler dev --local
```
