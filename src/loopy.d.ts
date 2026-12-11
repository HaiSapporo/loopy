// What the shared script gives every page: window.Loopy. Plain JavaScript in src/ is checked against this
// file by TypeScript (checkJs; tools/build/tsconfig.json), so a wrong call to Loopy.* fails in seconds instead
// of in the play test. This file is never served and never built; it is only for the check and for anyone
// (or any coding agent) who wants to see the whole API on one page.
//
// How to read it: `?` means the part is only there after its block in src/loopy.js ran, or after Loopy.load()
// fetched the lazy part (loopy-backup.js, loopy-sync.js, ...). Pages call the parts in document order, so
// the check does not insist on null checks (strictNullChecks is off). Add a member here when you add one
// to Loopy, in the same pull request. Keep every type honest: `any` only where the real shape varies.

type Lang = "en" | "de";
type Strings = { [key: string]: string };
type Detail = { [key: string]: any };

/** A problem a game makes with Loopy.fresh / Loopy.retry.fresh: `key` names the question so it does not repeat. */
interface Problem {
  key: string;
  [field: string]: any;
}

interface LoopyStore {
  /** The current child's value under `k` (a plain "game.setting" key, prefixed per child inside). */
  get(k: string): string | null;
  set(k: string, v: string): void;
  remove(k: string): void;
  /** Runs `fn(text)` when another window of loopy saves this child's key `k`. */
  watch(k: string, fn: (text: string) => void): void;
}

interface LoopyKid {
  id: any;
  name: string;
  pic: string;
  age?: number;
  [field: string]: any;
}

interface LoopyKids {
  PICS: string[];
  MAX: number;
  cleanName(name: any): string;
  /** True when no child was ever saved on this device (the first visit). */
  fresh: boolean;
  list(): LoopyKid[];
  current(): LoopyKid;
  label(k: LoopyKid): string;
  use(id: any): void;
  pick(id: any): void;
  key(id: any, k: string): string;
  /** A new child; gives the new id. */
  create(name: string, pic?: string): any;
  add(name: string, pic?: string, age?: number): void;
  /** A child's age in years (3 to 16), whoever is playing. */
  ageOf(id: any): number;
  /** Renames a child, changes the picture and, when age is given and changed, the age. */
  edit(id: any, name: string, pic?: string, age?: number): void;
  remove(id: any): void;
  [member: string]: any;
}

interface LoopyRewards {
  BADGES: any[];
  STAR_PATH: string;
  /** { stars, best: {game: streak}, played, brave, ... } as saved for the child. */
  get(): any;
  clean(raw: any): any;
  /** Two copies of a child's rewards made one: stars add up device by device, nothing is counted twice. */
  join(mine: any, got: any): any;
  last(): any;
  badgeFor(stars: number): any;
  nextBadge(stars: number): any;
  confetti(amount?: number): void;
  /** The big cheer card: a title, a line under it, big or small, and its buttons [{label, fn}]. */
  celebrate(title: string, text?: string, big?: boolean, buttons?: { label: string; fn?: () => void }[], calm?: boolean): void;
  extra(): any;
  bestStreak(): number;
  played(): any;
  /** A wrong answer: no star, the streak ends. `detail` is the game's rebuild note for Try again. */
  wrong(game: string, detail?: Detail): void;
  /** A right answer: one star, the streak grows, badges and the day may follow. */
  correct(game: string, streak?: number, harder?: any, kind?: string): void;
  [member: string]: any;
}

interface LoopyLevels {
  /** The game's ladder: one name per level (a string key for Loopy.t or a function), get() the level the saved
   *  settings mean, set(i) saves level i, base() the level the age picker starts at. */
  init(opts: { names: (string | (() => string))[]; get: () => number; set: (i: number) => void; base?: () => number; /** true: no buttons on a level-up (a toast), no "a bit easier" offer (Little games). */ quiet?: boolean; [option: string]: any }): any;
  render(): void;
  harder(game?: string): any;
  up(game: string): void;
  seen(game?: string): any;
  ripe(game: string): any;
  get(): any;
  stuck(game: string): any;
  offer(kind: string): void;
  [member: string]: any;
}

interface LoopyDaily {
  BADGES: any[];
  clean(raw: any): any;
  get(): { [field: string]: any };
  /** Only Today's 10 calls this: a finished round is the one thing that counts a day. */
  finish(): void;
  [member: string]: any;
}

interface LoopyLog {
  MAX_WRONG: number;
  clean(raw: any): any;
  get(): { days: { [day: string]: { [game: string]: any } }; [field: string]: any };
  add(game: string, ok: boolean, detail?: Detail): void;
  clear(): void;
  byKind(days: any, game?: string): any;
  kind(op: string, a: number, b: number): string;
  timeKind(m: number): string;
  practise(): any;
  hint?: any;
  [member: string]: any;
}

interface LoopyRetry {
  DAYS: number;
  list(): any[];
  game(): string | null;
  /** The game's next problem: a pending mistake first, then a fresh one from `make` (see Loopy.fresh). */
  fresh(game: string, recent: any[], make: () => Problem, rebuild?: (note: Detail) => Problem | null, keep?: number): Problem;
  opened(): boolean;
  hand(game: string, note: Detail): void;
  fixed(game: string): void;
  missed(game: string, detail: Detail): void;
  [member: string]: any;
}

interface LoopyRecent {
  KEEP: number;
  clean(raw: any): any;
  get(game: string): number[];
  add(game: string, ok: boolean): void;
  clear(game: string): void;
  [member: string]: any;
}

interface LoopySpeech {
  /** The Read aloud pill: host gets the button, text() is read on a tap, lang() the voice's language. */
  question(o: { host: HTMLElement; text: () => string; lang?: () => string; inline?: boolean; [option: string]: any }): void;
  toggle(o?: any): void;
  read(): void;
  /** Says text now with the voice for loopy's language (does nothing when the device has no voice). Call it from a tap. */
  say(text: string): void;
  [member: string]: any;
}

/** Little mode (ages 3 to 5). The first part is in loopy.js; ui, build and gate come with loopy-little.js (Loopy.load("little"), or a script tag in a Little game). */
interface LoopyLittle {
  KEY: string;
  /** Little mode is on for the child playing: age 5 or less, and "on" saved (or nothing saved and age 4 or less). */
  on(): boolean;
  /** The saved choice, "on" or "off", or null (by age). */
  saved(): "on" | "off" | null;
  /** True while a grown-up has the grown-up view open (about ten minutes, this tab). */
  grown(): boolean;
  /** Milliseconds left of the grown-up view (0 when it is not open). */
  left(): number;
  /** True on the home page. */
  isHome: boolean;
  /** Saves "on" or "off" for the child playing; the home page reloads when its look changes. */
  set(v: "on" | "off"): void;
  /** Loads little.css and resolves when it is in. */
  ready?: Promise<void>;
  /** The home page calls it: builds the Little home from the games list. pic(g) is the picture (svg text), name(g) the title. */
  build?(o: { games: any[]; pic(g: any): string; name(g: any): string }): Promise<void>;
  /** The grown-up gate: hold the ring 3 seconds, then onOpen() runs. */
  gate?(onOpen?: () => void): void;
  /** The grown-up view: the normal home with Settings open. */
  openGrown?(): void;
  ui?: LoopyLittleUi;
}

interface LoopyLittleUi {
  /** A big pulsing speaker button in host. The first tap lets the page speak and reads textFn(). read() reads it again
   *  by itself (after the first tap, and only while the sound is on); say(text) reads other text the same way. */
  speaker(host: HTMLElement, textFn: () => string): { btn: HTMLButtonElement; read(): void; say(text: string): void };
  /** n dots in host; set(k) fills the first k. */
  dots(host: HTMLElement, n: number): { box: HTMLElement; set(k: number): void };
  /** A happy burst for a right answer. text, if given, is read when the voice is on. */
  cheer(text?: string): void;
  /** Fades a wrong answer (never red). soft(btn, true) puts it back. */
  soft(btn: HTMLElement, off?: boolean): void;
  /** True when this device has no voice (the page works with pictures only). */
  noVoice(): boolean;
}

interface LoopySound {
  play(name: string): void;
  isOn(): boolean;
}

interface LoopyKeep {
  db: boolean;
  persisted: boolean;
  done: boolean;
  soon(): void;
  [member: string]: any;
}

interface LoopyBackup {
  /** light: true or 1 leaves out old history for a shorter code, 2 leaves out more (the QR code). */
  exportCode(only?: any, light?: boolean | 1 | 2, bare?: boolean): any;
  importCode(code: string, opts?: any): any;
  peek(code: string): any;
  joinKids?(from: number, to: number): any;
  reconcile?(opts?: { sync?: boolean }): any;
  apart?(a: number, b: number): any;
  undo?(): any;
  link(code: string): string;
  /** The QR code of `text` as { n: modules per side, path: an SVG path, v: version }, or null when it does not fit. */
  qr?(text: string, maxVersion?: number): any;
  MAX_CODE: number;
  [member: string]: any;
}

interface LoopySync {
  state(): any;
  listen(f: (state: any) => void): void;
  clean(raw: any): any;
  create(): Promise<any>;
  join(code: string): Promise<any>;
  off(forget?: boolean): Promise<any>;
  now(): Promise<any>;
  settings(box: HTMLElement): void;
  panel(box: HTMLElement, mode: "create" | "join"): void;
  share(): void;
  touch(box: HTMLElement): void;
  /** The tick, the Google button and a line. back: true returns to the game on screen; tick: a checkbox the page has already. null when no way to sign in is on. */
  signinPart(o?: { back?: boolean; tick?: HTMLInputElement; why?: "report" }): HTMLElement | null;
  /** The signed-in grown-up of this device ({ m: email, s: session }), or null. */
  account(): { m: string; s: string } | null;
  /** The sync server said 401 for session s: this device forgets it. */
  forget(s: string): void;
  /** The sign-in card of loopykids.de (loopy.js calls it when one is due). Signed in: it only moves the next ask 40 answers on. Nothing returned. */
  gate(mode: "soft" | "hard"): void;
  [member: string]: any;
}

/** Loopy.worksheet(options) builds the printable sheet; Loopy.worksheet.state is where loopy-sheet.js reads it. */
type LoopyWorksheet = ((o: { [option: string]: any }) => any) & { state?: any };

interface Loopy {
  // Languages
  /** "en" or "de" */
  lang: string;
  addStrings(d: { en?: Strings; de?: Strings }): void;
  /** The text for `key` in loopy's language, with `{name}` parts filled from `vars`. Unknown keys come back as they are. */
  t(key: string, vars?: { [name: string]: any }): string;
  /** A number the way the language writes it (1,000 or 1.000). */
  num(n: number): string;
  /** The sign for "add", "sub", "mul" or "div" as the school writes it: × and ÷ in English, · and : in German. */
  sign(op: string): string;
  /** A saved sum (a mistake on the Try again card, kept with × and ÷) rewritten in this language's signs. */
  signs(text: any): any;
  /** Writes a sum into el with each sign in a span.op (span.op.dot for the German ·), so the card can colour it. */
  sum(el: HTMLElement, text: string): HTMLElement;
  setLang(l: string): void;

  // Small helpers
  /** A new element: Loopy.el("button", "kid-btn", "Dio"). cls and text may be left out. */
  el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K];
  el(tag: string, cls?: string, text?: string): HTMLElement;
  /** `n` as a whole number from 0 to `max`, or 0 for anything else (for values read from storage). */
  whole(n: any, max: number): number;
  GAMES: string[];
  /** The next problem that is not in `recent` (the last `keep`, default 10): `make` is called until it finds one. */
  fresh(recent: any[], make: () => Problem, keep?: number): Problem;
  dayKey(daysAgo?: number): string;
  /** Where loopy.js was loaded from, with a trailing slash. Pages load their parts from here. */
  root: string;
  /** Fetch a lazy part once: Loopy.load("backup") gives loopy-backup.js. */
  load(name: string): Promise<void>;
  /** The real loopy logo as inline SVG, for every print and the back button. */
  logo(cls?: string, ids?: string): string;
  /** The Next button shows only after an answer; call it on every answer and on every new question. */
  nextButton(btn: HTMLElement | null, answered: boolean): void;
  syncHost: string;
  syncPage?: string;

  // The child playing and what is saved
  store: LoopyStore;
  kids: LoopyKids;
  keep?: LoopyKeep;
  last: { get(): string | null; clean(raw: any): string | null; [member: string]: any };
  /** The age from the birth date loopy assumes when nothing is set (August 2018). */
  defaultAge(): number;
  getAge(): number;
  /** "Age 8", and "Age 16+" for 16, the top step (16 and older). */
  ageText(n: number): string;
  setAge(n: number): void;

  // Sound, speech, stars and levels
  sound: LoopySound;
  speech: LoopySpeech;
  little: LoopyLittle;
  rewards: LoopyRewards;
  levels: LoopyLevels;
  daily: LoopyDaily;
  log: LoopyLog;
  retry: LoopyRetry;
  recent: LoopyRecent;
  hint: { done(): void; fresh(): boolean; hide?(): void; [member: string]: any };
  worksheet: LoopyWorksheet;

  // Lazy parts (after Loopy.load)
  backup: LoopyBackup;
  /** The Report a problem box (loopy-report.js). resume() opens it again at step 2 after Google (true), or does nothing (false). */
  report?: { open(o?: any): void; snap(): any; resume(): boolean };
  sheet?: { fill(o?: any): void };
  install?: { open(o?: any): void };
  sync?: LoopySync;
  hello?: { read(): any; start(o?: any): void };
  levelsTable?: any;
  /** { at, of, base, name }: the level a child of `age` starts `game` on (loopy-levels.js). */
  levelOf?(game: string, age: number): any;
}

interface Window {
  Loopy: Loopy;
  webkitAudioContext?: typeof AudioContext;
}

interface Navigator {
  /** iPhone and iPad Safari: true inside the home screen app. */
  standalone?: boolean;
}

declare var Loopy: Loopy;
