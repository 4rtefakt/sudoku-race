import { DIFFICULTIES, median, rankByTime, type Difficulty, type DifficultyStats, type RecentResult, type Rival, type StatsResponse } from "@sudoku-race/shared";
import { headToHead } from "./h2h.js";
import { json, type Env } from "./http.js";
import type { Player } from "./players.js";

interface MyScore {
  day: string;
  difficulty: Difficulty;
  time_ms: number;
  mistakes: number;
  wrong: number;
  hints: number;
}

/** Mes statistiques ; la moyenne des amis et les rangs ne portent que sur mon cercle. */
export async function stats(env: Env, me: Player): Promise<Response> {
  const [mineRes, startedRes, friendsRes, circleRes] = await env.DB.batch([
    env.DB.prepare(
      `SELECT s.day, p.difficulty, s.time_ms, s.mistakes, s.wrong, s.hints
         FROM scores s JOIN puzzles p ON p.day = s.day
        WHERE s.player_id = ?1
        ORDER BY s.day DESC`,
    ).bind(me.id),
    env.DB.prepare(
      `SELECT COUNT(*) AS n FROM attempts a
        WHERE a.player_id = ?1 AND NOT EXISTS (SELECT 1 FROM scores s WHERE s.player_id = a.player_id AND s.day = a.day)`,
    ).bind(me.id),
    env.DB.prepare(
      `SELECT p.difficulty, s.time_ms
         FROM scores s JOIN puzzles p ON p.day = s.day
        WHERE s.player_id IN (SELECT friend_id FROM friendships WHERE player_id = ?1)`,
    ).bind(me.id),
    env.DB.prepare(
      `WITH circle(id) AS (SELECT ?1 UNION SELECT friend_id FROM friendships WHERE player_id = ?1)
       SELECT s.player_id, s.day, s.time_ms FROM scores s
        WHERE s.player_id IN (SELECT id FROM circle)
          AND s.day IN (SELECT day FROM scores WHERE player_id = ?1)`,
    ).bind(me.id),
  ]);
  const mine = (mineRes!.results ?? []) as MyScore[];
  const started = ((startedRes!.results ?? [])[0] as { n: number } | undefined)?.n ?? 0;
  const friendTimes = new Map<Difficulty, number[]>();
  for (const r of (friendsRes!.results ?? []) as { difficulty: Difficulty; time_ms: number }[]) {
    let list = friendTimes.get(r.difficulty);
    if (!list) friendTimes.set(r.difficulty, (list = []));
    list.push(r.time_ms);
  }
  const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

  // rang de chaque jour dans mon cercle
  const byDay = new Map<string, { player: number; timeMs: number }[]>();
  for (const r of (circleRes!.results ?? []) as { player_id: number; day: string; time_ms: number }[]) {
    let list = byDay.get(r.day);
    if (!list) byDay.set(r.day, (list = []));
    list.push({ player: r.player_id, timeMs: r.time_ms });
  }
  const rankOf = (day: string) => {
    const list = rankByTime(byDay.get(day) ?? []);
    return { rank: list.find((e) => e.player === me.id)?.rank ?? 1, of: Math.max(1, list.length) };
  };

  const byDifficulty: DifficultyStats[] = DIFFICULTIES.map((difficulty) => {
    const times = mine.filter((s) => s.difficulty === difficulty).map((s) => s.time_ms);
    const theirs = friendTimes.get(difficulty) ?? [];
    return {
      difficulty,
      solved: times.length,
      bestMs: times.length ? Math.min(...times) : null,
      avgMs: mean(times),
      medianMs: median(times),
      friendsAvgMs: mean(theirs),
      friendsMedianMs: median(theirs),
    };
  });
  const recent: RecentResult[] = mine.slice(0, 10).map((s) => ({
    day: s.day,
    difficulty: s.difficulty,
    timeMs: s.time_ms,
    mistakes: s.mistakes,
    wrong: s.wrong,
    hints: s.hints,
    ...rankOf(s.day),
  }));
  const wins = mine.filter((s) => {
    const r = rankOf(s.day);
    return r.rank === 1 && r.of >= 2;
  }).length;

  // face-à-face : pseudo et code des amis affrontés au moins une fois
  const h2h = await headToHead(env, me.id);
  const people = h2h.size
    ? (
        await env.DB.prepare("SELECT p.id, p.pseudo, p.friend_code FROM friendships f JOIN players p ON p.id = f.friend_id WHERE f.player_id = ?1")
          .bind(me.id)
          .all<{ id: number; pseudo: string; friend_code: string }>()
      ).results.filter((p) => h2h.has(p.id))
    : [];
  const rivals: Rival[] = people
    .map((p) => ({ pseudo: p.pseudo, friendCode: p.friend_code, ...h2h.get(p.id)! }))
    .sort((a, b) => b.common - a.common || a.pseudo.localeCompare(b.pseudo));

  return json(env, {
    solved: mine.length,
    started,
    totalMs: mine.reduce((a, s) => a + s.time_ms, 0),
    clean: mine.filter((s) => s.mistakes + s.wrong + s.hints === 0).length,
    wins,
    byDifficulty,
    recent,
    rivals,
  } satisfies StatsResponse);
}
