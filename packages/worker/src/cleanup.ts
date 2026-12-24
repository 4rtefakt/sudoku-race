import type { Env } from "./http.js";

/**
 * Ménage des profils vides. Un profil n'était créé qu'à la première visite :
 * les robots qui exécutent le JavaScript et les fenêtres privées en laissaient
 * des centaines. Le front ne crée plus le profil qu'à la première action ; ce
 * ménage quotidien retire ceux qui restent vides : jamais une grille commencée,
 * ajoutés par personne, créés il y a plus d'une semaine. Leurs ajouts d'amis
 * (liens d'invitation ouverts par un robot) partent avec eux.
 */
export const EMPTY_PROFILE_DAYS = 7;

const EMPTY = `SELECT p.id FROM players p
  WHERE p.created_at < ?1
    AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.player_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM friendships f WHERE f.friend_id = p.id)`;

/** Les deux requêtes, dans l'ordre (exportées pour les tests sur SQLite). */
export const CLEANUP_SQL = [`DELETE FROM friendships WHERE player_id IN (${EMPTY})`, `DELETE FROM players WHERE id IN (${EMPTY})`] as const;

export async function cleanupEmptyProfiles(env: Env, now = Date.now()): Promise<number> {
  const cutoff = now - EMPTY_PROFILE_DAYS * 86_400_000;
  const res = await env.DB.batch(CLEANUP_SQL.map((sql) => env.DB.prepare(sql).bind(cutoff)));
  return res[1]!.meta.changes;
}
