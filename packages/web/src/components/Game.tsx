import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { boxOf, conflicts, digitCounts, HINT_PENALTY_MS, hintFor, hintKey, isComplete, penaltyMs, UNITS, type Hint, type Score } from "@sudoku-race/shared";
import { useT } from "../i18n/index.js";
import { ApiError } from "../lib/api.js";
import { formatTime } from "../lib/format.js";
import { initialState, reduce, wrongCells, type GameAction, type GameState } from "../lib/game.js";
import { describeHint } from "../lib/hintText.js";
import { getBigNotes, getBoxKeypad, getCheck, getDigitFirst, getProgress, setCheck, setProgress } from "../lib/storage.js";
import { useIdentity } from "../hooks/useIdentity.js";
import { SudokuGrid } from "./SudokuGrid.js";
import { BulbIcon, CheckIcon, EraseIcon, PencilIcon, RedoIcon, UndoIcon } from "./Icons.js";

export interface Counts {
  mistakes: number;
  wrong: number;
  hints: number;
}

interface Props {
  /** clé de sauvegarde de la partie en cours : le jour, ou « practice-easy »… */
  saveKey: string;
  givens: string;
  /** solution, pour la vérification automatique et les indices (null : seuls les doublons sont signalés) */
  solution: string | null;
  startedAt: number;
  /** heure serveur − heure locale, pour un chrono juste même si l'horloge du téléphone dérive */
  offset: number;
  /** envoie la grille finie (au serveur, ou en local pour l'entraînement) et renvoie le score retenu */
  onSubmit: (values: number[], counts: Counts) => Promise<Score>;
  onSolved: (score: Score, values: number[]) => void;
}

/** Durée d'un appui long sur une touche du pavé (note au lieu de chiffre). */
const LONG_PRESS_MS = 420;

export function Game({ saveKey, givens, solution, startedAt, offset, onSubmit, onSolved }: Props) {
  const t = useT();
  const { profile } = useIdentity();
  const [check, setCheckState] = useState(getCheck);
  const [bigNotes] = useState(() => getBigNotes(profile?.pseudo ?? ""));
  const [digitFirst] = useState(getDigitFirst);
  const [boxKeypad] = useState(getBoxKeypad);
  const [s, dispatch] = useReducer(
    (st: GameState, a: GameAction) => reduce(givens, solution, st, a),
    null,
    () => initialState(givens, getProgress(saveKey)),
  );
  /** saisie « chiffre d'abord » : chiffre (ou note) armé au pavé */
  const [armed, setArmed] = useState<{ d: number; note: boolean } | null>(null);
  const [hint, setHint] = useState<Hint | null>(null);

  // grille finie : l'historique ne sert plus, seuls les chiffres restent (affichage du résultat)
  const complete = useMemo(() => isComplete(s.values), [s.values]);
  useEffect(() => {
    const history = complete ? [] : s.history;
    const future = complete ? [] : s.future;
    setProgress(saveKey, { values: s.values, notes: s.notes, mistakes: s.mistakes, wrong: s.wrong, flagged: s.flagged, hints: s.hints, hinted: s.hinted, history, future });
  }, [saveKey, complete, s.values, s.notes, s.mistakes, s.wrong, s.flagged, s.hints, s.hinted, s.history, s.future]);

  // vérification déjà active (réglage) : les erreurs d'une partie reprise comptent
  useEffect(() => {
    if (check) dispatch({ type: "enableCheck" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // l'indice s'efface dès qu'il est suivi (chiffre posé, chiffre faux retiré)
  useEffect(() => {
    if (!hint) return;
    const v = s.values[hint.cell];
    if (hint.kind === "wrong" ? v !== hint.digit : v === hint.digit) setHint(null);
  }, [hint, s.values]);

  const toggleCheck = () => {
    const on = !check;
    setCheckState(on);
    setCheck(on);
    if (on) dispatch({ type: "enableCheck" });
  };

  const conflictSet = useMemo(() => conflicts(s.values), [s.values]);
  // vérification active : doublons et chiffres différents de la solution
  const errorSet = useMemo(() => (check ? new Set([...conflictSet, ...wrongCells(givens, solution, s.values)]) : null), [check, conflictSet, givens, solution, s.values]);
  const full = s.values.every((v) => v > 0);
  const counts = useMemo(() => digitCounts(s.values), [s.values]);
  // chiffres déjà posés dans le carré de la case choisie (pavé qui suit le carré)
  const usedInBox = useMemo(() => {
    if (digitFirst || !boxKeypad || s.selected === null) return new Set<number>();
    const box = UNITS[18 + boxOf(s.selected)]!;
    return new Set(box.filter((i) => i !== s.selected && s.values[i]).map((i) => s.values[i]!));
  }, [digitFirst, boxKeypad, s.selected, s.values]);

  // Grille pleine et sans doublon : c'est la solution (unique), on envoie.
  const [submit, setSubmit] = useState<"idle" | "sending" | "done" | "failed" | "wrong">("idle");
  const latest = useRef(s);
  latest.current = s;
  // Toujours les derniers rappels du parent, sans que leur identité relance l'envoi :
  // l'entraînement enregistre le résultat dans son état, ce qui recrée ses rappels.
  const handlers = useRef({ onSubmit, onSolved });
  handlers.current = { onSubmit, onSolved };
  const inFlight = useRef(false);
  const send = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    const st = latest.current;
    setSubmit("sending");
    try {
      const score = await handlers.current.onSubmit(st.values, { mistakes: st.mistakes, wrong: st.wrong, hints: st.hints });
      handlers.current.onSolved(score, st.values);
      // l'entraînement garde la grille affichée : plus de « Vérification… » une fois le score retenu
      setSubmit("done");
    } catch (e) {
      inFlight.current = false;
      setSubmit(e instanceof ApiError && e.code === "wrong" ? "wrong" : "failed");
    }
  }, []);
  useEffect(() => {
    if (complete && submit === "idle") void send();
    if (!complete && submit === "wrong") setSubmit("idle");
  }, [complete, submit, send]);

  const done = complete || submit === "sending";

  const askHint = () => {
    const h = hintFor(givens, s.values, solution);
    if (!h) return;
    dispatch({ type: "hint", key: hintKey(h) });
    dispatch({ type: "select", i: h.cell });
    setArmed(null);
    setHint(h);
  };

  // pavé : toucher = chiffre (ou armer le chiffre), appui long = note
  const press = useRef<{ timer: ReturnType<typeof setTimeout> | null; long: boolean }>({ timer: null, long: false });
  const keyTap = (d: number, note: boolean) => {
    if (digitFirst) setArmed((a) => (a && a.d === d && a.note === note ? null : { d, note }));
    else dispatch({ type: "input", d, note, check });
  };
  const keyHandlers = (d: number) => ({
    onPointerDown: () => {
      press.current.long = false;
      if (press.current.timer) clearTimeout(press.current.timer);
      press.current.timer = setTimeout(() => {
        press.current.long = true;
        press.current.timer = null;
        navigator.vibrate?.(12);
        keyTap(d, true);
      }, LONG_PRESS_MS);
    },
    onPointerUp: () => {
      if (press.current.timer) clearTimeout(press.current.timer);
      press.current.timer = null;
    },
    onPointerLeave: () => {
      if (press.current.timer) clearTimeout(press.current.timer);
      press.current.timer = null;
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: () => {
      // l'appui long a déjà écrit la note
      if (press.current.long) {
        press.current.long = false;
        return;
      }
      keyTap(d, false);
    },
  });

  const onCell = (i: number) => {
    if (digitFirst && armed) dispatch({ type: "place", i, d: armed.d, note: armed.note, check });
    else dispatch({ type: "select", i });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (document.querySelector("dialog[open]") || complete) return;
      const key = e.key;
      if ((e.ctrlKey || e.metaKey) && (key.toLowerCase() === "y" || (key.toLowerCase() === "z" && e.shiftKey))) {
        e.preventDefault();
        return dispatch({ type: "redo", check });
      }
      if ((e.ctrlKey || e.metaKey) && key.toLowerCase() === "z") {
        e.preventDefault();
        return dispatch({ type: "undo", check });
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Chiffre tapé (pavé numérique, QWERTY, AZERTY avec Maj) → chiffre.
      // Touche chiffre sans chiffre produit : avec Maj (QWERTY « ! ») → note, sans (AZERTY « & ») → chiffre.
      const codeDigit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
      if (/^[1-9]$/.test(key) || codeDigit) {
        e.preventDefault();
        const d = Number(/^[1-9]$/.test(key) ? key : codeDigit);
        return dispatch({ type: "input", d, note: !/^[1-9]$/.test(key) && e.shiftKey, check });
      }
      const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (moves[key]) {
        e.preventDefault();
        return dispatch({ type: "move", dr: moves[key]![0], dc: moves[key]![1] });
      }
      if (key === "Backspace" || key === "Delete" || key === "0") {
        e.preventDefault();
        return dispatch({ type: "erase" });
      }
      if (key === "n" || key === "N") return dispatch({ type: "toggleNotes" });
      if (key === "u" || key === "U") return dispatch({ type: "undo", check });
      if (key === "r" || key === "R") return dispatch({ type: "redo", check });
      if (key === "Escape") {
        setArmed(null);
        setHint(null);
        return dispatch({ type: "select", i: null });
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [check, complete]);

  // erreurs comptées (pendant que la vérification était active) et indices : tout ce qui pèse sur le temps
  const shownErrors = s.mistakes + s.wrong;
  const view = hint && !done ? describeHint(t, hint) : null;

  return (
    <div className="game">
      <div className="game-bar">
        <Clock startedAt={startedAt} offset={offset} />
        {(shownErrors > 0 || s.hints > 0) && (
          <span className="penalty">
            {[shownErrors ? t.mistakes(shownErrors) : "", s.hints ? t.hintsCount(s.hints) : ""].filter(Boolean).join(" · ")} · {t.penalty(penaltyMs(s.mistakes, s.wrong, s.hints))}
          </span>
        )}
      </div>

      <SudokuGrid
        givens={givens}
        values={s.values}
        notes={s.notes}
        selected={done ? null : s.selected}
        conflicts={errorSet ?? (full && !complete ? conflictSet : null)}
        onSelect={done ? undefined : onCell}
        onTap={digitFirst && armed !== null}
        solved={complete}
        bigNotes={bigNotes}
        highlight={digitFirst && armed ? armed.d : undefined}
        marks={view ? { targets: [view.target], area: view.area } : null}
      />

      {view && (
        <section className="hint-card" aria-live="polite">
          {view.before && <p className="small">{view.before}</p>}
          <p>
            {view.before && <strong>{t.hintThen} </strong>}
            {view.text}
          </p>
          <div className="row wrap">
            {view.action.kind === "place" ? (
              <button type="button" className="primary" onClick={() => dispatch({ type: "fill", i: view.target, d: (view.action as { digit: number }).digit, check })}>
                {t.hintPlace(view.action.digit)}
              </button>
            ) : (
              <button
                type="button"
                className="primary"
                onClick={() => {
                  dispatch({ type: "select", i: view.target });
                  dispatch({ type: "erase" });
                }}
              >
                {t.hintErase}
              </button>
            )}
            <button type="button" onClick={() => setHint(null)}>
              {t.hintClose}
            </button>
          </div>
        </section>
      )}

      <div className="tools">
        <button type="button" className="tool" onClick={() => dispatch({ type: "undo", check })} disabled={done || s.history.length === 0}>
          <UndoIcon />
          <span>{t.undo}</span>
        </button>
        <button type="button" className="tool" onClick={() => dispatch({ type: "redo", check })} disabled={done || s.future.length === 0}>
          <RedoIcon />
          <span>{t.redo}</span>
        </button>
        <button type="button" className="tool" onClick={() => dispatch({ type: "erase" })} disabled={done}>
          <EraseIcon />
          <span>{t.erase}</span>
        </button>
        <button type="button" className={`tool${s.notesMode ? " on" : ""}`} aria-pressed={s.notesMode} onClick={() => dispatch({ type: "toggleNotes" })} disabled={done}>
          <PencilIcon />
          <span>{t.notes}</span>
        </button>
        <button type="button" className={`tool${check ? " on" : ""}`} aria-pressed={check} onClick={toggleCheck} disabled={done} title={t.checkHint}>
          <CheckIcon />
          <span>{t.check}</span>
        </button>
        <button type="button" className="tool" onClick={askHint} disabled={done || full} title={t.hintCost}>
          <BulbIcon />
          <span>{t.hint}</span>
          <span className="tool-cost">{t.penalty(HINT_PENALTY_MS)}</span>
        </button>
      </div>

      <div className={`keypad${s.notesMode ? " notes" : ""}${digitFirst ? " digit-first" : ""}`} role="group" aria-label={t.keypad}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
          const left = Math.max(0, 9 - counts[d]!);
          const isArmed = armed?.d === d;
          return (
            <button
              key={d}
              type="button"
              className={["key", left === 0 ? "spent" : "", usedInBox.has(d) ? "used" : "", isArmed ? (armed!.note ? "armed note" : "armed") : ""].filter(Boolean).join(" ")}
              aria-label={t.digitLeft(d, left)}
              aria-pressed={digitFirst ? isArmed : undefined}
              disabled={done}
              {...keyHandlers(d)}
            >
              <span className="key-digit">{d}</span>
              <span className="key-left" aria-hidden>
                {left || ""}
              </span>
            </button>
          );
        })}
      </div>

      <div className="game-status" aria-live="polite">
        {submit === "sending" && <p className="muted">{t.submitting}</p>}
        {submit === "failed" && (
          <p className="error">
            {t.submitFailed}{" "}
            <button type="button" onClick={() => void send()}>
              {t.retry}
            </button>
          </p>
        )}
        {submit === "wrong" && <p className="error">{t.wrongGrid}</p>}
        {full && !complete && <p className="error">{t.fullWithErrors}</p>}
        {check && <p className="muted small">{t.checkHint}</p>}
        {!check && !s.history.length && <p className="muted small">{t.longPressHint}</p>}
      </div>
    </div>
  );
}

function Clock({ startedAt, offset }: { startedAt: number; offset: number }) {
  const t = useT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="clock" role="timer" aria-label={t.timer}>
      {formatTime(now + offset - startedAt)}
    </span>
  );
}
