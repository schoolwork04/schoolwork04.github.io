// Offline cache service worker shared by every proxied site (served at /__px/sw.js).
// Loaded as plain text by the Worker, so it is not bundled.
const PAGES = "px-pages", ASSETS = "px-assets";
self.addEventListener("install", (e) => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("message", (e) => {
  if (e.data === "clear") e.waitUntil(caches.delete(PAGES).then(() => caches.delete(ASSETS)));
});
async function trim(name, max) {
  const c = await caches.open(name), keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || r.headers.has("range") || u.origin !== location.origin || u.pathname.indexOf("/__px/") === 0) return;
  const d = r.destination;
  if (r.mode === "navigate" || d === "document" || d === "iframe") {
    // pages: network first, saved copy when offline
    e.respondWith(fetch(r).then((res) => {
      const cc = res.headers.get("cache-control") || "";
      if (res.ok && !/no-store/i.test(cc)) { const copy = res.clone(); caches.open(PAGES).then((c) => c.put(r, copy)).then(() => trim(PAGES, 80)); }
      return res;
    }).catch(() => caches.match(r).then((hit) => hit || new Response("You are offline and this page was not saved.", { status: 503, headers: { "Content-Type": "text/plain" } }))));
  } else if (d === "script" || d === "style" || d === "image" || d === "font") {
    // files: saved copy first, refreshed in the background
    e.respondWith(caches.match(r).then((hit) => {
      const net = fetch(r).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(ASSETS).then((c) => c.put(r, copy)).then(() => trim(ASSETS, 400)); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
