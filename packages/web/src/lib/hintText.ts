import type { Hint } from "@sudoku-race/shared";
import type { Strings } from "../i18n/fr.js";

/** Ce que la grille et l'encart affichent pour un indice. */
export interface HintView {
  /** étape plus fine qu'il a fallu d'abord (avec ses cases surlignées), s'il y en a une */
  before: string | null;
  text: string;
  /** case marquée */
  target: number;
  /** cases surlignées pour l'explication */
  area: number[];
  action: { kind: "place"; digit: number } | { kind: "erase" };
}

export function describeHint(t: Strings, h: Hint): HintView {
  if (h.kind === "wrong") return { before: null, text: t.hintWrong(h.digit), target: h.cell, area: [], action: { kind: "erase" } };
  if (h.kind === "reveal") return { before: null, text: t.hintReveal(h.digit), target: h.cell, area: [], action: { kind: "place", digit: h.digit } };
  return {
    before: h.last ? t.hintBefore(t.hintStep(h.last), h.steps) : null,
    text: h.technique === "hiddenSingle" ? t.hintHidden(h.digit, h.unit!) : h.last ? t.hintNakedAfter(h.digit) : t.hintNaked(h.digit),
    target: h.cell,
    // l'étape plus fine est ce qu'il faut voir ; sinon l'unité (singleton caché) ou les voisines remplies (singleton nu)
    area: (h.last ? h.last.cells : h.cells).filter((i) => i !== h.cell),
    action: { kind: "place", digit: h.digit },
  };
}
