# Plan: loopy for preschool kids (ages 3 to 5)

Written 10 December 2026. Option 3 was picked. Round 1 is built; rounds 2 and 3 are not.

**Kept in the repo:** option 3 was picked and round 1 is built (issue #442). Only the pictures for option 3 are kept here. The pictures for options 1 and 2 are left out to keep the folder small.

**Goal:** a child who cannot read yet can play loopy alone for a few minutes, hear what to do, and find nothing that confuses them or leads somewhere they should not go. A grown-up stays in charge of everything else.

The pictures are mock-ups drawn on today's site, Black theme, mostly at phone size (390 × 844). In the mock-ups the pictures are emoji. The real games draw their own. The script that drew them is not kept here.

| Picture | Shows |
| --- | --- |
| `options.png` | Today and options 1 to 3 on one sheet |
| `games.png` | The first five little games |
| `grownups.png` | The grown-up gate, the welcome sheet and two add-ons |
| `0-before-home-age5.png` | Today, age 5: the home page a little child lands on |
| `3-little-home.png`, `3b-little-home-de.png` | Option 3, English and German |
| `3c-…-844x390.png`, `3d-…-820x1180.png`, `3e-…-360x640.png` | Option 3 on a phone on its side, an iPad, the smallest phone |
| `3f-count-along.png`, `3g-count-right.png`, `3h-count-wrong-soft.png`, `3m-count-de.png`, `3n-count-landscape-844x390.png` | Count Along: asking, right, wrong, German, landscape |
| `3i-colours.png`, `3j-shapes.png`, `3k-letters.png`, `3l-pairs.png` | The other first games |
| `3o-grown-up-gate-hold.png`, `3p-grown-up-gate-sum-de.png` | Two ways to ask a grown-up |
| `3q-welcome-age-3.png` | First visit when the age is 3 |
| `A-break-time.png`, `B-sticker-book.png` | Add-ons |

## What is true today

- The age picker starts at 5 (`MIN = 5` in `src/loopy.js`). Ages 3 and 4 do not exist, so a little child is "age 5" and gets the easiest level of games that ask them to read and to type on a number pad (picture `0-before-make-10-age5.png`).
- The home page for a 5 year old is a banner, Today's 10 and a text list, with ⚙ Settings, a sign-in card and a family code on it. A child can wander into any of it.
- Read aloud already exists (`Loopy.speech`, the browser's own voice). It is on by default up to age 7. A browser only lets a page speak after a tap, so on each new page the voice starts after the first tap. That matters for little ones, see "Voice" below.
- The age is saved as years above or below the site's default age, per child. Lowering the floor needs no migration.

## What every option has to respect

These come from the project rules, so they are not choices, only costs.

- **EN and DE for every word, spoken too.** The voice follows loopy's language. Tile names, "Correct!" and "Not quite." go through the shared strings.
- **One screen, no scrolling**, at the eight sizes, with the size-class variables and theme colours only.
- **Saved data is never lost.** See "Saved data" below.
- **Little taps.** Buttons are at least 64 px, a new size variable next to `--key-h`, not the 44 px of the other games.
- **No outside requests.** No recorded sound files for now. The voice is the browser's.
- Each game page stays under the 100 KB budget. New shared code goes into one lazy part (`loopy-little.js`, loaded with `Loopy.load()` only where it is needed). That is a ninth lazy part, so the rule line "eight small parts" needs a new number (add-rule skill).

## The options

### 1. Stretch what we have down to age 3
Age picker goes down to 3. A new first step in four of the games that already start at age 5 (Make 10, Plus and Minus, Word Match, Sound Spell): count the pictures, tap the number, bigger pictures. Read aloud is on at 3 and 4.
- **You notice:** nothing new on the home page. The games are the same buttons, number pad and ⚙ in the corner. See `1-age-picker-3.png` and `1b-counting-rung-in-make-10.png`.
- **Cost:** medium. Four levels tables and four games change, each needs a new level name and German text. Medium risk: the level ladders keep a table per game (`src/loopy-levels.js`).
- **Weakness:** a 3 year old still sees ⚙, text, the sign-in card and Today's 10. It makes loopy a bit easier, not safe or readable for a child who cannot read.

### 2. A "Little ones" section with new games
A new section at the top of the home page for ages 3 to 5, with new picture games (Count Along, Colours, Shapes first). Normal tiles, normal top row. The age picker goes down to 3 and the section shows first for ages 3 to 5. See `2-little-ones-section.png`.
- **You notice:** one new row of tiles. Everything else on the page is the same.
- **Cost:** medium. New games and one section. Small risk to saved data.
- **Weakness:** the tiles are small (about 110 px) and carry text. The page around them is still for readers and still has ⚙, Today's 10 and the sign-in card. A child will tap them.

### 3. ⭐ Little mode, a home and games made for a child who cannot read
A switch per child. When it is on, the whole site changes for that child:
- **A picture home** (`3-little-home.png`): big tiles in two columns, a picture and one or two words, a speaker button that says "Hi Mia! What shall we play?" and each tile's name when tapped. No headings, no ages, no Today's 10, no banners, no sign-in card.
- **Games made for it** (`games.png`): a big round speaker button that says the task, picture answers or one big number or letter, three to four answers at most, 64 px or bigger taps. Wrong answers fade softly and the voice says "Not quite. Try again!". Never red, no streak counter, no timer. After a right answer a cheer, then the next question comes by itself (no Next button, no Skip). Five questions fill five star dots.
- **A lock instead of ⚙** (`3o-grown-up-gate-hold.png`): everything for grown-ups (Settings, Family sync, sign-in, the Help and Guide links, leaving Little mode) sits behind a gate. See add-on A for the gate itself.
- **Automatic for the right age:** Little mode starts on for a child aged 3 or 4. At 5 it is offered ("Little home") and off by default, because many 5 year olds read. From 6 it is off. On the first visit, setting the age to 3 or 4 turns it on and says so (`3q-welcome-age-3.png`).
- **Fits every size** (`3c`, `3d`, `3e`): two columns of three on a phone, three columns of two on a phone on its side and on an iPad on its side, bigger tiles on an upright iPad. German names are longer ("Mehr oder weniger") and still fit (`3b-little-home-de.png`).
- **Cost:** large. A lazy part for the mode, the gate and the shared voice and cheer; the home; the games. Built in three rounds (see below). Round 1 touches saved data, so it counts as Critical in the task levels and gets the architect's risk list.
- **Risk:** a real tablet in a real hand. The first thing to check on a phone is whether a 3 year old can hit the 64 px tiles and whether the voice exists on the owner's devices.

## The first games (for options 2 and 3)

All six are pictures plus a voice. None needs reading, typing or a number pad. Each logs right and wrong to "How it's going" with a kind (for example "counting 4", "colour red"), so a grown-up can see what is tricky. Ages 3 to 5, three small levels each, by age.

| Game (EN / DE) | What the child does | Round |
| --- | --- | --- |
| Count Along / Zähl mit | Count 1 to 5, then to 10. Tapping each picture counts it aloud. Pick the number. | 1 ⭐ |
| Colours / Farben | "Tap the red one." Four colours, then more. The picture is always an object, so a colour-blind child can use the shape too. | 1 ⭐ |
| Shapes / Formen | Find the circle, square, triangle, star. Later: match the shadow. | 2 ⭐ |
| Letters / Buchstaben | "Which one is B?" with a picture ("B like Bear" / "B wie Bär"). Capital letters first, then small. Letter names, not the sounds, because a browser voice says sounds badly. | 2 ⭐ |
| Pairs / Paare | Turn two cards, find the matching pictures. Six cards first, then twelve. | 3 ⭐ |
| More or Fewer / Mehr oder weniger | Two groups of things. Tap the group with more (or fewer). | 3 ⭐ |

Left for later: What Comes Next (patterns), Trace It (finger tracing of letters and numbers), animal sounds (needs sound files), Sort and Match. Also print sheets ("count and colour") with the loopy logo top right, using `Loopy.worksheet`.

## Voice

- **Now:** the browser's own voice through `Loopy.speech`. It costs no bytes and works offline, but it varies. A phone may have no German voice, and a page can speak only after a tap. So each little game opens with a big pulsing speaker, and the first tap on it (or on any answer) turns the voice on for that page. The pictures and the star dots work without sound. If the device has no voice, ⚙ (behind the gate) says so in one line.
- **Later (add-on D):** recorded clips of about 100 words in English and German. About 1 MB for both. A person records it, or it is made with a free voice tool. It needs the owner's call on who speaks and a size check on the service worker cache. Only worth it if the owner finds the browser voice poor on their own devices (a phone check, not a guess).

## Saved data

- The age floor goes from 5 to 3. The age is stored as years from the default age, so every saved child keeps the same age. A stars code with age 3 opened by an old cached copy of loopy is clamped to 5: harmless, nothing lost.
- The level ladders and the grown-ups' progress page clamp an age below 5 to the first level, so they do not break.
- One new per-child setting, `loopy.little` ("on" or "off"). Not saved yet means "by age". It goes through `Loopy.store`, and into the stars code key list (`GKEY` in `src/loopy-backup.js`), so a code carries it. Old codes import unchanged. Same for each new game's saved level and best.
- Nothing is sent anywhere. No new account, no new tracking. The privacy page gets one line saying little games collect nothing too.

## Add-ons (say the letter)

- **A. Grown-up gate** (part of option 3; also useful for option 1 and 2 on their own). ⭐ **Hold:** press and hold a ring for 3 seconds. No reading needed and a 3 year old does not do it by chance. Or **Hold plus a sum in words** ("What is seven plus six?", `3p-grown-up-gate-sum-de.png`), harder for a 5 year old who reads and adds, a bit slower for a parent. Same gate would later guard #434's Settings lock.
- **B. ⭐ Break time.** A grown-up sets 10, 15 or 20 minutes (behind the gate), saved per child. At the end a calm "Time for a break!" with the stars earned, and the games stop until a grown-up taps the lock (`A-break-time.png`). Nothing is lost.
- **C. ⭐ Its own address and app icon.** `loopykids.de/little/` (with a German page next to it) opens straight into Little mode. A parent can add it to the home screen as "loopy little" with its own icon, and it is a page that search can find for "games for preschoolers". The guide gets a short page on handing a tablet to a little one (iOS Guided Access, Android screen pinning), since no website can lock the browser itself. Cost: small to medium.
- **D. Recorded voices.** See "Voice". Later, only if the browser voice is poor.
- **E. Sticker book.** Every 5 stars gives a sticker, shown in a book (`B-sticker-book.png`). Little ones like collecting. Stars stay as they are. Small to medium. Not recommended yet: it is a second reward system next to badges.

## How it would be built (option 3, ⭐)

| Round | Contents |
| --- | --- |
| 1 | Age floor 3, `loopy.little` setting, Little home, gate (A), shared voice and cheer in `loopy-little.js`, welcome sheet at age 3, Count Along, Colours. Docs: guide (EN + DE), FAQ, Help, READMEs, RELEASES, privacy line. |
| 2 | Shapes, Letters, with their levels, German text and docs. Break time (B) and own address (C) if picked. |
| 3 | Pairs, More or Fewer. |

Each round is one pull request, checked at the eight sizes in English and German, in WebKit too, and run through `improve-ui` on the changed pages. After you pick, each round and each game gets an issue on roadmap #21, ticked on merge. This plan folder goes into `docs/plans/preschool/` with the first pull request so the issues carry the pictures.

## Which one

- **Option 3 ⭐**, with add-on A (hold) as part of it, and B (break time) and C (own address) ⭐. It is the only one where a child who cannot read plays alone and a grown-up stays in charge. Options 1 and 2 are smaller, but the child still lands on a page made for readers.
- Option 1 can still follow later for free: the Little games and the stretched levels do not overlap.
- Phone checks for the owner after round 1 (also go to the "Phone checks" issue): does a 3 to 4 year old hit the tiles, is there a voice in German and English on your devices, does the gate stay shut for a child.
