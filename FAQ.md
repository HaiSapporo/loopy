# Loopy FAQ

Answers to common questions about Loopy. The same answers are on the site at https://amalrajvinoth.github.io/loopy/help/ (in English and German).

## Is there a guide that explains everything?

Yes. The loopy guide at https://amalrajvinoth.github.io/loopy/guide/ explains every game, setup, settings, the grown-ups page, backups and how to report a problem. It is in English and German. Each game page starts with three short steps for kids, with a **Read this to me** button. Tap the **Guide** button at the bottom of the home page, or find it on the Help page. Inside a game, ⚙ **Settings** has a **How to play** link that opens that game's page.

## Is Loopy free?

Yes. Loopy is free. There are no ads, no sign-up to play and nothing to buy. On loopykids.de a card may ask a grown-up to sign in. It is optional: tap **Not now, keep playing** and your child plays on.

## Does Loopy collect data about my child?

No. Children never need an account. There are no ads, no tracking and no analytics. Stars and settings are saved only in this browser on this device. Even the fonts are stored on the Loopy site, so while a child plays, your browser talks only to Loopy. The exceptions are Family sync, only if a grown-up turns it on, and a report a grown-up sends with the flag, only when they tap **Send**. Family sync sends a copy of the stars. That copy is locked on your device first, so the server can't read it, unless a signed-in grown-up chooses to keep the family code with their account (off by default). A grown-up can also leave their own email under **Grown-ups** in Settings; nothing about the child is in it. A grown-up can also sign in with Google instead; Loopy then keeps the checked email and nothing about the child (and, only if you tick it, the family code, sealed). The server counts how many families use Family sync and how many grown-ups left an email. Those counts are posted on GitHub every Monday. Counts only, never who. See the [privacy note](https://amalrajvinoth.github.io/loopy/privacy/).

## Which ages is Loopy for?

Kids from about age 3 to 16 (preschool to grade 10). Pick an age on the home page. Games that fit that age are shown first. Ages 3 to 5 get Little mode, made for children who cannot read yet.

## How do I set my child's age?

Tap − or + next to Age on the home page or in a game's Settings. The games get easier or harder to match. The age goes up by itself on each birthday.

## What does "Level 2 of 5" mean?

Every game has levels, from easy to hard. The age picks the starting level, and the pill next to the score shows where your child is. After 10 right in a row, or 18 of the last 20 right, the game goes up a level by itself and says so. A Back a step button goes back. After 3 wrong in the last 5 it offers an easier one. You can also pick a level by hand in the game's Settings. The level is kept for each child, and a level your child reached stays when the age goes up.

## Can brothers and sisters share one device?

Yes. A new device starts with one child and shows no names. To add a child, open **Settings** on the home page and tap **Add a child** under Kids. Give them a name (or a nickname), a picture and their age. Each child has their own stars, badges, streaks, age, game levels, settings and last game. With two or more children, "Who is playing?" shows on the home page: tap a child's name to switch. On a phone, tap the child next to ⚙ Settings at the top to open it. The child's stars sit next to them at the top of the home page, like in every game. Tap the stars to jump to My stars. In a game, tap the child's picture next to Settings to switch too. In Settings, tap a child to change the name, picture or age, or to remove them. Removing a child deletes their stars on this device. When only one child is left, the names hide again. Devices that already had Dio and Dia keep them. The theme, sound and language are the same for everyone.

## How do I change the language?

Tap EN for English or DE for German. You find it on the home page and in each game's Settings. Loopy remembers your choice. A link can pick the language too: `https://amalrajvinoth.github.io/loopy/#lang=en` opens English and `#lang=de` opens German, and loopy keeps it. Handy when you send loopy to a friend. Before you pick, a German phone or browser starts Loopy in German. In German the sums use the signs German schools use: 3 · 4 for times and 12 : 3 for share.

## What are the badges for?

Stars: every right answer earns one, and badges come at 10, 25, 50, 100 and so on up to 5,000 stars. Streaks: 10, 20 or 50 right in a row in any game. Explorer: 5, 10 or all games played. Brave: 10 in a row on a level above your child's age. Day badges: 3, 7 or 30 days in a row, where a day counts only when Today's 10 is finished. Right answers in the other games do not count a day. All badges are in **My stars** on the home page.

## Where are the stars saved? Can I lose them?

Stars are saved in your browser, in two places: a big store (IndexedDB) and a small one (localStorage). If one is cleared, loopy brings it back from the other. Two windows of loopy open at once (a game and the home page, say) share the same stars, so one never writes over the other. Once a child has stars, loopy asks the browser to keep them, so it does not clear them when the device is low on space. If you clear your browser data yourself or use a private window, they go away. To keep a backup, copy your stars code or link from the home page.

## How do I move stars to another device?

On the home page, open "Move my stars to another device". The quickest way: point the other device's camera at the QR code. Or tap **Send** to share the link (WhatsApp, AirDrop, mail), or **Copy link** and open it on the other device. Or copy the code, paste it on the other device and tap Load. A link asks "Load Mia's stars here?" before it changes anything. A QR code can only hold so much. With a lot of progress it leaves out the list of wrong answers, and then the answers per day too, and keeps stars, badges, streak, levels and settings (the line under it says what it holds); Send and Copy link always carry everything. With two or more children, pick **Everyone** or one child first. Each child's stars go to the child with the same name on the other device, or a new child is added. On a new device, the first child takes the place of the empty one. Signed in with Google and Family sync on? Then this box is hidden, because your stars already go by themselves to every device that joined your family.

The link holds the stars itself, after the `#`. That part of a link never reaches the website, so nothing is sent anywhere. The QR code is drawn on your device too.

To keep a backup, tap **Save backup**. loopy makes a small file (`loopy-stars-2026-10-19.json`) that lands in Downloads or in Files on an iPhone. Keep it in iCloud Drive or Google Drive and it survives a lost phone or cleared browser data. **Open backup** loads it on any device, and asks first. Signed in with Family sync on, the box with these buttons is hidden: tap **Sign out** in ⚙ **Settings**, **For grown-ups**, to show it. Family sync stays on.

The code carries stars, badges, best scores, the day streak, the answers on the grown-ups' page, the Last 5 dots, the age, the game levels and settings, and the last game played (so "Carry on" works on the other device). Loading a code only adds. It never takes stars or answers away, and loading the same code twice counts nothing twice. Codes from before still work: they move stars and best scores.

## loopy has a new address. Are my child's stars safe?

Yes. loopy now also lives at loopykids.de. Stars are saved per address, so the new address starts empty. On the old address, tap **Take my stars along** on the card at the top of the home page. It opens loopykids.de and asks "Load Mia's stars here?". Tap **Load**. Nothing is taken away from the old address, and doing it twice adds nothing twice. Tap **Later** to hide the card for a week. The old address keeps working for now. If Family sync is on, you can also type your family code on the new address.

## Can the stars stay the same on all our devices?

Yes, with Family sync. As long as no family code is set, the home page shows a row under **My stars**: tap **Turn on** there. The very first visit offers it too, as **Make a family code**, and then offers Sign in with Google as an optional step. (It is also in ⚙ Settings under **For grown-ups**.) loopy shows a family code and a QR code. On the other device, scan the QR code, open the link from **Share the link**, or tap **Join with a code** and type it. From then on, new stars go to every family device by themselves. Nothing is taken away, and stars add up: if two devices play at the same time, the child keeps the stars from both.

It carries what a stars code carries: every child's name, stars, badges, streaks, answers, age, levels and game choices. The color theme, sound, language and your email stay on each device. The family code is 16 letters and numbers; see it again in Settings on any device where sync is on. Everything is locked on your device before it is sent, with a key made from the family code. The server only keeps the locked copy and can't read it, unless a signed-in grown-up ticks **Keep our family code with my account** (off by default). Then a new device joins with one tap after signing in, but the server can open the family copy, with the children's names and stars. Untick it to delete the code from the server at once. **Sign out** keeps the code, so your other devices still work; **Delete my account** and **Turn off everywhere** remove it. Signing in is optional; Family sync needs no account. **Turn off** stops it on one device; **Turn off everywhere** deletes the family copy. The stars on each device stay. Every child has a hidden id, so loopy knows who is who even when a name is missing, spelled differently or changed. A new name on one device reaches the others. If two children turn out to be one, loopy joins them. If it is not sure, it asks once: **Same child?** Joining adds the stars up (two children who earned stars on the same device keep the bigger number, so none is counted twice), and **Undo join** in Settings, Kids works until the child has saved something new, for up to 7 days. Under **Sync now**, "Family 7K2M" shows the first 4 letters of the family code. If two devices show different letters, they are in different families. A grown-up who just signed in can tap **Join my account's family** to bring that device into the account's family.

## Is there a page for a teacher or a parents' meeting?

Yes. Open https://amalrajvinoth.github.io/loopy/help/teachers/ (also called **For teachers** at the bottom of the home page). It says in German and English what children can practise, how privacy works in short and how to start. Tap **Print this page** for one A4 sheet with the loopy logo and a QR code. It is a private, free project, not a business.

## Can I hear about new games?

Yes. On the home page, open ⚙ Settings, open **For grown-ups** and find **Grown-ups**. Type your email under "or leave your email without signing in", tick the box and tap **Save**. Only grown-ups, please. Loopy keeps the email, your language and the time on its own server in the EU. Nothing else, unless you link it to Family sync (below). It sends a note only when there is a new game, not for every change. Tap **Remove** in the same place to delete it; it is deleted by itself after 2 years anyway. Nothing is sent until you tap Save. With Family sync on, you can also tick **Also link my email to our Family sync**. Then your family id is kept next to the email, so Loopy's maker can see which locked family copy goes with your email. Only if you tick it. The [privacy note](https://amalrajvinoth.github.io/loopy/privacy/) has the details. The note is in your language, from loopy's own sender address. The mail service that delivers it (Resend) is the only other place loopy sends your email, and loopy gives it the email only to deliver the note. Every note has an unsubscribe link at the bottom: open it and tap **Stop the news**. A typed email is deleted at once. With Google, your account stays and you get no more notes.

## Can I sign in with Google?

Yes, but only if you want to, and only grown-ups. On the home page, open ⚙ Settings, open **For grown-ups**, tick the box and tap **Sign in with Google**. You go to Google's own page and come back. Loopy's pages never load anything from Google. Loopy keeps your email, your language, when you first and last signed in and Google's number for you, on its own server in the EU. Nothing about your child, and, only if you tick it, your family code, sealed. Playing never needs it, and Family sync works the same with or without it, unless you tick the keep box. Tap **Sign out** to leave on this device, or tap **Delete my account** twice to delete it all at once. Some apps that open links inside themselves, such as Instagram, are not allowed by Google. If you see a Google error, open Loopy in your normal browser. Sign-in also needs your browser to tell loopy that you came from loopy's own page, so an add-on that hides where you come from blocks it; switch it off for loopy, or type your email instead. If you see "This email already has a loopy account with another Google account", sign in with the Google account you used first, or type your email instead. The [privacy note](https://amalrajvinoth.github.io/loopy/privacy/) has the details.

## Why does loopy ask for a grown-up?

On loopykids.de, after about 5 questions, a card may ask a grown-up to sign in with Google. It comes back after every 5 more questions. Signing in is optional. Tap **Not now, keep playing**, or close the card, and your child plays on. Loopy stays free, and the stars stay on this device. Once a grown-up has signed in, the card does not come back, unless they sign out or 90 days pass. To count the questions, Loopy keeps one number on this device. It is never sent and never part of a stars code. Other addresses, like the old one, never ask. The [privacy note](https://amalrajvinoth.github.io/loopy/privacy/) has the details.

## Can I use Loopy like an app?

Yes. On the home page, open ⚙ **Settings**, open **For grown-ups** and tap **Add loopy to the home screen** (on a computer: **Install loopy on this computer**). Where the browser has its own install box (Chrome, Edge, Samsung Internet), it opens. Otherwise loopy shows the steps for your device: iPhone, iPad, Android, a Mac with Safari, or a computer. It then opens full screen.

On an iPhone, iPad or Mac, the loopy on the home screen keeps its own stars, apart from Safari. The steps box shows your stars code: copy it, open the new loopy, and load it under **My stars → Move my stars to another device**. Firefox on a computer cannot add sites as apps, so there loopy suggests a bookmark. After one visit with internet, it also works offline, on a plane or in the car. When you are online, it gets the newest version by itself. loopy leaves room at the bottom for the device's own bar. So the last row of buttons is never hidden.

## Can Loopy read the questions out loud?

Yes, in Plus and Minus, Times and Share, What Time Is It?, Make 10, Bigger or Smaller, Pizza Fractions, Coins and Change, Equation Balance, Times Tables Sprint, Percent and Ratio, Sentence Builder, Spelling Quiz, My Words, Word Forms, Read and Answer, Graphs and Data, Box Multiplication, Step by Step, Shapes and Angles, Calendar and Dates, Number Patterns, Times Table Grid, Tens and Ones, Is It Enough?, Which Way?, Class Test, Measure It, Word Detective, Word Trail, Quick Facts, Sort It, Where Is It?, Flags and Capitals and Chess Puzzles. In Count Along and Colors, a big speaker button says the question. In the other games, open Settings and turn on **Read aloud**. A speaker button shows next to the question. It uses the device's own voice, in English or German, and nothing is downloaded. It is on by itself for ages 5 to 7.

## Can my child practise their own spelling words from school?

Yes, in two games. In **Spelling Quiz** the child picks the right spelling out of 3 or 4. In **My Words** loopy reads the word aloud and the child types it. In either game, tap **Settings** and type or paste the words into **Your word list**: `friend, because, said`. Tap **Save list**. A meaning in brackets after a word, like `Biene (the bee)`, shows in small text under the word. Each child has their own list, in English or German. The list stays in this browser and moves with the stars code.

## How do I import a CSV word list into My Words?

Open **My Words**, tap **Settings** and tap **Import a CSV file**. Pick a `.csv` or `.txt` file from your device, with one word per line. A sentence after the word on the same line, after a comma or semicolon, is read aloud with the word. It shows with a gap, like "My ___ is kind." A meaning in a third column, like the English meaning of a German word, shows in small text under the sentence. Turn it off under **Meaning under the word** in Settings. A first line like `word,sentence,meaning` is skipped. Up to 50 words, each 2 to 20 letters. You can also type or paste the list into the box and tap **Save list**. The file is read on your device and never uploaded, and loopy never looks a word up anywhere.

```
word,sentence,meaning
friend,My friend is kind.,Freund
because,I ran because I was late.
said
```

## Where do the chess puzzles come from?

Level 1 (Meet the pieces) and "check, mate or stalemate?" are made by the game itself. The opening rules and board manners are short questions written for loopy. Every other puzzle in **Chess Puzzles** is a real one from the free Lichess puzzle list, which anyone may use. About 14 were picked for each topic, easy ones first, and each was checked move by move. They are part of loopy, so nothing is fetched from Lichess while your child plays. The order of the levels follows a chess school's plan: checkmates, winning pieces, defending, sacrifices, then openings.

## Can I change the words in a game?

In **Spelling Quiz** and **My Words**, yes: grown-ups paste their own list in Settings, or import a CSV file into My Words. In the other games the words, facts and countries are part of loopy. On GitHub, each of those games has a file called `words.js` or `data.js` next to it. Word Match and Word Trail share one word bank. A grown-up who knows a little code can add a word there and send it in. The game's README says what goes on a line.

## What is Little mode?

Little mode is a home page and games for a child of 3 to 5 who cannot read yet. It has big picture buttons and a voice that says what to do. There is nothing else to wander into. It is on by itself at ages 3 and 4. At age 5 a grown-up can turn it on with **Little home** in ⚙ Settings. From age 6 it is off. The games are Count Along and Colors. A star comes only for a right answer on the first try. A wrong answer fades softly and never turns red.

## How does a grown-up open Settings in Little mode?

Press and hold the lock at the top for 3 seconds. A small child who only taps does not get in. Then you see the normal home page with Settings open, for 10 minutes. Tap **Back to Little home** to close it sooner. This is also where you turn Little mode off.

## Does the voice work offline?

Mostly yes. The voice is your device's own, so loopy downloads no recordings. Once loopy is saved for offline use, it can speak without internet. Some devices use an online voice, and those need internet. An online voice sends the spoken words to the browser's maker. In Little mode loopy prefers a voice that stays on the device. The voice starts after the first tap on a page, because a browser does not let a page speak before that. If a device has no voice, the little games show pictures only, and Settings says so.

## Does a little child see the sign-in card?

No. In Little mode there is no sign-in card, no banner, no Today's 10 and no family code row. Those are for grown-ups, and they are behind the lock.

## Can Loopy be easier to see or read?

Yes. Open **Settings**. The round colors change the look. **Meadow** is a calm, light one. The last color, **High contrast**, uses black, white and bright colors with clear white edges. **Easier to read** switches every text to Atkinson Hyperlegible, a font with letters that are easy to tell apart, like b and d or I, l and 1. Both are remembered on this device and work on every page.

## Can I change how the game buttons look?

Yes. On the home page, open **Settings** and find **Game tiles** under Age, look and sound. Tap a small square. **Chunky** is the usual look. **Sticker** fills each tile with colour. **Soft** is a calm card. **List** shows one game per row with big names. **Icons** shows round discs like apps on a phone. The choice is saved for the child playing and goes along in their stars code.

## How do I turn the sound off?

Tap the speaker button. On a game page, it is inside Settings.

## Who makes Loopy?

Loopy was made by a parent for their own child. It is open source, so anyone can read the code on GitHub.

## A question or answer in a game is wrong. How do I tell you?

Tap the small flag at the top of the game (or **Report a problem** in **Settings**). Pick what is wrong from the list of six. Add a note if you like. Loopy makes a picture of the screen, and you can leave it out. Tap **Next**. Then a grown-up ticks the box, signs in with Google or types an email, and taps **Send**. It goes by email to info@loopykids.de. The mail has the game, what was on the screen, the last answer, the age, language, theme, screen size and browser. The owner answers by hand. Nothing is sent until you tap Send. The child's name is never in it. No GitHub account is needed. If it does not send, the box says so and shows **Copy text** and a mail link.

## What does "Practise next" on the grown-ups' page do?

Tap the **Grown-ups** button at the bottom of the home page. The first card says how the week went: how many answers, how many percent right, and up or down from last week. **Practise next** shows the three kinds of question your child got wrong most this week, like the 7 times table or clock times in fives. Tap **Practise** and the game opens set to just that kind for this visit. The child's saved level does not change. **Level up** opens a game that is going well, with its Settings showing, so you can pick a harder level. Nothing here leaves your device.

## What is "Try again" on the home page?

A wrong answer is not lost. When a child gets something wrong, the home page shows a **Try again** card with this week's mistakes, like "3 from this week, 52 − 17, 7 × 8". Tap it and the game starts with those exact problems. Inside any game, every fifth question can be an old mistake too. Once a mistake is answered right twice, it goes off the list. Mistakes from Today's 10 come back in the game they belong to. Nothing is sent anywhere; the list lives on your device, and the stars code carries it to another device.

## How do the words hide in Word Trail?

Each word is a trail of letters that touch, sideways, up and down or diagonally. At level 1 the trails are straight. From level 2 they can bend, and from level 4 they can run backwards too. Tap the letters one by one, or drag a finger over them. The word counts as soon as its last letter is tapped. Stuck? Tap **Clue**: it shows the picture and first letter, then the first box, then the whole trail.

## Does Word Detective accept made-up words?

Yes. In Word Detective any letters count as a try, so a child can try sounds without being told off. The tiles still show which letters are in the word, and the clues help: a picture with the meaning, a silly sentence and the first letter. There are 6 tries per word and 5 words in a case file. Not solved? The word shows anyway and comes back in Try again.

## Can I share or print how the week went?

Yes. On the grown-ups' page, tap **Share this week**. You get a card with the week's numbers, what went well and what to practise. **Share picture** sends it as a picture with your phone's share sheet. A browser that cannot share pictures saves it instead. **Print** prints it. To print straight away, tap **Print** next to **Share this week**. Under Practise next, **Print a practice sheet** prints 20 problems of the kinds your child missed most, with answers on page 2. The picture and the sheet are made on your device. Nothing is sent anywhere unless you share the picture.

## How do I share loopy with another family?

Send the link https://loopykids.de. In WhatsApp, iMessage and Signal it shows the loopy picture and a short line. Add #lang=de to the link (https://loopykids.de/#lang=de) and loopy opens in German, or #lang=en for English. The German home page is https://loopykids.de/de/. The link carries nothing about your child.

## How do I send feedback or report a problem?

Tap the flag in a game, or write to info@loopykids.de. You do not need a GitHub account. See [Helping with Loopy](CONTRIBUTING.md). Never share a child's personal details.

## I found a security problem. What do I do?

Please do not post it in public. Write a plain email to info@loopykids.de. No GitHub and no sign-in needed. See [SECURITY.md](SECURITY.md).
