# News notes

A note is one file here: `docs/news/<id>.md`. The id is the file name without `.md`: small letters, digits and `-`, up to 40 characters, like `spring-2027`. Every note needs a new id. The id also keeps a note from going out twice.

News goes out only when there is a new game, not for every change. So a note must start with a `game:` line that names the game's folder, like `game: math/plus-minus`. The tool refuses a note without it, or with a folder that does not exist. The dry run prints which game it is for.

The Stay in touch list gets the note in each person's own language. So every note has an English part and a German part.

```
game: math/plus-minus
=== en ===
Subject: The subject line
The text of the mail. Plain text only, up to 5000 characters.

Short sentences. No picture, no attachment.
=== de ===
Subject: Die Betreffzeile
Der Text der Mail, auf Deutsch.
```

- The first line of each part is `Subject:`. One line, up to 200 characters.
- Write plain text. Mail apps show the web address of a link as it is.
- Do not write the link to the game, and do not write the unsubscribe link. Every mail gets "Play it here:" ("Hier spielen:") with the game's page on loopykids.de, built from the `game:` line, and its own unsubscribe link at the bottom, in the person's language. That link is also on loopykids.de, and its page shows the loopy logo. So the text can just say what is new.
- This folder is public. Never put an email address here.

## Send it

Actions tab, **Send news**, **Run workflow**. Type the whole path of the file, like `docs/news/chess-puzzles.md` (the form's example is only a hint; a file that is not on main is refused), then:

1. `dry` (the default): counts who would get it. Nothing is sent.
2. `test`: sends one English and one German mail to the owner's own address only. Check both, and tap the unsubscribe link in one (it only asks; it deletes nothing until you tap **Stop the news**).
3. `send`: the real send. `max` is the most mails one run sends. The free mail plan allows 100 a day. Work out `max` as what is left of today's allowance: 100 minus every mail already sent today, counting each test send (2 mails) and any earlier run. A longer list needs a run each day. Run it again and it carries on where it stopped. If a run dies or says "busy", wait a minute and run it again: no page is skipped. When it says it is finished, that id is closed.

**If a page is refused.** Only the refused addresses are counted as `failed` and skipped: the rest of the page goes out (a page with many refused addresses may stop with a 502 after part of it; run it again and it carries on). But if the mail service refuses every address on a page of 10 or more, or refuses the sender, the Worker answers 502 ("The mail service said no") and does not move on. Run it again and it stops on the same page. Do not just rerun it. Look at the sender (`MAIL_FROM`, and that its domain is checked in Resend) and at what the Resend dashboard says about the refused mails, fix that, and only then run again. The tool and the log show no addresses, so the owner finds a bad address in Resend or in the D1 Console.

The log shows counts only: how many were sent and how many failed.
The setup (Worker secrets and the GitHub secret) is in `sync/README.md`.
