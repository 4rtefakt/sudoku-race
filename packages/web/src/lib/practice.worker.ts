/**
 * Génère une grille d'entraînement hors du fil principal : jusqu'à une ou deux
 * secondes en 9 × 9 expert, sans figer la page.
 */
import { attempt, hashSeed, mulberry32 } from "@sudoku-race/generator";
import type { Difficulty } from "@sudoku-race/shared";
import type { PracticePuzzle } from "./storage.js";

export interface PracticeRequest {
  difficulty: Difficulty;
  seed: string;
}

const scope = self as unknown as { onmessage: ((e: MessageEvent<PracticeRequest>) => void) | null; postMessage: (m: PracticePuzzle) => void };

scope.onmessage = (e) => {
  const rng = mulberry32(hashSeed(e.data.seed));
  for (;;) {
    const p = attempt(rng, e.data.difficulty);
    if (p) {
      scope.postMessage({ grid: p.grid, solution: p.solution });
      return;
    }
  }
};
