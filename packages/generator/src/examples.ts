/**
 * Exemples de la page « Techniques » et grille du tutoriel, trouvés par la
 * résolution elle-même : pour chaque technique, une vraie grille (solution
 * unique) résolue « à la main » jusqu'au moment où cette technique sert pour
 * la première fois. Écrit packages/web/src/lib/examples.ts :
 *   npm run --workspace @sudoku-race/generator examples
 * Graines propres aux exemples : aucune grille du jour n'est dévoilée.
 */
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { boxOf, CELLS, colOf, digitsOf, findStep, gridToString, parseGrid, PEERS, rowOf, UNITS, type Difficulty, type StepState, type Technique } from "@sudoku-race/shared";
import { attempt } from "./generate.js";
import { hashSeed, mulberry32, shuffle } from "./rng.js";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, "../../web/src/lib/examples.ts");

/** Technique → niveau des grilles où la chercher. */
const TECHNIQUES: [Technique, Difficulty][] = [
  ["hiddenSingle", "easy"],
  ["nakedSingle", "easy"],
  ["lockedCandidates", "medium"],
  ["nakedPair", "medium"],
  ["hiddenPair", "medium"],
  ["nakedTriple", "hard"],
  ["hiddenTriple", "hard"],
  ["xWing", "hard"],
  ["xyWing", "expert"],
  ["swordfish", "expert"],
];
// Pas de quadruplet : un groupe plus petit sur les autres cases de l'unité passe presque toujours avant
// (aucun en premier sur des milliers de grilles expertes tirées pour cette page).

interface Example {
  technique: Technique;
  values: string;
  candidates: number[];
  step: StepState["step"];
}

const examples: Example[] = [];
for (const [technique, difficulty] of TECHNIQUES) {
  const rng = mulberry32(hashSeed(`sudoku-race-examples:${technique}`));
  let best: Example | null = null;
  // le plus lisible de quelques exemples : le plus de chiffres déjà posés, donc le moins de candidats
  for (let k = 0, found = 0; k < 3000 && found < 5; k++) {
    const p = attempt(rng, difficulty);
    const at = p && findStep(parseGrid(p.grid), technique);
    if (!at || at.values.filter((v) => !v).length < CELLS / 4) continue;
    found++;
    const ex = { technique, values: gridToString(at.values), candidates: at.candidates, step: at.step };
    if (!best || ex.values.split("0").length < best.values.split("0").length) best = ex;
  }
  if (!best) throw new Error(`exemple introuvable : ${technique}`);
  examples.push(best);
  console.log(`${technique.padEnd(16)} ${JSON.stringify(best.step)}`);
}

/**
 * Tutoriel : une grille facile déjà bien remplie (20 cases vides), et deux
 * cases guidées qui montrent les deux façons de trouver un chiffre :
 *   1. dans un carré, un chiffre n'a plus qu'une place (les autres cases vides
 *      du carré le voient déjà sur leur ligne ou leur colonne) ;
 *   2. une case n'a plus qu'un chiffre possible, sans être la dernière de sa
 *      ligne, de sa colonne ni de son carré.
 */
interface Tutorial {
  grid: string;
  solution: string;
  steps: { cell: number; digit: number; cells: number[] }[];
}
const candidatesOf = (v: number[], i: number) => digitsOf(0x3fe).filter((d) => !PEERS[i]!.some((p) => v[p] === d));
const empties = (v: number[], unit: number) => UNITS[unit]!.filter((i) => !v[i]);

function guided(values: number[], solution: string): Tutorial["steps"] | null {
  const v = [...values];
  for (let b = 18; b < 27; b++) {
    const open = empties(v, b);
    if (open.length < 3) continue;
    for (const cell of open) {
      const digit = Number(solution[cell]);
      if (candidatesOf(v, cell).length < 2 || open.some((i) => i !== cell && candidatesOf(v, i).includes(digit))) continue;
      v[cell] = digit;
      const naked = v.findIndex((x, i) => !x && candidatesOf(v, i).length === 1 && [rowOf(i), 9 + colOf(i), 18 + boxOf(i)].every((u) => empties(v, u).length >= 2));
      if (naked < 0) {
        v[cell] = 0;
        continue;
      }
      return [
        { cell, digit, cells: [...UNITS[b]!] },
        { cell: naked, digit: Number(solution[naked]), cells: PEERS[naked]!.filter((p) => v[p]) },
      ];
    }
  }
  return null;
}

let tutorial: Tutorial | null = null;
const rng = mulberry32(hashSeed("sudoku-race-tutorial"));
for (let k = 0; k < 5000 && !tutorial; k++) {
  const p = attempt(rng, "easy");
  if (!p) continue;
  const values = parseGrid(p.grid);
  const open = shuffle(
    values.flatMap((v, i) => (v ? [] : [i])),
    rng,
  );
  for (const i of open.slice(20)) values[i] = Number(p.solution[i]);
  const steps = guided(values, p.solution);
  if (steps) tutorial = { grid: gridToString(values), solution: p.solution, steps };
}
if (!tutorial) throw new Error("grille de tutoriel introuvable");

writeFileSync(
  OUT,
  `// Généré par packages/generator/src/examples.ts : ne pas modifier à la main.
import type { StepTrace, Technique } from "@sudoku-race/shared";

export interface TechniqueExample {
  technique: Technique;
  /** chiffres posés au moment de l'étape, « 0 » pour une case vide */
  values: string;
  /** candidats de chaque case à ce moment (masques, éliminations précédentes comprises) */
  candidates: number[];
  /** l'étape illustrée */
  step: StepTrace;
}

export const TECHNIQUE_EXAMPLES: TechniqueExample[] = ${JSON.stringify(examples)};

/** Grille du tutoriel : 20 cases vides, et les deux cases guidées (seule place du carré, puis seul chiffre possible). */
export const TUTORIAL = ${JSON.stringify(tutorial)};
`,
);
console.log(`tutoriel ${JSON.stringify(tutorial.steps)} → ${OUT}`);
