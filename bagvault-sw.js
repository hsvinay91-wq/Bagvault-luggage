const CACHE_NAME = "bagvault-shell-v1";
const SHELL_URLS = [
  "/",
  "/index.html",
  "/customer-portal.html",
  "/customer-manifest.webmanifest",
  "/bagvault-manifest.webmanifest",
  "/bagvault-icon-192.png",
  "/bagvault-icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name !== CACHE_NAME).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  // Never cache Supabase/API requests, POST requests, signed images, or external resources.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.includes("/functions/v1/") || url.pathname.includes("/rest/v1/")) return;

  // Network-first for HTML so deployments and portal updates are not stuck on stale HTML.
  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(
      fetch(request).then(response => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        return response;
      }).catch(() => caches.match(request).then(cached => cached || caches.match("/index.html")))
    );
    return;
  }

  // Cache-first only for local static shell assets.
  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      }
      return response;
    }))
  );
});
