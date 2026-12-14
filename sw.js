/* Personal Life service worker.
   Strategy: precache core assets on install; network-first with cache fallback
   at fetch time (online players always get the freshest data.js, offline
   players get the last synced copy). */
const CACHE = "personal-life-v1";
const CORE = [
  "./",
  "./index.html",
  "./game.js",
  "./data.js",
  "./site.webmanifest",
  "./img/favicon.png",
  "./img/apple-touch-icon.png",
  "./img/icon-192.png",
  "./img/icon-512.png",
  "./img/og-image.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(self.location.origin)) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          if (req.mode === "navigate") return caches.match("./index.html");
          return Response.error();
        })
      )
  );
});