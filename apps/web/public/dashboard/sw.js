const CACHE_VERSION = "venuepilot-staff-shell-v1";
const SAFE_SHELL = [
  "/dashboard/offline.html",
  "/dashboard/icon-192.png",
  "/dashboard/icon-512.png",
  "/dashboard/icon-maskable-512.png",
];

function primeSafeShell() {
  return caches.open(CACHE_VERSION).then((cache) => cache.addAll(SAFE_SHELL));
}

function isDashboardPath(pathname) {
  return pathname === "/dashboard" || pathname.startsWith("/dashboard/");
}

function dashboardDestination(value) {
  if (typeof value !== "string") return "/dashboard/notifications";
  try {
    const url = new URL(value, self.location.origin);
    if (url.origin === self.location.origin && isDashboardPath(url.pathname)) {
      return `${url.pathname}${url.search}${url.hash}`;
    }
  } catch {
    // Malformed or untrusted notification destinations fall back to the alert center.
  }
  return "/dashboard/notifications";
}

self.addEventListener("install", (event) => {
  event.waitUntil(primeSafeShell());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("venuepilot-staff-") && key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data?.type === "PRIME_SAFE_CACHES") event.waitUntil(primeSafeShell());
  if (event.data?.type === "CLEAR_SAFE_CACHES") {
    event.waitUntil(
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys.filter((key) => key.startsWith("venuepilot-staff-")).map((key) => caches.delete(key))
          )
        )
    );
  }
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Protected operational data is always network-only and is never written to Cache Storage.
  if (url.pathname.startsWith("/v1/")) return;

  if (event.request.mode === "navigate" && isDashboardPath(url.pathname)) {
    event.respondWith(fetch(event.request).catch(() => caches.match("/dashboard/offline.html")));
    return;
  }

  if (SAFE_SHELL.includes(url.pathname)) {
    event.respondWith(caches.match(event.request).then((cached) => cached ?? fetch(event.request)));
  }
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data?.json() ?? {};
  } catch {
    payload = {};
  }
  const destination = dashboardDestination(payload.url);
  event.waitUntil(
    self.registration.showNotification(payload.title || "VenuePilot Staff", {
      body: payload.body || "Une mise à jour opérationnelle est disponible.",
      icon: "/dashboard/icon-192.png",
      badge: "/dashboard/icon-192.png",
      tag: typeof payload.tag === "string" ? payload.tag : undefined,
      data: { url: destination },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destination = dashboardDestination(event.notification.data?.url);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      const dashboard = clients.find((client) => isDashboardPath(new URL(client.url).pathname));
      if (dashboard) {
        await dashboard.navigate(destination);
        return dashboard.focus();
      }
      return self.clients.openWindow(destination);
    })
  );
});
