const CACHE = "recepty-shell-v6";
const SHELL = ["/", "/login", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request).catch(() => caches.match(request)),
    );
    return;
  }

  // Never cache admin/account shells — stale HTML after deploys breaks the UI.
  if (
    url.pathname.startsWith("/admin/") ||
    url.pathname.startsWith("/ucet") ||
    url.pathname.startsWith("/_next/")
  ) {
    event.respondWith(fetch(request));
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        // Never cache the empty offline page — it breaks ?id= via ignoreSearch.
        if (url.pathname === "/recepty/offline" && !url.searchParams.get("id")) {
          return response;
        }
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;

        if (url.pathname === "/recepty/offline") {
          const shell = await caches.match("/recepty/offline?id=_shell");
          if (shell) return shell;
          const anyOffline = await caches.match("/recepty/offline", {
            ignoreSearch: true,
          });
          if (anyOffline) return anyOffline;
        }

        const recipeMatch = url.pathname.match(/^\/recepty\/([^/]+)\/?$/);
        const segment = recipeMatch?.[1];
        if (segment && segment !== "offline" && segment !== "novy") {
          const offlineUrl = new URL("/recepty/offline", url.origin);
          offlineUrl.searchParams.set("id", segment);
          return Response.redirect(offlineUrl.toString(), 302);
        }

        return (await caches.match("/")) || Response.error();
      }),
  );
});
