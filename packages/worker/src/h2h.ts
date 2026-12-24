import type { HeadToHead } from "@sudoku-race/shared";
import type { Env } from "./http.js";

/**
 * Face-à-face avec chacun des joueurs que j'ai ajoutés, sur les jours que nous
 * avons finis tous les deux (temps pénalités comprises).
 */
export async function headToHead(env: Env, meId: number): Promise<Map<number, HeadToHead>> {
  const { results } = await env.DB.prepare(
    `SELECT f.friend_id AS id, COUNT(*) AS common,
            SUM(m.time_ms < o.time_ms) AS wins, SUM(m.time_ms > o.time_ms) AS losses, SUM(m.time_ms = o.time_ms) AS ties,
            AVG(o.time_ms - m.time_ms) AS gap
       FROM friendships f
       JOIN scores m ON m.player_id = f.player_id
       JOIN scores o ON o.player_id = f.friend_id AND o.day = m.day
      WHERE f.player_id = ?1
      GROUP BY f.friend_id`,
  )
    .bind(meId)
    .all<{ id: number; common: number; wins: number; losses: number; ties: number; gap: number }>();
  return new Map(results.map((r) => [r.id, { common: r.common, wins: r.wins, losses: r.losses, ties: r.ties, avgGapMs: Math.round(r.gap) }]));
}
