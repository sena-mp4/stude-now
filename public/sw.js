const CACHE_NAME = "studenow-shell-v3";
const SHELL_URLS = [
  "/",
  "/estudar",
  "/conta",
  "/privacidade",
  "/termos",
  "/manifest.webmanifest",
  "/icon.svg",
];

function sanitizeNotificationTarget(rawTarget) {
  if (typeof rawTarget !== "string" || !rawTarget.trim()) {
    return "/estudar";
  }
  try {
    const parsed = new URL(rawTarget, self.location.origin);
    if (parsed.origin !== self.location.origin) {
      return "/estudar";
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}` || "/estudar";
  } catch {
    return "/estudar";
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_URLS).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/auth/")
  ) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => {
        if (event.request.mode === "navigate") {
          return caches.match(event.request).then((hit) => hit || caches.match("/"));
        }
        return caches.match(event.request).then((hit) => hit || Response.error());
      }),
  );
});

self.addEventListener("push", (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json() || {};
    } catch {
      data = { body: event.data.text() };
    }
  }
  const title = data.title || "stude.now";
  const body = data.body || "5 questões rápidas para manter sua sequência.";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon.svg",
      badge: "/icon.svg",
      data: { url: sanitizeNotificationTarget(data.url) },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawTarget = event.notification.data && event.notification.data.url;
  const target = sanitizeNotificationTarget(rawTarget);
  event.waitUntil(self.clients.openWindow(target));
});
