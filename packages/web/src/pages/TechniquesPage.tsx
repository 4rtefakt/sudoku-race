import { DIFFICULTIES, digitsOf, parseGrid, type Difficulty, type Technique } from "@sudoku-race/shared";
import { useT } from "../i18n/index.js";
import { TECHNIQUE_EXAMPLES, type TechniqueExample } from "../lib/examples.js";
import { SudokuGrid } from "../components/SudokuGrid.js";
import { Link } from "../components/Link.js";

/** Techniques nouvelles à chaque niveau (un niveau se sert aussi de celles d'avant). */
const BY_LEVEL: Record<Difficulty, Technique[]> = {
  easy: ["hiddenSingle", "nakedSingle"],
  medium: ["lockedCandidates", "nakedPair", "hiddenPair"],
  hard: ["nakedTriple", "hiddenTriple", "xWing"],
  expert: ["xyWing", "swordfish"],
};

/** Candidats que l'étape élimine, par case touchée. */
function eliminated(e: TechniqueExample): Record<number, number[]> {
  const { technique, targets, digits } = e.step;
  if (technique === "hiddenSingle" || technique === "nakedSingle") return {};
  const out: Record<number, number[]> = {};
  for (const i of targets) {
    const cand = digitsOf(e.candidates[i] ?? 0);
    out[i] = technique === "hiddenPair" || technique === "hiddenTriple" ? cand.filter((d) => !digits.includes(d)) : cand.filter((d) => digits.includes(d));
  }
  return out;
}

export function TechniquesPage() {
  const t = useT();
  return (
    <main className="page narrow-page techniques">
      <h1>{t.techniquesTitle}</h1>
      <p className="muted">{t.techniquesIntro}</p>
      <p className="muted small">{t.candidatesNote}</p>
      {DIFFICULTIES.map((level) => (
        <section key={level} className="level-block" aria-labelledby={`level-${level}`}>
          <h2 id={`level-${level}`} className={`diff ${level}`}>
            {t.difficulty[level]}
          </h2>
          <p className="muted">
            {t.levelIntro[level]}{" "}
            <Link href={`/practice/${level}`}>{t.practiceCta(t.difficulty[level].toLowerCase())}</Link>
          </p>
          {BY_LEVEL[level].map((tech) => {
            const e = TECHNIQUE_EXAMPLES.find((x) => x.technique === tech);
            return (
              <article key={tech} className="card technique" id={tech}>
                <h3>{t.techniqueName[tech]}</h3>
                <p>{t.techniqueRule[tech]}</p>
                {e && <Example e={e} />}
              </article>
            );
          })}
        </section>
      ))}
      <p className="row wrap">
        <Link href="/tutorial" className="button">
          {t.tutorial}
        </Link>
        <Link href="/" className="button primary">
          {t.play}
        </Link>
      </p>
    </main>
  );
}

function Example({ e }: { e: TechniqueExample }) {
  const t = useT();
  const values = parseGrid(e.values);
  const { technique, cells, targets, digits, unit } = e.step;
  const caption = technique === "hiddenSingle" ? t.hintHidden(digits[0]!, unit!) : technique === "nakedSingle" ? t.hintNaked(digits[0]!) : t.hintStep(e.step);
  return (
    <figure className="example">
      <SudokuGrid
        givens={e.values}
        values={values}
        notes={e.candidates.map((m, i) => (values[i] ? 0 : m))}
        selected={null}
        conflicts={null}
        highlight={technique === "nakedSingle" ? undefined : digits.length === 1 ? digits[0] : undefined}
        marks={{ targets, area: cells.filter((i) => !targets.includes(i)) }}
        struck={eliminated(e)}
        maxSize={400}
      />
      <figcaption className="small">
        <strong>{t.example} </strong>
        {caption}
      </figcaption>
    </figure>
  );
}
