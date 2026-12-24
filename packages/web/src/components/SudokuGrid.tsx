import type { CSSProperties } from "react";
import { boxOf, colOf, rowOf } from "@sudoku-race/shared";
import { useT } from "../i18n/index.js";
import { noteDigits } from "../lib/game.js";

interface Props {
  givens: string;
  values: number[];
  notes: number[];
  selected: number | null;
  conflicts: Set<number> | null;
  onSelect?: (i: number) => void;
  /** agir au toucher terminé, pas dès que le doigt se pose : faire défiler la page ne doit rien écrire */
  onTap?: boolean;
  solved?: boolean;
  /** grille masquée (avant le départ) */
  hidden?: boolean;
  /** notes plus grosses et plus contrastées (réglage) */
  bigNotes?: boolean;
  /** chiffre à surligner partout (sinon celui de la case choisie) */
  highlight?: number;
  /** indice ou exemple : cases marquées et cases de l'explication */
  marks?: { targets: number[]; area: number[] } | null;
  /** candidats barrés (éliminés), par case */
  struck?: Record<number, number[]>;
  /** côté maximal de la grille en pixels (480 par défaut) */
  maxSize?: number;
}

const NOTE_POS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function SudokuGrid({ givens, values, notes, selected, conflicts, onSelect, onTap, solved, hidden, bigNotes, highlight, marks, struck, maxSize }: Props) {
  const t = useT();
  const sel = selected ?? -1;
  const selValue = highlight ?? (sel >= 0 ? values[sel]! : 0);
  const cls = ["sudoku", solved ? "solved" : "", hidden ? "hidden" : "", bigNotes ? "big-notes" : "", onSelect ? "interactive" : ""].filter(Boolean).join(" ");

  return (
    <div className={cls} style={maxSize ? ({ "--size": `min(calc(100vw - 4rem), ${maxSize}px)` } as CSSProperties) : undefined} role="grid" aria-label={t.gridLabel} aria-readonly={!onSelect || undefined} id="grid" tabIndex={-1}>
      {Array.from({ length: 9 }, (_, r) => (
        <div className="s-row" role="row" key={r}>
          {Array.from({ length: 9 }, (_, c) => {
            const i = r * 9 + c;
            const v = values[i]!;
            const given = givens[i] !== "0";
            const related = sel >= 0 && i !== sel && (rowOf(i) === rowOf(sel) || colOf(i) === colOf(sel) || boxOf(i) === boxOf(sel));
            const same = selValue > 0 && v === selValue && i !== sel;
            const bad = !!conflicts?.has(i);
            const cellCls = [
              "s-cell",
              given ? "given" : v ? "filled" : "",
              i === sel ? "selected" : related ? "related" : "",
              same ? "same" : "",
              bad ? "conflict" : "",
              marks?.targets.includes(i) ? "hint-target" : marks?.area.includes(i) ? "hint-area" : "",
              c === 2 || c === 5 ? "box-r" : "",
              r === 2 || r === 5 ? "box-b" : "",
            ]
              .filter(Boolean)
              .join(" ");
            const nd = v ? [] : noteDigits(notes[i] ?? 0);
            return (
              <div
                key={c}
                role="gridcell"
                className={cellCls}
                aria-selected={i === sel}
                aria-label={hidden ? undefined : t.cellLabel(r, c, v, given, nd)}
                onPointerDown={
                  onSelect
                    ? (e) => {
                        e.preventDefault();
                        if (!onTap) onSelect(i);
                      }
                    : undefined
                }
                onClick={onSelect && onTap ? () => onSelect(i) : undefined}
              >
                {hidden ? null : v ? (
                  <span className="s-digit">{v}</span>
                ) : nd.length ? (
                  <span className="s-notes" aria-hidden>
                    {NOTE_POS.map((d) => (
                      <span key={d} className={struck?.[i]?.includes(d) ? "struck" : d === selValue && nd.includes(d) ? "hl" : ""}>
                        {nd.includes(d) ? d : ""}
                      </span>
                    ))}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
