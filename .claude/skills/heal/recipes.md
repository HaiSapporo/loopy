# Heal recipes

One per failure. Add new ones at the end (the heal skill step 3). Keep each to four lines. Nobody reads this file whole: the heal skill searches it for the error text, and `python3 tools/check.py` names the recipe for a red check by its title, so a title that changes here changes there too (`drift.py` checks it).

## Built files out of date
- Looks like: `loopy.js, loopy.css and sw.js do not match` or `build.py --check` fails, or CI "match their sources in src/".
- Cause: `src/` or a page changed and the build was not run (or a merge mixed two builds).
- Fix: `python3 tools/build.py`, commit the result. The Stop hook does this by itself.

## Search and share tags out of date, or a title or description rule
- Looks like: `build.py --check` prints `<page>: the search and share tags are out of date`, `the description is 209 characters, it should be 60 to 200`, `the same title as ...` or an `og-card.png` size line.
- Cause: a page's `<title>`, description or `GAMES` ages changed, or someone edited between `<!-- seo -->` and `<!-- /seo -->` (tools/seo.py writes it, with robots.txt and sitemap.xml).
- Fix: `python3 tools/build.py`. Then give each page its own title (10 to 60 characters) and description (60 to 200), and run `python3 tools/build.py` again so the tags and sw.js follow. `de/index.html` is made by the script (`tools/seo_de.py`), never edit it. The sitemap and the guide's canonical addresses (`guide-src/src/routeData.ts`) must list the same pages (`guide-src/scripts/check.mjs`, item 4). A new page needs a title and description; a game page also needs its line in the home GAMES list. The share picture is made by `node tools/og-card.mjs` (1200 x 630, under 60 KB). (10 Dec 2026)

## Page security policy out of date
- Looks like: `csp.py --check` names a page, or CI "security policy matches its code".
- Cause: a page's inline `<script>` or `<style>` changed.
- Fix: `python3 tools/build.py` (it runs `tools/csp.py`). Never hand-edit the meta line.

## Missing minifiers
- Looks like: `Missing minifiers. Run: npm ci --prefix tools/build --ignore-scripts` (or `Node.js is not installed`).
- Fix: `npm ci --prefix tools/build --ignore-scripts` (session start does it). The minifier is esbuild, pinned in `tools/build/package-lock.json`; Dependabot updates it. A minifier error names a real mistake in `src/` (an unclosed brace, a bad selector): fix the source.

## Type check fails
- Looks like: CI step "The shared script and its parts type-check against src/loopy.d.ts" is red; `src/loopy.js(123,4): error TS2339: Property 'x' does not exist on type 'Loopy'`.
- Fix: a new `Loopy` member or a changed signature goes in `src/loopy.d.ts` too. A DOM slip (`.value` on an `Element`) gets a JSDoc cast, `/** @type {HTMLInputElement} */ (el)`, never a behaviour change to make the checker happy. Run `node tools/build/node_modules/typescript/bin/tsc -p tools/build` until it is quiet.

## A browser test is red in WebKit only
- Looks like: "play test (part 1 of 2, webkit)" or "accessibility (part 2 of 2, webkit)" red while the chromium job of the same part is green.
- Fix: Safari does something differently. Read the failing page and age in the job's table, run `ENGINE=webkit node tools/e2e/play.mjs` with `GAME=<id>` (once: `node tools/a11y/node_modules/playwright-core/cli.js install --with-deps webkit`), and fix the page for both engines (`dvh` units, `:has()`, `<dialog>` focus, speech and audio timing are the usual suspects). Never drop the WebKit run. If WebKit itself could not install (the step before the test is red), re-run the job once; a second time, pin the Playwright download to the version in `tools/a11y/package-lock.json`.

## Something loads from outside
- Looks like: `check_external.py` lists a URL.
- Cause: a font, picture, script or style pointing at another website.
- Fix: put the file in the repo (fonts go in `src/fonts/` and `python3 tools/build.py --fonts`) or remove it. Plain links to github.com/amalrajvinoth/loopy are fine.

## Merge conflict in built files
- Looks like: conflicts in `loopy.js`, `loopy.css`, `sw.js` or a page's `Content-Security-Policy` line.
- Fix: `python3 plugins/loopy/scripts/resolve_built.py` (the after_merge hook runs it), then resolve the rest by hand.

## Chess puzzles check fails
- Looks like: `tools/chess/build.mjs --check` says puzzles "no longer play through" or files are "out of date".
- Fix: out of date: run `node tools/chess/build.mjs`, then `python3 tools/build.py`, and commit. A puzzle that no longer plays: the move rules between `// ENGINE START` and `// ENGINE END` in `brain/chess-puzzles/index.html` changed; fix them. New puzzles: `tools/chess/pick.mjs` on a computer that reaches lichess.org (see its top comment).

## Play test: question came back too soon
- Looks like: `play.mjs` says a key repeats within 10.
- Cause: the game makes questions without `Loopy.fresh`, or its key is not unique per question.
- Fix: make questions through `Loopy.fresh(recent, make)` with a key that names the whole question.

## Play test or accessibility check cannot start
- Looks like: `Cannot find module 'playwright-core'` or `No Chrome or Chromium found`.
- Fix: `npm ci --prefix tools/a11y --ignore-scripts`; in the cloud Chromium is in `/opt/pw-browsers`, else `CHROME=/path/to/chrome`.

## Play test: a tap times out waiting for a steady target
- Looks like: `play.mjs` says `could not play: ... waiting for element to be visible, enabled and stable`, often on the first page of a fresh browser (the chess board showed it) and not on a second run.
- Cause: usually not the game. The first page of a new browser is slow once, or the target moves for a frame. Read the line after the call log. State first: `checkVisibility`, `visibility`, `disabled`, `aria-disabled`, `inert`; a target in any of these cannot be tapped, whatever its boxes show. Then `boxes`, sampled after the timeout: one box repeated is steady, several mean the layout moves; `frames missed` means the steadiness check could not finish.
- Fix: a state field with a fault is the page's: fix that. Moving boxes are the page's too: settle the layout (no size from a late font or script). Steady boxes: keep `warmUp` in `tools/e2e/engine.mjs` and its call in `play.mjs`; do not raise a timeout or retry the tap. It runs once, for the chess board only: a steady target that still times out, on another page or after warm-up, needs its own look at what the click waited on in the call log.

## Offline copy keeps an old page
- Looks like: `tools/e2e/offline.mjs` fails, or CI "After an update, phones save the new pages, never an old one"; or a phone still shows an old page (no logo, blank Print) after a fix shipped.
- Cause: `src/sw.js` saved a file without checking it against its hash in `FILES`, so an old copy from the server stayed saved.
- Fix: keep the hash check in `src/sw.js` (`matches` and `download`), run `python3 tools/build.py`, then `node tools/e2e/offline.mjs`. Never tell people to clear site data: it loses stars. (21 Oct 2026)

## Family sync fails
- Looks like: `node sync/test.mjs` or `node tools/e2e/sync.mjs` fails, or CI "The Family sync server answers right" or "Family sync keeps two devices in step, and sends nothing when it is off". Or the "Family sync server" deploy job fails.
- Cause: a change to `sync/worker.js` or `src/loopy-sync.js` broke the request format (simple GET and text/plain POST, no custom headers), the merge, or loading only when on. A deploy failure is usually a missing or expired Cloudflare secret.
- Fix: run both tests and fix what they name. Never make loopy.js load `loopy-sync.js` on a device where sync is off. For a deploy failure, ask the owner to check `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (sync/README.md). (22 Oct 2026)

## review.py "must"
- Looks like: a `must` row in the `tools/review.py` table.
- Fix: do what the row says (a missing GAMES entry, README, saved key nothing reads). For a saved key, add a migration from the old key, never just delete it.

## Plugin behind the repo
- Looks like: `drift.py` says "The loopy plugin is behind the repo".
- Fix: the evolve skill. In short: update the skill or hook it names, then `python3 plugins/loopy/scripts/drift.py --update`.

## Plugin copies out of date
- Looks like: `plugins/sync.py --check` fails, or CI "plugin copies".
- Fix: `python3 plugins/sync.py`, commit `.claude/`. Edit `plugins/`, never `.claude/skills` copies.

## Guide page missing for a game
- Looks like: `guide_check.py` says "no guide page games/<subject>/<game>.mdx" or "missing in guide-src/src/games.ts", or CI "Every game has a page in the guide".
- Fix: copy `guide-src/src/content/docs/games/math/box-multiply.mdx` (and its `de/` twin) for the game, add it to `guide-src/src/games.ts`, run `npm run screens --prefix guide-src`. See guide-src/README.md. (20 Oct 2026)

## Guide build or check fails
- Looks like: CI "guide" job: "No picture src/assets/screens/...", "still has a style attribute", a broken link, or an MDX error at a line.
- Fix: run `npm run screens --prefix guide-src` for a missing picture; in `.mdx` text never write a bare `<`, `{` or `}`; links start with `/loopy/guide/` (German `/loopy/guide/de/`). Then `npm run build --prefix guide-src && node guide-src/scripts/check.mjs`. (20 Oct 2026)

## Guide check for loopykids.de fails
- Looks like: `tools/guide_root_test.py` is red, or the Cloudflare Pages job says "broken link" or "still has a /loopy path".
- Why: the guide is built for `/loopy/guide/` (GitHub Pages). For loopykids.de the Pages workflow copies the site and `tools/guide_root.py` moves the guide's paths to `/guide/` and `/`, then fixes each page's policy and checks every link.
- Cause: a new kind of path in the guide that the script does not know (a path not starting with `/loopy/`, a path inside a script built from pieces), or a link to a file the games do not ship.
- Fix: write guide links as `/loopy/...` (never `/guide/...`). Change the rewrite in `tools/guide_root.py`, add the case to `tools/guide_root_test.py`. To try it by hand: copy the site folder the workflow builds, run `python3 tools/guide_root.py <copy>`, serve the copy at its root. (5 Dec 2026)

## Site security job is red
- Looks like: the weekly "Site security" job (or the same job on a pull request) fails, or its Summary has a FAIL line.
- Why: the cloud cannot reach loopykids.de, so `tools/site_security.py` looks at it from a GitHub runner: headers, HTTPS and www, certificate, mixed content, every file `sw.js` saves, `security.txt`, the Worker's origin rules, DNS and mail records. Read the Summary: each line says what was seen. WARN lines and "Owner click" lines are for the owner (Cloudflare dashboard settings the job cannot read).
- Cause: a header that went missing (`tools/cloudflare/_headers` not copied), a Cloudflare setting changed (Rocket Loader or minify rewriting a file shows as "differs"), a DNS record added by hand, or a rule in the tool that no longer fits the site.
- Fix: fix the site or the record, not the rule. Change a rule in `tools/site_security.py` only when the site is meant to be different, and add the case to `--self-test`. (6 Dec 2026)

## All checks fails, or a long check did not run
- Looks like: CI "All checks" lists a job as failure or cancelled; or a page change passed without the accessibility, play or guide jobs running.
- How CI runs them: on a pull request `tools/ci_changes.py` picks the tests and the pages. A change to one game runs the browser tests on that game (and on pages that load its files) only, through `PAGES`. A shared file (`src/`, `loopy.js`, `loopy.css`, fonts, `checks.yml`, the test browsers, a file it does not know) runs every test on every page, in two halves at once (`SHARD=1/2`, `SHARD=2/2`), each in Chromium and in WebKit. Docs, `.claude/` and `plugins/` run none.
- Cause: a job above it failed (fix that job), a newer push stopped this run (cancelled: look at the newer run), or `tools/ci_changes.py` treats a file the pages read as docs, or it missed a page that loads a file from another folder.
- Fix: open the failed job named in the list. For a wrong skip, fix the RULES or DOCS pattern in `tools/ci_changes.py`, add the case to `tools/ci_changes_test.py`, and test it with `python3 tools/ci_changes.py origin/main HEAD`. (20 Oct 2026, pages 26 Nov 2026)

## Levels test fails
- Looks like: `node tools/e2e/levels.mjs` fails, or CI "Levels follow the child: up by itself when ready, kept over the birthday".
- Cause: a change to `Loopy.levels` (`up`, `ripe`, the `loopy.levels` record or the birthday carry), `Loopy.recent` (keeps 20), or a game's level-up card; a badge card comes first at the first 10 in a row, so the level up waits for the next right answer.
- Fix: run the test with `CHROME=` set to the browser; fix what it names in `src/loopy.js` or `src/loopy-levels.js`, never loosen the counts. Then `python3 tools/build.py` and `node tools/e2e/play.mjs` (it taps "Yay!" on the card). (23 Oct 2026)

## Switch test fails
- Looks like: `node tools/e2e/switch.mjs` fails, or CI "Switching the child mid-game: each child keeps their own stars, log and last game".
- Cause: a change to `Loopy.store`, `Loopy.kids.use` (the `switching` guard that drops saves until the reload), the "Who is playing?" sheet (`.kid-switch`, `.kid-list .kid-row`), the child chip in the game bar, `Loopy.last` or `Loopy.log`; or Plus and Minus changed its ids (`top-num`, `bot-num`, `op-sign`, `#pad [data-d]`, `k-go`).
- Fix: run the test; fix what it names in `src/loopy.js`, never save during a switch. Then `python3 tools/build.py` and `GAME=plus-minus node tools/e2e/play.mjs`. (17 Nov 2026)

## Two windows test fails
- Looks like: `node tools/e2e/tabs.mjs` fails, or CI "Two windows on one child: stars earned in one are never written over by the other".
- Cause: a new part that keeps a child's numbers in memory and saves the whole of them (like `Loopy.rewards`) without a `Loopy.store.watch(KEY, ...)` that takes in another window's save; or a change to the `storage` listener in the `Loopy.store` block (the `loopy.kids` reload).
- Fix: add the watch to the part, merging so a number never goes down. Then `python3 tools/build.py`, `node tools/e2e/tabs.mjs`, `node tools/e2e/switch.mjs`. (30 Nov 2026)

## First visit test fails
- Looks like: `node tools/e2e/hello.mjs` fails, or CI "The first visit: the welcome sheet once, the family code row until a code is set".
- Cause: a change to `src/loopy-hello.js` (the sheet's steps, `dialog.hello`, `#family-row`), the home page's `hello()` hook (it waits for `Loopy.keep.done` and the `loopy:kept` event, and reads `CAME_BY_LINK` before the hash is taken off), `Loopy.kids.edit`, `Loopy.setAge`, the language rule in `src/loopy.js` (German from `navigator.language` only when nothing is saved), or a test that now starts with an empty browser and meets the sheet (set `loopy.hello` to `{"w":1}` in its init script, as `sync.mjs` does).
- Fix: run the test; fix what it names, then `python3 tools/build.py`, `node tools/e2e/hello.mjs` and `node tools/e2e/sync.mjs` (its last part uses the row). (19 Nov 2026)

## Taskbar test fails
- Looks like: `node tools/e2e/taskbar.mjs` fails, or CI "Home screen app: nothing under the phone's or tablet's bar at the bottom". It names the game, the size and what ends under the bar.
- Cause: a page pads or sizes itself by raw `env(safe-area-inset-bottom)` or a fixed number instead of `var(--safe-bottom)`; a part sits outside the page's one-screen height; or the home screen app rule in `src/loopy.css` changed (the test stops and asks for its new text in `APP_RULE`).
- Fix: read `var(--safe-top)` / `var(--safe-bottom)` in the page (html padding, `body { height: calc(100dvh - ...) }`); never lower the floor or the bar heights in the test. Then `python3 tools/build.py` and `GAME=<id> node tools/e2e/taskbar.mjs`. (26 Nov 2026, issue #366)

## Little mode test fails
- Looks like: `node tools/e2e/little.mjs` fails, or CI "Little mode: the picture home for ages 3 and 4". It names the check: the Little home, the normal page painting first, the saved choice, the grown-up gate, a size, or the blocked part.
- Cause: `Loopy.little` in `src/loopy.js`, `src/loopy-little.js` or `src/little.css` changed; a Little game (Count Along, Colors) has a tap under 64px or scrolls at a size; the normal page shows before the Little home is built.
- Fix: fix the page, never the test. A child who cannot read must never meet the normal page, and taps stay 64px or more (`--tap-little`). Then `python3 tools/build.py` and `node tools/e2e/little.mjs`. (10 Dec 2026, issue #442)

## Sign-in card test fails
- Looks like: `node tools/e2e/gate.mjs` fails, or CI "On loopykids.de a card asks a grown-up to sign in". It names the check: the counter, the card at 5, 10 or 15, Not now, offline, signed in, hard, a busy page, the way back, or a screen size.
- Cause: `src/loopy.js` (`gate()`, the `GATE` and `GATE_HOST` switch) or `src/loopy-sync.js` (`gate()`, `startSignin`, `returned`) changed; a card taller than the screen at a size; or the switch line no longer reads `var GATE = "soft", GATE_HOST = "loopykids.de";` (the test stops and says so).
- Fix: fix the page, never the test. A child must never be stuck on the soft card (Not now and Esc always close it). Then `python3 tools/build.py` and `node tools/e2e/gate.mjs`. (7 Dec 2026, issue #415)

## Live site check fails after a deploy
- Looks like: CI "Pages" run, job "Live site check": "the live site still serves an older version, or a page does not answer".
- Cause: Pages took longer than ten minutes (rare), the deploy job failed before it, or the guide folder is missing from the site.
- Fix: open the Pages run; if the deploy job is green, run the workflow again (Actions → Pages → Run workflow) and the check passes once the new version is out. If it is red on the second run, compare `sw.js` on the live site with `sw.js` on `main`. (25 Oct 2026)

## Cloudflare Pages step is red in the Pages run
- Looks like: CI "Pages" run, job "Cloudflare Pages" red (the "build" job stays green, its step of the same name is marked failed): wrangler says "Authentication error" or "Project not found", or "still serves an older sw.js".
- Cause: the `CLOUDFLARE_API_TOKEN` secret has no **Cloudflare Pages: Edit** permission, the `CF_PAGES_PROJECT` variable names a project that could not be made, or the project's public address (read from Cloudflare, e.g. loopy-6au.pages.dev) took longer than two minutes, or its production branch is not `main` (the deploy is then only a preview).
- Fix: the step only runs when the secrets and the variable are set, and a failure never stops the GitHub Pages deploy. For a token error ask the owner to add the permission (sync/README.md, step 3). For a slow copy run the workflow again (Actions → Pages → Run workflow). (2 Nov 2026)

## A Dependabot pull request did not merge by itself
- Looks like: a green Dependabot pull request stays open; or the "Dependabot merge" run says "nothing to merge".
- Cause: the merge job only runs for a "Checks" run that passed on a pull request from a `dependabot/` branch against `main`; a push to the branch after the run (a rebase) changes the commit, so the run no longer matches. Since the security review of 21 November 2026 the job also leaves a pull request open on purpose when any bump in it is a major version (its title or body says "from 1.x to 2.x"), or when it cannot read the versions; the step Summary says which. Dependabot itself waits 7 days after a release before proposing it (`cooldown` in `.github/dependabot.yml`), so a quiet week is normal.
- Fix: nothing to do when a newer "Checks" run is still going; it merges after that one. For a red one, fix the pull request like any other (it is not merged on purpose). A major version waits for the owner: read its release notes, run the checks, and merge it by hand. After a merge by the token, the Pages deploy and the checks on `main` are started by the workflow itself. (25 Oct 2026)

## Lighthouse run is red
- Looks like: the monthly "Lighthouse" run: "N score(s) under 90", with the page and the category in the step log.
- Cause: a page got heavier or slower (new pictures, more script before the first paint), or an accessibility rule the a11y check does not cover.
- Noise first: since 7 Dec 2026 the run warms Chrome up and takes the median of three, so a red line shows "(runs 72, 99, 100)"-style scores. A median under 90 is real. (A single first run once gave the home page 79 while every PR run gave 100.)
- Fix: download the reports kept with the run and open the page's HTML report; it lists what cost the points. Size: `python3 tools/review.py` (100 KB per page). Fix in `src/`, rebuild, and run the workflow again (Actions → Lighthouse → Run workflow) after the merge. (25 Oct 2026)

## Family sync usage job is red
- What it is: not a check. Mondays 05:23 UTC and by hand (`.github/workflows/sync-usage.yml`), it counts families and grown-ups with `tools/sync-usage.mjs`, keeps the numbers in the "Family sync and grown-ups" issue and comments there when something is new. `tools/sync-families.mjs` is the owner's own per-family table, never run on GitHub (`sync/README.md`).
- Looks like: the Monday (or hand-run) "Family sync usage" job fails in "Count families and grown-ups": `test -n "$id"` fails, wrangler says "Authentication error", or `tools/sync-usage.mjs` throws on JSON. Or it fails in "Find the issue that keeps the counts" / "Keep the counts in the issue, and comment when something is new": `gh` says 403 or "could not resolve to an Issue".
- Cause: a missing or expired Cloudflare secret, the `loopy-sync` database renamed, or wrangler's `--json` output changed shape. For the issue steps: the workflow lost `issues: write`, or the open issue titled "Family sync and grown-ups" lost its `usage` label (the job finds it by label and title; a closed one is fine, the job makes a new one).
- Fix: ask the owner to check `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (sync/README.md). For a shape change, run `npm ci --prefix sync --ignore-scripts` then `sync/node_modules/.bin/wrangler d1 execute loopy-sync --remote --json --command "SELECT 1"` and fit `query()` in `tools/sync-d1.mjs` to it, then `node tools/sync-usage.test.mjs`. It must keep printing counts only: the issue and the log are public. (1 Nov 2026, Monday issue 18 Nov 2026)

## Send news job is red
- What it is: not a check. Owner only, by hand (`.github/workflows/news.yml`): dry, test or send one note from `docs/news/<id>.md` to the Stay in touch list through `tools/sync-news.mjs` and `POST /g/send` (`sync/news.js`). Counts only in the log: it is public.
- Looks like: "Not ready. Still missing: ..." (a Worker secret or `MAIL_FROM` is not set), "The key was not accepted" (`NEWS_SEND_KEY` differs from the Worker's `SEND_KEY`), "The mail service said no (status N)", or "Mail quota reached ... Carry on tomorrow".
- Fix: the secrets are the owner's (sync/README.md): tell them the names. The quota stop is normal: run it again tomorrow, it carries on. Status 422 or 403 from the mail service: the sender domain is not checked in Resend. Never print an address in the log. `node sync/test.mjs` covers the whole route.

## Forks and stars job is red
- What it is: not a check. Mondays and by hand (`.github/workflows/forks.yml`), it lists new forks and counts new stars in its Summary, keeps the counts in the "Forks and stars" issue and comments there when they go up, so the owner gets an email.
- Looks like: the Monday "Forks and stars" run fails in "New forks and stars since the last run": `gh api` or `gh issue` says "Resource not accessible by integration" (HTTP 403).
- Cause: the Actions token may list forks, read the totals and write issues, but not list who starred (403) nor read traffic (both tried 2 November 2026; plain requests without a token get 401 on the runner). So stars are counted against the count kept in the "Forks and stars" issue's text, and a 403 means a new endpoint was added, or `issues: write` or `actions: read` was taken out of the job's `permissions`. Clone counts are optional and never fail the job.
- Fix: keep to the endpoints the job uses; put the permissions back in `forks.yml`. Run it again: Actions → Forks and stars → Run workflow. (2 Nov 2026)

## Play test: a day counted that should not, or Today's 10 did not count
- Looks like: `play.mjs` says `N right answers counted as a day, which only Today's 10 does` or `finishing Today's 10 did not count the day`.
- Cause: something calls `Loopy.daily.finish()` outside Today's 10, or `Loopy.rewards.correct` touches `Loopy.daily` again (that path was removed in PR #269); or Today's 10 no longer calls `finish()` at its tenth answer.
- Fix: only `mix/daily-mix/index.html` calls `Loopy.daily.finish()`; a right answer in any other game earns stars, never a day. Keep the saved `loopy.daily` format. (17 Nov 2026)

## Play test: money without its € sign, or the hint speaks of pieces that are not there
- Looks like: `play.mjs` says `money without its € sign: 50, 20` or `the hint "Notes first, then the coins" speaks of notes and coins, but the screen shows only notes`.
- Cause: a note or coin drawn with its bare value, or a helper line that does not look at what is on the card (Class Test, PR #274).
- Fix: every piece shows "€50" (English) or "50 €" (German), on screen and on the printed test; the line under the question picks "Notes first, then the coins", "Only notes, no coins" or "Only coins" from the pieces. (17 Nov 2026)

## Play test: an old "Words in" pick wins over loopy's language
- Looks like: `play.mjs` says `words saved as en before the fix still win over loopy's language de` or `a "Words in" pick of en made under loopy's language de did not hold`.
- Cause: a word game reads `<game>.words` without checking `<game>.wordsUi` against `Loopy.lang`, or saves a new pick without `wordsUi` (PRs #292 and #296).
- Fix: a pick counts only while `wordsUi` equals the current loopy language; save both keys together; keep the old `words` key readable. The German keyboard and words then follow by themselves. (18 Nov 2026)

## Try again test: the missed question does not come first
- Looks like: `retry.mjs` says `opened with #retry, the first question is "…", not the missed "…"`, or CI "A mistake comes back in every game until it is fixed", often only now and then.
- Cause: the game's `rebuild(note)` returns null for a note its own `makeProblem` can produce, so `Loopy.retry.fresh` skips the mistake (Which Way? rejected b = 10 in `okSum`, PR #302); or the note's format changed and old notes no longer parse.
- Fix: seed the note from the log (`Loopy.rewards.wrong(game, { …, r: note })`), reopen with `#retry` and read `window.__questions[0]`; make `rebuild` accept every sum `makeProblem` makes, never loosen the test. Keep old note formats readable. (19 Nov 2026)

## Picture test is red
- Looks like: job "picture test" red; `home-390x844-de.png: 1.42% of the pixels changed (allowed 0.3%)`, with the artifact `pictures-that-changed` (the new picture and a `-diff.png`).
- Cause: a shared CSS or script change moved something on the home page or one of the six games. Look at the diff picture first.
- Fix: a slip (a cut-off row, a moved button) is fixed in the source. A change that is meant to look like this gets new saved pictures: put the label "refresh pictures" on the pull request (the Refresh pictures workflow takes them with the pinned Chromium, commits `tools/e2e/pictures/`, starts the checks again and takes the label off), or Actions → "Refresh pictures" → Run workflow with the branch. `UPDATE=1 node tools/e2e/pictures.mjs` locally gives pictures from the local Chromium, which differ from the pinned build by 0.5 to 7%, so the label is the way; from a fork (the workflow cannot push there) `ENGINE=pinned UPDATE=1 node tools/e2e/pictures.mjs` on Linux, the runner's system, takes them with the same build, then commit `tools/e2e/pictures/`; or the maintainer copies the branch into this repository and runs Refresh pictures. Never raise `MAX_SHARE`. After Dependabot bumps playwright-core, a refresh is expected. The artifact `pictures-that-changed` cannot be downloaded from the cloud session (the proxy blocks the store). (20 Nov 2026)

## Size budget is red
- Looks like: step "Every page stays in its size budget" red; `must | math/x/index.html | page is 103 KB sent ... (budget 100 KB)` or `must | loopy.js | grew by 2.4 KB sent`.
- Looks like, but is not: every file "grew" by its whole size (`loopy.js | grew by 23.2 KB`, fifty `suggest` rows). Then the check had nothing to compare with: the step must fetch the PR's base branch (`github.base_ref`) and pass it as `--base origin/<branch>`; review.py falls back to that tip when the shallow clone has no shared history.
- Fix: make it smaller: move data a page alone uses into its `data.js`, share repeated code, drop an unused string. When the growth is the point of the change (a new shared part every page needs), add a line `Size budget: <why>` to the pull request body; the check then lets it through once and the finding stays a "should". (20 Nov 2026)

## Lighthouse budgets are red
- Looks like: job "Lighthouse budgets" red; `categories:performance failure for minScore assertion` or `cumulative-layout-shift failure` on one URL, with the artifact `lighthouse-pull-request` (the reports). A `resource-summary:total:size` line is a warning, not red: Lighthouse counts headers, icon, manifest and the lazy parts too (the progress page is 101 KB that way); the 100 KB gate is `review.py --budget`.
- Locally: `npm ci --prefix tools/lighthouse --ignore-scripts`, `node tools/lighthouse/serve.mjs 8787 &`, then `tools/lighthouse/node_modules/.bin/lhci collect --config=tools/lighthouse/lighthouserc.json --url=http://127.0.0.1:8787/loopy/<page>/` and `tools/lighthouse/node_modules/.bin/lhci assert --config=tools/lighthouse/lighthouserc.json`; `node tools/lighthouse/explain.mjs` then says what each run lost its points to. CI scores only the pages the change touches (`tools/ci_changes.py --pages`): performance, accessibility and best practices 95 or more, layout shift under 0.1.
- Fix: read the step "What cost the points" in the job log first (`tools/lighthouse/explain.mjs`): every run's scores, and for a run under the budget each layout shift with the element that moved and why, the element of the biggest paint and the slow steps. The reports themselves are the `lighthouse-pull-request` artifact, which needs a browser to download. A performance failure on a local server is almost always work on load (a long script before first paint, a big picture, a font not preloaded) or a layout shift (`cumulative-layout-shift`, the report's "Avoid large layout shifts" names the element): fix the page, never lower `minScore`. Seen once: the progress page waited for `Loopy.load("levels")` before its first render, so the sections below "Game by game" jumped down when the part arrived (CLS 0.14, score 94); the part now comes with the page in a script tag and the page is drawn once. Re-run once before anything else when every URL is a few points under: the runner can be slow. For a number before and after a speed change use `node tools/e2e/slowphone.mjs [page/]` (a report: slow 4G, 4x CPU, first and repeat visit; run it on a quiet computer). First use of `Intl` costs about 15 ms on a phone (4x on a cheap one): `Loopy.num` groups whole numbers by hand for that reason. (20 Nov 2026, 4 Dec 2026)

## WebKit run is red, every page "Can't find variable: Loopy"
- Looks like: only the `webkit` jobs are red; the log says `loads from another website: https://127.0.0.1:PORT/loopy/loopy.js`, `Error performing TLS handshake` and `Can't find variable: Loopy` on every page, while the Chromium jobs are green.
- Cause: WebKit honours the page's `upgrade-insecure-requests` even on http://127.0.0.1 and asks the plain-http test server for https. `body()` in `tools/e2e/engine.mjs` drops the directive for WebKit; a test with its own file reading that does not go through `body()` brings the failure back.
- Fix: serve files with `res.end(body(file))` from `engine.mjs`, never `fs.createReadStream(file).pipe(res)`. (20 Nov 2026)

## WebKit accessibility run is red, Chromium's is green
- Looks like: only the `webkit` accessibility jobs are red, with the same axe rule on one control in every game, such as `label-content-name-mismatch on #read-toggle (Elements must have their visible text as part of their accessible name)`.
- Cause: WebKit's accessibility tree differs a little from Chromium's (visible text, pseudo-element content, names from `aria-label`), so axe sees another name or text. The Read aloud pill had an `aria-label` that did not hold its On/Off tag.
- Fix: give the control one name that is also what it shows (drop the `aria-label` when the visible text already names it; state goes in `aria-pressed`, decoration is `aria-hidden`). Never turn the rule off. (20 Nov 2026)

## Style lint is red
- Looks like: step "The styles use only CSS every current browser has (Baseline)" red; `math/x/index.html 88:12 ✖ Property "text-box-trim" is not a widely available baseline feature (plugin/use-baseline)`, `"#fff" in color: use a theme variable (loopy/no-hard-colour)` or `Unexpected unknown property "colour" (property-no-unknown)`.
- Fix: a typo is fixed. A CSS feature Safari or Firefox does not have yet gets a fallback that works without it, or goes; the ignore list in `tools/lint/stylelint.config.json` is only for properties whose fallback is the browser's own look (user-select, accent-color, resize, zoom, text-wrap). A written-out colour becomes the theme variable it stands for (`var(--on-accent)` for text on a coloured button); only a picture (a note, a coin) keeps its colours, between `/* stylelint-disable loopy/no-hard-colour -- why */` and `/* stylelint-enable loopy/no-hard-colour */`. Warnings (a selector twice) do not turn the check red; merge the two blocks when you touch that page. (20 Nov 2026)

## Workflow audit is red (zizmor or actionlint)
- Looks like: step "The workflows leak no token and run no untrusted input (zizmor, offline)" red with `warning[artipacked]: credential persistence through GitHub Actions artifacts`, `error[template-injection]` or `error[dangerous-triggers]`; or step "The workflows' YAML and shell are sound (actionlint)" red with a line like `checks.yml:12:9: "runs-on" section is missing` or a shellcheck code `SC2086`.
- Cause: a new or changed workflow step: a checkout without `persist-credentials: false`, a `${{ github.event... }}` value written straight into a `run:` block, a new trigger, a typo in the YAML, an unquoted shell variable.
- Fix: run `pip install --require-hashes -r tools/lint/requirements.txt`, then `zizmor --offline .github/workflows` and `actionlint` locally. Put the event value in `env:` and read `"$VAR"` in the shell; add `persist-credentials: false` unless the job pushes with that token; quote the variable. Only a finding that is right on purpose gets `# zizmor: ignore[rule]` on its line with the reason in a comment above (as `refresh-pictures.yml` and `dependabot-merge.yml` do). Never turn a rule off for the whole repo. (20 Nov 2026)

## Link check is red (lychee)
- Looks like: step "Every link inside the repo points at a file that exists (lychee, offline)" red; the job summary lists `[ERROR] file:///.../mix/step-by-step | File not found`.
- Cause: a Markdown or HTML link to a file that moved, was renamed, or never existed (a game README linking to a sibling that lives under another subject).
- Fix: point the link at the real file (relative to the file that holds the link). A link that is only on the built site, such as `guide/`, is already excluded in `tools/lint/lychee.toml`; add a pattern there only for something the build makes, never for a missing file. Links to other websites are not checked here (offline). (20 Nov 2026)

## Pages deploy says a file is missing
- Looks like: Pages job "build", step "Nothing a visitor loads was left out": `::error::Missing from the deploy: fonts/x.woff2, ...`.
- Cause: `pages.yml` copies only the site (it leaves out `src/`, `tools/`, `docs/`, `plugins/`, the workflows and Markdown files); a page started loading a file from one of those folders, or a new folder was added to the `--exclude` list by mistake.
- Fix: move the file where the site has it (fonts come from `python3 tools/build.py --fonts` into `fonts/`, pictures next to the page), or take the folder off the exclude list in `pages.yml`. The list of files the check expects is `offline_files()` in `tools/build.py` (what `sw.js` saves), plus `sw.js`, the manifest, `.well-known/security.txt`, `.nojekyll` and the guide. (20 Nov 2026)

## Script lint is red (ESLint)
- Looks like: step "The script in every page is sound (ESLint) and uses only JavaScript every browser has had for 30 months (Baseline)" red; `math/x/index.html 356:28 error 'FOO' is not defined no-undef`, `'hard' is assigned a value but never used no-unused-vars`, `Expected '===' and instead saw '==' eqeqeq`, or `... is not a widely available Baseline feature baseline-js/use-baseline`.
- Cause: a typo or a leftover in a page's script; a new data file whose globals the page reads (the config parses the `words.js` or `data.js` the page loads and takes its top-level `const`, `let`, `var`, `function` and `class` names; a name made another way, say `window.X = ...`, is missed); a JavaScript feature, built-in or web API Safari or Firefox got less than 30 months ago.
- Fix: run `node tools/lint/scripts.mjs <page>` locally. Remove the leftover, fix the typo, write `===`. A new global goes in the data file as a top-level `const NAME = ...`. A too-new feature gets a fallback that works without it, or goes. Only a finding that is right on purpose gets `// eslint-disable-next-line <rule>` with a comment above that says why (as the two marker characters in Coins and Change do); a web API every use of which sits behind a check with a fallback may go on the `ignoreFeatures` list in `tools/lint/eslint.config.mjs` with its reason (as `share` does). Never turn a rule off for every page. (20 Nov 2026)

## Hook test fails
- Looks like: `python3 plugins/test_hooks.py` prints `Plugin hook tests failed:` with a line for each hook, or CI "The Claude Code plugins match the repo" is red after its sync and drift lines passed.
- Cause: a hook in `plugins/*/hooks/` changed what it blocks or prints, or a file it reads moved.
- Fix: fix the hook. Change the test only when the hook's new behaviour is what was asked for. Then `python3 plugins/sync.py`. (22 Nov 2026)

## A skill, a description or AGENTS.md is too long
- Looks like: `plugins/sync.py --check` prints "Too long" with a `SKILL.md is N bytes (limit 6144)`, `the description is N characters (limit 200)` or `AGENTS.md is N bytes (limit 10240)`.
- Cause: something was added to a skill or to a `RULES.md` and nothing was taken out. Every session reads AGENTS.md and the descriptions; a skill's body is read whole each time it is used.
- Fix: replace or shorten what is there. Move detail that is needed only sometimes into a page next to the skill and say in the skill when to read it; move a how-to out of `RULES.md` into the skill, recipe or `tools/check.py` hint that uses it. Never raise the limit; the `LONGER` list in `plugins/sync.py` is only for a skill copied word for word from somewhere else. (22 Nov 2026)

## Fit test: a game is cut off at a size
- Looks like: `node tools/e2e/fit.mjs` or CI "Every game fits every screen size" names a game, a size, a language and what sticks out ("fresh", "after a wrong answer", "Settings open").
- Cause: a card whose content is taller than the card (`overflow: hidden` hides the rest): a picture sized from the window, not the card (Times and Share dots), or a block that cannot shrink (Step by Step's number line). The test measures the real page, so it is right unless the page hides the text on purpose (then mark it `hidden`).
- Fix: `GAME=<id> SIZE=360x640 LANG=de node tools/e2e/fit.mjs`, look at the picture, let the picture give way first (`flex: 0 1 auto; min-height`) or size it from `card.clientHeight`. Never loosen the test. Run again for every size. (30 Nov 2026)

