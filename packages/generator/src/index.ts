/**
 * Ce dont le front a besoin pour l'entraînement : générer une grille au
 * niveau voulu, dans le navigateur (Web Worker). Rien ici ne dépend de Node.
 */
export { attempt, LEVELS, type Puzzle } from "./generate.js";
export { hashSeed, mulberry32 } from "./rng.js";
