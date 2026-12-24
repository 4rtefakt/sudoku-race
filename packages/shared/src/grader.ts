import { boxOf, CELLS, colOf, PEERS, rowOf, UNITS } from "./sudoku.js";

/**
 * Résolution « à la main » : on applique toujours la technique la plus simple
 * qui fait avancer la grille, et la difficulté est celle de la plus dure dont
 * on a eu besoin. Une grille que ces techniques ne suffisent pas à finir est
 * jugée trop dure (niveau null) : elle demanderait des essais-erreurs.
 *
 *   1 facile     singletons nus et cachés
 *   2 moyen      candidats verrouillés, paires nues et cachées
 *   3 difficile  triplets nus et cachés, X-wing
 *   4 expert     quadruplets nus et cachés, XY-wing, swordfish
 */
export type Level = 1 | 2 | 3 | 4;

export type Technique =
  | "hiddenSingle"
  | "nakedSingle"
  | "lockedCandidates"
  | "nakedPair"
  | "hiddenPair"
  | "nakedTriple"
  | "hiddenTriple"
  | "xWing"
  | "nakedQuad"
  | "hiddenQuad"
  | "xyWing"
  | "swordfish";

export type UnitKind = "row" | "col" | "box";

/** Une étape de résolution, gardée pour expliquer un indice. */
export interface StepTrace {
  technique: Technique;
  /** cases qui portent le raisonnement : l'unité, la paire, les cases du X-wing… (XY-wing : pivot d'abord) */
  cells: number[];
  /** cases changées : chiffre posé ou candidats retirés */
  targets: number[];
  /** chiffres en jeu (XY-wing : le chiffre éliminé) */
  digits: number[];
  /** ligne, colonne ou carré où l'on raisonne (X-wing et swordfish : les lignes ou les colonnes de départ) */
  unit?: UnitKind;
  /** candidats verrouillés : l'autre unité, celle dont le chiffre est exclu */
  into?: UnitKind;
}

const ALL = 0x3fe;
const bit = (d: number) => 1 << d;
const unitKind = (u: number): UnitKind => (u < 9 ? "row" : u < 18 ? "col" : "box");
/** Les carrés d'abord : c'est là qu'un singleton caché se voit le mieux. */
const BOXES_FIRST = [...UNITS.keys()].sort((a, b) => Number(b >= 18) - Number(a >= 18) || a - b);

export function popcount(m: number): number {
  let n = 0;
  while (m) {
    m &= m - 1;
    n++;
  }
  return n;
}

export function digitsOf(mask: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (mask & (1 << d)) out.push(d);
  return out;
}

class Board {
  v: number[];
  c: number[];
  /** étapes suivies (seulement quand on prépare un indice) */
  trace: StepTrace[] | null = null;
  constructor(values: readonly number[]) {
    this.v = [...values];
    this.c = new Array<number>(CELLS).fill(0);
    for (let i = 0; i < CELLS; i++) {
      if (this.v[i]) continue;
      let m = ALL;
      for (const p of PEERS[i]!) if (this.v[p]) m &= ~bit(this.v[p]!);
      this.c[i] = m;
    }
  }
  place(i: number, d: number) {
    this.v[i] = d;
    this.c[i] = 0;
    for (const p of PEERS[i]!) this.c[p]! &= ~bit(d);
  }
  /** Retire `mask` des candidats de i ; vrai si quelque chose a changé. */
  drop(i: number, mask: number): boolean {
    if (this.v[i] || !(this.c[i]! & mask)) return false;
    this.c[i]! &= ~mask;
    return true;
  }
  full(): boolean {
    return this.v.every((x) => x !== 0);
  }
  /** Case vide sans candidat : la grille est impossible. */
  stuck(): boolean {
    return this.v.some((x, i) => !x && this.c[i] === 0);
  }
}

function* combos<T>(items: readonly T[], k: number, start = 0, acc: T[] = []): Generator<T[]> {
  if (acc.length === k) {
    yield acc;
    return;
  }
  for (let i = start; i <= items.length - (k - acc.length); i++) {
    acc.push(items[i]!);
    yield* combos(items, k, i + 1, acc);
    acc.pop();
  }
}

function nakedSingle(b: Board): boolean {
  for (let i = 0; i < CELLS; i++) {
    if (!b.v[i] && popcount(b.c[i]!) === 1) {
      const d = digitsOf(b.c[i]!)[0]!;
      b.trace?.push({ technique: "nakedSingle", cells: PEERS[i]!.filter((p) => b.v[p]), targets: [i], digits: [d] });
      b.place(i, d);
      return true;
    }
  }
  return false;
}

function hiddenSingle(b: Board): boolean {
  for (const k of BOXES_FIRST) {
    const u = UNITS[k]!;
    for (let d = 1; d <= 9; d++) {
      let at = -1;
      let n = 0;
      for (const i of u) {
        if (b.v[i] === d) {
          n = -1;
          break;
        }
        if (b.c[i]! & bit(d)) {
          at = i;
          n++;
        }
      }
      if (n === 1) {
        b.trace?.push({ technique: "hiddenSingle", cells: [...u], targets: [at], digits: [d], unit: unitKind(k) });
        b.place(at, d);
        return true;
      }
    }
  }
  return false;
}

/** Pointage (région → ligne/colonne) et revendication (ligne/colonne → région). */
function lockedCandidates(b: Board): boolean {
  for (const [k, u] of UNITS.entries()) {
    for (let d = 1; d <= 9; d++) {
      const cells = u.filter((i) => b.c[i]! & bit(d));
      if (cells.length < 2) continue;
      const others: number[] = [];
      if (cells.every((i) => rowOf(i) === rowOf(cells[0]!))) others.push(rowOf(cells[0]!));
      if (cells.every((i) => colOf(i) === colOf(cells[0]!))) others.push(9 + colOf(cells[0]!));
      if (cells.every((i) => boxOf(i) === boxOf(cells[0]!))) others.push(18 + boxOf(cells[0]!));
      // deux cases au moins : elles ne partagent qu'une autre unité que u
      const o = others.find((x) => x !== k);
      if (o === undefined) continue;
      const targets = UNITS[o]!.filter((i) => !u.includes(i) && b.drop(i, bit(d)));
      if (targets.length) {
        b.trace?.push({ technique: "lockedCandidates", cells, targets, digits: [d], unit: unitKind(k), into: unitKind(o) });
        return true;
      }
    }
  }
  return false;
}

function nakedSubset(k: number, technique: Technique) {
  return (b: Board): boolean => {
    for (const [n, u] of UNITS.entries()) {
      const empty = u.filter((i) => !b.v[i] && popcount(b.c[i]!) <= k);
      if (empty.length < k) continue;
      for (const set of combos(empty, k)) {
        let union = 0;
        for (const i of set) union |= b.c[i]!;
        if (popcount(union) !== k) continue;
        const targets = u.filter((i) => !set.includes(i) && b.drop(i, union));
        if (targets.length) {
          b.trace?.push({ technique, cells: [...set], targets, digits: digitsOf(union), unit: unitKind(n) });
          return true;
        }
      }
    }
    return false;
  };
}

function hiddenSubset(k: number, technique: Technique) {
  return (b: Board): boolean => {
    for (const [n, u] of UNITS.entries()) {
      const placed = new Set(u.map((i) => b.v[i]));
      const digits: number[] = [];
      const where = new Map<number, number[]>();
      for (let d = 1; d <= 9; d++) {
        if (placed.has(d)) continue;
        const cells = u.filter((i) => b.c[i]! & bit(d));
        if (cells.length >= 1 && cells.length <= k) {
          digits.push(d);
          where.set(d, cells);
        }
      }
      if (digits.length < k) continue;
      for (const set of combos(digits, k)) {
        const cells = new Set(set.flatMap((d) => where.get(d)!));
        if (cells.size !== k) continue;
        let keep = 0;
        for (const d of set) keep |= bit(d);
        const targets = [...cells].filter((i) => b.drop(i, ALL & ~keep));
        if (targets.length) {
          b.trace?.push({ technique, cells: [...cells], targets, digits: [...set], unit: unitKind(n) });
          return true;
        }
      }
    }
    return false;
  };
}

/** X-wing (k = 2) et swordfish (k = 3), sur les lignes puis sur les colonnes. */
function fish(k: number, technique: Technique) {
  return (b: Board): boolean => {
    for (let d = 1; d <= 9; d++) {
      for (const byRow of [true, false]) {
        const at = (line: number, pos: number) => (byRow ? line * 9 + pos : pos * 9 + line);
        const lines: { line: number; mask: number }[] = [];
        for (let line = 0; line < 9; line++) {
          let mask = 0;
          for (let pos = 0; pos < 9; pos++) if (b.c[at(line, pos)]! & bit(d)) mask |= 1 << pos;
          const n = popcount(mask);
          if (n >= 2 && n <= k) lines.push({ line, mask });
        }
        if (lines.length < k) continue;
        for (const set of combos(lines, k)) {
          let union = 0;
          for (const l of set) union |= l.mask;
          if (popcount(union) !== k) continue;
          const base = new Set(set.map((l) => l.line));
          const targets: number[] = [];
          for (let line = 0; line < 9; line++) {
            if (base.has(line)) continue;
            for (let pos = 0; pos < 9; pos++) if (union & (1 << pos) && b.drop(at(line, pos), bit(d))) targets.push(at(line, pos));
          }
          if (targets.length) {
            const cells = set.flatMap((l) => Array.from({ length: 9 }, (_, pos) => pos).filter((pos) => l.mask & (1 << pos)).map((pos) => at(l.line, pos)));
            b.trace?.push({ technique, cells, targets, digits: [d], unit: byRow ? "row" : "col" });
            return true;
          }
        }
      }
    }
    return false;
  };
}

/** XY-wing : pivot {a,b}, pinces {a,z} et {b,z} qu'il voit ; z sort des cases qui voient les deux pinces. */
function xyWing(b: Board): boolean {
  for (let p = 0; p < CELLS; p++) {
    if (b.v[p] || popcount(b.c[p]!) !== 2) continue;
    const pairs = PEERS[p]!.filter((q) => !b.v[q] && popcount(b.c[q]!) === 2 && popcount(b.c[q]! & b.c[p]!) === 1);
    for (const q1 of pairs) {
      for (const q2 of pairs) {
        if (q2 <= q1) continue;
        const z = b.c[q1]! & b.c[q2]! & ~b.c[p]!;
        if (popcount(z) !== 1 || (b.c[q1]! & b.c[q2]! & b.c[p]!) !== 0) continue;
        if ((b.c[q1]! | b.c[q2]!) !== (b.c[p]! | z)) continue;
        const targets = PEERS[q1]!.filter((i) => i !== q2 && i !== p && PEERS[q2]!.includes(i) && b.drop(i, z));
        if (targets.length) {
          b.trace?.push({ technique: "xyWing", cells: [p, q1, q2], targets, digits: digitsOf(z) });
          return true;
        }
      }
    }
  }
  return false;
}

const STEPS: [name: Technique, level: Level, fn: (b: Board) => boolean][] = [
  ["hiddenSingle", 1, hiddenSingle],
  ["nakedSingle", 1, nakedSingle],
  ["lockedCandidates", 2, lockedCandidates],
  ["nakedPair", 2, nakedSubset(2, "nakedPair")],
  ["hiddenPair", 2, hiddenSubset(2, "hiddenPair")],
  ["nakedTriple", 3, nakedSubset(3, "nakedTriple")],
  ["hiddenTriple", 3, hiddenSubset(3, "hiddenTriple")],
  ["xWing", 3, fish(2, "xWing")],
  ["nakedQuad", 4, nakedSubset(4, "nakedQuad")],
  ["hiddenQuad", 4, hiddenSubset(4, "hiddenQuad")],
  ["xyWing", 4, xyWing],
  ["swordfish", 4, fish(3, "swordfish")],
];

export interface Grade {
  level: Level | null;
  /** nombre d'utilisations de chaque technique */
  used: Record<string, number>;
  /** grille atteinte (pleine si level n'est pas null) */
  values: number[];
}

/** Arrête dès que la grille dépasse `maxLevel` (pour aller vite pendant la génération). */
export function grade(values: readonly number[], maxLevel: Level = 4): Grade {
  const b = new Board(values);
  const used: Record<string, number> = {};
  let level = 0;
  for (;;) {
    if (b.full()) return { level: Math.max(level, 1) as Level, used, values: b.v };
    if (b.stuck()) return { level: null, used, values: b.v };
    const step = STEPS.find(([, lv, fn]) => lv <= maxLevel && fn(b));
    if (!step) return { level: null, used, values: b.v };
    used[step[0]] = (used[step[0]] ?? 0) + 1;
    level = Math.max(level, step[1]);
  }
}

/** Prochain chiffre que la résolution « à la main » pose, et comment on y arrive. */
export interface Deduction {
  cell: number;
  digit: number;
  /** singleton qui pose le chiffre */
  technique: "hiddenSingle" | "nakedSingle";
  /** cases qui l'expliquent : l'unité (singleton caché) ou les voisines déjà remplies (singleton nu) */
  cells: number[];
  /** singleton caché : ligne, colonne ou carré concerné */
  unit?: UnitKind;
  /** étapes d'élimination nécessaires avant, dans l'ordre */
  before: StepTrace[];
}

/**
 * Prochaine case que les techniques savent remplir à partir de `values`
 * (sans les notes du joueur), ou null si la grille est pleine, bloquée ou
 * impossible. Les éliminations ne sont pas gardées entre deux appels : on va
 * donc toujours jusqu'au prochain chiffre posé.
 */
export function nextDeduction(values: readonly number[]): Deduction | null {
  const b = new Board(values);
  b.trace = [];
  for (;;) {
    if (b.full() || b.stuck()) return null;
    if (!STEPS.some(([, , fn]) => fn(b))) return null;
    const last = b.trace.at(-1)!;
    if (last.technique === "hiddenSingle" || last.technique === "nakedSingle") {
      return { cell: last.targets[0]!, digit: last.digits[0]!, technique: last.technique, cells: last.cells, unit: last.unit, before: b.trace.slice(0, -1) };
    }
  }
}

/** Position de la résolution juste avant la première utilisation d'une technique. */
export interface StepState {
  /** chiffres posés à ce moment */
  values: number[];
  /** candidats à ce moment (éliminations précédentes comprises) */
  candidates: number[];
  step: StepTrace;
}

/** Résout « à la main » depuis `values` et s'arrête juste avant la première étape `technique` ; null si elle ne sert pas. */
export function findStep(values: readonly number[], technique: Technique): StepState | null {
  const b = new Board(values);
  b.trace = [];
  for (;;) {
    if (b.full() || b.stuck()) return null;
    const v = [...b.v];
    const c = [...b.c];
    const n = b.trace.length;
    const step = STEPS.find(([, , fn]) => fn(b));
    if (!step) return null;
    if (step[0] === technique) return { values: v, candidates: c, step: b.trace[n]! };
  }
}
