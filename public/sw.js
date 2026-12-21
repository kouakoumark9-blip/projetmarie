/* Service worker minimal : rend l'application installable (PWA).
   Aucune donnée métier n'est mise en cache (données personnelles) : réseau uniquement. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => new Response(
      "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><body style='font-family:sans-serif;text-align:center;padding:3rem'><h2>Hors connexion</h2><p>L'application nécessite une connexion Internet.</p>",
      { headers: { "Content-Type": "text/html; charset=utf-8" } })));
  }
});
