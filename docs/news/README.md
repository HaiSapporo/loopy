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
- Do not write the unsubscribe link. Every mail gets its own at the bottom, in the person's language.
- This folder is public. Never put an email address here.

## Send it

Actions tab, **Send news**, **Run workflow**. Pick the file, then:

1. `dry` (the default): counts who would get it. Nothing is sent.
2. `test`: sends one English and one German mail to the owner's own address only. Check both, and tap the unsubscribe link in one (it only asks; it deletes nothing until you tap the button).
3. `send`: the real send. `max` is the most mails one run sends. The free mail plan allows 100 a day. The test above used 2 of them. So on the day of a test send, use `max` 98. A longer list needs a run each day. Run it again and it carries on where it stopped. If a run dies or says "busy", wait a minute and run it again: no page is skipped. When it says it is finished, that id is closed.

The log shows counts only: how many were sent and how many failed.
The setup (Worker secrets and the GitHub secret) is in `sync/README.md`.
