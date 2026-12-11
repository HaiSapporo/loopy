---
version: 1
name: loopy
description: A bright, chunky, kid-first learning games site. Dark "Black" theme by default with five candy-bright accent colors. Big rounded cards, pill buttons and huge tap targets. Fredoka for playful headings, Lexend for easy reading. A bunny wordmark whose two o's are googly eyes. Every game fits one screen, in English and German.

colors:
  # Black theme (the default). Every theme defines the same names.
  bg: "#0a0a0c"
  card: "#16161b"
  ink: "#f5f5f7"
  muted: "#a1a1ab"
  line: "#2a2a33"
  chip: "#23232b"
  key: "#1c1c22"
  c1: "#5b9dff"   # blue: main accent, hour hand, primary buttons
  c2: "#ff8a4c"   # orange: minute hand, focus rings, the blinking cursor
  c3: "#3fd68a"   # green
  c4: "#e070ff"   # purple
  c5: "#ffd23f"   # yellow: stars, rewards, Today's 10
  good: "#3fd68a"
  good-bg: "#10291c"
  bad: "#ff6b6b"
  bad-bg: "#2e1414"
  on-accent: "#0a0a0c"
  logo-ear: "#3ddc84"
  logo-ink: "#1d2a3f"

themes:
  black:  { bg: "#0a0a0c", card: "#16161b", ink: "#f5f5f7", c1: "#5b9dff", scheme: dark }
  sunny:  { bg: "#fff8ec", card: "#ffffff", ink: "#1d2a3f", c1: "#2457c5", scheme: light }
  ocean:  { bg: "#06263a", card: "#0d3550", ink: "#eaf6ff", c1: "#4cc9f0", scheme: dark }
  candy:  { bg: "#fff0f6", card: "#ffffff", ink: "#3a1d3f", c1: "#c2257a", scheme: light }
  forest: { bg: "#0f1f17", card: "#183024", ink: "#effaf2", c1: "#8ce99a", scheme: dark }
  meadow: { bg: "#f6f9f7", card: "#ffffff", ink: "#12332b", c1: "#13744f", scheme: light }
  contrast: { bg: "#000000", card: "#000000", ink: "#ffffff", muted: "#e6e6e6", line: "#ffffff", c1: "#8cc8ff", hour: "#3d84ff", minute: "#e65c00", scheme: dark }

typography:
  display:
    fontFamily: "Fredoka, Lexend, sans-serif"
    fontWeight: 600-700
    use: home page headings, game card titles, cheer pop-ups, Help page, How it's going page, results screens
  body:
    fontFamily: "Lexend, Lexend Fallback (Arial stretched to Lexend's width while Lexend loads, so nothing moves), Segoe UI, Helvetica Neue, Arial, sans-serif"
    fontWeight: 400-700
    fontSize: 16px
    use: everything else, including game titles (Lexend 700)
  game-title:     { fontFamily: Lexend, fontSize: 1.6rem, fontWeight: 700 }
  subject-title:  { fontFamily: Fredoka, fontSize: 1.6rem, fontWeight: 700 }
  card-title:     { fontFamily: Fredoka, fontSize: 1.6rem, fontWeight: 700 }
  cheer-title:    { fontFamily: Fredoka, fontSize: 1.8rem }
  problem-number: { fontFamily: Lexend, fontSize: "var(--big): clamp(2.6rem, min(19vw, 11dvh), 5.5rem) on phones, up to 13rem on a monitor; the Plus and Minus sum is also capped by the card's height", fontWeight: 600, numbers: tabular }
  pad-key:        { fontFamily: Lexend, fontSize: "var(--key-font): 2rem on phones (1.8rem under 420px), 2.8rem on a tablet, 3rem on a monitor", fontWeight: 700, numbers: tabular }
  label-caps:     { fontFamily: Lexend, fontSize: 0.8rem, fontWeight: 600, letterSpacing: 0.06em, case: uppercase }
  wordmark:       { fontFamily: Nunito, note: "outlined into logo.svg, not loaded as a font" }

rounded:
  sm: 10px
  md: 12px
  lg: 14px
  key: 18px
  panel: 20px
  card: 24px
  cheer: 28px
  pill: 999px
  circle: 50%

spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  xxl: 28px
  gutter: 16px
  # Size classes (src/loopy.css :root variables; width picks the class, S is also short). Column width / row gap / card padding / big number max / pad key max.
  S:       { width: "to 379px",     col: 520px,  gap: 8px,  card: 10px, big: 11dvh,  key: 9.5dvh }
  M:       { width: "380 to 414px", col: 520px,  gap: 10px, card: 12px, big: 5.5rem, key: 100px }
  XL:      { width: "415 to 599px", col: 520px,  gap: 10px, card: 12px, big: 5.5rem, key: 100px }
  tab:     { width: "600 to 1199px", col: "760px portrait, 1160px landscape", gap: 14px, card: 14px, big: 9rem, key: "150px portrait, 170px landscape" }
  wide:    { width: "1200 to 1599px, landscape", col: 1400px, gap: 24px, card: 16px, big: 11rem, key: 190px }
  desktop: { width: "1600px and up, landscape",  col: 1600px, gap: 28px, card: 16px, big: 13rem, key: 210px }

components:
  game-card:      { background: "{colors.card}", border: "3px solid {tone}", shadow: "0 6px 0 {tone}", rounded: "{rounded.card}", padding: 20px }
  go-pill:        { background: "{tone}", text: "{colors.card}", font: Fredoka 700, rounded: "{rounded.pill}", padding: 6px 16px }
  pad-key:        { background: "{colors.key}", border: "2px solid {colors.line}", rounded: "{rounded.key}", minHeight: "var(--key-h): clamp(50px, 9.5dvh, 100px) on phones, up to 210px on a monitor" }
  pad-go:         { background: "{colors.c1}", text: "{colors.on-accent}", rounded: "{rounded.key}" }
  answer-button:  { background: "{colors.card}", border: "2px solid {colors.line}", rounded: "{rounded.key}", font: "Lexend 700, var(--ans-font): 1.15rem to 2rem on phones, 2.3rem on a monitor", minHeight: "var(--ans-h): clamp(52px, 10dvh, 110px) on phones, up to 210px on a monitor" }
  problem-card:   { background: "{colors.card}", border: "1px solid {colors.line}", rounded: "{rounded.card}" }
  chip-pill:      { background: "{colors.chip}", rounded: "{rounded.pill}", edge: "inset 2px {colors.line} on the pills that are buttons: Settings, the star counter, the child chip, Report a problem, the home footer pills" }
  dropdown:       { background: "{colors.bg}", text: "{colors.ink}", border: "2px solid {colors.line}", rounded: "{rounded.md}", minHeight: 44px, caret: "the browser draws it, following color-scheme", focus: "3px {colors.c2} ring" }
  settings-toggle: { background: "{colors.chip}", edge: "inset 2px {colors.line}", rounded: "{rounded.pill}", minHeight: 44px, open: "{colors.c1}, no edge" }
  settings-panel: { background: "{colors.card}", border: "2px solid {colors.line}", rounded: "{rounded.panel}", padding: 14px }
  cheer:          { background: "{colors.card}", border: "4px solid {colors.c5}", shadow: "0 8px 0 {colors.c5}", rounded: "{rounded.cheer}" }
  back-button:    { background: "{colors.chip}", border: "2px solid {colors.line}", rounded: "{rounded.pill}", minHeight: 48px, arrow: "36px circle in {colors.c1}", logo: 30px tall }
  last5-pill:     { dots: 5, dotSize: 22px, right: "{colors.good}", wrong: "{colors.bad}", empty: "2px dashed {colors.muted} at 45%", newest: "2px {colors.ink} ring" }
  skip-button:    { background: transparent, text: "{colors.muted}", border: "2px solid {colors.line}", rounded: "{rounded.pill}", minWidth: 9rem }
  hint-bubble:    { background: "{colors.c1}", text: "{colors.on-accent}", font: Fredoka 700 1.25rem, rounded: 20px }
  plus-one:       { background: "{colors.card}", border: "3px solid {colors.c5}", rounded: "{rounded.pill}" }
  focus-ring:     { outline: "3px solid {colors.c2}", offset: 2-3px, everywhere: ":focus-visible in loopy.css", map: "3px c2 stroke" }
---

# loopy design

This file says how loopy looks and feels.
Read it before you change a page or add a game.
It follows the [DESIGN.md format](https://github.com/voltagent/awesome-design-md).
The tokens at the top are for tools and AI agents. The text below is for people.

The real values live in `src/loopy.css` (shared) and in each page's own `<style>`.
If this file and the code disagree, the code wins. Then fix this file.

## 1. Look and feel

loopy is for kids in grades 1 to 10. It should feel like a toy, not a school form.

- **Bright on dark.** The default theme is Black. Five bright accent colors sit on a near-black page.
- **Chunky.** Big rounded cards, pill buttons, thick borders and fat tap targets.
- **Calm.** One task on screen at a time. No ads, no pop-ups except rewards, no clutter.
- **Friendly.** Fredoka headings feel round and playful. Lexend body text is easy for young readers.
- **Fast.** No outside requests. Fonts are on the site. Pages stay small.
- **One screen.** Each game fits a phone or tablet screen. No scrolling.

Key traits:

- The bunny wordmark: "loopy" in Nunito, with googly eyes for the two o's, green ears and buck teeth.
- Cards with a solid colored "drop" shadow (`0 6px 0`), so they look like buttons you can press.
- Yellow (`c5`) is the reward color: stars, badges, confetti, cheers.
- Green means right. Red means try again. Nothing else uses them.

## 2. Colors

Every page uses theme variables. Never hard-code a color in a game. Use a variable.

### Themes

There are six color themes and one high contrast theme. Black is the default. The child picks one in Settings. It is saved in the browser.

| Theme | Page (`--bg`) | Card (`--card`) | Text (`--ink`) | Main accent (`--c1`) | Mode |
| --- | --- | --- | --- | --- | --- |
| Black (default) | #0a0a0c | #16161b | #f5f5f7 | #5b9dff | dark |
| Sunny | #fff8ec | #ffffff | #1d2a3f | #2457c5 | light |
| Ocean | #06263a | #0d3550 | #eaf6ff | #4cc9f0 | dark |
| Candy | #fff0f6 | #ffffff | #3a1d3f | #c2257a | light |
| Forest | #0f1f17 | #183024 | #effaf2 | #8ce99a | dark |
| Meadow | #f6f9f7 | #ffffff | #12332b | #13744f | light |
| High contrast | #000000 | #000000 | #ffffff | #8cc8ff | dark |

**Meadow** is a fresh, light look taken from a set of values cards: a pale mint page, white cards and deep green-black text (#12332b). It replaced Clean (a saved "clean" opens as Meadow; an old backup with "clean" sets Meadow on a device with no colour picked yet). Its accents are the cards' colours, each a step darker so every text pair passes WCAG AA, also on `chip`: green `c1` #13744f, blue `c2` #17679f, teal `c3` and `good` #1f6b5a, dark green `c4` #12332b and gold `c5` #82600f. Text on an accent is white. The Soft tile style, with its tinted picture discs, looks most like the cards.

**High contrast** is for kids with low vision. Every text and button passes WCAG AA (checked with axe on every page). On top of its colors:

- `--line` is white, `--muted` is #e6e6e6, and the other accents are bright: `c2` #ffb066, `c3` and `good` #5cf2a0, `c4` #ffa6f0, `c5` #ffe500, `bad` #ff9b9b. Text on an accent is black.
- Buttons, pills, the level picker, the language and age pickers and the star counter get a 2px white edge (an inside outline, so nothing moves).
- The clock face stays white, so the hands use mid colors that stand out on white and black: `--hour` #3d84ff and `--minute` #e65c00.
- In What Time Is It? the 24-hour level shows a day badge between the prompt and the clock: a `chip` pill with a 2px `line` border, bold `ink` text (1.15rem; 1rem on short phones), a 🌅 for "Morning" or a 🌇 for "Afternoon". It says the half of the day belongs to the question ("Pretend it is afternoon"), not to the real time. On a phone on its side it takes the hand legend's row.
- Theme swatches have a grey edge; the chosen one gets a white edge and a white ring.

### Roles

Each theme sets the same names. Use the name, not the hex.

- `--bg`: the page.
- `--card`: cards, panels and the cheer pop-up.
- `--ink`: main text.
- `--muted`: hints, labels, small print.
- `--line`: borders and dividers.
- `--chip`: pills, the age picker, the star counter, tags.
- `--key`: number pad keys.
- `--c1` to `--c5`: five accents. `c1` blue is the main accent. `c2` orange marks focus and the cursor. `c5` yellow is rewards. Game cards take turns through `c1` to `c5`.
- `--good` and `--good-bg`: right answers.
- `--bad` and `--bad-bg`: wrong answers.
- `--on-accent`: text on a `c1` or `c5` button.
- Older names still work: `--accent` (= `c1`), `--mark` (= `c2`), `--hour` (= `c1`), `--minute` (= `c2`), `--accent-ink` (= `on-accent`).

### Icons

Every line icon is a [Lucide](https://lucide.dev) icon (ISC licence, `icons/LICENSE.txt`), copied into the page as inline SVG: 24 × 24, stroke 2, round ends, `currentColor`. So an icon takes the colour of its button or text and changes with every theme. Copy only the icons a page uses, never the whole set. Filled shapes (stars, medals, the flame badge) use the same Lucide outline as a fill.

The game tiles, Carry on, Try again, the day streak, the progress chips, the first-time hint's hand and the labels in games (Clue buttons, kind tags, ways, the erase key) are Lucide icons too, in the colour of their tile or label. A tile icon is 1.15em, so each tile style sizes it with its own font size; on a Sticker tile and in the Icons style it is `on-accent` on the tone. In a game, `luText()` swaps a leading or trailing emoji in a label for its icon, so the words in the strings stay the same. In running text the class `lu` makes an icon text-sized.

Learning content keeps its emoji: the pictures for words, facts, shop items and graphs, the children's own pictures, the emoji inside a sentence or on a worksheet, and the saved answer log. Lucide has no picture for most of them, and a word game needs the picture that fits the word. The logo, coins, flags and the chess board keep their own look.

### Logo colors

The logo files (`logo.svg`, `logo-white.svg`, the app icon) have fixed colors and do not follow the theme. Ink #1d2a3f (white in `logo-white.svg`), ears #3ddc84, eyes white. The app icon is the bunny face on a #0a0a0c tile.
The wordmark drawn on the home page and the small logo in the game back button are different. Their letters and outlines use the theme's text color (`currentColor`), so they show on every theme. Their ears stay green and the googly eyes stay white.

## 3. Typography

All fonts are stored on the site and cut down to English and German letters (`python3 tools/build.py --fonts`). Never load a font from Google or anywhere else.

- **Fredoka** (600 and 700): playful headings. Home page subject headings, game card titles, the "go" pills, cheer pop-ups, the star shelf, the Help page, the grown-ups' "How it's going" page and results screens.
- **Lexend** (400 to 700): everything else. Body text, game titles, numbers, buttons. Pages preload `fonts/lexend-latin.woff2`.
- **Atkinson Hyperlegible Next** (400 to 700): the "Easier to read" font. When it is on, it replaces Fredoka and Lexend for every text on the page, with 0.02em extra letter spacing. Letters that look alike (b d p q, I l 1, O 0) have different shapes. A page only loads it when the setting is on; the offline helper saves it with the other fonts. It is a little narrower than Lexend, so nothing grows.
- **Nunito**: only in the wordmark, and only as shapes inside `logo.svg`. It is not loaded as a font.

| Use | Font | Size | Weight |
| --- | --- | --- | --- |
| Home tagline | Fredoka | 1.35rem | 600 |
| Subject heading, game card title | Fredoka | 1.6rem | 700 |
| Cheer pop-up title | Fredoka | 1.8rem | 700 |
| Game title (h1) | Lexend | 1.6rem (1.35rem on small phones) | 700 |
| Problem numbers | Lexend | clamp, up to about 5rem | 600 |
| Number pad keys | Lexend | 2rem | 700 |
| Answer buttons | Lexend | 2.1rem | 700 |
| Feedback ("Correct!") | Lexend | 1.3rem bold, then 1.05rem | 700 / 400 |
| Body | Lexend | 16px | 400 |
| Small labels | Lexend | 0.8rem, uppercase, 0.06em spacing | 600 |

No text on screen is smaller than 0.72rem (11.5px). The age tags on the home tiles, the "What it means" label in Word Detective and the "10 stars" lines under the badges sit at that floor. The kind label in Today's 10 uses the small label size.

Rules:

- Numbers use `font-variant-numeric: tabular-nums`, so they line up and do not jump.
- Numbers follow the language: 1,000 in English and 1.000 in German. Use `Loopy.num()`.
- The signs of a sum follow the language too, the way the child's school writes them: + − × ÷ in English, + − · : in German (3 · 4, 12 : 3). Use `Loopy.sign("mul")`, never a sign typed into a page, and `Loopy.sum()` to write a sum onto the card ("4. Components", Problem card); a saved sum (a mistake on the Try again card) goes through `Loopy.signs()`. A saved sum (a mistake in the log) keeps × and ÷ whatever the language, and `Loopy.signs()` shows it right. The minus is always the real minus sign −, not a hyphen. A grid size such as "4 × 4" is not a sum and keeps ×.
- Use `text-wrap: balance` on headings.
- The name is always lowercase "loopy" on screen.

## 4. Components

### Wordmark

The "loopy" bunny logo sits at the top of the home page. Its letters hop one after the other (`hop`, 2.4s). Use `logo.svg` on light backgrounds and `logo-white.svg` on dark ones. Do not redraw it or change its colors.

### Game cards (home page)

- Each game is a tile: card background, 3px border and a solid `0 6px 0` shadow in the tile's tone color, radius 24px.
- On the tile, centered: a big picture (one emoji), the Fredoka title in the tone color, and a small uppercase tag with the ages. The picture lets a child who cannot read yet find the game.
- The tiles sit under subject headings, games that fit the child's age first. The others follow under **For older kids** (with a muted line "Games for ages 10 and up. Try them any time.") and, for a teenager, **For younger kids**. The heading says what the group is, so nobody reads it as a fifth subject.
- Three tiles per row at every size in Chunky, Sticker, Soft and Icons; List shows one per row, two from 600px. On phones (under 600px) the tile is compact: picture 2rem, title `clamp(0.85rem, 3.7vw, 1.45rem)` in ink (the tone color is not readable enough at that size; the border and shadow keep the tone), tag 0.62rem, padding 10px 6px 8px, so 16 games fit in about 2.4 phone screens. From 600px wide it is roomier: picture 2.8rem, tag 0.78rem, padding 14px 10px 12px. From 700px wide the tile also shows a short muted line about the game, cut after two lines, so the tiles in a row stay the same height. On a monitor (1600px and wider) the home column is 1100px, so the tile gets a 3.4rem picture, a 1.7rem title and a 1rem line.
- Pressed: the tile moves down 4px and the shadow shrinks to 2px. It looks like a button being pushed.
- Tones cycle `c1`, `c2`, `c3`, `c4`, `c5`.
- **Tile styles** (the **Game tiles** row in Settings, `data-tiles` on `<html>`, saved per child as `loopy.tiles`, carried in the stars code). Chunky is the tile above and the default. Sticker fills the tile with its tone and puts the name and ages on a card-coloured band at the bottom; its solid shadow is the tone under a 35% black layer. Soft is a card with a 1px `line` border, a soft shadow and the picture on a round disc tinted with the tone; the name is ink at every size. List is one row per game, two columns from 600px: a 44px tinted square with the picture and the name at 1.05rem in ink (52px and 1.2rem from 600px), and the ages tag on the right. The rows and the Icons grid are `--row-gap` apart. Icons has no card: a 64px tone disc with the picture (84px from 600px) and the name under it; the ages show from 600px. Every style takes its colours from the theme and works in all seven. Today's 10, Carry on and Try again are not game tiles and keep their look.
- On a phone on its side (landscape under 500px tall, such as 844 × 390) the home page uses the phone's one-row top and a 14px column gap. Carry on and Try again sit side by side in one short row, and Today's 10 is one row (tag, title and Start on one line, the sentence under it), so Math and its first tiles are on the first screen.
- The first Tab stop on the home page is a "Skip to games" link that shows only while it has focus (a `c1` pill at the top left) and jumps to the games.
- Order on the home page: the logo, then "Who is playing?" (or, with one child, the child chip next to Settings). Then the star counter of the child playing and the ⚙ Settings button (age, colors, sound, language). Then **Today's 10**, the games by subject, then **My stars**, then "More games are on the way!" and three footer buttons: Grown-ups, Help and Guide.
- **Today's 10** is one wide card in yellow (`c5`) with a "go" pill, and its title is an `h2` like the subject headings. It is not in the GAMES list.

### Buttons

- **Pill buttons** (radius 999px): the "go" pill, the settings toggle, the language picker, the cheer buttons. At least 44px tall, and at least 44px wide when only an icon shows (the gear-only settings toggle).
- **Chip pills that are buttons** (the settings toggle, the star counter, the child chip, Report a problem, the home footer pills) carry a 2px `line` edge drawn inside (`box-shadow: inset`, so nothing moves). Chip on the page is only 1.27:1; the edge makes them read as buttons. The open settings toggle is filled `c1` and has no edge.
- **Every control a thumb taps is 44 × 44 or more.** The theme swatches (36px), the age − and + (38px), the sound button (40px) and the EN/DE pills (36px tall) keep their drawn size and reach 44px through an invisible `::after`. A link in the footer small print is a 44px row. Only a link inside running text may be smaller. Round buttons that sit next to each other and look alike (the child chip, the flag and ⚙ in a game's top row) are 8px apart.
- **Footer buttons** (home page): chip pills like the settings toggle, each with a 20px line icon and one word (Grown-ups, Help, Guide; German Erwachsene, Hilfe, Anleitung), centered in one row that wraps on small phones. Their names for screen readers are the full ones, like "For grown-ups: how it's going". In High contrast they get the white edge.
- **Number pad keys:** key color, 2px line border, radius 18px. They shrink a little (`scale(0.96)`) when pressed. The "check" key is filled with `c1`. The erase key is muted.
- **Answer buttons** (the clock and multiple-choice games): card color, 2px line border like the pad keys, radius 18px, big bold text. Word answers are at least 1.1rem and grow to about 2rem; letters, times and fractions are bigger. Four answers sit in a 2 × 2 grid; three answers sit in one column, so none looks bigger than the others. The one exception is the three signs in Bigger or Smaller and Pizza Fractions (compare). `<`, `=` and `>` sit in one row of equal widths, read left to right, the way the signs are used. Right turns green, wrong turns red, the rest fade to 45%.
- **Skip and Next** (the button under the answers, `Loopy.nextButton()`): before an answer it is a small quiet pill, "Skip", in the middle (muted text, 2px line border, no fill). After an answer it is the full-width `c1` button "Next". Every game uses these two words. Two exceptions: in the pad games (number pad or letter keyboard) the Check key itself turns into a key-sized Next, bottom right, where the thumb already is. Today's 10, Is It Enough?, Which Way? and Class Test have no Skip. Their Next shows only after an answer, never greyed out before one. In the last three its place stays empty until then, so the answers do not jump (`#next:disabled` in `src/loopy.css`).
- **Round icon buttons:** the sound toggle (40px), the age picker plus and minus (38px), and the Read aloud speaker (44px).
- **Fold lines** (`summary` rows like "See all badges and day streak", "Move my stars to another device", the grown-ups page's "Not played" fold and its topics): at least 44px tall. Word Trail's Clear and Clue row is 44px in landscape too, 40px only on short phones.
- **Quiet buttons:** transparent with a 2px line border. Used for Reset and "Not now".
- **Disabled:** 35% to 40% opacity.

### Problem card

The question sits on a card with a 1px line border and radius 24px. After an answer the border turns green or red.

**The sign of the sum a question asks** (+, −, × or ·, ÷ or :) is `accent` on every card, the colour of the Check button, so a child reads the operation first; the digits stay `ink` and the equals sign `muted`. Worked steps under the sum in Step by Step keep their own `muted` or `ink` text; the step list of Class Test, where a step can be the question itself, colours its signs too. The corner sign of a times grid (Times Table Grid, Class Test, Box Multiplication) is `accent` too. `Loopy.sum(el, "7 · 8 =")` writes a sum with each sign in a `span.op`, which `loopy.css` colours; a page never colours a sign itself. The German times dot is small in Lexend, so `loopy.css` draws it a step bigger (scale 1.45, no extra room taken). A sign inside a number, like −3, is not a sign and stays `ink`.

**The card fits its content.** Some questions have a size of their own. A quiz question, a flag, a word picture, a short sum with a number pad. Their card is only as tall as what it holds. The page marks the play area `<main class="play fit">`, and `src/loopy.css` does the rest. In portrait the card sits under the title. The answers, keys or letter tiles stay at the bottom and take the spare room, up to `--ans-max` and `--key-max`. Those are `--ans-grow` and `--key-grow` times `--ans-h` and `--key-h`: 1.5 and 1.3, and 1.4 and 1.2 on a laptop and a monitor. Three one-column answers grow to 0.8 of that, like their size. What is left after the cap is page, between the card and the answers. When the feedback line appears, the card grows down into that gap and the buttons give back height. So the answers never move. In landscape the card sits in the middle of its column, and the answers in the middle of theirs. A card that sizes its content to itself does not use `.fit`. That is the Plus and Minus sum, the Make 10 frames, the Word Detective grid, the Measure It drawing and the calendar. They use container units. A size container needs a height of its own, so that card keeps the full height of its column. 21 games fit their content, 15 fill the card. **On a tablet the card fills the question side.** Width and height both 600px or more (an iPad, an Android tablet, a laptop). There the card takes all the room the answers leave (held upright) or the whole left column (on its side). What is inside grows with it. `loopy.js` tries `--card-zoom` from 0.7 to 2.6 in steps of 0.1, on the card's children except the Read aloud button. It keeps the biggest step where the card and its explanation line do not overflow. A picture on the card must not shrink to make room. Give it `flex: none` on a tablet, as the flag does. Else the text takes all the growth. After an answer the step only goes down. The first-time hint keeps a band of its own at the card's bottom (`--hint-room`). The answers keep their own size. A phone keeps the card that fits its content. This is issue #370.

In Plus and Minus the sum is written like a worksheet: the sign on the left, the digits on the right, a line, then the answer with a blinking orange cursor. The sum is as big as the card allows: on one screen (portrait, or landscape from 640px) its size follows the card's height (container units, three rows and the line are 3.65em), up to `--big`. So on a tablet held upright, where the number pad takes almost half the screen, both numbers and the answer line always show. With Settings open the page scrolls and the sum is `--big`.

Counting pictures sit under the problem on the card. Times and Share shows rows of dots in the five accents. Make 10 shows ten-frames: boxes of 2 rows of 5 on a chip background, radius about 30% of a box. Filled boxes are `c1`, empty boxes are the card color with a line border, and after an answer the missing part fills in `c4`. Make 20 shows two frames side by side; Make 100 shows ten frames, two across. The boxes size themselves to the room left on the card.

Equation Balance shows a see-saw above the equation: a `muted` stand and an `ink` beam. On the beam, x is a `c1` block, a number is a `c2` weight, a minus number is a `c4` balloon on a string, and the missing number is a dashed `c1` box. Before an answer the beam rocks gently (off with reduced motion); after it, the beam goes level or tips to the heavier side.

Percent and Ratio shows a bar above the sum: the whole on a `chip` background with a `line` border, the part asked about filled in `c1` from the left, a second share in `c2` (the bigger part of a ratio, a price increase) or `c4` (a discount), and thin `card`-colored ticks for the steps (every 25% for 75%, one per part for 2 : 3, one per cm for a scale). Labels in `ink` name the parts on top and the numbers underneath, with "?" where the answer goes until it is given. Word problems (discounts, ratios, scales) have their one-line question above the bar; "25% of 80 = ?" needs none.

Graphs and Data draws its chart on the card as SVG, 300 × 150 units wide and short: bars in `c1` (a second chart beside it in `c2`) with the number above each bar, a line with dots in `c1` over faint grid lines, or pictogram rows of an emoji with a key like "🍎 = 2". Labels use the text color. A table is plain rows with a `line` border under each. The chart shrinks before the question does, and hides after the answer on short phones.

Box Multiplication shows the sum on top and a grid under it: the parts of the first number across the top and of the second down the side, in `chip` header boxes with `muted` numbers. Each box to fill has a dashed `line` border and "?"; the one being filled has a 3px `accent` border and shows the typed digits. A right box turns `good` on `good-bg`. A first wrong try turns it `bad` on `bad-bg`, crossed out, with a hint on the feedback line. After a second wrong try the right number goes in with a `bad` border. In Quick mode the given boxes have a solid `line` border and `ink` numbers. The total sits on its own line under the grid, in the same kind of box. On the decimals level a comma (German) or point (English) key joins the pad's bottom row, which then holds four keys.

Step by Step writes the sum in bold Fredoka-weight numbers on top of the card, and one line per step under it: the step in `muted` text (the step being worked on in `ink`), right-aligned, then a box for the number. A box still to come is dashed `line` with a muted "?"; the box being typed has an `accent` border and the blinking `mark` cursor; a right box is `good` on `good-bg`, a wrong one `bad` on `bad-bg` with the typed number struck through and the right one in `good` beside it. A number that comes from a box not filled yet shows as "__". With Split first on, three small pills (Split, Steps, Answer; the current one solid `accent`) sit above the sum and three chip buttons with the splits sit under it. On short phones the step boxes shrink to 36px and the empty step lines wait while the split is picked.

**Read aloud speaker:** when Read aloud is on, a round 44px chip button with a speaker icon sits 8px from the card's top right corner. While it speaks the icon turns `accent`. In What Time Is It? it sits after the one-line prompt instead, so it never covers the words. `Loopy.speech.question()` adds it. It is hidden when the device has no voice.

### Feedback line

Inside the problem card, under the problem: a short bold word: "Correct!" in green or "Not quite." in red, then one plain sentence that explains why. Every game puts it in the card (What Time Is It? too), and the card's border turns green or red with it. In What Time Is It? the hand legend ("Short hand = hour") hides while the reason shows, so the reason has room at 360 × 640 in German. After an answer the problem and its picture shrink (`zoom`) so the whole sentence fits without scrolling. Plus and Minus explains the first carry or trade in full and later ones in a short form, and if the reason is still too long it steps the text down (`fit1` to `fit3` on the card) until it fits, even at 360 × 640 in German.

### Number line

Bigger or Smaller explains each answer with a number line drawn in SVG. It stays hidden (but keeps its room) until the answer is in, so it never gives the answer away. The line and ticks are `muted`. Each number is a dot in `c1`, `c2` or `c4` with its value above it in the same color. For rounding, a dashed `ink` tick marks halfway, the number is a `c2` dot, and a `c1` arrow runs along the line to where it rounds. Labels near an end lean inwards so they are never cut off.

Step by Step draws a number line under the steps for sums up to 100: a `line` rail, a dot for the start in `ink`, and one arc per step with its jump ("+20", "−1") above it. The arc for a filled step and its dot are `good`, the step being worked on is a dashed `accent` arc, steps still to come are dotted `muted`. A dot whose box is not filled yet is labelled "?". Labels of two dots close together push apart. It is left out on short phones (under 700px tall in portrait, 420px in landscape) and for sums above 100.

### Picture games

Quick Facts, Sort It, Spelling Quiz, Sentence Builder, Spell It, Sound Spell and Word Match show one big emoji on the card. On a phone it grows with the screen height up to 6.5rem (Spell It and Sound Spell 8rem, Word Match 10rem). On a tablet it follows the room, up to 11rem, so the card is not left mostly empty. After an answer it shrinks or hides, so the explanation has room.

### Fraction pictures

Pizza Fractions draws pizzas and bars in SVG. A pizza is a `c2` crust ring with equal slices from the top, going round clockwise. Slices with toppings are `c1` with small `c2` pepperoni dots; the others are `chip`. Cut lines are `muted`. A bar is equal pieces side by side, colored in from the left, with a `muted` outline (radius 6) and cut lines. When comparing, the second fraction is `c4`; when adding, the second part is `c4`, cut into the same size pieces as the first. Fractions are written stacked (top number, a line in the text color, bottom number) in the problem and on the answer buttons, and as "3/4" in sentences. Like the number line, a picture that is not shown first keeps its room until the answer is in. On the printed sheet the pictures are black lines with grey parts.
### Coins and notes

Coins and Change draws money in SVG. Coins and notes keep fixed metal and paper colors in every theme, so they look like real money: copper, gold and silver coins, with two metals for the €1, €2, £1 and £2. Euro and pound notes have their own soft colors; dollar bills are a pale grey-green (never the `good` green). The coins keep their real sizes compared to each other, within limits, so the small ones stay readable. The value sits in the middle in dark ink, with the unit (c, ct, p, ¢) under it. A price tag is a `c2` tag with `on-accent` text. All pictures size themselves to the room left on the card. The answer is written in boxes, "€_.__" or "_,__ €", which fill from left to right.

### Letter boxes and letter pad

Spell It shows one box per letter under the picture: a bold letter on a `line` underline, with the next box to fill underlined in `accent`. After a check, right letters turn green and wrong ones red and crossed out. When the answer is wrong, a second row of green boxes spells the word under the child's try, one letter at a time (all at once with reduced motion). German words show a capital first letter. The letter pad uses the number pad keys: 8 keys in 4 columns for short words, 10 in 5 columns for longer ones, then an erase key and a wide "check" key that turns into "Next".

Word Detective and Word Trail have a full letter keyboard. In Word Detective every key is the same size. The keyboard measures itself in container units and splits its width by the longest row: 10 keys in English, 11 in German (QWERTZ with ä, ö, ü and ß), with 4px gaps. Shorter rows are centred. The letter grows with the key: 0.72 of the key width, 1.1rem to 1.6rem. The ß keeps its small shape on its key and in the grid, because it has no everyday capital. It is drawn a step bigger (0.82 of the key width on the key, 0.64 of the tile in the grid), so it reads as tall as the capitals. The bottom row starts with a ⌫ erase key. It takes whatever the row has left (two keys wide in German, three in English), so the row ends flush with the rows above. Keys are 44px to 56px tall (6dvh), 40px on phones under 700px tall. Under the keyboard sit **Clue** and **Check** in one row, half the width each, 8px apart. Clue is an outline pill with a 2px `accent` line and no fill. Check is the same pill filled `accent`, with `accent-ink` text one step bigger. Both are at least 44px tall (40px on short phones, 54px on tablets). Next appears in the same place later. Word Trail keeps its full-width Clue pill. The Clue button says "🔎 Clue · 2 left" and greys out when no clue is left. In Word Detective the case counter and the "Guess the 5-letter word" line sit in one row above the card, 4px above it. The counter is "Case 1 of 5" with five dots, and both are `muted`. The line is short so that both fit one row on a phone (the six rows show the six tries). The keyboard keeps an 8px gap (6px on short phones) from the Clue and Check row. The counter is at the left and the line at the right, and they wrap on a phone. On a phone on its side the row sits above the keyboard. The card holds only the clues and the letter grid. The grid fills the card. The tile is the biggest square that fits the card's width for the word's letters and its height for six tries. It is measured in container units, up to 140px. The gap is 4px on phones, 8px on tablets and 10px on a monitor. "Fill every box first" floats as a `chip` pill over the card's bottom edge, so the grid does not jump. After the answer only the last try stays, at a steady size. The result (stamp, word, meaning, sentence) grows a little with the screen.

My Words uses Spell It's boxes and reveal row, without a picture. On the card: the small `muted` source line ("Your list · 12 words" or "loopy's words for age 8"), a big **Hear the word** pill (`key` background, 2px `line` border, speaker icon, `accent` while it speaks), the word's sentence in `ink` with the word replaced by a 3px `accent` gap (after the answer the word shows in it in bold `accent`), the word's meaning from the list under it in `muted` text one step smaller (only when the list has one and **Meaning under the word** in Settings is on), then the boxes. The boxes size themselves to the card's width for the word's letters (container units), up to a cap by height, so a short word is big and a long one still fits on one line. At level 1 the first letter sits faintly (`muted`, 55%) in its box until it is typed. At level 4 there are no boxes: each typed letter gets one, plus one `accent` box for the next. Levels 1 and 2 use the letter pad (8 or 10 keys, radius 18px); levels 3 and 4 use the full keyboard of Word Detective (QWERTY or QWERTZ with ä ö ü ß, every key the same width, radius 9px, 44px tall, 40px on short phones). Any letter the word needs that is not on it, or a three-key-wide "Space" key, joins the end of the last row. A row that gets too long wraps. Under both sits the pad's own row: a muted ⌫ key and a wide `accent` Check that turns into Next. In Settings the word list is Spelling Quiz's text box, with an outline **Import a CSV file** button between **Save list** and **Clear list**, then a two-way segment **Meaning under the word** (On / Off) like **Words in**, with one muted line under it.

Sentence Builder uses the same boxes for whole words: one underlined box per word, as wide as the word, wrapping to more lines for long sentences. The words sit below as tiles in a wrapping row (the same key style, each as wide as its word, the end mark as a small tile), and a tapped tile greys out until Erase takes it back. After a wrong answer the right sentence appears under the child's row in muted text, word by word, with the first wrong spot in `accent`.

Spelling Quiz uses the Sort It card: a small `muted` line that says where the words come from ("Your list · 10 words" or "Grade 3 words"), a bee, and the question in bold `ink`. The bee only comes with loopy's own words. With a grown-up's list the card has no picture, because none fits those words; the word's meaning from the list shows under the question instead, in `muted` text, when the list has one and **Meaning under the question** in Settings is on. The spellings sit below as choice buttons in a slightly wider letter spacing with no ligatures, so every letter stands on its own. A wrong pick is `bad` and struck through. After a wrong pick the feedback line shows the right word in bold `ink` with the part that differs underlined in `accent`. In Settings, the grown-ups' word list is a text box in the `key` style with a 2px `line` border and a 14px radius, then **Save list** in `accent` and **Clear list** as an outline button, then one `muted` line that says what was saved and what was left out, then the two-way segment **Meaning under the question** (On / Off) with one muted line under it.

### Maps

Where Is It? draws its maps in SVG, from simple Natural Earth outlines stored in the page (Mercator projection). The map sits on a card with radius 24px and fills the room left on screen; it grows to the screen's shape instead of cutting the view. Colors are solid mixes of the theme, made in the script so shapes never show through each other: the sea is 16% `c1` on the card color, land is 20% `ink` on the sea, and countries that can be asked are 40% `ink`. Country borders are 1px `card` lines at every zoom. For continents there are no country borders and each continent takes an accent at 60%: Europe and South America `c1`, Asia `c4`, Africa, North America and Oceania `c2`, Antarctica `muted`. After an answer the right place is `good` and a wrong tap is `bad` (oceans at 35%), with the names in bold Lexend 15px, `ink` with a `card` outline, kept inside the map. A capital is a small `ink` dot with its name above. Tab moves between the places that can be asked, with a 3px `c2` outline.

### Detective tiles

Word Detective marks a letter in the right place in `good`. A letter that is not in the word is `chip`. A letter that is in the word but somewhere else gets the detective yellow: `#e0ad00` with dark text. It is the same in every theme, like coins and flags, because the guide and the kids' box call it yellow. In High contrast it is the theme's `c5` with `on-accent` text. The page keeps it in its own `--wd-y` and `--wd-y-ink` variables.

### Sentence with a blank

Word Forms shows the sentence in the heading size with the blank as an `accent` underline. After the answer the right form fills the blank in `good`, right or wrong, so the card shows the full right sentence. The kind chip ("Past tense") is `chip` with `muted` text, top left of the card. No other colour.

### Story bubble

Read and Answer shows the text in a `chip` bubble with the picture at the left and `ink` text in the body size. The question sits under it in the heading size. The three answers are full-width `key` buttons with a 2px `line` border, each with a small numbered `chip` circle. Right and wrong turn the button and its circle `good` or `bad`. The text and the question grow to fill the card. The page sets `--fit` (0.85 to 2) to the biggest step that fits without scrolling. So the text is big on a tablet or a monitor. After the answer it may step down for the feedback, never up. On the smallest phones a long text gets a little smaller first. If it still does not fit it scrolls inside the bubble. An `accent` shadow at the bottom edge says there is more. On phones under 700px tall the text folds to three lines after the answer, so the right answer always shows. On a tablet or laptop on its side the answers grow with the screen too, up to 140px tall. The bubble is a keyboard stop (a `mark` focus ring like the buttons), so a long text can be scrolled with the arrow keys. No other colour.

### Pattern boxes

Number Patterns shows the row as square `chip` boxes with `ink` numbers and the 2px `line` border. The empty box has a 2px `accent` line on `card` and shows the typed digits in `accent`. After the answer it turns `good` or `bad` (the wrong number crossed out), and the jumps appear under the row in `muted` text, each one centred between two boxes. No other colour.

### Times table grid

Times Table Grid is a table. The factor cells on the edges are `chip` boxes with `muted` numbers. The product cells inside are `chip` with `ink`. All have the 2px `line` border and 14px corners. A box still to fill is dashed on `card`. The box being asked has the `accent` line and shows the typed digits in `accent`. A done box is `good` on `good-bg`. A box the child got wrong keeps the right number with a `bad` border. Split it uses the same boxes in a column of equations. No other colour.

### Tens and ones picture

Tens and Ones draws the school picture in `ink`: squares for hundreds, lines for tens (4px bars in a column), dots for ones (in rows of 5). The place value table under it uses the same boxes as Times Table Grid: `chip` with a `muted` heading (H, T, O and the number), dashed on `card` while empty, the `accent` line on the box being asked, `good` on `good-bg` when right, a `bad` border when wrong. On Draw it the number pad becomes two wide keys, a line and a dot, in the same `key` style; the picture grows in a `line` frame as the child taps, and the T and O boxes count along in `accent`. In Giants and dwarfs, what the dwarf or giant took away is drawn as an empty `bad` outline, what one brought is `accent`. No other colour.

### Shop and purse

Is It Enough? shows three things as `chip` cards (emoji, price, name) with the 2px `line` border; the wanted ones get the `accent` line on `card`. The purse under them keeps fixed paper and metal colours in every theme, like Coins and Change: the 5, 10, 20 and 50 notes in grey, red, blue and orange paper with dark ink, the 2 and 1 coins in gold and silver. The typed amount sits in an `accent` box like the other number games; Yes and No are two `key` buttons with the 2px `line` border, `good` and `bad` after the answer. No other colour. In portrait, and on a phone on its side, the card takes the room the keys leave and is a size container: the shop, the purse and the text size themselves to the card's height in container units, so nothing is cut off on a phone whose keys leave a short card (issue #310). On a card under 420px the kind tag goes and, after the answer, the tip under the question; under 300px the item names; under 265px the shop after the answer; under 200px the "has" line and, after the answer, the purse. Yes and No take the same room as the number pad, so the card keeps its height from one question of a problem to the next.

### Ways and steps

Which Way? shows the way on show in a `card` box with the 2px `accent` line (the name in bold, the steps in `muted` under it); on the Name level the same box is quiet, `chip` with the `line` border, so the name is not given away. The Fill level lists the steps like Tens and Ones: each result a `chip` box with the 2px `line` border, the box being filled on `card` with the `accent` line, `good` or `bad` after the answer. The three answers are one column of `key` buttons in place of the number pad; names are big and centred, sentences wrap left aligned. The right one turns `good`, the one tapped `bad`, the rest fade.

### The test strip

Class Test keeps the look of Today's 10: the kind pill, one card, the answers under it. Instead of ten dots it has a strip of twelve bars in the card, one per task. A bar is `chip` for a task to come and the 2px `accent` line for the one on show. Once answered it is `good` or `bad`, or half and half when one part of a task was right and one wrong. The pictures inside the card come from the games the tasks belong to: the clock, lines and dots, step boxes, the way card, notes and coins, the grid. They keep the same colours and lines. Every note and coin shows its € sign, as in Is It Enough?, so a note does not look like a plain number card. The small line under "How much money is it?" fits the pieces. "Notes first, then the coins" shows only when both are on the card. Else it says "Only notes, no coins" or "Only coins". On short phones (under 660px tall) the money shrinks so it stays on one row and never runs into the question.

### Calendar pictures

Calendar and Dates draws the week, a month grid or the twelve months. The boxes are `chip` with `ink` text. The day or month in the question is `accent` with `on-accent` text. No other colour. The grid is a table with the short day names on top, 3px apart, so the picture reads like a wall calendar.

### Flags

Flags and Capitals draws each flag in SVG from a few boxes, stripes, circles, stars and lines stored in the page, on a 30 × 20 grid (Switzerland is square). Like coins, flags keep their real colors in every theme, High contrast too, so they look like the real thing. Emoji flags are not used, because they do not show on Windows. Emblems and coats of arms are left out or drawn as simple shapes. A thin `muted` edge goes round every flag, so white parts show on a white card. The flag fills the room left on the card and gets smaller after an answer, so the question and the fact line fit. The answers are the same four buttons as Quick Facts. On the worksheet the flags print in color.

### Chess board

Chess Puzzles draws a real wooden board: maple light squares and walnut dark ones, in a darker walnut frame, with boxwood and ebony pieces; the ebony ones have a thin boxwood-coloured rim and a soft light glow, so they stand out on the walnut squares too. The grain is a tiny SVG noise pattern in the page, so there is no picture file. Like coins and flags, the board keeps its own colours in every theme, High contrast too, as a picture does. The letters and numbers sit on the frame. The marks on the board are see-through layers over the wood: the last move a light wash of the theme's `accent`, the picked piece a stronger one, dots for the squares it can reach, a ring round a piece it can take, an `accent` glow under a king in check (green, red and yellow keep their loopy meaning), green on the square of a right move and orange on a wrong one, and a green arrow for the right move after a wrong one. The pieces are drawn from the DejaVu Sans chess shapes, with a bishop of loopy's own. The board is as big as the screen allows, a square in container units. Held upright it reaches over the card's padding to the card's edge, with the task above it and the answer line under it. On its side, and on tablets and laptops held that way, it runs from under the top bar to the bottom of the screen on the left, and the title, score, words and buttons sit in a column on the right. On the worksheet the board prints in grey and white with black pieces and the letters and numbers round it.

### Top bar

Each game has a top bar with the back button on the left, and the star counter, the flag (Report a problem), the child playing and the ⚙ Settings button on the right. The score row sits next to the title when it fits, else under it, on one line: the Last 5 pill, the level pill ("Level 2 of 5", from `Loopy.levels`), then the streak as "🔥 3". Under 420px wide the Last 5 pill drops its word and the level pill says "Level 2/5", with tighter padding, so all three still fit. The score (right out of tried) is kept for screen readers only; grown-ups see the numbers on the How it's going page.

### Report a problem

- **Flag button:** a round 44px chip with a flag icon in `muted`, between the star counter and ⚙ Settings. Its name is "Report a problem" ("Problem melden"). If the top bar is too narrow, Settings first shows only its gear and the right-hand buttons sit 4px apart; if that is still too wide (small phones with many stars), the flag hides. After that the back button shows only its arrow, then a long child's name is cut short with "…", and last only the child's picture stays. `loopy.js` adds it to every page with a `.game-bar`.
- **In Settings:** always a "Report a problem" pill, styled like Print worksheet (flag icon, `c1` outline), with a muted line saying what it is for. It closes Settings first, so the picture shows the game.
- **Box:** the same dialog card as the children's box (3px `c1` border, radius 24px) with a Fredoka title. It has two steps in the same card.
- **Step 1:** "What is wrong?" as a dropdown (see Dropdown below). Its first line is "Choose one…". Then six choices: The question is wrong. The answer seems wrong. Something looks wrong. Something does not work. Too hard or too easy. Idea, question or thanks. Then a one-line note of up to 500 characters. Its hint changes with the choice. Then a 96px preview of the screen picture, a ticked "Send the picture" box and a Save picture button. When the browser can't make a picture, a muted line says to take a screenshot. Another muted line says when the picture is too big to send. Buttons: Close (outline) and Next (`c1`).
- **Step 2:** a muted line with a rule on its left. It says who gets the report (loopy's owner, by email) and to write no child's name. Then the one grown-up tick ("I am a grown-up and I agree to the privacy note", as in Settings). Then "Sending as <email>" in bold when signed in. When signed out: a typed email box, a muted "or", and the quiet Sign in with Google button. A result line sits under them: a muted bold line, with no green, also for "Sent. Thank you!". After a failure a muted "Or by email:" and the info@loopykids.de link follow; the link is `c1`, like the privacy link. If the server is switched off, the box turns into the "cannot send" one (no tick, no Send). Next is greyed until the sync part is ready, and Back while Send is working. After a trip to Google the box opens at this step with the tick already on. Buttons: Back and Copy text (outline), Send (`c1`). After Sent only Close is left. With no sync server there is no Send. The line says so, and Copy text and the mail link stay.
- On short landscape screens (under 560px tall) the box is wider. Each step splits in two columns (the `.report-step` rules). The sign-in card keeps the old two-column rule. Step 1 has the dropdown and note on the left, the picture and buttons on the right. Step 2 has the line, the tick and the email on the left. The "or", Google, the result line and the buttons are on the right. The preview is 64px. Each step fits a 360 × 640 phone without scrolling, in English and German. That holds with the longest result line and the mail link too.
- **Dropdown (`select.report-select`):** loopy's first `<select>`. It is the phone's own picker, drawn like the `.kid-field` text box: 2px `line` border, radius 12px, `bg` fill, `ink` text at 1.1rem. It is at least 44px high. The browser draws the caret and follows the theme's `color-scheme`, High contrast too, and no colour is written out. Focus is the 3px `c2` ring, 2px out, as everywhere. The open list takes its colours from the theme's `color-scheme`. Its label is the muted bold line above it (a `.kid-field` label), so screen readers read it. Use one only for a fixed list of four or more. Two or three choices stay buttons.

### Sign-in card (loopykids.de)

On loopykids.de only, a dialog asks a grown-up to sign in (issue #415). It is the children's box card (3px `c1` border, radius 24px) with the class `gate`, over the dimmed game.

- **Soft (shipped):** a small picture and the Fredoka heading "Ask a grown-up to sign in?". Then two short lines: signing in is optional and loopy stays free, and the new-games mail. Then the grown-up tick ("I am a grown-up and I agree to the privacy note", the same as in Settings). Then the full-width Sign in with Google button, a quiet button with Google's own "G" whose four colours stay the same in every theme. Then a quiet "Not now, keep playing" button on its own row, and a muted line "We ask again after 5 more questions." A message line under the Google button says "One moment…", "No internet" or "Please tick the box first". It takes no room while empty.
- **Hard (one word in `src/loopy.js`):** "Time for a grown-up", the same tick and button, no Not now and no ask-again line. The Escape key does not close it, and it opens over Settings and the first-time hint, which it closes first.
- **Rules:** it comes at answer 5 and then after every 5 more answers, on the same page too (a busy page can move it to the next answer). One card at a time. A signed-in grown-up is looked at again only every 40 answers. Soft never comes while a box, a big cheer, the first-time hint or Settings is open. Every button is at least 44px. Colours and sizes come from the theme and size-class variables. Focus goes back to where it was.
- **Short landscape screens (under 560px tall):** the card shares the Report a problem box's two columns. The heading and the words go across the top. The tick and the Google button stand in the left column. Not now and its note stand in the right.

### Settings

Age, language, color theme, sound and levels go behind the ⚙ button, on the home page, the grown-ups page, the Help page and the privacy note too. The panel is the same in every game: **This game** first (Best streak, the level line, the **How to play** card, the game's own levels and switches, then Print worksheet), then **Age, look and sound** (the shared row, after a dashed line). The word games' **Words in** row has one muted line under it, "The words to play with. loopy's own language is under Age, look and sound.", so the two language switches do not look like the same thing twice, then the keyboard line and Reset score at the bottom. The two headings are small uppercase `c1` labels; `loopy.js` adds them. The level line is muted, like Best streak. It names the child's level in the words of the level pill, like "Level 3 of 6: Up to 1,000". So the pill and the rows below it match, whatever the rows are called. The **How to play** card links to the game's guide page. It is a `chip` card with a 2px `line` border and radius 16px: a book, the game's name in bold, one muted line and an arrow. Today's 10 has no game settings, so it shows only the How to play card and the second part. The home page shows only the second part. The home page starts with **Kids**, then **Age, look and sound**. The three grown-up parts (Stay in touch, Family sync, Use like an app) fold under one line, "For grown-ups: email, family sync, install": a `details` with a dashed top line like "See all badges and day streak", closed by default, so a child who opens ⚙ for the colours sees a short panel. A family link opens the fold. The toggle is a chip pill. It turns `c1` when open. The panel is a card with a 2px border and radius 20px. On very small phones (under 380px, or under 420px in German, where "Einstellungen" is long) the toggle shows only the gear.

- **Age picker:** a chip pill with round minus and plus buttons and the age in the middle.
- **Language picker:** EN and DE in a chip pill. The chosen one gets the card color.
- **Theme picker:** seven round 36px swatches (Meadow is pale mint with a green dot; the last is High contrast, black with a white dot). The chosen one gets an ink border.
- **Easier to read:** a chip pill right after the theme picker, styled like Read aloud: an "Aa" icon, "Easier to read", and an On or Off tag. loopy.js adds it to every page that has a theme picker.
- **Game tiles** (home page only, after Easier to read): a label over five 36px squares with a 3px `line` border and radius 10px, 44px to tap through `::after` like the swatches. Each is a tiny drawing of its style in `c1`. The chosen one gets an ink border.
- **Little home** (home page Settings, ages 3 to 5 only, right after the sound toggle): a chip pill like Read aloud, at least 44px tall: a smile icon, "Little home" ("Start für die Kleinen"), and a small On or Off tag. A muted line under it says when the device has no voice. See Little mode.
- **Level picker:** a segmented row of buttons in a chip box. The chosen one is raised on the card color.
- **Read aloud:** a chip pill next to the sound toggle, at least 44px tall: a speaker icon, "Read aloud", and a small On or Off tag on the card color. Off greys the icon and tag. `Loopy.speech.question()` adds it. Sound Spell, Spell It and Word Match keep their own read-aloud setting (they read words, not a question) but show the same pill through `Loopy.speech.toggle()`. No game has its own tick box for it.
- **Print worksheet button:** a pill with a printer icon, a 2px `c1` border and `c1` text on no fill, at least 44px tall. A muted line next to it says what prints. It sits above the panel foot. `Loopy.worksheet()` adds it.

### First-time hint

The first time a child opens a game, a `c1` bubble with `on-accent` Fredoka text says what to tap, with a small arrow: "👆 Tap the right answer!", "Tap the numbers, then Check!", "Tap the letters to spell the word!". A game whose first tap is something else sets its own words. Tens and Ones: "Tap — and •, then Check!" My Words: "Tap 🔊 to hear the word, then spell it!" It never hides a word or a button a child needs. `loopy.js` tries these spots in turn and takes the first that lies over no words and no button. First, just above the answers (the usual place). Then inside the problem card's bottom edge, then its top edge (the cards keep an empty band there). At the top edge the bubble has no arrow and starts with 👇. An arrow there would point at the picture (Equation Balance, Graphs and Data). When the card fits its content and sits mid-column (a phone on its side), the bubble goes under the card instead, with no arrow and a hand that points sideways at the answers: 👉. If the usual bubble does not fit there, the tight one is tried. Then under a part of the side column, pointing up (in Word Trail, between the word list and Clue). Then a row of its own above the answers, made by shrinking the card (portrait only). That spot counts only when the card and its explanation line still show everything. Then over Clue or Skip. Then across the gap between the card and the keys. There it may lie over the top edge of the keys, never over their numbers. When the usual bubble does not fit there, a tight one is tried (Step by Step on a phone, Make 10 on a small phone). The tight one is slimmer (4px above and below the words), has no arrow and no bob, and starts with 👇. It may sit as low as the room a key's number takes. As a last resort, over the first row of keys (a key under it still works). On the map it always sits inside the map's bottom edge. On short screens (under 700px tall) the bubble is slimmer. It bobs gently (not with reduced motion) and cannot be tapped. It fades by itself after 8 seconds, and hides at the first tap or key press. Once the child has answered in that game it never comes back. It is saved per child (`loopy.seen`).

### Little mode (ages 3 to 5)

For a child who cannot read yet. It is on by itself at ages 3 and 4, offered at 5 (the Little home row in Settings) and off from 6. The look is in `src/little.css`, loaded with `loopy-little.js`: the two Little games always load both by tag, and the home page loads them for a child aged 5 or under. Everything uses theme colors and size-class variables: no colors written out, no `style=`.

- **Taps:** at least `--tap-little` (64px on a small phone, up to 96px on a desktop), not the 44px of the other pages. Every tap has a 3px `line` border or a `0 5px 0` `line` shadow, like a `key`.
- **Little home:** one screen, no scrolling. A top row (the logo, the star chip, the child chip, the lock), a greeting line with the speaker ("Hi Mia! What shall we play?"), then big tiles: a picture and one or two words, in two columns upright and three on their side. Each tile takes a `c1` to `c5` color in turn. A tap says the name, then opens the game. No headings, no ages, no Today's 10, no banner, no family code row, no sign-in card.
- **The lock:** a round chip button with a lock icon, 80% of `--tap-little` (at least 48px), where ⚙ Settings was. It is smaller than the other taps on purpose: it is for grown-ups, and a child who taps it by chance only meets the gate. Every other tap on a Little page is `--tap-little` or more, the way home, the child chip, the switch list and Cancel too. It opens the grown-up gate: a `kid-dialog` with a ring (a `line` track and a `c1` arc that fills in 3 seconds while pressed). Letting go early starts over. The ring is the only way in: no reading and no sum. The context menu is off on it, so a long press does not open the phone's menu.
- **The grown-up view:** the normal home page with Settings open, for 10 minutes (it ends by itself), with a "Back to Little home" button at the top. In Little mode every page but the Little home and the two Little games goes back to the Little home, so this view is the only way to a normal page. Settings, Family sync, the sign-in parts, Help and Guide are all here.
- **The voice:** the speaker is a round `c1` button with the `on-accent` icon and a `line` shadow. Before the first tap it pulses (not with reduced motion), because a browser lets a page speak only after a tap. With no voice on the device, the speaker is hidden, the games show pictures only, and Settings says so in one line.
- **Right and wrong:** a right answer turns the tile `good`, plays the cheer and goes on by itself. A wrong answer fades the tile (35% and a small tilt) and never turns red or shows a cross. The Last 5 pill, streaks and timers are not shown. Red and green appear only as pictures, like the red apple in Colors, never as a verdict.

### Little games (Count Along, Colors)

Made for a child of 3 to 5 who cannot read yet, so they are not like the other games. The card holds five star dots (a dot fills for each right answer on the first try), a big round speaker button (`--tap-little`, `c1`, with its `line` shadow) beside the question in Fredoka, and the picture. Count Along shows 1 to 10 emoji in square cells that grow with the card (container units), each a button that counts itself aloud and shows a small `c5` number badge. Colors shows no picture on the card: four tiles below it, each an object with an ink outline in one fixed color (the only colors a page may write out; the tile never relies on color alone). The answers are `key` tiles with a 3px `line` border, a `0 6px 0` shadow and radius 26px, at least `--tap-little` tall, three in a row (Count Along) or two by two (Colors); on a phone on its side and on a tablet on its side the card sits left and the answers right. No Next button, no Skip, no timer, no streak, no score pills. A right answer turns the tile `good`, plays the cheer and the next question comes after about a second. A wrong answer fades the tile (`lt-soft`: 35% and a small tilt), never red, and the child may tap again. Settings sit behind the lock (a grown-up gate); `#level` and `#last5` live inside the Settings panel. The shared layout is in `src/little.css`.

### Focus and screen readers

- **Focus ring:** every control shows a 3px `c2` outline, 2px to 3px away from it, when it is reached with the keyboard (`:focus-visible`). `loopy.css` sets it for everything, so a new button gets it too. A page may use `ink` instead where `c2` is the button's own color. Map areas get a 3px `c2` stroke instead of an outline. The ring needs 3:1 contrast with the page in every theme, High contrast included.
- **Never** remove the ring without putting another one in its place.
- **Names:** every button has words or an `aria-label` (translated with `data-t-aria`). Icons are `aria-hidden`.
- **Announcements:** after each answer a hidden live region reads the feedback line ("Correct!" and why). The score row is a polite live region too. Do not add `aria-live` to the feedback line as well, or it is read twice.
- **Keyboard:** Tab reaches everything in order. Enter or Space answers. After Next, focus moves to the first answer. Escape closes Settings.
- **Landmarks:** the title and score row is a section named by the title, Settings is a named region, the play area is `<main>`.

### Worksheet (print)

Everything loopy prints carries the real loopy logo (`Loopy.logo()`, the same drawing as the back button), never just the word: top right on worksheets and the weekly card, top left on a printed page. A new print needs it too.

What **Print worksheet** prints. Only the sheet prints; the game is hidden. It is always black on white, whatever the theme (except the flags in Flags and Capitals, which print in color), and uses no background colors, because browsers do not print them by default. Lines are borders.

- **Paper:** 12mm margins. Sized to fit both A4 and US Letter. Page 1 has the problems, page 2 the answers.
- **Header:** the game's name in Fredoka 20pt, the loopy bunny logo on the right (8mm tall, the same drawing as the back button, black lines with its green ears), a 0.6mm rule, one grey line with the age and settings, then Name, Date and Score lines, then one bold line saying what to do.
- **Problems:** 20 boxes with a light grey 0.3mm border and 3mm radius, numbered small in the top left corner. Lexend, large: 24pt for sums in columns, 20pt for lines, 18pt for words.
- **Layouts:** `vert` (Plus and Minus, 4 × 5, written in columns), `line` (Times and Share, Times Tables Sprint and Make 10, 2 × 10, "7 × 8 = ____" or "7 + ____ = 10"; Sentence Builder puts the mixed-up words and a line to write the sentence on in each box), `clock` (What Time Is It? and Coins and Change, 4 × 5, a 32mm picture and a line to write on: a clock and "____ : ____", or coins, notes and a price tag in black lines), `word` (Sound Spell, Word Match and Spell It, 4 × 5, a picture with a word with a gap and choices to circle, a picture with words to circle, one to a line, or a picture with a line to write the word and its letters mixed up underneath). Where Is It? uses `clock` boxes for a small map with one place in grey and a line for its name, and `line` for capitals ("France: ____"). Pizza Fractions uses `clock` boxes for a pizza or bar with a line for the fraction (Name it and Mix), and `line` for Compare and Add. Quick Facts uses `line` boxes for a picture and a question, with the answers to circle on the line below. Graphs and Data uses `clock` boxes for a small chart or table in black and white, the question under it and a line to write on. Box Multiplication uses `clock` boxes for the sum, an empty grid with its parts filled in, and a line for the total. Step by Step uses `line` boxes ("47 + 25 = ____") and writes the steps beside each answer on page 2. Spelling Quiz uses `line` boxes with the 3 or 4 spellings of a word to circle.
- **Clocks:** black face line, ticks and numbers. The hour hand is short and thick, the minute hand long and thin.
- **Answers:** the same header with the logo, without Name, Date and Score. Then two columns of ten, 16pt, with a light line under each.

### Rewards

- **Star counter:** a chip pill with a yellow star and the number. In every game it sits in the top bar. On the home page it sits in the top row too, before the child chip and ⚙ Settings, in the order of the game bar. There it is a link to the **My stars** shelf. With two or more children the home counter carries the child's picture, so it is clear whose stars they are. On a phone the picture is left off, because the child chip is right next to it. Its name for screen readers is "Dio's stars: 12". The shelf shows the same number.
- **"+1" star:** after each right answer a small card-colored pill with a yellow border, "+1" and a star, flies from where the child tapped to the star counter (0.7s), then the counter bumps. With reduced motion only the counter bumps.
- **Cheer pop-up:** a card with a 4px yellow border, a yellow `0 8px 0` shadow and radius 28px. It pops in with a little bounce. A big Fredoka title, a muted line, a spinning star.
- **Confetti:** drawn on a canvas in the five theme accents. Streaks of 5, 10, 15, 20, 30 and 50 right answers set it off.
- **Badges:** at 10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 750, 1,000, 1,500, 2,000, 3,000 and 5,000 stars. Streak badges at 10, 20 and 50 right in a row (best streak in any game). Explorer badges for 5, 10 and all games played. Brave for 10 in a row on a level above the age's start. Day badges at 3, 7 and 30 days: a day counts only when Today's 10 is finished, never for right answers in another game. Not yet earned: a dashed circle. Earned: a filled circle in the badge's color.
- **Star shelf ("My stars"):** a card on the home page with the line to the next badge and its progress bar. The badge grid and the day streak fold under one line, "See all badges and day streak" (a `details` with a dashed top line, like "Move my stars"), so the shelf stays short.
- **Levels:** every game declares its ladder once with `Loopy.levels.init({ names, get, set, base })`. The level pill shows where the child is. After 10 right in a row, or 18 of the last 20 right across visits, the game goes up a level by itself (`loopy.recent` keeps 20 per game). The cheer card says "Level up! ⬆ 10 in a row! Now: Quarter hours" with "Yay!" and "Back a step". A level change starts the game's Last 5 afresh. A small per-child record follows the child (`loopy.levels`: level, level before, day, age). When the age goes up, a game opened at the new age starts from the level the child reached, never lower. After 3 wrong in the last 5 a calm card (no confetti) asks "Tricky ones today? Want it a bit easier for now?" with "A bit easier" and "Keep going", once a visit. Times Tables Sprint goes up after a clean round and asks about easier at the end of a round, never while the clock runs. Every ladder reaches at least age 10 to 12 with something new (24-hour time, sums to 100,000, paying with a 50, words of 7 to 8 letters), so a child does not sit on the top level for years. `loopy-levels.js` (loaded with `Loopy.load("levels")`) mirrors every ladder for the grown-ups page: keys, level names in both languages and the level each age starts at.
- **Chimes:** short tones made in the browser. No sound files. "Right" goes up, "wrong" goes gently down, cheers and badges play a little tune. The speaker button mutes them.

### Who is playing? (children)

Each child on the device has their own picture, name, age, stars, streaks, progress and game settings. Theme, sound and language are the same for everyone on the device.

- **Phone header (under 600px):** the home page's top is one 44px row, like the game bar. The loopy wordmark at 44px sits on the left. The star counter, the child chip (with ▾) and ⚙ Settings (gear only) sit on the right, 8px apart. On small phones under 380px they sit 4px apart, with a little less padding. A long name is cut short with "…" rather than wrapping the row. The tagline and the "Who is playing?" row are hidden. The chip opens the "Who is playing?" sheet instead. So the top takes 44px however many children there are, and the first games are on the screen. Tablets and up (600px) keep the big logo, the tagline and the row.
- **"Who is playing?" sheet:** the same box as the change box (`kid-dialog`), titled "Who is playing?". One full-width `kid-row` per child, 52px tall, radius 16px, with the picture and the name, and "Age 8" (muted, small) under the name; the top age reads "Age 16+". The child playing has a `c1` border, the `card` background and a `c1` ✓ at the right. Tap a child to switch. Next to each row (the `kid-line`) sits a round 52px ✎ that opens the change box for that child: name, picture and age (the same − Age 8 + stepper). Under the rows, outline pills "+ Add a child" (hidden at 6) and Cancel. Esc or a tap outside closes it.
- **Picker:** on the home page, between the tagline and Settings, only with two or more children, on tablets and up. A muted line "Who is playing?" ("Wer spielt?"), then one chip pill per child: a picture (one of 12 animal emoji) and the name, at least 44px tall. The child playing gets the card color and a 3px `c1` border. Then a round 44px ✎ chip (change the child playing) and a round + chip (add a child, hidden at 6 children).
- A new device starts with one child with no name (🐰), and no names show anywhere. Devices that already have children (Dio 🐰 and Dia 🦄 from before) keep them. Stars saved before children came in go to child 1.
- **Child chip:** the child playing, right before ⚙ Settings in every game's top bar and Today's 10, even with one child. A 44px chip pill like Settings: the picture, then the name in bold (cut with "…" after about 7 letters). A child with no name (one child on a new device) shows only the picture, as a round 44px chip. With one child, tapping it opens the change box for that child (name and picture). With two or more it has a small 16px ▾ (`kid-caret`) and opens the "Who is playing?" sheet, so a sibling can switch inside a game. On the home page it sits next to Settings. With one child it shows under the tagline at every size. With two or more it shows only on phones; tablets and up show the "Who is playing?" row instead. The grown-ups, Help and privacy pages show it next to ⚙ too, so a parent can switch whose progress they see. With two or more children the star counter in the top bar no longer repeats the picture; its name for screen readers still says whose stars they are.
- **Kids in Settings:** on the home page, Settings starts with a "Kids" ("Kinder") part with the same `c1` uppercase heading as the other parts. One 44px chip pill per child (picture, name, a muted ✎) opens the change box; then a dashed outline "+ Add a child" pill (hidden at 6). A muted line under them says what each child gets. A dashed line separates it from "Age, look and sound".
- **In Little mode** the child chip in the top row only switches child, with two or more children. It never shows "+ Add a child" or ✎, so a little one cannot change a name, an age or remove a child. Those are in the grown-up view, behind the lock.
- A child with no name is called "Player 1" ("Kind 1"), by place in the list.
- **Add or change box:** a dialog card with a 3px `c1` border, a `0 6px 0` `c1` shadow and radius 24px, over a dark backdrop. A Fredoka title, a Name field, a 6 × 2 grid of pictures (the picked one gets a `c1` border), and for a new child the age picker. Buttons at the bottom: Cancel (outline) and Save (`c1`). With two or more children, a red outline Remove button on the left. It needs a second tap ("Tap again to remove Mia and all their stars"), and turns solid red for that second tap. Red is used here only because the stars are lost, like Clear answers on "How it's going".
- **Star counter:** with two or more children, the child's picture sits before the star, on the home page and in every game, so a sibling sees whose stars they are earning.
- **Carry on:** on the home page, above Today's 10, a one-row card in the tile style with a `c3` (green) border: the game's picture, a "Carry on" tag, the game's name in Fredoka and a "Go →" pill. It only shows when the child has played a game. It links to the child's last game (`loopy.last`, per child).
- **Try again:** under Carry on, the same one-row card with a `c4` border: a 🔁 picture, a "Try again" tag, the name of the game with the most mistakes this week in Fredoka, a muted one-line list "3 from this week, 52 − 17, 7 × 8" (cut with an ellipsis) and a "Go →" pill. It only shows while a mistake from the last 7 days is still to fix (answered right fewer than twice). It opens the game with `#retry`, so the mistakes come first; inside a game, every fifth question can be a mistake. A replayed problem looks like any other: no tag, no different color.
- **loopy has a new home:** under Try again, a card in the tile style with a `c1` (blue) border: a 🏠 picture, a "New address" tag, "loopy has a new home" in Fredoka, a muted two-line text that names the new address, a solid `c1` pill "Take my stars along" and a quiet "Later" pill (transparent, 2px line border). It shows only on an old address of the site, once `NEW_HOME` on the home page names the new one, and never on the new address itself. Take my stars along opens the new address with this device's stars code, so the "Load Mia's stars here?" dialog there carries everything over. Later hides it for a week, per child.
- **Move to another device:** in My stars. With two or more children, a "Whose stars?" row of chip pills (Everyone, then each child) picks what the code holds; the picked one gets a `c1` border. Then a QR code of the link (black on a white rounded square, at most 260px wide, with a muted one-line caption), a row with Copy link and, on devices with a share sheet, Send (both `c1`, half width each), the code with Copy, a row of two `chip` buttons Save backup and Open backup, and the paste row. The QR code is drawn in the page (no picture is fetched); when the code is long it drops the list of wrong answers and the caption says so, and when it still does not fit the picture is left out. Opening a link or a backup file shows the change box style: "Load Mia's stars here?", one muted line, Not now (outline) and Load (`c1`).
- **How it's going:** the heading names the child ("How it's going for Mia") and a picker without ✎ and + switches between children.
- **How it's going, the report:** the week in one card with a 3px `c3` (green) border and a `0 6px 0` `c3` shadow, like the Carry on card: a muted "This week, Monday to today" line, the big Fredoka line "133 answers · 80% right" (the percent in the good green), the up or down line (green ▲ or red ▼), the stars, streak and badge chips, and four small week bars (`line` background, `c3` fill, the current week solid, the earlier ones lighter). Then **Practise next**: one row per weak spot with the kind in bold, a muted count line, the tip, and a solid `c1` pill "Practise →" on the right ("Level up →" is a chip pill). Then the game cards, then the wrong answers as `details` groups with a ▸ marker, the kind in bold and the counts in muted text on the right. Each game card opens with its level line in muted text ("Level 3 of 5 · Every 5 min"), and a bold "▲ went up this week" or "▼ a bit easier this week" when the level moved in the last 7 days. The level names are the ones the game's own pill uses, from `loopy-levels.js`.
- **Weekly card:** opens under the week card from a chip pill "Share this week". A chip pill "Print" next to it opens the card and prints it in one tap. A card with a 3px `c1` border and `0 6px 0` `c1` shadow: the child's picture and a Fredoka title "Mia's week at loopy", the dates in muted text, a 2 × 2 grid of `chip` boxes (radius 14px) with a big Fredoka number and a muted label, two small uppercase headings "Going well" and "To practise" with short lists, and the muted line "Learn. Play. Repeat." The real loopy logo (the same SVG as the back button, `Loopy.logo()`) sits top right, 28px tall, like on the worksheet. Under it a solid `c1` pill "Share picture" (or "Save picture") and a chip pill "Print". The picture is the card with 16px around it. Printed, the card is black on white with no shadow. The browser's own Print on the grown-ups page also prints black on white, with the loopy logo at the top, whatever the theme, without the buttons and Settings, because browsers leave out background colors and light text would print white on white.
- **Practice sheet:** a chip pill "Print a practice sheet" under Practise next. The printed sheet is the worksheet layout (4 × 5 cells, answers on page 2) with the kinds mixed.
- Switching child reloads the page. In the page, add `<div id="kid-picker"></div>` (or with `data-switch-only`). `loopy.js` builds it.

### Back button

Every game has the same big back button in the top-left corner. It takes you to the home page.

- A chip pill with a 2px line border, at least 48px tall.
- On the left, a 36px round `c1` circle with a back arrow in `on-accent`.
- Next to it, the bunny logo, 30px tall, drawn in the theme's text color. It does not hop.
- The border turns `c1` on hover. It gets the usual focus ring.
- Screen readers hear "Back to all games" ("Zurück zu allen Spielen").
- In the page, write `<a class="home-link" href="../../">&larr; loopy</a>`. `loopy.js` turns it into the button, so the plain link still works if the script fails. Do not build your own.

### Last 5 pill

The score row shows the last 5 answers in this game as dots. Next to it sit the level pill and the streak pill (🔥 and the number). The streak pill shows only from a streak of 2, so a screen a child has just opened does not say "🔥 0".

- A pill with the label "Last 5" ("Letzte 5") and five 22px dots, 5px apart.
- Right: a green (`good`) dot with a tick. Wrong: a red (`bad`) dot with a cross. The icon is in `on-accent`.
- Not played yet: a dashed `muted` circle at 45%.
- The newest answer is on the right, with a 2px `ink` ring around it.
- Screen readers hear how many of the last 5 were right.
- In the page, add `<div id="last5" data-game="game-id"></div>`. `Loopy.rewards.correct()` and `.wrong()` fill it in. "Reset score" clears it with `Loopy.recent.clear()`.
- It is saved in the browser (`loopy.recent`, per child), one list per game. Today's 10 does not use it: it has its own 10 dots.

## 5. Layout

- One centered column. Games are 520px wide on phones, 760px on tablet portrait, 1160px on a tablet in landscape, 1400px on a laptop and 1600px on a monitor (`--col`). The home page is 760px, 960px on a laptop and 1100px on a monitor (`--home-col`).
- A 16px gutter on each side, more if the phone has a notch (`env(safe-area-inset-*)`). The top and bottom bars of the phone are `--safe-top` and `--safe-bottom` in `src/loopy.css`: a game pads the page by them (html padding, body height), a scrolling page adds `--safe-bottom` under its last line. In a home screen app on a phone or tablet `--safe-bottom` keeps a floor (or `safe-area-max-inset-bottom` where the browser knows it), because Chrome on Android draws the app under the system's bar and can report its height as 0. The floor grows with the screen: 24px on phones (the gesture bar) up to 48px on tablets (an Android tablet's taskbar). `tools/e2e/taskbar.mjs` checks every game with that bar in place.
- Spacing steps: 4, 8, 12, 16, 20, 28px. Gaps inside a game are 8 to 12px on phones and up to 28px between the two columns on a monitor (`--row-gap`, `--play-gap`). Home page sections are 28px apart.
- **One screen, no scrolling.** A game fills `100dvh`. Sizes use `clamp()` with `dvh`, so the pad and the problem grow or shrink with the screen.
- **Portrait:** top bar, then the problem, then the feedback, then the number pad or answers at the bottom where thumbs reach. When the card fits its content, the spare room goes to the pad or answers first, up to `--ans-max` and `--key-max`. The rest is the gap between card and answers.
- **Landscape (640px wide or more):** two columns. The problem on the left, the pad or answers on the right, each in the middle of its column. On a laptop or monitor the sum, the keys and the picture keep growing with the screen (see Screens), so the card is not left half empty.
- The home page may scroll. Games may not.
- Text in games cannot be selected by accident (`user-select: none` on the play area).

## 6. Depth

loopy is mostly flat. Depth comes from solid offset shadows, not blur.

| Level | Where | How |
| --- | --- | --- |
| Flat | Page, chips, pad keys | No shadow. Border only |
| Pressable | Game cards | Solid `0 6px 0` shadow in the tone color |
| Raised | Chosen level button | Soft `0 1px 3px` shadow |
| Pop-up | Cheer | Solid `0 8px 0` yellow, plus a soft `0 20px 60px` shadow |
| Top | Confetti | Full-screen canvas above everything, cannot be tapped |

## 7. Do and don't

### Do

- Use the theme variables for every color. Check your page in all seven themes.
- Load only `loopy.js` and `loopy.css` as shared files. Edit `src/`, then run `python3 tools/build.py`.
- Ship every word in English and German. Use `Loopy.addStrings`, `data-t` and `Loopy.t()`.
- Make tap targets at least 44px. Make main game buttons much bigger.
- Show a 3px focus ring in `c2` (or `ink`) with `:focus-visible`. Run `node tools/a11y/check.mjs` to check it in every theme.
- Respect `prefers-reduced-motion`. Turn off hops, bounces and confetti.
- Explain every answer in one plain sentence.
- Let the card and its content be the same size. A sum, grid, text or picture grows with the card in container units, up to `--big`. The card's height caps it. A question with a size of its own gets a card that fits it (`.play.fit`). The answers or keys take the spare room instead. So nothing is cut off on a tablet held upright, and no question sits small in an empty card. On a tablet the card fills its side and its content grows to fill it.
- Measure again when the web font lands (`document.fonts.ready`), in a page that picks a text size by measuring. Or a small phone can still scroll.
- Say when a question is pretend. "Pretend it is afternoon", a badge, and Read aloud says it first.
- Make a helper line match the card. Name only what the child can see. Show the currency sign on every note and coin.
- Give green and red a second signal too, like a word or a line-through.
- Put settings behind the ⚙ button.
- Use the shared back button and Last 5 pill. Do not make your own.

### Don't

- Don't write "Loopy" with a capital L on screen.
- Don't add `style=` attributes or `on*=` handlers. They break the security policy. Run `python3 tools/csp.py` after you change a page.
- Don't load anything from another website. No CDN, no Google Fonts, no images from elsewhere.
- Don't make a game page scroll.
- Don't show a button that does nothing. Next comes after the answer; before it, its place stays empty.
- Don't let the first-time hint cover a key, a number or a word.
- Don't let the row of children push the first game tiles off a 360 × 640 home page.
- Don't read `env(safe-area-inset-*)` in a page. Use `--safe-top` and `--safe-bottom`.
- Don't count a day for anything but a finished Today's 10.
- Don't use green or red for anything except right and wrong.
- Don't use yellow for anything except rewards and Today's 10.
- Don't add new fonts, sound files or a new shared script.
- Don't add hover-only effects. Most players use touch.
- Don't change the look of other games when you add a new one.

## 8. Screens

Test every page at these sizes:

| Class | Screen | Size | What changes |
| --- | --- | --- | --- |
| S | Small phone | 360 × 640 | Short: 6px page padding, 8px gaps, 10px card padding. Smaller title and keys (under 420px). The settings button shows only the gear (under 380px) |
| M | Phone | 390 × 844 | One column, 520px. Pad at the bottom. Home page: one-row header (logo, child chip, gear) up to 599px |
| XL | Big phone | 430 × 932 | Same as M, with more height for the sum and the keys |
| tab | Phone landscape | 844 × 390 | Two columns |
| tab | Tablet portrait | 820 × 1180 | One column up to 760px. Bigger keys and numbers |
| tab | Tablet landscape | 1180 × 820 | Two columns up to 1160px |
| wide | Laptop | 1280 × 800 | Two columns up to 1400px. Sum up to 11rem, keys up to 190px. Home page 960px |
| desktop | Monitor | 1920 × 1080 | Two columns up to 1600px. Sum up to 13rem, keys up to 210px. Home page 1100px |
| | Print | A4 and US Letter | Only the worksheet prints, on two pages |

The size classes are variables on `:root` in `src/loopy.css`: `--page-pad-top`, `--page-pad-bottom`, `--row-gap`, `--play-gap`, `--card-pad`, `--col`, `--home-col`, `--big` (the sum or the word), `--key-h` and `--key-font` (pad keys), `--ans-h` and `--ans-font` (answer buttons), `--q-font` (the question), `--pic-h` (a flag, map or picture), `--pic-font` (an emoji picture), and `--ans-grow` and `--key-grow` (how much the answers and keys may grow when the card fits its content; `--ans-max` and `--key-max` are the results). Width picks the class (S up to 379px, M 380 to 414, XL 415 to 599, tab 600 to 1199, wide 1200 to 1599, desktop 1600 and up); S is also "short" (under 700px tall), and wide and desktop count only in landscape. A game's layout rules read the variables instead of carrying their own numbers, so the main content is as big as the screen allows and the next spacing change is one file. Every game reads them. A game that sizes its own picture, keyboard or answer list (Make 10, Step by Step, Spell It, Which Way and others) also scales it with `--card-zoom` and `--side-zoom` on a laptop and a monitor (1 everywhere else), and `--ans-floor` keeps its answer text from staying phone-size there.

- Little mode pages (the Little home and the little games) fit the same eight sizes with no scrolling. Taps use `--tap-little`, 64px on a small phone and up to 96px on a desktop, and nothing sits under a tablet's taskbar (`tools/e2e/taskbar.mjs`, `tools/e2e/little.mjs`).
- Short phones (under 760px tall) use smaller feedback text, so the pad stays on screen.
- Buttons use `touch-action: manipulation`, so a double tap does not zoom.
- "Add to Home Screen" opens loopy full screen. The status bar is black. The keys and the last line stay above the phone's bottom bar (`--safe-bottom`, see Layout).
- **Family sync** (home page Settings, inside the For grown-ups fold, before Use like an app). It shows only when loopy has a sync server (`Loopy.syncHost`). A `c1` uppercase heading, then a muted line that says what it does. Off: an outline "Join with a code" pill and a solid "Turn on" pill, right-aligned like the Kids box buttons. Join opens a text box in the `key` style (2px `line` border, 12px radius, capital letters) with a "Join" pill. On: the family code in Fredoka 1.35rem `ink` with wide letter spacing. Signed in with the code kept with the account, the code and its QR code sit in a closed fold, "Show the family code" (a 44px summary, `sync-more`), under one muted line saying a new device only signs in. Under the code its QR code, black on white, up to 200px, with a muted line on how to scan it. Then an outline "Turn off", an outline "Share the link" and a solid "Sync now". Share opens the phone's share sheet with the family link, or copies it. Under them on the left sits a red outline "Turn off everywhere" pill (tap twice, like removing a child). A muted line says when it last synced or why it waits; screen readers read it out. A link with `#family=` opens a box like the Kids box: "Join this family?" with "Not now" and "Join". A new device that signs in to an account that keeps a family code gets the same box: "Join your family's sync?".
- **Grown-ups** (home page Settings, inside the For grown-ups fold, above Family sync; `src/loopy-sync.js`). A `c1` uppercase heading, a muted intro, then the one shared tick ("I am a grown-up and I agree to the privacy note"). Signed out: a full-width quiet "Sign in with Google" pill on `key` (the same quiet pill as the other buttons, not a white one) with Google's four-colour G (the only brand colours, kept in the same colours in every theme), a muted note on how it works, a centred muted "or leave your email without signing in", then the email box with its Save pill and the link tick. Signed in: a row with a round `c1` initial, "Signed in with Google" in bold `ink` and the email and date under it in muted text, the link tick only while sync is on and the keep tick is not on offer (or an email is linked already, so it can be untied), a second tick "Keep our family code with my account" (same look as the link tick, with a muted warning under it) only while the server has keeping on: with sync on it always shows (when this device is in another family it is unticked with a muted line under it, and ticking replaces the kept code), with sync off it shows only while a code is kept, ticked, so it can be removed, a muted line on what loopy keeps, then an outline "Sign out" and an outline red "Delete my account" (tap twice). Every gap is `--row-gap`. A result line (cancelled, not confirmed, not ready) sits under the box.
- **The welcome sheet** (home page, the very first visit in a browser only; `src/loopy-hello.js`). The Kids box (`kid-dialog`) with up to four steps and a row of 8px dots (`line`, the current one `c1`) under the buttons. Above the title a small uppercase `muted` tag: "Step 1 of 4", on step 2 "For grown-ups · Step 2 of 4". Step 1 "Hi! Who is playing?": the same name box, picture grid and age stepper as Add a child; an outline "Skip" and a solid "Next". Step 2 "Keep the stars on every device": a 44px `c1` shield outline beside a muted line, then two full-width pills, solid "Make a family code" and outline "I already have a code", and a small outline "Later" on the left. Make shows the code, its QR code and "Share the link" in place, then "Next". Step 3 "Sign in with Google?" (for grown-ups, optional, only with a sync server): the shield beside a muted line, then the same tick and quiet Google button as the sign-in card, and a small outline "Later" on the left. Step 4 "All set, Mia!": the child's picture at 4rem, a muted line, one full-width solid "Let's play!". It fits a 360 × 640 phone without scrolling. Shown once (`loopy.hello`), never on a device with anything saved, never after a `#family=` or `#load=` link, and only after `Loopy.keep` has checked IndexedDB.
- **The family code row** (home page, under the My stars meter, while no family code is set). A `quiz` card in `c1` with no minimum height: the shield, a `c1` uppercase tag "For grown-ups", a Fredoka 1.15rem line "Keep the stars on every device", a muted line, then right-aligned pills: outline "Not now" (hides it for today), outline "Join with a code" (the Join box in place) and solid "Turn on" (the code, its QR code and Share in place; the row goes on the next visit). Hidden when a `#family=` or `#load=` link opened the page, and when loopy has no sync server.
- **Use like an app** (home page Settings, the last part of the For grown-ups fold): a `c1` uppercase heading, one pill styled like Print worksheet ("Add loopy to the home screen" with an add-square icon, or "Install loopy on this computer" with a screen icon) and a muted line. When the browser offers its own install box, the pill opens it. Otherwise it opens a box like the Kids box with three numbered steps for the device, each with a 40px icon tile (`chip` background, `c1` icon). On Apple devices with stars, the box also shows the stars code with a Copy pill. The part is hidden when loopy runs from the home screen.

## 9. Prompt guide

Quick colors (Black theme): page #0a0a0c, card #16161b, text #f5f5f7, muted #a1a1ab, line #2a2a33, blue #5b9dff, orange #ff8a4c, green #3fd68a, purple #e070ff, yellow #ffd23f, right #3fd68a, wrong #ff6b6b.

Example prompts:

- "Add a new loopy game in `math/<game>/`. Use the theme variables, Lexend for text and the shared top bar with Settings behind ⚙. Fit one screen in portrait and landscape. English and German."
- "Make a multiple-choice answer grid like What Time Is It?: two columns, card color, 3px line border, radius 18px, big bold Lexend. Green when right, red when wrong, others fade."
- "Add a home page card for this game: 3px border and a `0 6px 0` shadow in its tone color, radius 24px, Fredoka title, uppercase age tag, and a go pill."

## The guide

The guide (`guide-src/`, live at `/loopy/guide/`) is a docs site, not a game, so it scrolls and has a side menu. It still looks like loopy:

- Black colors when the device is in dark mode, Sunny colors in light mode (`guide-src/src/styles/loopy.css`). The reader can switch.
- Fredoka for headings and Lexend for text, from the site's own `fonts/`.
- The real logo files (`logo-white.svg` on dark, `logo.svg` on light) in the top bar, and a green **Play loopy** button back to the games.
- The **For kids** box on each game page: a blue frame, numbered orange steps in big text, a green **Play it** button, and a picture of the game.

When a game's look changes, run `npm run screens --prefix guide-src` so its pictures match.

## Known gaps

- Each game page still has its own copy of some base styles (pad, problem card, top bar). Only themes, rewards, settings, the back button and the Last 5 pill are shared today.
- Some pages set light fallback colors in their own `:root`. The theme from `loopy.css` replaces them.
