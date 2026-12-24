import type { Difficulty } from "@sudoku-race/shared";
import type { PracticeRequest } from "./practice.worker.js";
import type { PracticePuzzle } from "./storage.js";

/**
 * Grilles d'entraînement générées dans un Web Worker, à la demande. Une grille
 * d'avance est préparée par niveau pour que « Nouvelle grille » soit immédiat.
 */
let worker: Worker | null = null;
let queue: Promise<unknown> = Promise.resolve();
const spare = new Map<Difficulty, Promise<PracticePuzzle>>();

function randomSeed(): string {
  const b = crypto.getRandomValues(new Uint32Array(2));
  return `${b[0]!.toString(36)}${b[1]!.toString(36)}`;
}

/** Une grille à la fois : le worker ne traite qu'une demande, les suivantes attendent leur tour. */
function generate(difficulty: Difficulty): Promise<PracticePuzzle> {
  const run = queue.then(
    () =>
      new Promise<PracticePuzzle>((resolve, reject) => {
        worker ??= new Worker(new URL("./practice.worker.ts", import.meta.url), { type: "module" });
        const w = worker;
        w.onmessage = (e: MessageEvent<PracticePuzzle>) => resolve(e.data);
        w.onerror = (e) => {
          // un worker en panne ne répond plus : le prochain essai en démarre un autre
          w.terminate();
          worker = null;
          reject(new Error(e.message));
        };
        w.postMessage({ difficulty, seed: randomSeed() } satisfies PracticeRequest);
      }),
  );
  queue = run.catch(() => {});
  return run;
}

/** La grille préparée d'avance s'il y en a une, sinon une nouvelle ; puis on en prépare une autre. */
export function nextPracticePuzzle(difficulty: Difficulty): Promise<PracticePuzzle> {
  const ready = spare.get(difficulty) ?? generate(difficulty);
  spare.delete(difficulty);
  void ready.then(() => spare.set(difficulty, generate(difficulty))).catch(() => {});
  return ready;
}
