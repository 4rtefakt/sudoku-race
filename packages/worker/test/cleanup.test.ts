import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import type { DatabaseSync as Db } from "node:sqlite";
import { CLEANUP_SQL, EMPTY_PROFILE_DAYS } from "../src/cleanup.js";

// node:sqlite (Node 22) chargé par require : Vite ne connaît pas encore ce module intégré.
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: typeof Db };

const here = dirname(fileURLToPath(import.meta.url));
const DAY = 86_400_000;

/** Base SQLite en mémoire avec les vraies migrations (clés étrangères actives, comme D1). */
function db(): Db {
  const d = new DatabaseSync(":memory:");
  d.exec("PRAGMA foreign_keys = ON");
  for (const m of ["0001_init.sql", "0002_wrong.sql", "0003_hints.sql"]) d.exec(readFileSync(join(here, "../migrations", m), "utf8"));
  return d;
}

describe("ménage des profils vides", () => {
  it("ne retire que les profils vides, anciens et que personne n'a ajoutés", () => {
    const d = db();
    const now = Date.UTC(2026, 11, 4);
    const old = now - (EMPTY_PROFILE_DAYS + 1) * DAY;
    const recent = now - 2 * DAY;
    const add = (id: number, createdAt: number) => d.prepare("INSERT INTO players (id, secret_hash, friend_code, pseudo, created_at) VALUES (?, ?, ?, ?, ?)").run(id, `h${id}`, `C${id}`, `P${id}`, createdAt);
    add(1, old); // joueur réel : a fini une grille
    add(2, old); // robot : jamais commencé, a ouvert le lien d'invitation de 1
    add(3, recent); // vide mais récent : on lui laisse le temps
    add(4, old); // jamais commencé, mais 1 l'a ajouté : on le garde
    add(5, old); // a commencé une grille sans la finir
    d.exec(`INSERT INTO puzzles VALUES ('2026-11-02', '000000000', '123123123', 'easy')`);
    d.prepare("INSERT INTO attempts VALUES (1, '2026-11-02', ?)").run(old);
    d.prepare("INSERT INTO scores (player_id, day, time_ms, finished_at) VALUES (1, '2026-11-02', 60000, ?)").run(old);
    d.prepare("INSERT INTO attempts VALUES (5, '2026-11-02', ?)").run(old);
    d.prepare("INSERT INTO friendships VALUES (2, 1, ?)").run(old);
    d.prepare("INSERT INTO friendships VALUES (1, 4, ?)").run(old);

    const cutoff = now - EMPTY_PROFILE_DAYS * DAY;
    for (const sql of CLEANUP_SQL) d.prepare(sql).run(cutoff);

    const ids = (d.prepare("SELECT id FROM players ORDER BY id").all() as { id: number }[]).map((r) => r.id);
    expect(ids).toEqual([1, 3, 4, 5]);
    expect(d.prepare("SELECT player_id, friend_id FROM friendships").all()).toEqual([{ player_id: 1, friend_id: 4 }]);
  });
});
