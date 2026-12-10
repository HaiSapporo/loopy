# Would a German grade 3 teacher recommend loopy? (issue #384)

The four pass lists, written 1 December 2026. Each line is a pass, a fix made in this pull request, or an open item. Open items need a choice from the owner.

## Child, 8, German

| Check | Result |
| --- | --- |
| Every word on screen has a German version | Pass. The review check enforces it. |
| Rechenwege use the school's names (Schrittweise, Stellenweise, Riesen und Zwerge, Verliebt in den Zehner, Aufgaben mit 10 helfen, Hilfsaufgabe) | Pass. |
| Charts say "Balkendiagramm" | Pass. Already the term used everywhere. |
| A sum's result says "Das Ergebnis ist …" | Fixed (was "Die Antwort ist …"). |
| Clock times say "Uhr" in Class Test | Fixed. |
| Times and share use · and : | Pass (since 23 Nov). |
| Games fit one screen, big tap targets, read aloud in German | Pass. Checked at the eight sizes. |

## Parent

| Check | Result |
| --- | --- |
| Free, no sign-up to play, no ads | Pass. On loopykids.de a card may ask a grown-up to sign in (issue #415); Not now, keep playing always works. |
| One short page to read in two minutes | Fixed. **For teachers and parents** (`help/teachers/`). |
| Something to hand out at a meeting | Fixed. The page prints on one A4 sheet with the logo and a QR code. |
| Common questions answered | Pass. Help page, FAQ and guide. |
| Child's progress visible | Pass. The grown-ups' page, "How it's going". |

## Teacher

| Check | Result |
| --- | --- |
| A page made for teachers, German first | Fixed. Same page, in German and English. |
| Which school topics loopy covers | Fixed. Five short lines on the page. |
| Real grade 3 papers | Pass. Class Test. |
| Tied to one state's Lehrplan | Open, on purpose. The page says the games are not tied to one state's curriculum. A Lehrplan table per state is a bigger job and needs a teacher to check it. |
| No class lists, logins or teacher accounts | By design. Nothing to set up. |

## Privacy officer

| Check | Result |
| --- | --- |
| No tracking, no outside requests while playing | Pass. Checked in CI. |
| Data stays on the device, EU database for the grown-ups' parts | Pass. |
| Deletion steps written down | Pass. |
| The page is called "Datenschutzerklärung" | Fixed (was "Datenschutzhinweis"). |
| Who is responsible is said plainly | Fixed. The privacy note and the teachers page say it is a private project of one parent, not a business. |
| Impressum | Open, by the owner's choice (C3: none for now). German law asks a site that is more than purely private to show who runs it. loopy has a mailing list and a plan to earn money. Ask a lawyer before the money plan or a school handout goes out. |
| A way to ask a question without a GitHub account | Built (issue #410, PR #420): the flag in a game and the Help page send mail to info@loopykids.de, and the privacy note says so. Open until the owner has set up that mailbox (a free Cloudflare Email Routing alias on the loopy domain) and merged. |
