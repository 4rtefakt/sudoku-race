import { nextDeduction, type StepTrace, type Technique, type UnitKind } from "./grader.js";
import { CELLS, conflicts } from "./sudoku.js";

/**
 * Indice pour la grille en cours. Dans l'ordre :
 *   - un chiffre posé qui n'est pas celui de la solution (ou, sans solution, en doublon) ;
 *   - sinon la prochaine case que la résolution « à la main » sait remplir, avec
 *     la technique qui la donne et, s'il en a fallu une, l'élimination qui l'a
 *     débloquée ;
 *   - sinon (cas qui ne devrait pas arriver) une case révélée.
 * Les notes du joueur ne comptent pas : seuls les chiffres posés servent.
 */
export type Hint =
  | { kind: "wrong"; cell: number; digit: number }
  | {
      kind: "deduce";
      cell: number;
      digit: number;
      technique: "hiddenSingle" | "nakedSingle";
      cells: number[];
      unit?: UnitKind;
      /** nombre d'éliminations nécessaires avant, et leurs techniques */
      steps: number;
      before: Technique[];
      last: StepTrace | null;
    }
  | { kind: "reveal"; cell: number; digit: number };

export function hintFor(givens: string, values: readonly number[], solution: string | null): Hint | null {
  const played = (i: number) => givens[i] === "0" && values[i]! > 0;
  const dup = solution ? null : conflicts(values);
  for (let i = 0; i < CELLS; i++) {
    if (played(i) && (solution ? values[i] !== solution.charCodeAt(i) - 48 : dup!.has(i))) return { kind: "wrong", cell: i, digit: values[i]! };
  }
  if (values.every((v) => v > 0)) return null;
  const d = nextDeduction(values);
  if (d) {
    const before = [...new Set(d.before.map((s) => s.technique))];
    return { kind: "deduce", cell: d.cell, digit: d.digit, technique: d.technique, cells: d.cells, unit: d.unit, steps: d.before.length, before, last: d.before.at(-1) ?? null };
  }
  if (!solution) return null;
  const cell = values.findIndex((v) => !v);
  return { kind: "reveal", cell, digit: solution.charCodeAt(cell) - 48 };
}

/** Clé d'un indice : le même indice redemandé ne coûte qu'une fois. */
export const hintKey = (h: Hint) => `${h.kind}:${h.cell}:${h.digit}`;
