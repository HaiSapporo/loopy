# Play test

`play.mjs` plays every loopy game in Chrome, from start to finish, the way a child would. The GitHub check runs it on every push and pull request.

## Run it

You need Node.js and Chrome (or Chromium). It uses the same two packages as the screen reader and keyboard check, so install those once:

```sh
npm ci --prefix tools/a11y --ignore-scripts
node tools/e2e/play.mjs
```

If it cannot find Chrome, point it there: `CHROME=/path/to/chrome node tools/e2e/play.mjs`.

### In Safari's engine too

The children play on iPhones and iPads. So the GitHub check runs the play test and the accessibility check a second time in WebKit, the engine behind Safari. Locally:

```sh
node tools/a11y/node_modules/playwright-core/cli.js install --with-deps webkit   # once (about 90 MB)
ENGINE=webkit node tools/e2e/play.mjs
```

Every test in this folder reads `ENGINE` through `engine.mjs`. A test that is red in WebKit only means Safari does something differently; fix the page for both engines.

It takes a few minutes, prints a table with one row per game and age, and fails if it finds a problem.

## What it does

It serves the site at `/loopy/`, like GitHub Pages. Then, for every game, as a 5-year-old (English), an 8-year-old (German) and a 16-year-old (English), it answers 30 questions in a row. Today's 10 plays one set of 10. It picks the right answer when the game marks it (the multiple-choice games), otherwise the first answer, then presses Next. Box Multiplication is played in steps: while its card says `data-steps="on"`, the test types the answer the game puts on the box being filled (`data-a`), box by box and then the total. The Try again test does the same to finish or replay a sum. Word Trail is played by tracing: while its card says `data-trail="on"`, the test taps the boxes listed in `data-a` (row-col pairs, boxes carry `data-rc`); the word counts on its last box. The Try again test taps them backwards to miss on purpose.

It checks:

1. **No errors.** No script or console errors, nothing fails to load, nothing loads from another website.
2. **It plays.** Every answer counts on the score, and the next question comes.
3. **Stars.** The star counter goes up by exactly the number of right answers.
4. **No repeats.** A question never comes back within the next 10 questions. When a game has fewer than 11 questions at that level (Make 10 to 10, halves and quarters in Pizza Fractions), the questions go round: every one of them comes before any comes back, and never the same one twice in a row. In Today's 10, all ten questions are different.

`SHARD=1/2` plays every other game, starting with the first, and `SHARD=2/2` the rest. CI runs both halves at once to save time.

`PAGES='["math/plus-minus/"]'` plays only the games listed. On a pull request CI sets it from `tools/ci_changes.py`: a change to one game plays that game only, and a change to a shared file (`src/`, `loopy.js`, `loopy.css`, fonts) plays every game. The Try again test and the picture test read `PAGES` the same way.

## How games avoid repeats

Each game gets its next question from `Loopy.fresh(recent, make)` in `src/loopy.js`. It skips the questions in the game's `recent` list. When there are too few questions to skip them all, the oldest ones may come back first. It also puts the question's key on `<body data-q="…">`, which is how this test sees each question, even the same one twice.

## Try again test

`retry.mjs` checks Try again in every game (Today's 10 only logs, so it is covered through the games that replay its mistakes):

```sh
node tools/e2e/retry.mjs            # GAME=plus-minus for one game
```

For each game, as an 8-year-old in English, it answers a question wrong on purpose and checks that the answer log's new row carries a rebuild note. Then it opens the game again from the Try again card (`#retry`) and checks that the missed question comes first. Then it answers it right, opens again (it must still come first), answers it right again, and opens a third time: now it must be gone from `Loopy.retry.list()` and not come first. In the games where the right answer cannot be typed from the log (money, letters), it stops after the "comes first" check and says `not typed`.

## Add a new game

Nothing to add here: the test finds every `<subject>/<game>/index.html` by itself. In the game, make the next question with `Loopy.retry.fresh` (which calls `Loopy.fresh`), give each question a `key` that is the same for the same question, log a rebuild note with each wrong answer and rebuild from it (see the README's "Build a game"), and keep the usual ids: `score`, `next` (or `k-go` for a pad), and `choices`, `answers`, `pad`, `letters` or `map` for the answers.

## Picture test

`pictures.mjs` takes a picture of the home page and six games (Plus and Minus, Make 10, What Time Is It?, Word Detective, Flags and Capitals, Quick Facts) at the eight DESIGN.md sizes (360×640 to 1920×1080), in English and in German, 112 pictures (about 10 MB), and compares each with the saved picture in `pictures/`. From a fork the Refresh pictures workflow cannot push. Take the pictures on Linux, the system the runner uses (a Mac or Windows draws text a little differently, more than the 0.3% line allows): `ENGINE=pinned UPDATE=1 node tools/e2e/pictures.mjs` on a Linux machine or in a container (once: `node tools/a11y/node_modules/playwright-core/cli.js install chromium-headless-shell`), then commit `pictures/` with the change. Or ask the maintainer to copy the branch into this repository and run Refresh pictures there. A CSS change that moves a button or cuts off a row goes red before merge.

```sh
node tools/e2e/pictures.mjs                 # compare; the new pictures and a -diff.png for each change go to pictures-out/
ENGINE=pinned UPDATE=1 node tools/e2e/pictures.mjs    # save the pictures as they are now (from a fork: on Linux, then commit tools/e2e/pictures/ with the change)
PAGE=math/make-10/ node tools/e2e/pictures.mjs
```

The pictures come out the same every run: the games get the same random numbers, the clock is fixed, animations are off, the welcome sheet is already seen, and the fonts are loaded first. A picture fails when more than 0.3% of its pixels changed; anti-aliasing never gets there, a moved button does.

CI runs it in Playwright's own pinned Chromium build (`ENGINE=pinned`), so an update of the runner's Chrome cannot change a picture. When a change is meant to look different, refresh the saved pictures on the runner: put the label "refresh pictures" on the pull request, or Actions → "Refresh pictures" → Run workflow with the branch. It commits `tools/e2e/pictures/`, starts the checks again and takes the label off. A refresh is also expected after Dependabot updates `playwright-core`. Pictures taken with another Chromium (`UPDATE=1` on a laptop) differ from the pinned build's by a few percent, so the saved pictures always come from the runner.

## Offline copy test

`offline.mjs` checks that after an update every phone saves the new pages, never an old one:

```sh
node tools/e2e/offline.mjs
```

Right after an update, the site's servers can still hand out an old file for a few minutes. The offline helper (`sw.js`) checks every file against its hash before it saves it, and asks again with `?v=<hash>` when it gets an old one. The test serves the site with a server that lags like that and checks three things: the new grown-ups page is saved, a wrong page saved by an older helper is downloaded again, and a server that never gives the right file does not stop the update. CI runs it with the Try again test.

## Family sync test

`hello.mjs` checks the first visit: the welcome sheet on a browser with nothing from loopy, and the family code row under My stars:

```sh
node tools/e2e/hello.mjs
```

A new browser gets the sheet "Hi! Who is playing?". The test names the child Mia, picks 🦄 and age 7, taps Later on the grown-ups step and Let's play!. Then it checks that the one child was renamed (not doubled), the age is 7 and the top row says Mia. A second visit shows no sheet but the family code row; Not now hides it for the day, and a set family code removes it. A browser that already has stars never gets the sheet and keeps its stars. A `#family=` or `#load=` link shows neither. A German browser starts in German until a language is saved. CI runs it with the switch test.

`sync.mjs` checks Family sync with two browser profiles, one for each device (and, at the end, the family code row's Turn on and Join with a code on two more):

```sh
node tools/e2e/sync.mjs
```

It serves the site as if `Loopy.syncHost` were `sync.test`. Requests to that address go to the real server code (`sync/worker.js`) with a stand-in database (`sync/fake-d1.mjs`), inside the test, so nothing leaves the computer. It checks that:

1. With sync off, `loopy-sync.js` is never loaded and nothing is sent, on the home page and in a game. Opening ⚙ Settings on the home page loads it to show the Family sync part, and still sends nothing.
2. A bad code, or a code no family has, gives a clear message and leaves sync off.
3. **Turn on** shows a family code and its QR code, and the server's copy is locked (no stars or game names in it).
4. With sync on, `loopy-sync.js` loads only after the page has loaded.
5. Joining with the link from the QR code brings the family's stars, and the link leaves the address bar.
6. New stars in a game are sent when the game is left, and the other device gets them on its home page.
7. After 5 minutes without a tap, a game page left open gets the other device's new stars and reloads once. A tap starts the 5 minutes again, and nothing is read while loopy is hidden. The page runs on a fake clock (Playwright `clock`), so this takes seconds.
8. **Turn off everywhere** removes the copy on the server and the code on this device. Both devices keep their stars, and the other device says the copy was deleted.
9. **Report a problem** (issue #410), the last part of the test. The Worker runs with a stand-in for the mail service (Resend), so it is on for this part only. The box is checked in both steps: the dropdown has the placeholder and exactly six choices (and the page's six match the Worker's), and the note's hint changes with the choice. Nothing goes to the sync server before **Send**. Send makes one puzzle request and one report request, and the stand-in gets one mail, to `REPORT_TO` only. A 503 (off) turns the box into the "cannot send" one. A 502, a full day and a refused puzzle (more than 20 bits) each say "Not sent" or "Try again tomorrow". A report whose answer never comes says it could not tell if it arrived. All keep the box open with Copy text and the mail link (for the first three the test checks both, for the unanswered one the mail link). The picture's own size is read from the PNG: long side 1000px or less. A 403 puzzle is replaced once. Signed in, step 2 says "Sending as" and sends the session; a 401 says "You were signed out" and shows the typed email box. With children called Mia and Anna-Lena, none of "Mia", "Mias", "Anna" or "Lena" is in the posted text, the note or the picture's page copy. A report on its way to Google comes back at step 2 on the same game with the grown-up tick on and no thank-you cheer; one older than 10 minutes, or one left when the sign-in fails, is dropped. With no sync server there is no Send. The box fits the eight DESIGN.md sizes without scrolling, in English and German, in both steps and with the longest result line, and in German nothing stays English.

CI runs it with the Try again test.

## Little mode test

`little.mjs` checks Little mode, the picture home and the two Little games for a child who cannot read yet (issue #442):

```sh
node tools/e2e/little.mjs             # ENGINE=webkit for Safari's engine
```

1. Ages 3 and 4 open the Little home. The normal page never paints before it, and Today's 10, the family row, Moved up, Carry on and the report flag are not on screen. Count Along and Colors are tiles.
2. Age 5 shows the Little home row in Settings, off, and On opens the Little home. Age 6 has no row.
3. The saved choice: "off" gives the normal home at age 3, a junk value means "by age", "on" is ignored from age 6.
4. The gate: a 1 second hold on the ring does nothing, a 3.1 second hold opens the grown-up view, and Back to Little home returns.
5. The eight sizes, English and German: the Little home, Count Along and Colors do not scroll, fresh and after a wrong answer, and the speaker, the tiles and the answers are 64px or more.
6. With `loopy-little.js` blocked, the normal home shows within 3 seconds.

A headless browser has no voice, so the test gives it one; without a voice the speaker is hidden. The play test also plays the two Little games for 30 questions at ages 3 and 4, and every other game for 5 questions there. The Try again test finishes a Little question by tapping the right answer, because a wrong tap leaves the question on screen.

## Taskbar test

`taskbar.mjs` opens every game as a home screen app, the way a child opens loopy from the home screen:

```sh
node tools/e2e/taskbar.mjs            # GAME=chess-puzzles for one game
```

Chrome on Android draws a home screen app under the system's bar at the bottom and can say the bar is 0px tall. So loopy keeps a floor under every game (`--safe-bottom` in `src/loopy.css`). Headless Chrome cannot be a home screen app, so the test's server turns that rule on. Then, at 390 × 844 (a 24px gesture bar) and at 720 × 1112, 820 × 1180 and 1180 × 820 (a 48px tablet taskbar), it checks that no button, field or problem card ends under the bar, and that the page does not scroll. It came from issue #366: on an Android tablet the taskbar covered Clue and Skip in Chess Puzzles. CI runs it when a game or a shared file changes.

## Sign-in card test

`gate.mjs` checks the card that asks a grown-up to sign in on loopykids.de (issue #415):

```sh
node tools/e2e/gate.mjs               # ENGINE=webkit for Safari's engine
```

It makes the browser really visit `https://loopykids.de`. Every request is answered from the built files on disk, so nothing goes out and the host and the secure page are real. Google and the sync server are faked the same way. No test code is in the shipped files. The hard and off modes are the shipped `loopy.js` with its one word changed on the way to the browser. The test fails if that word is not in the file exactly once, or if the shipped word is not `soft`.

It checks that every answer counts, a wrong one too, and that a bad saved value is the default. It checks the card at answer 5, 10, 15 and 20 (every 5 answers, on the same page too, one card at a time), with "5 more questions". It checks Not now, closing the card and offline. A signed-in grown-up is not asked again for 40 answers. One older than 90 days is asked. Other addresses (127.0.0.1, www) are never asked and write nothing. Hard has no Not now, and a reload brings the card back on every game page, Today's 10 and the class test too. Hard closes Settings and the first-time hint to show the card. Soft shows no card while a box, a big cheer, the hint or Settings is open. A sign-in goes back to the game with a thank-you, and a bad game address stays on the home page. It also checks English and German, the eight screen sizes with no scroll and buttons of 44px, and axe on the open card.

In Little mode (a child of 4) 10 answers bring no card and write no `loopy.gate` count, in the soft and the hard mode.

Known limit: when a grown-up signs in and loopy asks the kept-family-code question, the tab stays on the home page and the child taps the game again.

## Switch test

`switch.mjs` checks that switching the child in the middle of a game keeps every child's own stars, answer log and "last game":

```sh
node tools/e2e/switch.mjs
```

Two children, Dio and Max, English. Dio gets 3 right in Plus and Minus. The test opens "Who is playing?" from the child chip in the top bar and picks Max. After the reload, Max plays with 0 stars and a fresh score. Dio still has 3 stars, and both children's Carry on cards point to Plus and Minus. Max gets 2 right: Max has 2, Dio still 3, and each child's answer log counts only their own answers. Last, a save started right after a switch must land under neither child, which is the guard in `Loopy.store`. CI runs it with the Try again test.

## Fit test

`fit.mjs` opens every game at the eight sizes of DESIGN.md "Screens" (360 × 640 up to 1920 × 1080), in English and German, and measures the real page:

```sh
node tools/e2e/fit.mjs                                   # about 25 minutes alone; CI runs four parts at once
GAME=times-share SIZE=360x640 LANG=de node tools/e2e/fit.mjs   # one game, one size, one language
SHARD=1/4 node tools/e2e/fit.mjs                         # a quarter of the games
```

Three states per page. Fresh: the page does not scroll, and nothing a child reads or taps goes past the screen's edge or out of its card. After a wrong answer: the same, with the explanation showing. Settings open: nothing goes past the left or right edge (the page may scroll down there, by design). A text cut by its own box counts too. It came from the goal "no game ever looks broken": a first run over 608 pages found Times and Share (the sum pushed out of a short card by the dots) and Step by Step (the line that says what to do cut off under the number line). The questions are random, so a run may meet a worse question than the last. CI runs it when the play test runs, on the same pages.

## Two windows test

`tabs.mjs` checks that two windows of loopy open on the same child never write over each other's stars:

```sh
node tools/e2e/tabs.mjs
```

Window B opens first. Window A earns 3 stars, then window B earns 2. Both windows must show 5, and 5 must be saved, with 5 right answers in the log. Before the fix B wrote its old copy over A's, so 5 right answers saved only 2 stars. Then a child added in window A makes window B start afresh, and B still lists both children. The parts that keep numbers in memory (`Loopy.rewards`, `.daily`, `.log`, `.recent`, the first-time hints) take in what another window saved with `Loopy.store.watch`. CI runs it with the switch test.

## Levels test

`levels.mjs` checks that levels follow the child, in Make 10 and Times Tables Sprint:

```sh
node tools/e2e/levels.mjs
```

It checks: one more right answer moves the game up a level when 18 of the last 20 are right, the card says so, and **Back a step** goes back. 10 right in a row move it up, after any badge cards. A level reached at age 8 is still there at age 9, and the grown-ups' levels list agrees. An old record without an age carries nothing. A younger age picked by hand starts at its own level. The Last 5 pill shows five dots while 20 answers are kept. The Sprint goes up after a clean round. Today's 10 asks at the level the child reached in each game, and says so above the problem. CI runs it with the Try again test.

## Slow phone report

`slowphone.mjs` is a report, not a check: it never fails. It shows how long a cheap phone on slow data waits for a page, so you can compare before and after a speed change. The phone is 390 × 844 with slow 4G (1.6 Mbit/s, 150 ms round trip) and a CPU four times slower, the way Lighthouse scores a phone.

```sh
node tools/e2e/slowphone.mjs                          # the home page and four games
node tools/e2e/slowphone.mjs math/plus-minus/ progress/   # the pages you name
```

For each page it prints the first visit (first paint, first contentful paint, load, KB sent) and the repeat visit from the offline copy (the median of three). Run it on a quiet computer: other work on it makes the numbers swing by 20 percent or more.
