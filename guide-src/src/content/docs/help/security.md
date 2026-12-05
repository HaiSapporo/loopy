---
title: Security
description: How to report a security problem in loopy privately, and what loopy does to stay safe.
sidebar:
  order: 3
---
Found something unsafe? Tell a grown-up. Keep it secret for now.

If you find a security problem in loopy, please report it privately. **Do not post it in a public issue or discussion.**

## Report it privately

1. Open [loopy's security page on GitHub](https://github.com/amalrajvinoth/loopy/security/advisories/new). You need a GitHub account.
2. Say what the problem is.
3. Say where it is: which page or file.
4. Write how to see it happen, step by step.
5. Send it.

Only the owner can see your report. The aim is to reply within 7 days. You hear back when it is fixed, and you are thanked by name if you want.

The same link is on loopy's Help page, under **Report a security problem**.

## What loopy does to stay safe

- **No personal data.** Children never need an account. No ads, no tracking, no analytics. Stars and settings stay on your device. The one thing a grown-up can give is their own email, under **Grown-ups** in Settings: typed and saved, or checked by signing in with Google (then loopy also keeps Google's number for you and when you signed in). Only by a tap. A typed email goes with **Remove**, a Google account with **Delete my account** (which removes the typed email with the same address too). When loopy has news, it goes to the list only for a new game. A mail service (Resend) delivers it and gets the email for nothing else. Every note has an unsubscribe link. Google's sign-in page is the only place Google sees you; loopy's pages load nothing from Google. See the [privacy note](/loopy/privacy/).
- **Nothing from other sites.** Fonts and every file come from the loopy site itself. While a child plays, the page sends data nowhere. The exceptions are Family sync when a grown-up turns it on (its copy is locked on the device first, so the server can't read it, unless a signed-in grown-up keeps the family code with their account: an opt-in tick, off by default, and then the server holds a sealed copy of the code and can open the family copy; untick or **Delete my account** removes it), a grown-up's own typed email, and the optional grown-up sign-in, which sends the browser to Google's own page (loopy's pages still load nothing from Google).
- **A strict security policy.** Each page tells the browser to load files only from loopy and to run only its own code.
- **No outside code.** loopy uses no libraries or packages.
- **Checked data.** Saved settings and stars codes are checked before use. Nothing in a code is ever run. Child names are plain text, at most 12 letters.
- **HTTPS only.** The site is always served over a secure connection.
- **Reviewed changes.** Every change is reviewed by the owner before it goes live.

Only the live site is supported. For more, read [SECURITY.md](https://github.com/amalrajvinoth/loopy/blob/main/SECURITY.md).
