import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { addDays, boxOf, difficultyForDay, digitsOf, FIRST_DAY, hintFor, hintKey, isComplete, isGridString, keepsGivens, parseGrid, PEERS, UNITS } from "@sudoku-race/shared";
import { TECHNIQUE_EXAMPLES, TUTORIAL } from "../../web/src/lib/examples.js";
import { grade } from "../src/grader.js";
import { attempt, LEVELS, puzzleForDay } from "../src/generate.js";
import { mulberry32 } from "../src/rng.js";
import { countSolutions, solve } from "../src/solver.js";

const here = dirname(fileURLToPath(import.meta.url));

// Grille classique (Wikipédia) : 30 indices, se résout aux singletons.
const CLASSIC = "530070000600195000098000060800060003400803001700020006060000280000419005000080079";
const CLASSIC_SOLUTION = "534678912672195348198342567859761423426853791713924856961537284287419635345286179";

describe("solveur", () => {
  it("résout et compte les solutions", () => {
    expect(solve(parseGrid(CLASSIC))?.join("")).toBe(CLASSIC_SOLUTION);
    expect(countSolutions(parseGrid(CLASSIC))).toBe(1);
    expect(countSolutions(new Array(81).fill(0))).toBe(2);
  });

  it("note la grille classique comme facile", () => {
    const g = grade(parseGrid(CLASSIC));
    expect(g.level).toBe(1);
    expect(g.values.join("")).toBe(CLASSIC_SOLUTION);
  });
});

describe("générateur", () => {
  it("produit des grilles uniques du niveau demandé", () => {
    const rng = mulberry32(7);
    for (const d of ["easy", "medium"] as const) {
      let p = null;
      while (!p) p = attempt(rng, d);
      expect(countSolutions(parseGrid(p.grid))).toBe(1);
      expect(grade(parseGrid(p.grid)).level).toBe(LEVELS[d]);
      expect(keepsGivens(p.grid, p.solution)).toBe(true);
    }
  });

  it("est reproductible jour par jour", () => {
    expect(puzzleForDay("t", "2026-10-01", "easy").grid).toBe(puzzleForDay("t", "2026-10-01", "easy").grid);
  });
});

describe("seed SQL", () => {
  const sql = readFileSync(join(here, "../../worker/seed/puzzles.sql"), "utf8");
  const rows = [...sql.matchAll(/\('(\d{4}-\d{2}-\d{2})','(\d{81})','(\d{81})','(\w+)'\)/g)].map((m) => ({ day: m[1]!, grid: m[2]!, solution: m[3]!, difficulty: m[4]! }));

  it("couvre au moins 365 jours consécutifs depuis le premier jour", () => {
    expect(rows.length).toBeGreaterThanOrEqual(365);
    rows.forEach((r, i) => expect(r.day).toBe(addDays(FIRST_DAY, i)));
  });

  it("contient des grilles valides, uniques et du bon niveau", () => {
    for (const r of rows) {
      expect(isGridString(r.grid) && isGridString(r.solution)).toBe(true);
      expect(isComplete(parseGrid(r.solution))).toBe(true);
      expect(keepsGivens(r.grid, r.solution)).toBe(true);
      expect(r.difficulty).toBe(difficultyForDay(r.day));
      expect(countSolutions(parseGrid(r.grid))).toBe(1);
      const g = grade(parseGrid(r.grid));
      expect(g.level).toBe(LEVELS[r.difficulty as keyof typeof LEVELS]);
      expect(g.values.join("")).toBe(r.solution);
    }
  });

  it("se résout jusqu'au bout avec les seuls indices, toujours justes", () => {
    // une grille sur huit (tous les niveaux), en partant des seuls chiffres donnés
    for (const r of rows.filter((_, i) => i % 8 === 0)) {
      const values = parseGrid(r.grid);
      for (let guard = 0; guard < 81; guard++) {
        const h = hintFor(r.grid, values, r.solution);
        if (!h) break;
        expect(h.kind).toBe("deduce");
        expect(h.digit).toBe(Number(r.solution[h.cell]));
        values[h.cell] = h.digit;
      }
      expect(values.join("")).toBe(r.solution);
    }
  });

  it("signale d'abord un chiffre faux, puis reprend les déductions", () => {
    const r = rows[0]!;
    const values = parseGrid(r.grid);
    const i = values.findIndex((v) => v === 0);
    values[i] = Number(r.solution[i]) === 1 ? 2 : 1;
    const h = hintFor(r.grid, values, r.solution)!;
    expect(h).toEqual({ kind: "wrong", cell: i, digit: values[i] });
    expect(hintKey(h)).toBe(`wrong:${i}:${values[i]}`);
    values[i] = 0;
    expect(hintFor(r.grid, values, r.solution)!.kind).toBe("deduce");
  });
});

describe("exemples de la page Techniques", () => {
  it("n'éliminent jamais le bon chiffre, sur de vraies positions", () => {
    expect(TECHNIQUE_EXAMPLES.map((e) => e.technique)).toEqual(["hiddenSingle", "nakedSingle", "lockedCandidates", "nakedPair", "hiddenPair", "nakedTriple", "hiddenTriple", "xWing", "xyWing", "swordfish"]);
    for (const e of TECHNIQUE_EXAMPLES) {
      const values = parseGrid(e.values);
      expect(countSolutions(values)).toBe(1);
      const solution = solve(values)!;
      // les candidats montrés gardent toujours le bon chiffre
      values.forEach((v, i) => v || expect(digitsOf(e.candidates[i]!)).toContain(solution[i]));
      const { technique, targets, digits } = e.step;
      if (technique === "hiddenSingle" || technique === "nakedSingle") {
        expect(solution[targets[0]!]).toBe(digits[0]);
        continue;
      }
      for (const i of targets) {
        const removed = technique.startsWith("hidden") ? digitsOf(e.candidates[i]!).filter((d) => !digits.includes(d)) : digits;
        expect(removed).not.toContain(solution[i]);
        expect(digitsOf(e.candidates[i]!).some((d) => removed.includes(d))).toBe(true);
      }
    }
  });

  it("donnent un tutoriel aux deux étapes justes : seule place du carré, puis seul chiffre possible", () => {
    const values = parseGrid(TUTORIAL.grid);
    expect(countSolutions(values)).toBe(1);
    expect(grade(values).level).toBe(1);
    const can = (i: number, d: number) => !values[i] && !PEERS[i]!.some((p) => values[p] === d);
    const [a, b] = TUTORIAL.steps as [(typeof TUTORIAL.steps)[0], (typeof TUTORIAL.steps)[0]];
    expect(UNITS[18 + boxOf(a.cell)]!.filter((i) => can(i, a.digit))).toEqual([a.cell]);
    values[a.cell] = a.digit;
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => can(b.cell, d))).toEqual([b.digit]);
    for (const x of TUTORIAL.steps) expect(x.digit).toBe(Number(TUTORIAL.solution[x.cell]));
  });
});
