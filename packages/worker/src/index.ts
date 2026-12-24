import { cors, error, json, type Env } from "./http.js";
import { authenticate, createPlayer, getPlayer, updatePlayer } from "./players.js";
import { days, finish, getPuzzle, start } from "./game.js";
import { addFriend, board, listFriends, removeFriend, season } from "./social.js";
import { stats } from "./stats.js";
import { cleanupEmptyProfiles } from "./cleanup.js";

export type { Env };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname: path } = url;
    const method = request.method;
    if (method === "OPTIONS") return new Response(null, { status: 204, headers: cors(env) });

    if (path === "/api/health") return json(env, { ok: true });
    // Seule route sans identité : création du profil anonyme.
    if (path === "/api/player" && method === "POST") return createPlayer(request, env);

    if (!path.startsWith("/api/")) return error(env, "not_found", 404);
    const me = await authenticate(request, env);

    // Lisibles sans profil : le bandeau des jours et ce qu'on voit d'une grille avant le départ.
    // Le front ne crée plus de profil à la simple visite (les robots en laissaient des centaines).
    if (method === "GET" && path === "/api/days") return days(env, me);
    const pm = path.match(/^\/api\/puzzle\/([0-9-]+)$/);
    if (method === "GET" && pm) return getPuzzle(env, me, pm[1]!);

    if (!me) return error(env, "unauthorized", 401);

    if (path === "/api/player") {
      if (method === "GET") return getPlayer(env, me);
      if (method === "PATCH") return updatePlayer(request, env, me);
    }
    if (path === "/api/start" && method === "POST") return start(request, env, me);
    if (path === "/api/finish" && method === "POST") return finish(request, env, me);
    if (path === "/api/friends" && method === "GET") return listFriends(env, me);
    if (path === "/api/stats" && method === "GET") return stats(env, me);

    let m = path.match(/^\/api\/(board|season)\/([0-9-]+)$/);
    if (m && method === "GET") {
      if (m[1] === "board") return board(env, me, m[2]!);
      return season(env, me, m[2]!);
    }
    m = path.match(/^\/api\/friends\/([A-Za-z0-9-]+)$/);
    if (m) {
      if (method === "POST") return addFriend(env, me, m[1]!);
      if (method === "DELETE") return removeFriend(env, me, m[1]!);
    }
    return error(env, "not_found", 404);
  },

  /** Tâche planifiée (wrangler.toml, [triggers]) : ménage quotidien des profils vides. */
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(cleanupEmptyProfiles(env).then((n) => console.log(`profils vides supprimés : ${n}`)));
  },
} satisfies ExportedHandler<Env>;
