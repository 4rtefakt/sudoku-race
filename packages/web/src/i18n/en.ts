import type { Difficulty, UnitKind } from "@sudoku-race/shared";
import type { Strings } from "./fr.js";

const NAME: Record<UnitKind, string> = { row: "row", col: "column", box: "box" };

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (ds: number[]) => (ds.length < 2 ? ds.join("") : `${ds.slice(0, -1).join(", ")} and ${ds.at(-1)}`);
const ordinal = (n: number) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${s}`;
};

export const en: Strings = {
  locale: "en-GB",
  appName: "Sudoku Race",
  tagline: "One sudoku a day, the same for everyone. Fastest of your friends wins.",
  loading: "Loading…",
  retry: "Try again",
  networkError: "The server isn't responding. Check your connection and try again.",
  home: "Home",
  friends: "Friends",
  settings: "Settings",
  help: "Help",
  close: "Close",
  cancel: "Cancel",
  save: "Save",
  saved: "Saved",
  copy: "Copy",
  copied: "Copied",
  share: "Share",
  you: "you",
  skipToGrid: "Skip to grid",

  today: "Today",
  archive: "Previous days",
  puzzleNumber: (n: number) => `#${n}`,
  difficulty: { easy: "Easy", medium: "Medium", hard: "Hard", expert: "Expert" } as Record<Difficulty, string>,
  dayStateDone: (time: string) => `solved in ${time}`,
  dayStateStarted: "started",
  dayStateNew: "not played yet",
  notYet: "This puzzle isn't out yet. Come back on the day!",
  noPuzzle: "No puzzle for this day.",
  pastDayNote: "A past day's puzzle: your time counts on that day's board.",

  startTitle: "Ready?",
  startHint: "The clock starts when you reveal the grid and never stops, even if you close the page: your time is wall-clock time.",
  start: "Reveal the grid",
  starting: "Here we go…",
  resume: "Resume",

  gridLabel: "Sudoku grid",
  cellLabel: (r: number, c: number, v: number, given: boolean, notes: number[]) =>
    `Row ${r + 1}, column ${c + 1}, ${v ? `${v}${given ? " (given)" : ""}` : notes.length ? `empty, notes ${notes.join(" ")}` : "empty"}`,
  keypad: "Number pad",
  digitLeft: (d: number, left: number) => `${d}, ${left} left`,
  undo: "Undo",
  redo: "Redo",
  erase: "Erase",
  notes: "Notes",
  notesOn: "Notes on",
  check: "Auto-check",
  checkHint: "Flags mistakes as you play: +10 s per duplicate, +30 s per wrong digit.",
  hint: "Hint",
  hintCost: "A hint costs 60 s; asking for the same hint again is free.",
  hintWrong: (d: number) => `This ${d} is not the right digit.`,
  hintReveal: (d: number) => `No simple deduction from here: the marked cell is a ${d}.`,
  hintHidden: (d, unit) => `In its ${NAME[unit]}, the ${d} has only one possible place left: the marked cell.`,
  hintNaked: (d) => `The marked cell can only be ${d}: the other eight digits are already in its row, column or box (highlighted).`,
  hintNakedAfter: (d) => `the marked cell has only one possible digit left, ${d}.`,
  hintBefore: (step, n) => (n > 1 ? `${n} finer eliminations come first. The last one: ${step}` : `A finer step comes first. ${step}`),
  hintStep: ({ technique, digits, unit, into }) => {
    const here = unit ? `this ${NAME[unit]}` : "";
    const d = digits[0];
    switch (technique) {
      case "lockedCandidates":
        return `Locked candidates: in ${here}, the ${d} can only go in the highlighted cells, all in the same ${NAME[into!]}, so it is ruled out from the rest of that ${NAME[into!]}.`;
      case "nakedPair":
        return `Pair: in ${here}, the two highlighted cells can only hold ${list(digits)}, so the other cells have neither.`;
      case "nakedTriple":
      case "nakedQuad":
        return `${technique === "nakedTriple" ? "Triple" : "Quad"}: in ${here}, the ${technique === "nakedTriple" ? "three" : "four"} highlighted cells can only hold ${list(digits)}, so the other cells have none of them.`;
      case "hiddenPair":
        return `Hidden pair: in ${here}, ${list(digits)} can only go in the two highlighted cells, which therefore hold nothing else.`;
      case "hiddenTriple":
      case "hiddenQuad":
        return `${technique === "hiddenTriple" ? "Hidden triple" : "Hidden quad"}: in ${here}, ${list(digits)} can only go in the ${technique === "hiddenTriple" ? "three" : "four"} highlighted cells, which therefore hold nothing else.`;
      case "xWing":
      case "swordfish": {
        const n = technique === "xWing" ? "two" : "three";
        const [from, to] = unit === "row" ? ["rows", "columns"] : ["columns", "rows"];
        return `${technique === "xWing" ? "X-wing" : "Swordfish"}: in these ${n} ${from}, the ${d} can only go in the highlighted cells, which fit in ${n} ${to}, so it is ruled out from the rest of those ${to}.`;
      }
      case "xyWing":
        return `XY-wing: the three highlighted cells have only two candidates each. Whatever goes in the one that sees the other two, one of those two is a ${d}, so a cell that sees both of them can't be ${d}.`;
      default:
        return "";
    }
  },
  hintThen: "Then:",
  hintPlace: (d: number) => `Place the ${d}`,
  hintErase: "Erase",
  hintClose: "OK",
  hintsCount: (n: number) => `${n} ${plural(n, "hint", "hints")}`,
  timer: "Timer",
  mistakes: (n: number) => `${n} ${plural(n, "mistake", "mistakes")}`,
  penalty: (ms: number) => `+${ms / 1000} s`,
  fullWithErrors: "The grid is full but has duplicates.",
  submitting: "Checking…",
  submitFailed: "Couldn't save your time. Try again.",
  wrongGrid: "The server doesn't accept this grid.",

  solvedTitle: "Solved!",
  yourTime: "Your time",
  withPenalty: (ms: number, errors: number, hints: number) =>
    `including ${ms / 1000} s penalty (${[errors ? `${errors} ${plural(errors, "mistake", "mistakes")}` : "", hints ? `${hints} ${plural(hints, "hint", "hints")}` : ""].filter(Boolean).join(", ")})`,
  rankAmong: (rank: number, n: number) => (n <= 1 ? "Add friends to compare times." : `${ordinal(rank)} of ${n}`),
  challenge: "Challenge a friend",
  challengeText: (n: number, time: string) => `Sudoku Race #${n}: ${time}. Can you beat it?`,
  challengeOpen: (n: number) => `Sudoku Race #${n}: race me on this puzzle?`,
  shareResult: "Share my time",
  shareImage: "Image",
  imageSaved: "Image saved",
  resultText: (n: number, date: string, time: string, diff: string) => `Sudoku Race #${n} (${date}, ${diff}): ${time}`,
  linkCopied: "Link copied to clipboard",

  board: "Leaderboard",
  boardEmpty: "Nobody has solved this one yet.",
  boardNoFriends: "Add friends to compare your times.",
  addFriends: "Add friends",
  waiting: "Not finished yet:",
  inProgress: "playing",
  mistakesShort: (n: number) => `${n} err.`,
  hintsShort: (n: number) => `${n} hint${n === 1 ? "" : "s"}`,

  season: "This week's season",
  seasonHint: "Each day: 3 points for the fastest, 2 for second, 1 for everyone who finishes.",
  points: (n: number) => `${n} pt${n === 1 ? "" : "s"}`,
  weekdaysShort: ["M", "T", "W", "T", "F", "S", "S"],

  duelTitle: (name: string) => `Duel with ${name}`,
  duelIntro: (name: string) => `${name} challenges you on this puzzle. Same grid, best time wins.`,
  duelAdded: (name: string) => `${name} is now in your friends.`,
  duelTheirTime: (name: string, time: string) => `${name}: ${time}`,
  duelNotYet: (name: string) => `${name} hasn't finished yet.`,
  duelWin: "You win the duel!",
  duelLose: (name: string) => `${name} wins this duel.`,
  duelTie: "A perfect tie!",
  duelReply: "Send the challenge back",
  duelReplyHint: (name: string) => `So ${name} can see your time, send them your link.`,
  duelSelf: "This is your own challenge link: send it to a friend.",
  duelUnknown: "This challenge link isn't valid.",

  friendsTitle: "Your friends",
  friendsIntro: "The leaderboard only shows you and the players you've added. There is no global board.",
  yourCode: "Your friend code",
  inviteLink: "Your invite link",
  inviteHint: "Whoever opens this link adds you to their list. Add them back to see their time.",
  inviteText: "Add me on Sudoku Race and let's compare times:",
  addByCode: "Add with a code",
  codePlaceholder: "6-character code",
  add: "Add",
  invalidCode: "Invalid code: 6 letters or digits.",
  unknownCode: "No player with this code.",
  selfCode: "That's your own code.",
  alreadyFriend: (name: string) => `${name} is already in your list.`,
  friendAdded: (name: string) => `${name} added.`,
  noFriends: "You haven't added anyone yet. Send your link or enter a friend's code.",
  mutual: "you follow each other",
  notMutual: "hasn't added you yet",
  remove: "Remove",
  removeConfirm: (name: string) => `Remove ${name} from your friends?`,

  boardGuest: "Your and your friends' leaderboard will show up here once you play.",
  duelAnonTitle: "A challenge awaits",
  duelAnon: "A friend challenges you on this puzzle: same grid, best time wins.",
  duelAccept: "Take the challenge",
  inviteAnon: "A player invites you to compare times on Sudoku Race.",
  inviteAccept: "Accept the invitation",
  showMyCode: "Show my code",

  addTitle: "New friend",
  addDone: (name: string) => `${name} is in your list: their time now shows on your board.`,
  addBack: "You'll show up on their board once they add you too: send them your link.",
  sendMyLink: "Send my link",
  play: "Play",

  settingsTitle: "Settings",
  pseudo: "Nickname",
  pseudoHint: "Up to 20 characters. Visible to your friends.",
  badPseudo: "Nickname is empty or too long.",
  language: "Language",
  theme: "Theme",
  themeAuto: "Auto",
  themeLight: "Light",
  themeDark: "Dark",
  checkDefault: "Auto-check",
  checkDefaultHint: "Flags duplicates and wrong digits while you play, at 10 s per duplicate and 30 s per wrong digit.",
  bigNotes: "Big notes",
  bigNotesHint: "Larger, easier-to-read notes in the grid.",
  digitFirst: "Digit first",
  digitFirstHint: "Pick a digit on the pad, then tap the cells to put it in (tap a placed digit again to clear it). Faster on a phone.",
  boxKeypad: "Box-aware pad",
  boxKeypadHint: "Dims the digits already placed in the selected cell's 3 × 3 box.",
  inputTitle: "Input",
  longPressHint: "Tip: long-press a digit on the pad to write a note.",
  transfer: "Switch device",
  transferIntro: "No account: your profile lives in this secret code. Keep it to get your profile back on another device or after clearing your browser.",
  showCode: "Show my transfer code",
  hideCode: "Hide",
  transferWarning: "Don't share it with anyone: it gives access to your profile.",
  qrHint: "Scan this QR code with your other device's camera.",
  restore: "Restore a profile",
  restoreHint: "Paste the transfer code (or link) from your other device.",
  restorePlaceholder: "Transfer code",
  restoreButton: "Restore",
  restoreInvalid: "Invalid transfer code.",
  restoreUnknown: "This code doesn't match any profile.",
  restoreConfirm: (name: string) => `Use the profile “${name}” on this device? This browser's current profile will be replaced (keep its code if you want it back).`,
  restoreSame: "This is already this device's profile.",
  restoreDone: (name: string) => `Profile “${name}” restored.`,
  restoreTitle: "Restore profile",
  confirm: "Confirm",

  // Navigation
  stats: "Stats",
  techniques: "Techniques",
  calendar: "Calendar",
  tutorial: "Tutorial",

  // Techniques
  techniquesTitle: "Techniques",
  techniquesIntro: "Every puzzle can be solved without guessing. These are the deductions each level needs; a level also uses those of the levels before it. The examples come from real puzzles, at the moment the technique is needed.",
  candidatesNote: "Small digits are candidates: what is still possible in each cell. Highlighted cells carry the reasoning, the outlined cell is the one that moves forward, and struck candidates are eliminated.",
  levelIntro: {
    easy: "Monday and Tuesday: singles are enough.",
    medium: "Wednesday and Thursday: locked candidates and pairs.",
    hard: "Friday and Saturday: triples and X-wing.",
    expert: "Sunday: XY-wing, swordfish and, very rarely, quads.",
  } as Record<Difficulty, string>,
  techniqueName: {
    hiddenSingle: "Hidden single",
    nakedSingle: "Naked single",
    lockedCandidates: "Locked candidates",
    nakedPair: "Pair",
    hiddenPair: "Hidden pair",
    nakedTriple: "Triple",
    hiddenTriple: "Hidden triple",
    xWing: "X-wing",
    xyWing: "XY-wing",
    swordfish: "Swordfish",
  } as Record<string, string>,
  techniqueRule: {
    hiddenSingle: "In a row, column or box, a missing digit that has only one possible cell left goes there.",
    nakedSingle: "A cell where every digit but one is ruled out (already in its row, column or box) takes the one left.",
    lockedCandidates: "If every possible place for a digit in a box is on the same row (or column), it is ruled out from the rest of that row. And the other way round: if all its places on a row are in the same box, it is ruled out from the rest of the box.",
    nakedPair: "Two cells of the same row, column or box that have the same two candidates only share those two digits: the other cells lose them.",
    hiddenPair: "If two digits of a row, column or box have the same two possible places only, those two cells have no other candidate.",
    nakedTriple: "Same idea with three cells that only have three candidates between them (each may have just two): the other cells lose them. The very rare quad does the same with four.",
    hiddenTriple: "Three digits that have the same three possible places only fill them all: those cells lose their other candidates.",
    xWing: "On two rows, a digit has only two places, in the same two columns. It will take two opposite corners of the rectangle, so the other cells of those two columns lose it. Same thing with rows and columns swapped.",
    xyWing: "A pivot cell has two candidates, X and Y. It sees an XZ cell and a YZ cell. Whether the pivot is X or Y, one of the two is a Z: any cell that sees them both loses the Z.",
    swordfish: "An X-wing with three: on three rows, a digit's places fit in three columns; the other cells of those columns lose it.",
  } as Record<string, string>,
  example: "Example:",

  // Tutorial
  tutorialTitle: "Tutorial",
  tutorialIntro: "A nearly full grid to learn how to find a digit. No clock, nothing counts.",
  tutorialRule1: "The rule: every row, every column and every 3 × 3 box holds the digits 1 to 9, once each.",
  tutorialRule2: "You never guess: there is always a cell you can fill for certain. Here are the two ways to find it.",
  tutorialStep: (n: number) => `Step ${n} of 2`,
  tutorialAct: (d: number) => `Tap the marked cell, then ${d} on the pad.`,
  tutorialFree: "Well done! Now finish the grid. The Hint button helps if you get stuck (it's free here).",
  tutorialWrong: "Not quite: that digit isn't the right one. Erase it and look at its row, column and box again.",
  tutorialDone: "Bravo, grid solved: you know how to play!",
  tutorialPlay: "Play today's puzzle",
  tutorialRestart: "Start over",
  tutorialPrompt: "First time? The tutorial takes a minute.",
  tutorialOpen: "Open the tutorial",
  later: "Later",

  // Stats
  statsTitle: "Your stats",
  statsIntro: "Totals and times, no streaks to keep.",
  statSolved: "Puzzles solved",
  statStarted: "Started",
  statTotal: "Total time",
  statClean: "No help",
  statCleanHint: "no flagged mistake, no hint",
  statWins: "First",
  statWinsHint: "in your circle, with at least two",
  statsByLevel: "By level",
  colLevel: "Level",
  colSolved: "Solved",
  colBest: "Best",
  colAvg: "Average",
  colMedian: "Median",
  h2hTitle: "Head to head",
  h2hRecord: (w: number, l: number, ties: number) => `${w} – ${l}${ties ? ` · ${ties} ${plural(ties, "tie", "ties")}` : ""}`,
  h2hGap: (time: string, ahead: boolean) => (ahead ? `${time} ahead on average` : `${time} behind on average`),
  h2hNote: "Your wins – your losses, on the puzzles you both finished.",
  colFriends: "Friends",
  statsFriendsNote: "Median: half your puzzles go faster, and a puzzle left open for hours doesn't skew it. Friends: median of the players you added, at that level.",
  statsRecent: "Recent puzzles",
  rankOf: (rank: number, of: number) => (of > 1 ? `${ordinal(rank)} of ${of}` : "solo"),
  statsEmpty: "Solve your first puzzle to see your stats.",

  // Calendar
  calendarTitle: "Calendar",
  calendarMonthDone: (done: number, total: number) => `${done} of ${total} solved`,
  calendarPrev: "Previous month",
  calendarNext: "Next month",
  calendarLegend: "The bar on top of each day shows the level. Time: solved; …: started.",
  allDays: "All",

  // Practice
  practice: "Practice",
  practiceTitle: "Practice",
  practiceIntro: "Extra puzzles, as many as you like, at the level you pick. Nothing counts: no leaderboard, no season. Hints cost their time as usual.",
  practiceNew: "New puzzle",
  practiceSkip: "Skip to another puzzle",
  practiceGenerating: "Preparing a puzzle…",
  practiceFailed: "Couldn't prepare a puzzle.",
  practiceBest: (time: string) => `Your best time at this level: ${time}.`,
  practiceRecord: "New record at this level!",
  practiceCta: (level: string) => `Practice (${level})`,

  // Install
  installTitle: "Install the app",
  installHint: "Add Sudoku Race to your home screen: it opens full screen, like an app, and the grid gets more room.",
  installButton: "Install",
  installIos: "On iPhone or iPad: Safari's Share button, then \"Add to Home Screen\".",
  installOther: "In the browser menu: \"Install app\" or \"Add to Home screen\".",
  installDone: "Sudoku Race is installed on this device.",

  helpTitle: "How to play",
  helpRules: "Fill the grid so every row, every column and every 3 × 3 box contains the digits 1 to 9 exactly once. Every puzzle has a single solution.",
  helpScoring: "Your score is your time, from the moment you reveal the grid to the last cell. Auto-check flags mistakes: 10 s per duplicate, 30 s per digit that doesn't match the solution (10 s if it is also a duplicate). Each hint adds 60 s.",
  helpWeek: "Monday and Tuesday easy, Wednesday and Thursday medium, Friday and Saturday hard, Sunday expert. Past puzzles stay playable.",
  helpKeys: [
    ["1 – 9", "enters the digit (or a note in notes mode)"],
    ["Shift + digit", "toggles a note"],
    ["N", "toggles notes mode"],
    ["Arrows", "move the selection"],
    ["Backspace, Del, 0", "clear the cell"],
    ["Ctrl + Z, U", "undo"],
    ["Ctrl + Y, Ctrl + Shift + Z, R", "redo"],
  ],
  footer: "No account, no ads, no streaks to keep.",
};
