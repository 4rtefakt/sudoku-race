import { useCallback, useEffect, useRef, useState } from "react";
import { DIFFICULTIES, penaltyMs, type Difficulty, type Score } from "@sudoku-race/shared";
import { useT } from "../i18n/index.js";
import { formatTime } from "../lib/format.js";
import { nextPracticePuzzle } from "../lib/practice.js";
import { clearProgress, getPractice, getPracticeBest, setPractice, setPracticeBest, type PracticeState } from "../lib/storage.js";
import { Game, type Counts } from "../components/Game.js";
import { Link } from "../components/Link.js";

const saveKey = (level: Difficulty, id: string) => `practice-${level}-${id}`;
const newId = () => Math.random().toString(36).slice(2, 10);

/**
 * Entraînement : des grilles en plus, autant qu'on veut, au niveau choisi.
 * Générées dans le navigateur ; rien n'est envoyé au serveur ni compté au
 * classement. La partie en cours et le meilleur temps sont gardés par niveau.
 */
export function PracticePage({ level }: { level: Difficulty }) {
  const t = useT();
  const [state, setState] = useState<PracticeState | null>(() => getPractice(level));
  const [generating, setGenerating] = useState(false);
  const [failed, setFailed] = useState(false);
  const [best, setBest] = useState(() => getPracticeBest(level));

  const fresh = useCallback(async () => {
    setGenerating(true);
    setFailed(false);
    try {
      const puzzle = await nextPracticePuzzle(level);
      const old = getPractice(level);
      if (old) clearProgress(saveKey(level, old.id));
      const next: PracticeState = { id: newId(), puzzle, startedAt: Date.now() };
      setPractice(level, next);
      setState(next);
    } catch {
      setFailed(true);
    } finally {
      setGenerating(false);
    }
  }, [level]);

  // premier passage à ce niveau : une grille tout de suite (une seule, même si React rejoue l'effet)
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || getPractice(level)) return;
    asked.current = true;
    void fresh();
  }, [level, fresh]);

  const onSubmit = useCallback(
    async (_values: number[], c: Counts): Promise<Score> => {
      // grille déjà finie qu'on revient voir : son temps ne bouge plus
      if (state?.solved) return state.solved;
      const now = Date.now();
      const timeMs = now - (state?.startedAt ?? now) + penaltyMs(c.mistakes, c.wrong, c.hints);
      return { timeMs, mistakes: c.mistakes, wrong: c.wrong, hints: c.hints, finishedAt: now };
    },
    [state?.startedAt, state?.solved],
  );
  const onSolved = useCallback(
    (score: Score) => {
      if (!state || state.solved) return;
      const done = { ...state, solved: score };
      setPractice(level, done);
      setState(done);
      if (!best || score.timeMs < best) {
        setPracticeBest(level, score.timeMs);
        setBest(score.timeMs);
      }
    },
    [state, level, best],
  );

  return (
    <main className="page narrow-page practice">
      <h1>{t.practiceTitle}</h1>
      <p className="muted">{t.practiceIntro}</p>
      <nav className="seg practice-levels" aria-label={t.colLevel}>
        {DIFFICULTIES.map((d) => (
          <Link key={d} href={`/practice/${d}`} className={`seg-link diff ${d}${d === level ? " on" : ""}`} aria-current={d === level ? "page" : undefined}>
            {t.difficulty[d]}
          </Link>
        ))}
      </nav>
      <p className="muted small">
        {t.levelIntro[level]} {best !== null && t.practiceBest(formatTime(best))}
      </p>

      {state?.solved && (
        <section className="card result fresh" aria-live="polite">
          <h2>{t.solvedTitle}</h2>
          <p className="result-time">{formatTime(state.solved.timeMs)}</p>
          {state.solved.mistakes + state.solved.wrong + state.solved.hints > 0 && (
            <p className="muted small">{t.withPenalty(penaltyMs(state.solved.mistakes, state.solved.wrong, state.solved.hints), state.solved.mistakes + state.solved.wrong, state.solved.hints)}</p>
          )}
          {best === state.solved.timeMs && <p className="ok">{t.practiceRecord}</p>}
          <div className="result-actions">
            <button type="button" className="primary" onClick={() => void fresh()} disabled={generating}>
              {generating ? t.practiceGenerating : t.practiceNew}
            </button>
          </div>
        </section>
      )}

      {failed && (
        <p className="error" role="alert">
          {t.practiceFailed}{" "}
          <button type="button" onClick={() => void fresh()}>
            {t.retry}
          </button>
        </p>
      )}
      {!state || (generating && !state.solved) ? (
        <p className="muted" aria-busy="true">
          {t.practiceGenerating}
        </p>
      ) : (
        <div className="play-main" id="play">
          <Game key={state.id} saveKey={saveKey(level, state.id)} givens={state.puzzle.grid} solution={state.puzzle.solution} startedAt={state.startedAt} offset={0} onSubmit={onSubmit} onSolved={onSolved} />
          {!state.solved && (
            <button type="button" className="subtle" onClick={() => void fresh()} disabled={generating}>
              {t.practiceSkip}
            </button>
          )}
        </div>
      )}
    </main>
  );
}
