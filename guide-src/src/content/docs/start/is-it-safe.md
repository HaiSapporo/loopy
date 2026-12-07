---
title: Is it safe?
description: What loopy saves, what it never sends, and what the Report a problem flag does.
sidebar:
  order: 3
---
loopy keeps your stars on your device. Nobody else can see them.

This page is for grown-ups. It says in plain words what loopy keeps, and where.

## Nothing is sent

- Children never need an account. Nobody has to sign up or log in to play. A grown-up can sign in with Google if they want to, and only then. On loopykids.de a card may ask a grown-up to sign in, after about 5 questions. **Not now, keep playing** closes it. loopy keeps one number on the device to know when to ask again. It is never sent anywhere.
- There are no ads, no tracking and no analytics.
- loopy's pages load no outside code, and even the fonts are stored on the loopy site. While a child plays, the browser talks only to loopy. Signing in with Google is the one time a grown-up's browser goes to Google's own page; loopy's pages still load nothing from Google.
- The exceptions are [Family sync](/loopy/guide/stars/family-sync/) and a grown-up's own email (below). Family sync is only on if a grown-up turns it on. It sends a copy of the stars, locked on your device first, so the server can't read it, unless a signed-in grown-up chooses to keep the family code with their account (off by default; then the server can open the family copy).
- A grown-up can leave their own email under **Grown-ups** in ⚙ Settings, to hear about new games, or sign in with Google so the email is checked. Only when they tap **Save** or **Sign in with Google**. Google sees only its own sign-in page; loopy's pages never load anything from Google, loopy keeps your email, your language, when you first and last signed in and Google's number for you (and, only if you tick it, the family link and the sealed family code). It holds nothing about the child. For a Google sign-in, **Delete my account** removes it at once. For a typed email, **Remove** does. With Family sync on, a second tick box can link the email to the family id. Then loopy's maker can see which locked copy goes with which email. Only if you tick it. The [privacy note](/loopy/privacy/) says what is kept, where and for how long.
- Once a night the sync server counts how many families have Family sync on. Counts only, no names, no ids. Every Monday those counts are posted to an [issue on GitHub](https://github.com/amalrajvinoth/loopy/issues?q=is%3Aissue+label%3Ausage). Anyone can see them. Still counts only: how many families, how many saved this week, and how many grown-ups left an email. Never who.

## Where the data lives

Stars, badges, settings, children's names and the answers on the grown-ups' page are saved in this browser, on this device. They are saved twice, in two stores in the browser. If one is cleared, loopy brings it back from the other. See [Where stars live](/loopy/guide/stars/where-stars-live/).

A child's name is plain text, at most 12 letters. A nickname is fine. Pictures come from a fixed list of animals.

To move stars to another device, loopy makes a code, a link or a QR code on your device. The stars are in the link itself, after the `#`. That part of a link never reaches the website. See [Move stars](/loopy/guide/stars/move-stars/).

## Strict security rules

Every page tells the browser three things:

1. Only load files from loopy itself.
2. Never send data to other websites.
3. Only run loopy's own code. Anything added from outside is blocked.

The games use no outside code. This guide is made with free tools (Astro and Starlight), and every file it needs is stored on the loopy site too. See [Security](/loopy/guide/help/security/).

## The 🚩 Report a problem flag

The small flag at the top of a game is for a wrong question or answer, or something that looks wrong. Nothing is sent by itself.

1. Tap the flag and pick what is wrong.
2. loopy makes a picture of the screen on your device. You can tap **Save picture**.
3. **Open GitHub** opens a form in a new tab. The details are filled in: the game, what was on the screen, the last answer, the age, the language, the theme, the screen size and the browser.
4. Nothing goes anywhere until a grown-up sends that form on GitHub.

The child's name is never in it. GitHub is public and for ages 13 and up, so a grown-up should send it. See [Report a problem](/loopy/guide/help/report-a-problem/).
