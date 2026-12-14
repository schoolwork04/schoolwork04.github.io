// Service worker for the Web Browser page: keeps the page shell available offline.
// It only touches files from this site. Proxy requests go straight to the network.
const CACHE = "web-browser-v2";
const SHELL = ["./", "index.html", "favicon.ico", "icon-192.png", "icon-512.png", "manifest.webmanifest",
  "css/base.css", "css/devtools.css", "css/features/adblock.css", "css/features/downloads.css", "css/features/extensions.css", "css/features/mobile-site.css", "css/layout.css", "css/menus.css", "css/pages.css", "css/tabs.css", "css/toolbar.css", "js/core/util.js", "js/core/settings.js", "js/core/proxy.js", "js/core/url.js", "js/features/permissions.js", "js/features/audio.js", "js/features/history.js", "js/features/icons.js", "js/tabs/state.js", "js/features/extensions.js", "js/features/mobile-site.js", "js/features/downloads.js", "js/features/adblock.js", "js/tabs/frames.js", "js/tabs/tabs.js", "js/ui/tabstrip.js", "js/features/bookmarks.js", "js/ui/menus.js", "js/core/messages.js", "js/features/devtools.js", "js/pages/newtab.js", "js/pages/history.js", "js/pages/settings.js", "js/wiring.js", "js/features/shortcuts.js", "js/core/session.js", "js/main.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  // pages: network first, fall back to the saved copy
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })
        .catch(() => caches.match(req).then((r) => r || caches.match("index.html")))
    );
    return;
  }
  // assets: saved copy first, refresh in the background
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; }).catch(() => hit);
      return hit || net;
    })
  );
});
