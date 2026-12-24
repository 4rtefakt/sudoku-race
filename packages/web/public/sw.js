// Sudoku Race : service worker. Garde la coquille de l'appli (page et fichiers à
// empreinte) pour l'installation et un démarrage rapide ; l'API n'est jamais
// mise en cache (grilles, chrono et classement viennent toujours du serveur).
const CACHE = "sudoku-race-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(["/", "/manifest.webmanifest", "/icon-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Un fichier absent reçoit la page HTML avec un statut 200 (site à page unique) :
// on ne garde donc une réponse que si elle est du type attendu.
const isHtml = (res) => (res.headers.get("content-type") ?? "").includes("text/html");

const refs = (text) => [...text.matchAll(/\/assets\/[^"'\s)`]+/g)].map((m) => m[0]);

/**
 * Retire du cache les fichiers /assets/ que la nouvelle version ne référence
 * plus (anciens déploiements). Les références suivent la page puis ses scripts
 * (le générateur de l'entraînement n'est cité que par le script principal).
 */
async function prune(html) {
  const keep = new Set(refs(html));
  const cache = await caches.open(CACHE);
  for (const path of [...keep]) {
    if (!path.endsWith(".js")) continue;
    const res = (await cache.match(path)) ?? (await fetch(path).catch(() => null));
    if (res && res.ok) for (const r of refs(await res.clone().text())) keep.add(r);
  }
  for (const req of await cache.keys()) {
    const path = new URL(req.url).pathname;
    if (path.startsWith("/assets/") && !keep.has(path)) await cache.delete(req);
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    // réseau d'abord : une nouvelle version s'affiche dès qu'elle est déployée ; hors ligne, la dernière connue
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && isHtml(res)) {
            const copy = res.clone();
            event.waitUntil(
              copy.text().then(async (html) => {
                const cache = await caches.open(CACHE);
                await cache.put("/", new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
                await prune(html);
              }),
            );
          }
          return res;
        })
        .catch(() => caches.match("/")),
    );
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    // noms à empreinte : un fichier ne change jamais, le cache suffit
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok && !isHtml(res)) {
              const copy = res.clone();
              event.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)));
            }
            return res;
          }),
      ),
    );
  }
});
