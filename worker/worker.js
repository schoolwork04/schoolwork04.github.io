// src/sw/offline.sw.js
var offline_sw_default = '// Offline cache service worker shared by every proxied site (served at /__px/sw.js).\n// Loaded as plain text by the Worker, so it is not bundled.\nconst PAGES = "px-pages", ASSETS = "px-assets";\nself.addEventListener("install", (e) => self.skipWaiting());\nself.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));\nself.addEventListener("message", (e) => {\n  if (e.data === "clear") e.waitUntil(caches.delete(PAGES).then(() => caches.delete(ASSETS)));\n});\nasync function trim(name, max) {\n  const c = await caches.open(name), keys = await c.keys();\n  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);\n}\nself.addEventListener("fetch", (e) => {\n  const r = e.request, u = new URL(r.url);\n  if (r.method !== "GET" || r.headers.has("range") || u.origin !== location.origin || u.pathname.indexOf("/__px/") === 0) return;\n  const d = r.destination;\n  if (r.mode === "navigate" || d === "document" || d === "iframe") {\n    // pages: network first, saved copy when offline\n    e.respondWith(fetch(r).then((res) => {\n      const cc = res.headers.get("cache-control") || "";\n      if (res.ok && !/no-store/i.test(cc)) { const copy = res.clone(); caches.open(PAGES).then((c) => c.put(r, copy)).then(() => trim(PAGES, 80)); }\n      return res;\n    }).catch(() => caches.match(r).then((hit) => hit || new Response("You are offline and this page was not saved.", { status: 503, headers: { "Content-Type": "text/plain" } }))));\n  } else if (d === "script" || d === "style" || d === "image" || d === "font") {\n    // files: saved copy first, refreshed in the background\n    e.respondWith(caches.match(r).then((hit) => {\n      const net = fetch(r).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(ASSETS).then((c) => c.put(r, copy)).then(() => trim(ASSETS, 400)); } return res; }).catch(() => hit);\n      return hit || net;\n    }));\n  }\n});\n';

// src/shim/00-setup.shim.js
var setup_shim_default = `// SHIM PART - Page address, settings and URL helpers. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
  var C = window.__PX, ORIGIN = C.origin, HOME = ORIGIN + "/";
  var SKIP = /^\\s*(data:|blob:|javascript:|mailto:|tel:|about:|#)/i;
  var CFG = { ws: 1, fetch: 1, workers: 1, spoof: 1, keys: [] };

  // Mirror the real address into the page's own path, query and hash, so site routers
  // that read the address see /search?q=... and not the proxy's /?url=...
  var RU = new URL(C.real);
  try { if (location.hash) RU.hash = location.hash; } catch (e) {}
  try { history.replaceState(history.state, "", RU.pathname + RU.search + RU.hash); } catch (e) {}
  function real() {
    try { return new URL(location.pathname + location.search + location.hash, RU.origin); }
    catch (e) { return RU; }
  }
  function unprox(u) {
    u = String(u || "");
    if (u.indexOf(HOME + "?url=") !== 0) return u;
    try { var x = new URL(u); return x.searchParams.get("url") + x.hash; } catch (e) { return u; }
  }
  function wrap(u) {
    if (u === null || u === undefined) return u;
    u = String(u);
    if (!u || SKIP.test(u) || u.indexOf(HOME + "?url=") === 0) return u;
    try {
      if (u.indexOf(ORIGIN + "/") === 0) u = u.slice(ORIGIN.length);
      var abs = new URL(u, real()).href, i = abs.indexOf("#");
      return HOME + "?url=" + encodeURIComponent(i < 0 ? abs : abs.slice(0, i)) + (CFG.ab ? "&ab=1" : "") + (C.ua ? "&ua=m" : "") + (i < 0 ? "" : abs.slice(i));
    } catch (e) { return u; }
  }
  function toParent(msg) { try { if (parent !== window) parent.postMessage(msg, "*"); } catch (e) {} }
`;

// src/shim/10-adblock.shim.js
var adblock_shim_default = `// SHIM PART - Ad and tracker blocking. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
  // ---- ad / tracker blocker (hosts from the Worker, O(1) set lookups) ----
  CFG.ab = C.ab ? 1 : 0;
  var ADS = Object.create(null);
  String(C.ads || "").split(" ").forEach(function (h) { if (h) ADS[h] = "ads"; });
  String(C.trk || "").split(" ").forEach(function (h) { if (h) ADS[h] = "trk"; });
  function adKind(u) {
    if (!CFG.ab) return "";
    try {
      var h = new URL(unprox(String(u)), real()).hostname.toLowerCase(), i;
      while (h) { if (ADS[h]) return ADS[h]; i = h.indexOf("."); if (i < 0) break; h = h.slice(i + 1); }
    } catch (e) {}
    return "";
  }
  function blocked(k, ty, u, nolog) {
    var s = unprox(String(u));
    toParent({ type: "px-ab", k: k, t: ty, u: s });
    if (!nolog) toParent({ type: "px-dt", k: "net", d: { m: "GET", u: s, s: "BLOCKED", t: 0, ty: ty } });
  }
  var AB_CSS = "ins.adsbygoogle,.adsbygoogle,[id^=\\"google_ads\\"],[id^=\\"div-gpt-ad\\"],[data-ad-slot],[data-google-query-id],iframe[id^=\\"google_ads_iframe\\"],iframe[src*=\\"doubleclick.net\\"],iframe[src*=\\"googlesyndication.com\\"],[id*=\\"taboola\\"],[class*=\\"taboola\\"],.OUTBRAIN,[id^=\\"outbrain\\"],[id^=\\"ad-slot\\"],.ad-slot,.ad-banner,.ad-container,.advert,.advertisement,.ad-unit,.sponsored-ad,[aria-label=\\"Advertisement\\"],[aria-label=\\"advertisement\\"],[data-testid=\\"ad\\"],#ad-banner,#ads,#advert,.adsbox,.pub_300x250,.textads{display:none!important}";
  function abCSS(on) {
    var st = document.getElementById("__pxab");
    if (on && !st) {
      st = document.createElement("style"); st.id = "__pxab"; st.textContent = AB_CSS;
      (document.head || document.documentElement).appendChild(st);
    } else if (!on && st) st.remove();
  }
  abCSS(!!CFG.ab);
  function abMeta() {
    // elements the Worker already removed from the page source leave a marker behind
    var ms = document.querySelectorAll('meta[name="px-blocked"]');
    for (var i = 0; i < ms.length; i++) {
      var p = (ms[i].getAttribute("content") || "").split("|");
      blocked(p[0], p[1], decodeURIComponent(p[2] || ""), false);
      ms[i].remove();
    }
  }
`;

// src/shim/20-mobile-site.shim.js
var mobile_site_shim_default = '// SHIM PART - Mobile site: the page sees a phone. Plain text pasted inside one function in shim/index.js.\n// Parts share variables, so keep the order of the file names.\n  // mobile site: the page also sees a phone (user agent, touch points)\n  if (C.ua) try {\n    var MUA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";\n    var nv = function (k, v) { try { Object.defineProperty(Navigator.prototype, k, { get: function () { return v; }, configurable: true }); } catch (e) {} };\n    nv("userAgent", MUA); nv("appVersion", MUA.slice(8)); nv("platform", "Linux armv81"); nv("maxTouchPoints", 5);\n    nv("userAgentData", { mobile: true, platform: "Android", brands: [{ brand: "Chromium", version: "140" }, { brand: "Google Chrome", version: "140" }],\n      getHighEntropyValues: function () { return Promise.resolve({ mobile: true, platform: "Android", platformVersion: "14.0.0", model: "Pixel 8" }); } });\n  } catch (e) {}\n  document.addEventListener("DOMContentLoaded", abMeta);\n  addEventListener("load", abMeta);\n';

// src/shim/30-location.shim.js
var location_shim_default = '// SHIM PART - Fake location: pages see the real site address. Plain text pasted inside one function in shim/index.js.\n// Parts share variables, so keep the order of the file names.\n  // fake location: pages see the real site address instead of the proxy\n  var FL = (function () {\n    function r() { return CFG.spoof ? (real() || location) : location; }\n    function nav(v) { location.assign(wrap(v)); }\n    var o = {};\n    ["origin", "protocol", "host", "hostname", "port", "pathname", "search", "hash"].forEach(function (p) {\n      Object.defineProperty(o, p, {\n        enumerable: true,\n        get: function () { return r()[p]; },\n        set: function (v) {\n          if (p === "hash") { location.hash = v; return; }\n          try { var u = new URL(r().href); u[p] = v; nav(u.href); } catch (e) {}\n        }\n      });\n    });\n    Object.defineProperty(o, "href", { enumerable: true, get: function () { return r().href; }, set: function (v) { nav(v); } });\n    o.assign = function (u) { nav(u); };\n    o.replace = function (u) { location.replace(wrap(u)); };\n    o.reload = function () { location.reload(); };\n    o.toString = function () { return r().href; };\n    o.valueOf = o.toString;\n    o.ancestorOrigins = location.ancestorOrigins;\n    return o;\n  })();\n  try {\n    Object.defineProperty(window, "__pxL", { get: function () { return FL; }, set: function (v) { FL.href = v; }, configurable: true });\n    ["URL", "documentURI"].forEach(function (p) {\n      Object.defineProperty(Document.prototype, p, { get: function () { return FL.href; }, configurable: true });\n    });\n    Object.defineProperty(window, "origin", { get: function () { return FL.origin; }, configurable: true });\n  } catch (e) {}\n';

// src/shim/40-media.shim.js
var media_shim_default = '// SHIM PART - Audio and recording indicators, mute. Plain text pasted inside one function in shim/index.js.\n// Parts share variables, so keep the order of the file names.\n  var realRegP = null;\n  // audio + recording indicators, tab mute\n  var MUTED = false, mutedByUs = [], streams = [], ctxs = [], lastMedia = "";\n  function mediaEls() { return [].slice.call(document.querySelectorAll("audio,video")); }\n  function applyMute() {\n    mediaEls().forEach(function (m) { if (!m.muted) { m.muted = true; mutedByUs.push(m); } });\n    ctxs.forEach(function (c) { try { c.suspend(); } catch (e) {} });\n  }\n  try {\n    var md = navigator.mediaDevices;\n    if (md && md.getUserMedia) { var gum = md.getUserMedia.bind(md); md.getUserMedia = function (c) { return gum(c).then(function (s) { streams.push({ s: s, d: 0 }); return s; }); }; }\n    if (md && md.getDisplayMedia) { var gdm = md.getDisplayMedia.bind(md); md.getDisplayMedia = function (c) { return gdm(c).then(function (s) { streams.push({ s: s, d: 1 }); return s; }); }; }\n  } catch (e) {}\n  ["AudioContext", "webkitAudioContext"].forEach(function (n) {\n    var O = window[n];\n    if (!O) return;\n    var W = function (o) { var c = o === undefined ? new O() : new O(o); ctxs.push(c); if (MUTED) { try { c.suspend(); } catch (e) {} } return c; };\n    W.prototype = O.prototype;\n    window[n] = W;\n  });\n  document.addEventListener("play", function () { if (MUTED) applyMute(); }, true);\n  setInterval(function () {\n    if (MUTED) applyMute();\n    var a = mediaEls().some(function (m) {\n      var snd = !m.muted || mutedByUs.indexOf(m) >= 0;\n      var hasA = m.tagName === "AUDIO" || !("webkitAudioDecodedByteCount" in m) || m.webkitAudioDecodedByteCount > 0;\n      return !m.paused && !m.ended && m.readyState > 2 && m.volume > 0 && snd && hasA;\n    });\n    var r = { mic: 0, cam: 0, screen: 0 };\n    streams = streams.filter(function (x) { return x.s.getTracks().some(function (t) { return t.readyState === "live"; }); });\n    streams.forEach(function (x) { x.s.getTracks().forEach(function (t) { if (t.readyState !== "live") return; if (x.d) r.screen = 1; else if (t.kind === "audio") r.mic = 1; else r.cam = 1; }); });\n    var k = a + "|" + r.mic + r.cam + r.screen;\n    if (k !== lastMedia) { lastMedia = k; toParent({ type: "px-media", audio: a, rec: r }); }\n  }, 700);\n';

// src/shim/50-downloads.shim.js
var downloads_shim_default = `// SHIM PART - Download links go to the Downloads page. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
  // links that are files (download attribute or a typical file type) are handed to the browser's Downloads
  addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || parent === window) return;
    var h = a.getAttribute("href") || "";
    if (SKIP.test(h) && h.indexOf("blob:") !== 0) return;
    if (h.indexOf("blob:") === 0 || h.indexOf("data:") === 0) return;
    var u;
    try { u = new URL(unprox(a.href), real()); } catch (x) { return; }
    var file = /\\.(zip|rar|7z|tar|gz|tgz|bz2|xz|exe|msi|dmg|pkg|deb|rpm|apk|ipa|iso|img|bin|jar|crx|xpi|torrent)$/i.test(u.pathname);
    if (a.hasAttribute("download") || file) {
      e.preventDefault(); e.stopPropagation();
      toParent({ type: "px-download", url: u.href, name: a.getAttribute("download") || "" });
    }
  }, true);
`;

// src/shim/55-webapp.shim.js
var webapp_shim_default = `// SHIM PART - Web apps: tell the browser about the page's manifest so it can offer to install it. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
  function pxManifest() {
    var l = document.querySelector('link[rel="manifest"]');
    if (l) { try { toParent({ type: "px-manifest", href: unprox(l.href), name: document.title }); } catch (e) {} }
  }
  document.addEventListener("DOMContentLoaded", pxManifest);
`;

// src/shim/60-extensions.shim.js
var extensions_shim_default = '// SHIM PART - Extension content scripts and chrome.* stand-in. Plain text pasted inside one function in shim/index.js.\n// Parts share variables, so keep the order of the file names.\n  // ---- browser extensions: content scripts and styles, with a small chrome.* stand-in ----\n  function extStore(id) {\n    var P = "__pxext:" + id + ":";\n    function ls() { return window.localStorage; }\n    function keys(k) {\n      var a = [], i, n;\n      if (k == null) { for (i = 0; i < ls().length; i++) { n = ls().key(i); if (n.indexOf(P) === 0) a.push(n.slice(P.length)); } return a; }\n      if (typeof k === "string") return [k];\n      return Array.isArray(k) ? k : Object.keys(k);\n    }\n    function done(cb, v) { if (typeof cb === "function") { setTimeout(function () { cb(v); }, 0); return undefined; } return Promise.resolve(v); }\n    return {\n      get: function (k, cb) {\n        if (typeof k === "function") { cb = k; k = null; }\n        var o = {}, d = k && typeof k === "object" && !Array.isArray(k) ? k : {};\n        keys(k).forEach(function (n) {\n          var v = ls().getItem(P + n);\n          if (v !== null) { try { o[n] = JSON.parse(v); } catch (e) {} } else if (n in d) o[n] = d[n];\n        });\n        return done(cb, o);\n      },\n      set: function (o, cb) { for (var n in o) ls().setItem(P + n, JSON.stringify(o[n])); return done(cb); },\n      remove: function (k, cb) { keys(k).forEach(function (n) { ls().removeItem(P + n); }); return done(cb); },\n      clear: function (cb) { keys(null).forEach(function (n) { ls().removeItem(P + n); }); return done(cb); }\n    };\n  }\n  function mkChrome(x) {\n    var ev = function () { return { addListener: function () {}, removeListener: function () {}, hasListener: function () { return false; } }; };\n    var url = function (p) { return ORIGIN + "/__px/ext/" + x.id + "/" + String(p || "").replace(/^\\//, ""); };\n    var st = extStore(x.id);\n    return {\n      runtime: {\n        id: x.id, lastError: null, getURL: url, getManifest: function () { return x.manifest; },\n        sendMessage: function () { var cb = arguments[arguments.length - 1]; if (typeof cb === "function") setTimeout(function () { cb(); }, 0); return Promise.resolve(); },\n        connect: function () { return { postMessage: function () {}, disconnect: function () {}, onMessage: ev(), onDisconnect: ev() }; },\n        onMessage: ev(), onConnect: ev(), onInstalled: ev(), onStartup: ev()\n      },\n      extension: { getURL: url },\n      storage: { local: st, sync: st, session: st, onChanged: ev() },\n      i18n: {\n        getMessage: function (k) { var m = x.msgs && (x.msgs[k] || x.msgs[String(k).toLowerCase()]); return m ? String(m.message || "") : ""; },\n        getUILanguage: function () { return navigator.language || "en"; }\n      },\n      tabs: { query: function (q, cb) { return done0(cb, []); }, sendMessage: function () { return Promise.resolve(); } }\n    };\n  }\n  function done0(cb, v) { if (typeof cb === "function") { setTimeout(function () { cb(v); }, 0); return undefined; } return Promise.resolve(v); }\n  function runExt(list) {\n    (list || []).forEach(function (x) {\n      (x.css || []).forEach(function (c) {\n        var el = document.createElement("style"); el.textContent = c;\n        (document.head || document.documentElement).appendChild(el);\n      });\n      var run = function () {\n        var chr = mkChrome(x);\n        (x.js || []).forEach(function (code) {\n          try { (new Function("chrome", "browser", code)).call(window, chr, chr); }\n          catch (e) { dt("console", { l: "error", t: "[" + x.name + "] " + (e && e.message || e) }); }\n        });\n      };\n      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();\n    });\n  }\n';

// src/shim/70-network.shim.js
var network_shim_default = '// SHIM PART - fetch, XHR, window.open, workers, WebSocket. Plain text pasted inside one function in shim/index.js.\n// Parts share variables, so keep the order of the file names.\n  // fetch / XHR / window.open\n  var of = window.fetch;\n  if (of) window.fetch = function (input, init) {\n    var bk = adKind(typeof input === "string" || input instanceof URL ? input : (input && input.url) || "");\n    if (bk) { blocked(bk, "fetch", typeof input === "string" || input instanceof URL ? input : input.url, true); var er = new TypeError("Failed to fetch"); er.__pxb = 1; return Promise.reject(er); }\n    if (!CFG.fetch) return of.call(this, input, init);\n    try {\n      if (typeof input === "string" || input instanceof URL) input = wrap(input);\n      else if (input && input.url) {\n        var r = input, self = this;\n        var hasBody = r.method !== "GET" && r.method !== "HEAD";\n        return (hasBody ? r.clone().arrayBuffer() : Promise.resolve(undefined)).then(function (b) {\n          var o = { method: r.method, headers: r.headers, credentials: r.credentials, signal: r.signal, body: b };\n          if (init) for (var k in init) o[k] = init[k];\n          return of.call(self, wrap(r.url), o);\n        });\n      }\n    } catch (e) {}\n    return of.call(this, input, init);\n  };\n  if (navigator.sendBeacon) {\n    var sb = navigator.sendBeacon;\n    navigator.sendBeacon = function (u, d) { var bk = adKind(u); if (bk) { blocked(bk, "beacon", u); return false; } return sb.call(this, wrap(u), d); };\n  }\n  var xo = XMLHttpRequest.prototype.open;\n  XMLHttpRequest.prototype.open = function (m, u) {\n    var a = Array.prototype.slice.call(arguments);\n    this.__m = m;\n    this.__bk = adKind(u); this.__bu = u;\n    a[1] = CFG.fetch ? wrap(u) : u;\n    return xo.apply(this, a);\n  };\n  var __oo = window.open;\n  window.open = function (u, n, f) {\n    if (!u) return null;\n    try {\n      var abs = new URL(unprox(String(u)), real()).href;\n      // real popup windows (login / OAuth) keep their opener so they can talk back to the page\n      if (f && /width|height|popup/i.test(String(f))) return __oo.call(window, wrap(abs), n, f);\n      if (parent !== window) toParent({ type: "proxy-open", url: abs });\n      else location.href = wrap(abs);\n    } catch (e) {}\n    return null;\n  };\n  ["Worker", "SharedWorker"].forEach(function (n) {\n    var O = window[n];\n    if (!O) return;\n    var W = function (u, o) { return new O(CFG.workers ? wrap(u) : u, o); };\n    W.prototype = O.prototype;\n    window[n] = W;\n  });\n  var OW = window.WebSocket;\n  if (OW) {\n    var WS = function (u, p) {\n      var bk = adKind(u);\n      if (bk) { blocked(bk, "ws", u); u = "wss://blocked.invalid/"; }\n      else if (CFG.ws) try {\n        var a = new URL(String(u), real());\n        if (a.protocol === "wss:") a.protocol = "https:";\n        else if (a.protocol === "ws:") a.protocol = "http:";\n        u = ORIGIN.replace(/^http/, "ws") + "/?url=" + encodeURIComponent(a.href);\n      } catch (e) {}\n      return p === undefined ? new OW(u) : new OW(u, p);\n    };\n    WS.prototype = OW.prototype;\n    ["CONNECTING", "OPEN", "CLOSING", "CLOSED"].forEach(function (k) { WS[k] = OW[k]; });\n    window.WebSocket = WS;\n  }\n  try {\n    if (window.EventSource) {\n      var OE = window.EventSource;\n      var ES = function (u, o) { var bk = adKind(u); if (bk) { blocked(bk, "es", u); return new OE("http://blocked.invalid/", o); } return new OE(wrap(u), o); };\n      ES.prototype = OE.prototype;\n      window.EventSource = ES;\n    }\n  } catch (e) {}\n';

// src/shim/80-urls.shim.js
var urls_shim_default = `// SHIM PART - URL properties, history, links, forms, new elements, address reports. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
  // URL properties and setAttribute
  [
    ["HTMLAnchorElement", "href"], ["HTMLLinkElement", "href"], ["HTMLScriptElement", "src"],
    ["HTMLImageElement", "src"], ["HTMLIFrameElement", "src"], ["HTMLSourceElement", "src"],
    ["HTMLMediaElement", "src"], ["HTMLEmbedElement", "src"], ["HTMLTrackElement", "src"],
    ["HTMLVideoElement", "poster"]
  ].forEach(function (p) {
    try {
      var proto = window[p[0]].prototype, d = Object.getOwnPropertyDescriptor(proto, p[1]);
      if (d && d.set) Object.defineProperty(proto, p[1], {
        get: d.get, configurable: true, enumerable: d.enumerable,
        set: function (v) {
          var bk = /Script|Image|IFrame/.test(p[0]) && p[1] === "src" ? adKind(v) : "";
          if (bk) { blocked(bk, /Script/.test(p[0]) ? "script" : /Image/.test(p[0]) ? "image" : "frame", v); return; }
          d.set.call(this, wrap(v));
        }
      });
    } catch (e) {}
  });
  var sa = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (n, v) {
    var k = String(n).toLowerCase();
    if (k === "src" && /^(SCRIPT|IMG|IFRAME)$/.test(this.tagName || "")) {
      var bk = adKind(v);
      if (bk) { blocked(bk, this.tagName === "SCRIPT" ? "script" : this.tagName === "IMG" ? "image" : "frame", v); return; }
    }
    if (k === "src" || k === "href" || k === "poster" || k === "data") v = wrap(v);
    return sa.call(this, n, v);
  };

  // history
  ["pushState", "replaceState"].forEach(function (n) {
    var o = history[n];
    history[n] = function (s, t, u) {
      if (u !== undefined && u !== null) {
        try {
          var a = new URL(unprox(String(u)), real());
          u = a.origin === RU.origin ? a.pathname + a.search + a.hash : wrap(u);
        } catch (e) {}
      }
      var r = o.call(this, s, t, u);
      notify();
      return r;
    };
  });

  // link clicks (links added later, target=_blank)
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    var h = a.getAttribute("href");
    if (!h || SKIP.test(h)) return;
    var out = wrap(h), blank = a.target && a.target !== "_self" && a.target !== "_top" && a.target !== "_parent";
    if (blank && parent !== window) {
      e.preventDefault();
      try { toParent({ type: "proxy-open", url: new URL(unprox(h), real()).href }); } catch (x) {}
    } else if (out !== h) {
      e.preventDefault();
      location.href = out;
    }
  }, true);

  // forms
  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (!f || f.tagName !== "FORM" || e.defaultPrevented) return;
    var ru;
    var hu = f.querySelector('input[name="__pxf"]') ? f.querySelector('input[name="__pxu"]') : null;
    try { ru = hu ? new URL(hu.value) : new URL(unprox(new URL(f.getAttribute("action") || "", real()).href)); } catch (x) { return; }
    var method = (f.getAttribute("method") || "get").toLowerCase();
    if (method === "get") {
      e.preventDefault();
      var fd;
      try { fd = new FormData(f, e.submitter); } catch (x) { fd = new FormData(f); }
      var p = new URLSearchParams();
      fd.forEach(function (v, k) { if (hu && (k === "__pxu" || k === "__pxf")) return; if (typeof v === "string") p.append(k, v); });
      ru.search = p.toString();
      location.href = wrap(ru.href);
    } else {
      sa.call(f, "action", wrap(ru.href));
    }
  }, true);

  // elements inserted later (innerHTML etc.)
  function fixOne(el) {
    if (CFG.ab && /^(SCRIPT|IMG|IFRAME)$/.test(el.tagName || "")) {
      var s0 = el.getAttribute("src"), bk = s0 && adKind(s0);
      if (bk) { blocked(bk, el.tagName === "SCRIPT" ? "script" : el.tagName === "IMG" ? "image" : "frame", s0); el.remove(); return; }
    }
    var attrs = ["src", "href", "poster"];
    for (var i = 0; i < attrs.length; i++) {
      var v = el.getAttribute && el.getAttribute(attrs[i]);
      if (v) { var w = wrap(v); if (w !== v) sa.call(el, attrs[i], w); }
    }
  }
  function fixTree(n) {
    if (!n || n.nodeType !== 1) return;
    fixOne(n);
    var k = n.querySelectorAll ? n.querySelectorAll("[src],[href],[poster]") : [];
    for (var j = 0; j < k.length; j++) fixOne(k[j]);
  }
  try {
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { for (var i = 0; i < m.addedNodes.length; i++) fixTree(m.addedNodes[i]); });
    }).observe(document, { childList: true, subtree: true });
  } catch (e) {}

  try {
    // A real service worker would be shared by every proxied site (one address), so sites get a
    // harmless stand-in instead: registering succeeds, but nothing intercepts requests.
    var sw = navigator.serviceWorker;
    if (sw) {
      try { var realReg = sw.register.bind(sw); realRegP = realReg("/__px/sw.js", { scope: "/" }); realRegP.catch(function () {}); } catch (e) {}
      var fakeReg = { scope: RU.origin + "/", active: null, installing: null, waiting: null,
        unregister: function () { return Promise.resolve(true); }, update: function () { return Promise.resolve(); },
        addEventListener: function () {}, removeEventListener: function () {} };
      sw.register = function () { return Promise.resolve(fakeReg); };
      sw.getRegistration = function () { return Promise.resolve(undefined); };
      sw.getRegistrations = function () { return Promise.resolve([]); };
    }
  } catch (e) {}

  // tell the browser UI where we are
  var last = "";
  function notify() {
    var r = real();
    if (!r) return;
    var k = r.href + "|" + document.title;
    if (k === last) return;
    last = k;
    toParent({ type: "proxy-nav", url: r.href, title: document.title || "" });
  }
  addEventListener("DOMContentLoaded", notify);
  addEventListener("load", notify);
  addEventListener("hashchange", notify);
  addEventListener("popstate", notify);
  addEventListener("beforeunload", function () { toParent({ type: "proxy-loading" }); });
  setInterval(notify, 1000);
  addEventListener("message", function (e) {
    var d = e.data;
    if (e.source !== parent || !d || d.type !== "proxy-cmd") return;
    if (d.cmd === "back") history.back();
    else if (d.cmd === "forward") history.forward();
    else if (d.cmd === "reload") location.reload();
  });
`;

// src/shim/90-storage.shim.js
var storage_shim_default = '// SHIM PART - Per-site storage and cookies. Plain text pasted inside one function in shim/index.js.\n// Parts share variables, so keep the order of the file names.\n  // ---------- per-site storage, cookies, devtools agent, context menu ----------\n  var HOSTNAME = (real() || { hostname: "unknown" }).hostname;\n  var NS = HOSTNAME + "::";\n  function fmt(x) {\n    if (typeof x === "string") return x;\n    if (x instanceof Error) return x.stack || String(x);\n    try { var s = JSON.stringify(x); return s === undefined ? String(x) : s; } catch (e) { return String(x); }\n  }\n  function dt(k, d) { toParent({ type: "px-dt", k: k, d: d }); }\n\n  function nsStorage(st) {\n    function keys() { var a = [], i, k; for (i = 0; i < st.length; i++) { k = st.key(i); if (k.indexOf(NS) === 0) a.push(k.slice(NS.length)); } return a; }\n    var api = {\n      getItem: function (k) { return st.getItem(NS + k); },\n      setItem: function (k, v) { st.setItem(NS + k, v); },\n      removeItem: function (k) { st.removeItem(NS + k); },\n      clear: function () { keys().forEach(function (k) { st.removeItem(NS + k); }); },\n      key: function (i) { var a = keys(); return i < a.length ? a[i] : null; }\n    };\n    return new Proxy(api, {\n      get: function (t, p) {\n        if (p === "length") return keys().length;\n        if (typeof p === "string" && !(p in t)) { var v = st.getItem(NS + p); return v === null ? undefined : v; }\n        return t[p];\n      },\n      set: function (t, p, v) { st.setItem(NS + p, String(v)); return true; },\n      deleteProperty: function (t, p) { st.removeItem(NS + p); return true; },\n      has: function (t, p) { return p in t || (typeof p === "string" && st.getItem(NS + p) !== null); },\n      ownKeys: function () { return keys(); },\n      getOwnPropertyDescriptor: function (t, p) {\n        if (typeof p === "string" && st.getItem(NS + p) !== null) return { value: st.getItem(NS + p), writable: true, enumerable: true, configurable: true };\n      }\n    });\n  }\n  var LSP, SSP;\n  try {\n    LSP = nsStorage(window.localStorage); SSP = nsStorage(window.sessionStorage);\n    Object.defineProperty(window, "localStorage", { get: function () { return LSP; }, configurable: true });\n    Object.defineProperty(window, "sessionStorage", { get: function () { return SSP; }, configurable: true });\n  } catch (e) {}\n  try {\n    if (window.indexedDB) {\n      var idb = window.indexedDB;\n      var idbw = {\n        open: function (n, v) { return v === undefined ? idb.open(NS + n) : idb.open(NS + n, v); },\n        deleteDatabase: function (n) { return idb.deleteDatabase(NS + n); },\n        cmp: function (a, b) { return idb.cmp(a, b); },\n        databases: function () {\n          return idb.databases().then(function (l) {\n            return l.filter(function (d) { return d.name.indexOf(NS) === 0; }).map(function (d) { return { name: d.name.slice(NS.length), version: d.version }; });\n          });\n        }\n      };\n      Object.defineProperty(window, "indexedDB", { get: function () { return idbw; }, configurable: true });\n    }\n  } catch (e) {}\n  try {\n    if (window.caches) {\n      var cs = window.caches;\n      var cw = {\n        open: function (n) { return cs.open(NS + n); },\n        has: function (n) { return cs.has(NS + n); },\n        "delete": function (n) { return cs["delete"](NS + n); },\n        keys: function () { return cs.keys().then(function (l) { return l.filter(function (n) { return n.indexOf(NS) === 0; }).map(function (n) { return n.slice(NS.length); }); }); },\n        match: function (r, o) { return cs.match(r, o); }\n      };\n      Object.defineProperty(window, "caches", { get: function () { return cw; }, configurable: true });\n    }\n  } catch (e) {}\n\n  // cookies: the Worker keeps them as px!<domain>!<hex name> cookies\n  function hex(s) { return Array.prototype.map.call(new TextEncoder().encode(s), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }\n  function unhex(h) { var a = []; for (var i = 0; i < h.length; i += 2) a.push(parseInt(h.substr(i, 2), 16)); return new TextDecoder().decode(new Uint8Array(a)); }\n  try {\n    var cdesc = Object.getOwnPropertyDescriptor(Document.prototype, "cookie");\n    Object.defineProperty(document, "cookie", {\n      configurable: true,\n      get: function () {\n        var out = [];\n        (cdesc.get.call(document) || "").split(/;\\s*/).forEach(function (p) {\n          if (p.indexOf("px!") !== 0) return;\n          var eq = p.indexOf("="), parts = p.slice(0, eq).split("!"), dom = parts[1];\n          if (dom && parts[2] && (HOSTNAME === dom || HOSTNAME.slice(-dom.length - 1) === "." + dom)) out.push(unhex(parts[2]) + p.slice(eq));\n        });\n        return out.join("; ");\n      },\n      set: function (v) {\n        var segs = String(v).split(/;\\s*/), nv = segs[0], eq = nv.indexOf("=");\n        if (eq < 1) return;\n        var name = nv.slice(0, eq).trim(), val = nv.slice(eq + 1), dom = HOSTNAME, keep = [];\n        segs.slice(1).forEach(function (a) {\n          var i = a.indexOf("="), k = (i < 0 ? a : a.slice(0, i)).trim().toLowerCase(), x = i < 0 ? "" : a.slice(i + 1);\n          if (k === "domain") { var d = x.trim().replace(/^\\./, "").toLowerCase(); if (HOSTNAME === d || HOSTNAME.slice(-d.length - 1) === "." + d) dom = d; }\n          else if (k === "max-age" || k === "expires") keep.push(a);\n        });\n        cdesc.set.call(document, "px!" + dom + "!" + hex(name) + "=" + val + "; Path=/; Secure; SameSite=None; Partitioned" + (keep.length ? "; " + keep.join("; ") : ""));\n      }\n    });\n  } catch (e) {}\n';

// src/shim/95-devtools.shim.js
var devtools_shim_default = '// SHIM PART - Developer tools agent and context menu. Plain text pasted inside one function in shim/index.js.\n// Parts share variables, so keep the order of the file names.\n  // devtools agent: console, network, DOM, storage, eval\n  ["log", "info", "warn", "error", "debug"].forEach(function (l) {\n    var o = console[l];\n    console[l] = function () {\n      try { dt("console", { l: l, t: Array.prototype.map.call(arguments, fmt).join(" ") }); } catch (e) {}\n      return o.apply(console, arguments);\n    };\n  });\n  addEventListener("error", function (e) { dt("console", { l: "error", t: (e.message || "Error") + " (" + unprox(e.filename || "") + ":" + e.lineno + ")" }); });\n  addEventListener("unhandledrejection", function (e) { dt("console", { l: "error", t: "Unhandled rejection: " + fmt(e.reason) }); });\n  var f2 = window.fetch;\n  if (f2) window.fetch = function (i, n) {\n    var t0 = Date.now(), m = (n && n.method) || (i && i.method) || "GET", u = typeof i === "string" ? i : (i && i.url) || String(i);\n    var p = f2.apply(this, arguments);\n    p.then(function (r) { dt("net", { m: m, u: unprox(u), s: r.status, t: Date.now() - t0, ty: "fetch" }); }, function (x) { if (x && x.__pxb) return; dt("net", { m: m, u: unprox(u), s: 0, t: Date.now() - t0, ty: "fetch" }); });\n    return p;\n  };\n  var xs = XMLHttpRequest.prototype.send;\n  XMLHttpRequest.prototype.send = function () {\n    var x = this, t0 = Date.now();\n    if (x.__bk) {\n      blocked(x.__bk, "xhr", x.__bu);\n      setTimeout(function () { ["error", "loadend"].forEach(function (n) { try { x.dispatchEvent(new Event(n)); } catch (e) {} if (typeof x["on" + n] === "function") try { x["on" + n](new Event(n)); } catch (e) {} }); }, 0);\n      return;\n    }\n    x.addEventListener("loadend", function () { dt("net", { m: x.__m || "GET", u: unprox(x.responseURL || ""), s: x.status, t: Date.now() - t0, ty: "xhr" }); });\n    return xs.apply(this, arguments);\n  };\n  function snapshot() {\n    var o = { cookies: [], ls: [], ss: [], idb: [] }, i, k;\n    (document.cookie || "").split(/;\\s*/).forEach(function (c) { if (c) { var e = c.indexOf("="); o.cookies.push([c.slice(0, e), c.slice(e + 1)]); } });\n    try { for (i = 0; i < LSP.length; i++) { k = LSP.key(i); o.ls.push([k, LSP.getItem(k)]); } } catch (e) {}\n    try { for (i = 0; i < SSP.length; i++) { k = SSP.key(i); o.ss.push([k, SSP.getItem(k)]); } } catch (e) {}\n    var done = function () { dt("storage", o); };\n    if (window.indexedDB && window.indexedDB.databases) window.indexedDB.databases().then(function (l) { o.idb = l.map(function (d) { return d.name + " (v" + d.version + ")"; }); done(); }, done); else done();\n  }\n  function clearSite() {\n    (document.cookie || "").split(/;\\s*/).forEach(function (c) { var n = c.split("=")[0]; if (n) document.cookie = n + "=; Max-Age=0"; });\n    try { LSP.clear(); SSP.clear(); } catch (e) {}\n    try { if (window.indexedDB && indexedDB.databases) indexedDB.databases().then(function (l) { l.forEach(function (d) { indexedDB.deleteDatabase(d.name); }); }); } catch (e) {}\n    try { if (window.caches) caches.keys().then(function (l) { l.forEach(function (n) { caches["delete"](n); }); }); } catch (e) {}\n    setTimeout(function () { location.reload(); }, 300);\n  }\n  addEventListener("message", function (e) {\n    var d = e.data;\n    if (e.source !== parent || !d || d.type !== "px-dt-cmd") return;\n    if (d.cmd === "ext") runExt(d.list);\n    else if (d.cmd === "cfg") { for (var k in d.cfg) CFG[k] = d.cfg[k]; if ("ab" in d.cfg) abCSS(!!CFG.ab); if (d.cfg.offline === false && realRegP) realRegP.then(function (r) { r.unregister(); }, function () {}); }\n    else if (d.cmd === "dom") dt("dom", { html: document.documentElement.outerHTML.slice(0, 400000) });\n    else if (d.cmd === "source") fetch(location.href).then(function (r) { return r.text(); }).then(function (t) { dt("source", { text: t.slice(0, 400000) }); }, function (x) { dt("source", { text: String(x) }); });\n    else if (d.cmd === "storage") snapshot();\n    else if (d.cmd === "mute") {\n      MUTED = !!d.on;\n      if (MUTED) applyMute();\n      else { mutedByUs.forEach(function (m) { m.muted = false; }); mutedByUs = []; ctxs.forEach(function (c) { try { c.resume(); } catch (e) {} }); }\n    }\n    else if (d.cmd === "offline") {\n      if (!d.on && navigator.serviceWorker) navigator.serviceWorker.getRegistrations().then(function () {});\n    }\n    else if (d.cmd === "clearcache") {\n      try { if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage("clear"); } catch (e) {}\n      dt("toast", { t: "Saved pages cleared" });\n    }\n    else if (d.cmd === "pip") {\n      var vs = [].slice.call(document.querySelectorAll("video")).sort(function (a, b) { return b.videoWidth * b.videoHeight - a.videoWidth * a.videoHeight; });\n      var v = vs[0];\n      if (!v) dt("toast", { t: "No video found on this page" });\n      else if (document.pictureInPictureElement) document.exitPictureInPicture();\n      else if (v.requestPictureInPicture) v.requestPictureInPicture().catch(function (x) { dt("toast", { t: "Picture in picture failed: " + ((x && x.name) || x) }); });\n      else dt("toast", { t: "Picture in picture is not supported here" });\n    }\n    else if (d.cmd === "clearsite") clearSite();\n    else if (d.cmd === "eval") {\n      try { Promise.resolve((0, eval)(d.code)).then(function (r) { dt("evalres", { t: fmt(r) }); }, function (x) { dt("evalres", { t: fmt(x), err: 1 }); }); }\n      catch (x) { dt("evalres", { t: fmt(x), err: 1 }); }\n    }\n  });\n\n  // custom right-click menu is drawn by the browser UI\n  document.addEventListener("contextmenu", function (e) {\n    if (e.defaultPrevented) return;\n    e.preventDefault();\n    var t = e.target, a = t.closest ? t.closest("a[href]") : null, im = t.closest ? t.closest("img[src]") : null;\n    toParent({ type: "px-ctx", x: e.clientX, y: e.clientY, link: a ? unprox(a.href) : "", img: im ? unprox(im.src) : "", sel: String(getSelection()) });\n  });\n  document.addEventListener("mousedown", function () { toParent({ type: "px-click" }); }, true);\n  function combo(e) {\n    var k = e.key;\n    if (!k || k === "Control" || k === "Shift" || k === "Alt" || k === "Meta") return "";\n    var p = [];\n    if (e.ctrlKey || e.metaKey) p.push("Ctrl");\n    if (e.altKey) p.push("Alt");\n    if (e.shiftKey) p.push("Shift");\n    p.push(k.length === 1 ? k.toUpperCase() : k === " " ? "Space" : k);\n    return p.join("+");\n  }\n  addEventListener("keydown", function (e) {\n    if (!(e.ctrlKey || e.altKey || e.metaKey || /^F\\d+$/.test(e.key))) return;\n    var c = combo(e);\n    if (c && CFG.keys && CFG.keys.indexOf(c) >= 0) { e.preventDefault(); toParent({ type: "px-key", combo: c }); }\n  }, true);\n  toParent({ type: "px-hello", url: C.real });\n';

// src/shim/index.js
var SHIM = "\n(function () {\n" + [setup_shim_default, adblock_shim_default, mobile_site_shim_default, location_shim_default, media_shim_default, downloads_shim_default, webapp_shim_default, extensions_shim_default, network_shim_default, urls_shim_default, storage_shim_default, devtools_shim_default].join("\n") + "\n})();\n";

// src/config.js
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
var UA_MOBILE = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
var SKIP = /^\s*(data:|blob:|javascript:|mailto:|tel:|about:|#)/i;
var DROP = [
  "content-security-policy",
  "content-security-policy-report-only",
  "x-frame-options",
  "content-encoding",
  "content-length",
  "set-cookie",
  "set-cookie2",
  "strict-transport-security",
  "cross-origin-opener-policy",
  "cross-origin-embedder-policy",
  "cross-origin-resource-policy",
  "permissions-policy",
  "report-to",
  "nel",
  "alt-svc",
  "clear-site-data",
  "referrer-policy"
];
var URL_ATTRS = [
  ["a[href],area[href],link[href]", "href"],
  ["script[src],img[src],iframe[src],frame[src],source[src],track[src],audio[src],video[src],embed[src],input[src]", "src"],
  ["video[poster]", "poster"],
  ["object[data]", "data"],
  ["button[formaction],input[formaction]", "formaction"],
  ["image[href],use[href]", "href"],
  ["[data-src]", "data-src"],
  ["[data-href]", "data-href"],
  ["[data-poster]", "data-poster"]
];

// src/features/adblock.js
var AD_HOSTS = "doubleclick.net googlesyndication.com googleadservices.com googletagservices.com adservice.google.com pagead2.googlesyndication.com amazon-adsystem.com adnxs.com adsrvr.org taboola.com outbrain.com criteo.com criteo.net rubiconproject.com pubmatic.com openx.net casalemedia.com indexww.com 33across.com moatads.com adform.net advertising.com adcolony.com applovin.com unityads.unity3d.com smartadserver.com sharethrough.com teads.tv yieldmo.com triplelift.com bidswitch.net mathtag.com media.net contextweb.com lijit.com sovrn.com spotxchat.com spotx.tv improvedigital.com revcontent.com mgid.com zemanta.com adsafeprotected.com serving-sys.com sizmek.com flashtalking.com adroll.com rlcdn.com bluekai.com demdex.net everesttech.net adtechus.com yahoo-ads.com ads.yahoo.com popads.net popcash.net propellerads.com exoclick.com juicyads.com trafficjunky.net adsterra.com clickadu.com hilltopads.net onclickads.net ad.gt adskeeper.com richaudience.com seedtag.com 360yield.com gumgum.com connatix.com primis.tv adthrive.com mediavine.com ezoic.net ezodn.com carbonads.com buysellads.com adblade.com pagead.l.google.com ads.linkedin.com ads.twitter.com ads.pinterest.com ads.tiktok.com analytics.tiktok.com";
var TRK_HOSTS = "google-analytics.com googletagmanager.com scorecardresearch.com quantserve.com quantcount.com chartbeat.com chartbeat.net hotjar.com hotjar.io mixpanel.com amplitude.com segment.io segment.com fullstory.com mouseflow.com crazyegg.com luckyorange.com heap.io heapanalytics.com newrelic.com nr-data.net bugsnag.com sentry-cdn.com hs-analytics.net hs-scripts.com marketo.net munchkin.marketo.net pardot.com omtrdc.net 2o7.net adobedtm.com branch.io appsflyer.com adjust.com kochava.com comscore.com imrworldwide.com nielsen.com krxd.net tapad.com liadm.com id5-sync.com permutive.com parsely.com pingdom.net stats.wp.com clarity.ms px.ads.linkedin.com bat.bing.com snap.licdn.com ct.pinterest.com analytics.twitter.com optimizely.com vwo.com abtasty.com tealiumiq.com tiqcdn.com ensighten.com mookie1.com mc.yandex.ru";
var AD_SETS = (() => {
  const m = /* @__PURE__ */ new Map();
  for (const h of AD_HOSTS.split(" ")) m.set(h, "ads");
  for (const h of TRK_HOSTS.split(" ")) m.set(h, "trk");
  return m;
})();
function adKind(host) {
  let h = String(host || "").toLowerCase();
  while (h) {
    const k = AD_SETS.get(h);
    if (k) return k;
    const i = h.indexOf(".");
    if (i < 0) break;
    h = h.slice(i + 1);
  }
  return "";
}

// src/features/crx.js
async function handleCrx(inc) {
  const cors = { "Access-Control-Allow-Origin": "*" };
  const id = inc.searchParams.get("id") || "";
  if (!/^[a-p]{32}$/.test(id)) return new Response("Bad extension id", { status: 400, headers: cors });
  const x = encodeURIComponent("id=" + id + "&installsource=ondemand&uc");
  const src = inc.searchParams.get("s") === "edge" ? "https://edge.microsoft.com/extensionwebstorebase/v1/crx?response=redirect&prodversion=140.0.0.0&x=" + x : "https://clients2.google.com/service/update2/crx?response=redirect&prodversion=140.0.0.0&acceptformat=crx2,crx3&x=" + x;
  const r = await fetch(src, { headers: { "User-Agent": UA }, redirect: "follow" });
  if (!r.ok) return new Response("The store returned " + r.status, { status: 502, headers: cors });
  return new Response(r.body, { headers: Object.assign({ "Content-Type": "application/x-chrome-extension" }, cors) });
}

// src/util/urls.js
var enc = new TextEncoder();
var dec = new TextDecoder();
var hex = (s) => [...enc.encode(s)].map((b) => b.toString(16).padStart(2, "0")).join("");
var unhex = (h) => dec.decode(new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16))));
function fixSlashes(s) {
  return s.replace(/^(https?):\/+/i, "$1://");
}
function prox(origin, abs, suf) {
  const i = abs.indexOf("#");
  return origin + "/?url=" + encodeURIComponent(i < 0 ? abs : abs.slice(0, i)) + (suf || "") + (i < 0 ? "" : abs.slice(i));
}

// src/proxy/cookies.js
function jarGet(request, host) {
  const out = [];
  for (const part of (request.headers.get("Cookie") || "").split(/;\s*/)) {
    if (!part.startsWith("px!")) continue;
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const [, dom, h] = part.slice(0, eq).split("!");
    if (!dom || !h || !/^([0-9a-f]{2})+$/.test(h)) continue;
    if (host === dom || host.endsWith("." + dom)) out.push(unhex(h) + part.slice(eq));
  }
  return out.join("; ");
}
function jarSet(res, host, out) {
  const list = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const sc of list) {
    const segs = sc.split(";").map((s) => s.trim());
    const eq = segs[0].indexOf("=");
    if (eq < 1) continue;
    const name = segs[0].slice(0, eq);
    const val = segs[0].slice(eq + 1);
    let dom = host, http = false;
    const keep = [];
    for (const a of segs.slice(1)) {
      const [k, ...v] = a.split("=");
      const key = k.toLowerCase();
      const value = v.join("=");
      if (key === "domain") {
        const d = value.replace(/^\./, "").toLowerCase();
        if (host === d || host.endsWith("." + d)) dom = d;
      } else if (key === "httponly") http = true;
      else if (key === "max-age" || key === "expires") keep.push(a);
    }
    out.append(
      "Set-Cookie",
      "px!" + dom + "!" + hex(name) + "=" + val + "; Path=/; Secure; SameSite=None; Partitioned" + (http ? "; HttpOnly" : "") + (keep.length ? "; " + keep.join("; ") : "")
    );
  }
}

// src/proxy/page.js
function pageOf(request, origin) {
  try {
    const r = new URL(request.headers.get("Referer") || "");
    if (r.origin !== origin) return null;
    const t = r.searchParams.get("url");
    if (t) return new URL(t);
    const ck = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)__px=([^;]+)/);
    if (ck) return new URL(r.pathname + r.search, decodeURIComponent(ck[1]) + "/");
  } catch {
  }
  return null;
}
function errorPage(title, msg, status) {
  const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  return new Response(
    "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>" + esc(title) + "</title><body style='font:16px system-ui;max-width:560px;margin:15vh auto;padding:0 20px;color:#202124'><h2>" + esc(title) + "</h2><p>" + esc(msg) + "</p>",
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Access-Control-Allow-Origin": "*" } }
  );
}

// src/rewrite/css.js
function rewriteCss(css, base, wrap) {
  return css.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi, (m, q, u) => /^\s*(data:|blob:|#)/i.test(u) ? m : 'url("' + wrap(u, base) + '")').replace(/@import\s+(["'])([^"']+)\1/gi, (m, q, u) => '@import "' + wrap(u, base) + '"');
}
function rewriteSrcset(v, base, wrap) {
  return v.split(",").map((part) => {
    const s = part.trim();
    if (!s) return s;
    const i = s.search(/\s/);
    const u = i < 0 ? s : s.slice(0, i);
    const d = i < 0 ? "" : s.slice(i);
    return wrap(u, base) + d;
  }).join(", ");
}

// src/rewrite/js.js
var LOC_RE = /\b(?:window|document|self|globalThis|top|parent)\s*\.\s*location\b(?!\s*:)|(?<![\w$.])location(?=\s*(?:\.\s*(?:href|origin|host|hostname|protocol|pathname|search|hash|port|assign|replace|reload|toString|ancestorOrigins)\b|=(?!=)))/g;
function rewriteJs(js, base, wrap, page = true) {
  const ok = (u) => /^(\.{0,2}\/|https?:\/\/)/i.test(u);
  js = js.replace(/(\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"'\n]+)\2/g, (m, p, q, u) => ok(u) ? p + q + wrap(u, base) + q : m).replace(/(\bimportScripts\s*\(\s*)(["'])([^"'\n]+)\2/g, (m, p, q, u) => ok(u) ? p + q + wrap(u, base) + q : m);
  return page ? js.replace(LOC_RE, "__pxL") : js;
}

// src/rewrite/media.js
function rewriteM3u8(t, base, wrap) {
  return t.split("\n").map((l) => {
    const s = l.trim();
    if (!s) return l;
    if (s[0] === "#") return l.replace(/URI="([^"]+)"/g, (m, u) => 'URI="' + wrap(u, base) + '"');
    return wrap(s, base);
  }).join("\n");
}
function rewriteManifest(t, base, wrap) {
  try {
    const j = JSON.parse(t);
    for (const k of ["start_url", "scope"]) if (typeof j[k] === "string") j[k] = wrap(j[k], base);
    for (const k of ["icons", "screenshots"]) {
      if (Array.isArray(j[k])) {
        for (const i of j[k]) if (i && i.src) i.src = wrap(i.src, base);
      }
    }
    return JSON.stringify(j);
  } catch {
    return t;
  }
}
function rewriteSvg(t, base, wrap) {
  return rewriteCss(t, base, wrap).replace(
    /((?:xlink:)?href)=(["'])([^"'#][^"']*)\2/gi,
    (m, a, q, u) => SKIP.test(u) ? m : a + "=" + q + wrap(u, base) + q
  );
}

// src/rewrite/html.js
function rewriteHtml(res, base, wrap, shimTag, ab) {
  let injected = false;
  let styleBuf = "";
  const inject = {
    element(el) {
      if (injected) return;
      injected = true;
      el.prepend(shimTag, { html: true });
    }
  };
  let rw = new HTMLRewriter().on("html", inject).on("head", inject).on("body", inject).on("base", { element(el) {
    el.remove();
  } }).on('meta[name="referrer" i]', { element(el) {
    el.remove();
  } }).on("[integrity]", { element(el) {
    el.removeAttribute("integrity");
  } }).on("[crossorigin]", { element(el) {
    el.removeAttribute("crossorigin");
  } }).on("meta[http-equiv]", {
    element(el) {
      const k = (el.getAttribute("http-equiv") || "").toLowerCase();
      if (k.includes("content-security-policy")) el.remove();
      else if (k === "refresh") {
        const c = el.getAttribute("content") || "";
        el.setAttribute("content", c.replace(/(url\s*=\s*)['"]?([^'";]+)['"]?/i, (m, p, u) => p + wrap(u, base)));
      }
    }
  }).on("[srcset]", {
    element(el) {
      el.setAttribute("srcset", rewriteSrcset(el.getAttribute("srcset"), base, wrap));
    }
  }).on("[style]", {
    element(el) {
      el.setAttribute("style", rewriteCss(el.getAttribute("style"), base, wrap));
    }
  }).on("style", {
    text(t) {
      styleBuf += t.text;
      if (t.lastInTextNode) {
        t.replace(rewriteCss(styleBuf, base, wrap), { html: true });
        styleBuf = "";
      } else {
        t.remove();
      }
    }
  });
  if (ab) {
    for (const [sel, ty] of [["script[src]", "script"], ["img[src]", "image"], ["iframe[src]", "frame"], ["embed[src]", "frame"], ["link[rel=preload][href],link[rel=prefetch][href]", "script"]]) {
      rw = rw.on(sel, {
        element(el) {
          const v = el.getAttribute("src") || el.getAttribute("href") || "";
          let k = "";
          try {
            k = adKind(new URL(v.trim(), base).hostname);
          } catch {
          }
          if (k) el.replace('<meta name="px-blocked" content="' + k + "|" + ty + "|" + encodeURIComponent(v) + '">', { html: true });
        }
      });
    }
  }
  let sbuf = "", sjs = false;
  rw = rw.on("script:not([src])", {
    element(el) {
      const t = (el.getAttribute("type") || "").toLowerCase();
      sjs = !t || /javascript|ecmascript|module/.test(t);
      sbuf = "";
    },
    text(t) {
      if (!sjs) return;
      sbuf += t.text;
      if (t.lastInTextNode) {
        t.replace(rewriteJs(sbuf, base, wrap), { html: true });
        sbuf = "";
      } else t.remove();
    }
  });
  rw = rw.on("form", {
    element(el) {
      const act = el.getAttribute("action");
      let abs;
      try {
        abs = new URL((act || "").trim(), base);
      } catch {
        return;
      }
      if ((el.getAttribute("method") || "get").toLowerCase() === "get") {
        abs.search = "";
        abs.hash = "";
        el.setAttribute("action", "/");
        el.append('<input type="hidden" name="__pxu" value="' + abs.href.replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '"><input type="hidden" name="__pxf" value="1">', { html: true });
      } else {
        el.setAttribute("action", wrap(abs.href, base));
      }
    }
  });
  for (const [selector, attr] of URL_ATTRS) {
    rw = rw.on(selector, {
      element(el) {
        const v = el.getAttribute(attr);
        if (v) el.setAttribute(attr, wrap(v, base));
      }
    });
  }
  return rw.transform(res);
}

// ---- visit log + admin API (needs a D1 binding named DB and a secret named ADMIN_TOKEN) ----
// Stores only: time, site hostname, country, mobile flag. No IPs, paths, queries, cookies or bodies.
var logReady = null;
function logInit(db) {
  return logReady || (logReady = db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS visits (ts INTEGER NOT NULL, host TEXT NOT NULL, country TEXT, mob INTEGER DEFAULT 0)"),
    db.prepare("CREATE INDEX IF NOT EXISTS visits_ts ON visits (ts)"),
    db.prepare("CREATE INDEX IF NOT EXISTS visits_host ON visits (host)")
  ]).catch((e) => { logReady = null; throw e; }));
}
async function logVisit(db, host, request, mob) {
  try {
    await logInit(db);
    const cf = request.cf || {};
    await db.prepare("INSERT INTO visits (ts, host, country, mob) VALUES (?, ?, ?, ?)").bind(Date.now(), host.toLowerCase(), cf.country || "", mob ? 1 : 0).run();
    if (Math.random() < 0.01) await db.prepare("DELETE FROM visits WHERE ts < ?").bind(Date.now() - 90 * 864e5).run();
  } catch {
  }
}
var ADMIN_CORS = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store", "Content-Type": "application/json" };
var json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: ADMIN_CORS });
function sameText(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function handleAdmin(request, env, inc) {
  if (!env.DB || !env.ADMIN_TOKEN) return json({ error: "Logging is not set up: add a D1 binding named DB and a secret named ADMIN_TOKEN." }, 503);
  const given = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!given || !sameText(given, String(env.ADMIN_TOKEN))) return json({ error: "Wrong token" }, 401);
  await logInit(env.DB);
  const db = env.DB, path = inc.pathname.slice("/__px/admin".length) || "/";
  if (path === "/clear" && request.method === "POST") {
    await db.prepare("DELETE FROM visits").run();
    return json({ ok: true });
  }
  if (path === "/data") {
    const days = Math.min(90, Math.max(1, parseInt(inc.searchParams.get("days"), 10) || 7));
    const q = (inc.searchParams.get("q") || "").toLowerCase().replace(/[%_\\]/g, "").slice(0, 80);
    const since = Date.now() - days * 864e5, like = "%" + q + "%";
    const [top, recent, perDay, tot] = await db.batch([
      db.prepare("SELECT host, COUNT(*) n, MAX(ts) last FROM visits WHERE ts >= ? AND host LIKE ? GROUP BY host ORDER BY n DESC LIMIT 200").bind(since, like),
      db.prepare("SELECT ts, host, country, mob FROM visits WHERE ts >= ? AND host LIKE ? ORDER BY ts DESC LIMIT 300").bind(since, like),
      db.prepare("SELECT strftime('%Y-%m-%d', ts / 1000, 'unixepoch') d, COUNT(*) n FROM visits WHERE ts >= ? AND host LIKE ? GROUP BY d ORDER BY d").bind(since, like),
      db.prepare("SELECT COUNT(*) n FROM visits WHERE ts >= ? AND host LIKE ?").bind(since, like)
    ]);
    return json({ days, q, total: tot.results[0].n, top: top.results, recent: recent.results, perDay: perDay.results });
  }
  return json({ error: "Not found" }, 404);
}

// src/index.js
var index_default = {
  async fetch(request, env, ctx) {
    const inc = new URL(request.url);
    const origin = inc.origin;
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS",
          "Access-Control-Allow-Headers": request.headers.get("Access-Control-Request-Headers") || "*",
          "Access-Control-Max-Age": "86400"
        }
      });
    }
    const abF = inc.searchParams.get("ab") === "1", mob = inc.searchParams.get("ua") === "m";
    const SUF = (abF ? "&ab=1" : "") + (mob ? "&ua=m" : "");
    const wrap = (u, b) => {
      try {
        if (!u || SKIP.test(u)) return u;
        return prox(origin, new URL(u.trim(), b).href, SUF);
      } catch {
        return u;
      }
    };
    let raw = inc.searchParams.get("url");
    if (!raw && inc.searchParams.has("__pxu")) {
      try {
        const t = new URL(inc.searchParams.get("__pxu"));
        const p = new URLSearchParams(inc.search);
        p.delete("__pxu");
        p.delete("__pxf");
        t.search = p.toString();
        raw = t.href;
      } catch {
      }
    }
    const rawMode = inc.searchParams.get("raw") === "1";
    const ab = abF;
    if (!raw && inc.pathname.indexOf("/__px/admin") === 0) return handleAdmin(request, env, inc);
    if (!raw && inc.pathname === "/__px/sw.js") {
      return new Response(offline_sw_default, { headers: { "Content-Type": "application/javascript", "Service-Worker-Allowed": "/", "Cache-Control": "no-cache" } });
    }
    if (!raw && inc.pathname === "/__px/crx") return handleCrx(inc);
    if (!raw) {
      const legacy = inc.pathname.match(/^\/(https?:\/+.*)$/i);
      if (legacy) return Response.redirect(prox(origin, fixSlashes(legacy[1]) + inc.search), 307);
      const page = pageOf(request, origin);
      if (page) return Response.redirect(wrap(inc.pathname + inc.search, page), 307);
      if (inc.pathname === "/" && request.headers.get("sec-fetch-dest") !== "iframe") return new Response("Proxy is running. Use /?url=https://example.com");
      const ck = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)__px=([^;]+)/);
      if (ck) {
        try {
          return Response.redirect(wrap(inc.pathname + inc.search, new URL(decodeURIComponent(ck[1]) + "/")), 307);
        } catch {
        }
      }
      return errorPage("Not found", "Use /?url=https://example.com", 404);
    }
    if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
    let base;
    try {
      base = new URL(raw);
    } catch {
      return errorPage("Bad URL", raw, 400);
    }
    if (!/^https?:$/.test(base.protocol) || base.host === inc.host) {
      return errorPage("Bad target", "That address can't be proxied.", 400);
    }
    if (env && env.DB && !rawMode && request.method === "GET" && /^(document|iframe)$/.test(request.headers.get("sec-fetch-dest") || "")) {
      ctx.waitUntil(logVisit(env.DB, base.hostname, request, mob));
    }
    if ((request.headers.get("Upgrade") || "").toLowerCase() === "websocket") {
      const h = new Headers(request.headers);
      h.set("Origin", base.origin);
      h.set("User-Agent", mob ? UA_MOBILE : UA);
      return fetch(base.href, { headers: h });
    }
    const headers = new Headers();
    const BLOCK = /^(host|origin|referer|cookie|user-agent|accept-encoding|connection|content-length|cf-|x-forwarded-|x-real-ip|sec-)/i;
    for (const [k, v] of request.headers) if (!BLOCK.test(k)) headers.set(k, v);
    headers.set("User-Agent", mob ? UA_MOBILE : UA);
    const pageUrl = pageOf(request, origin);
    headers.set("Referer", pageUrl ? pageUrl.href : base.origin + "/");
    if (!headers.has("Accept-Language")) headers.set("Accept-Language", "en-US,en;q=0.9");
    if (ab && adKind(base.hostname)) {
      return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "X-PX-Blocked": "1" } });
    }
    const jar = jarGet(request, base.hostname);
    const cookieHdr = [jar, base.hostname.endsWith("youtube.com") && !/SOCS=/.test(jar) ? "SOCS=CAI; CONSENT=YES+1" : ""].filter(Boolean).join("; ");
    if (cookieHdr) headers.set("Cookie", cookieHdr);
    headers.set("Sec-CH-UA", '"Chromium";v="140", "Not=A?Brand";v="24", "Google Chrome";v="140"');
    headers.set("Sec-CH-UA-Mobile", mob ? "?1" : "?0");
    headers.set("Sec-CH-UA-Platform", mob ? '"Android"' : '"Windows"');
    const hasBody = request.method !== "GET" && request.method !== "HEAD";
    const reqOrigin = request.headers.get("Origin");
    if (hasBody || reqOrigin && reqOrigin !== "null") headers.set("Origin", pageUrl ? pageUrl.origin : base.origin);
    let res;
    try {
      res = await fetch(base.href, {
        method: request.method,
        headers,
        body: hasBody ? request.body : void 0,
        redirect: "manual"
      });
    } catch (e) {
      return errorPage("Could not reach " + base.host, e.message, 502);
    }
    if (res.status === 404 && base.hostname.endsWith(".workers.dev")) {
      const peek = await res.clone().text();
      if (peek.length < 100 && peek.includes("1042")) {
        return errorPage(
          "Blocked by Cloudflare (error 1042)",
          "This proxy Worker cannot call another Worker on your account. Add the compatibility flag global_fetch_strictly_public to the proxy Worker (Settings > Runtime > Compatibility flags), then redeploy.",
          502
        );
      }
    }
    const out = new Headers(res.headers);
    for (const h of DROP) out.delete(h);
    out.set("Access-Control-Allow-Origin", "*");
    out.set("Access-Control-Expose-Headers", "Content-Disposition, Content-Length, Content-Type, Content-Range");
    out.set("Access-Control-Expose-Headers", "*");
    out.set("Referrer-Policy", "same-origin");
    jarSet(res, base.hostname, out);
    if (res.status >= 300 && res.status < 400 && res.headers.get("Location")) {
      out.set("Location", wrap(res.headers.get("Location"), base) + (rawMode ? "&raw=1" : ""));
      return new Response(null, { status: res.status, headers: out });
    }
    const type = (res.headers.get("Content-Type") || "").toLowerCase();
    const init = { status: res.status, statusText: res.statusText, headers: out };
    if (!res.body) return new Response(null, init);
    if (rawMode) return new Response(res.body, init);
    if (type.includes("html")) {
      out.append("Set-Cookie", "__px=" + encodeURIComponent(base.origin) + "; Path=/; Secure; SameSite=None; Partitioned");
      const shimTag = "<script>window.__PX=" + JSON.stringify({ origin, real: base.href, ab: ab ? 1 : 0, ua: mob ? "m" : "", ads: AD_HOSTS, trk: TRK_HOSTS }).replace(/</g, "\\u003c") + ";" + SHIM + "<\/script>";
      return rewriteHtml(new Response(res.body, init), base, wrap, shimTag, ab);
    }
    const mime = type.split(";")[0].trim();
    const ext = ((base.pathname.match(/\.([a-z0-9]+)$/i) || [])[1] || "").toLowerCase();
    const kind = /css/.test(mime) || ext === "css" ? "css" : /javascript|ecmascript/.test(mime) || ext === "js" || ext === "mjs" ? "js" : /mpegurl/.test(mime) || ext === "m3u8" ? "m3u8" : /manifest\+json/.test(mime) || ext === "webmanifest" ? "manifest" : /svg/.test(mime) || ext === "svg" ? "svg" : "";
    if (kind) {
      const text = await res.text();
      const fn = { css: rewriteCss, js: rewriteJs, m3u8: rewriteM3u8, manifest: rewriteManifest, svg: rewriteSvg }[kind];
      const dest = request.headers.get("sec-fetch-dest") || "";
      return new Response(fn(text, base, wrap, !/worker/.test(dest)), init);
    }
    return new Response(res.body, init);
  }
};
export {
  index_default as default
};
