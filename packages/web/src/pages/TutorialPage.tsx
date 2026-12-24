import { useEffect, useMemo, useReducer, useState } from "react";
import { conflicts, digitCounts, hintFor, isComplete, type Hint } from "@sudoku-race/shared";
import { useT } from "../i18n/index.js";
import { TUTORIAL } from "../lib/examples.js";
import { initialState, reduce, wrongCells, type GameAction, type GameState } from "../lib/game.js";
import { describeHint } from "../lib/hintText.js";
import { setTutorialDone } from "../lib/storage.js";
import { SudokuGrid } from "../components/SudokuGrid.js";
import { BulbIcon, EraseIcon } from "../components/Icons.js";
import { Link } from "../components/Link.js";

const { grid: GIVENS, solution: SOLUTION, steps: STEPS } = TUTORIAL;

/**
 * Tutoriel : une grille presque remplie. Les deux premières cases sont guidées
 * (seule place d'un chiffre dans son carré, puis seul chiffre possible dans une
 * case) ; le joueur finit ensuite seul, vérification active et indices
 * gratuits. Rien n'est envoyé au serveur.
 */
export function TutorialPage() {
  const [run, setRun] = useState(0);
  return <Tutorial key={run} onRestart={() => setRun((n) => n + 1)} />;
}

function Tutorial({ onRestart }: { onRestart: () => void }) {
  const t = useT();
  const [s, dispatch] = useReducer((st: GameState, a: GameAction) => reduce(GIVENS, SOLUTION, st, a), null, () => initialState(GIVENS, null));
  const [freeHint, setFreeHint] = useState<Hint | null>(null);

  const complete = isComplete(s.values);
  const wrong = useMemo(() => new Set([...conflicts(s.values), ...wrongCells(GIVENS, SOLUTION, s.values)].filter((i) => GIVENS[i] === "0")), [s.values]);
  // étape guidée : la première case prévue qui n'est pas encore remplie
  const at = STEPS.findIndex((x) => s.values[x.cell] !== x.digit);
  const guided = at >= 0 && !wrong.size ? STEPS[at]! : null;
  const view = complete
    ? null
    : guided
      ? { text: at === 0 ? t.hintHidden(guided.digit, "box") : t.hintNaked(guided.digit), target: guided.cell, area: guided.cells.filter((i) => i !== guided.cell) }
      : freeHint && describeHint(t, freeHint);

  useEffect(() => {
    if (!freeHint) return;
    const v = s.values[freeHint.cell];
    if (freeHint.kind === "wrong" ? v !== freeHint.digit : v === freeHint.digit) setFreeHint(null);
  }, [freeHint, s.values]);
  useEffect(() => {
    if (complete) setTutorialDone();
  }, [complete]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[1-9]$/.test(e.key)) dispatch({ type: "input", d: Number(e.key), check: false });
      else if (e.key === "Backspace" || e.key === "Delete") dispatch({ type: "erase" });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const counts = digitCounts(s.values);

  return (
    <main className="page narrow-page tutorial">
      <h1>{t.tutorialTitle}</h1>
      <p className="muted">{t.tutorialIntro}</p>
      <ol className="rules">
        <li>{t.tutorialRule1}</li>
        <li>{t.tutorialRule2}</li>
      </ol>

      <div className="card tutorial-play">
        <p className="tutorial-say" aria-live="polite">
          {complete ? (
            <strong className="ok">{t.tutorialDone}</strong>
          ) : wrong.size ? (
            <span className="error">{t.tutorialWrong}</span>
          ) : guided && view ? (
            <>
              <strong>{t.tutorialStep(at + 1)} · </strong>
              {view.text} {t.tutorialAct(guided.digit)}
            </>
          ) : (
            <>
              {t.tutorialFree}
              {freeHint && view && (
                <>
                  <br />
                  <strong>{t.hint} · </strong>
                  {view.text}
                </>
              )}
            </>
          )}
        </p>
        <SudokuGrid
          givens={GIVENS}
          values={s.values}
          notes={s.notes}
          selected={complete ? null : s.selected}
          conflicts={wrong.size ? wrong : null}
          onSelect={complete ? undefined : (i) => dispatch({ type: "select", i })}
          solved={complete}
          marks={view ? { targets: [view.target], area: view.area } : null}
          maxSize={400}
        />
        {!complete && (
          <>
            <div className="keypad" role="group" aria-label={t.keypad}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                <button key={d} type="button" className={`key${counts[d]! >= 9 ? " spent" : ""}`} onClick={() => dispatch({ type: "input", d, check: false })}>
                  <span className="key-digit">{d}</span>
                </button>
              ))}
            </div>
            <div className="row wrap">
              <button type="button" className="icon-btn" onClick={() => dispatch({ type: "erase" })}>
                <EraseIcon />
                {t.erase}
              </button>
              {at < 0 && (
                <button type="button" className="icon-btn" onClick={() => setFreeHint(hintFor(GIVENS, s.values, SOLUTION))}>
                  <BulbIcon />
                  {t.hint}
                </button>
              )}
            </div>
          </>
        )}
        <div className="row wrap">
          {complete && (
            <>
              <Link href="/" className="button primary">
                {t.tutorialPlay}
              </Link>
              <Link href="/practice/easy" className="button">
                {t.practiceCta(t.difficulty.easy.toLowerCase())}
              </Link>
            </>
          )}
          <Link href="/techniques" className="button">
            {t.techniques}
          </Link>
          <button type="button" className="subtle" onClick={onRestart}>
            {t.tutorialRestart}
          </button>
        </div>
      </div>
    </main>
  );
}
