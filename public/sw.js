/* Aurum service worker: оболочка и статика — cache-first, навигация — network-first с офлайн-фолбэком. Данные живут в IndexedDB, SW их не трогает. */
const VERSION = "aurum-v2";
const SHELL = ["/today", "/calendar", "/list", "/settings", "/finance", "/offline", "/manifest.webmanifest", "/icons/icon-192.png", "/workers/backup.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL).catch(() => undefined)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname === "/workers/backup.js" || url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/samples/")) {
    e.respondWith(caches.open(VERSION).then(async (c) => (await c.match(req)) ?? fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; })));
    return;
  }
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); return r; })
      .catch(async () => (await caches.match(req)) ?? (await caches.match("/today")) ?? (await caches.match("/offline")) ?? Response.error()));
  }
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const href = (e.notification.data && e.notification.data.href) || "/today";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    const c = list.find((w) => "focus" in w);
    if (c) { c.navigate(href); return c.focus(); }
    return self.clients.openWindow(href);
  }));
});
