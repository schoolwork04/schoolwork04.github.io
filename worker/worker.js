// Cloudflare Worker: web proxy backend.
//
//   Proxy URL:  https://YOUR-WORKER.workers.dev/?url=https://example.com
//   (use it with index.html, or open that URL directly)
//
// To let this Worker proxy OTHER Workers on your own account (e.g. your site's
// API Workers), add the compatibility flag  global_fetch_strictly_public
// (Dashboard > this Worker > Settings > Runtime > Compatibility flags).

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const UA_MOBILE =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";

const SKIP = /^\s*(data:|blob:|javascript:|mailto:|tel:|about:|#)/i;

const DROP = [
  "content-security-policy", "content-security-policy-report-only", "x-frame-options",
  "content-encoding", "content-length", "set-cookie", "set-cookie2",
  "strict-transport-security", "cross-origin-opener-policy", "cross-origin-embedder-policy",
  "cross-origin-resource-policy", "permissions-policy", "report-to", "nel", "alt-svc",
  "clear-site-data", "referrer-policy",
];

const URL_ATTRS = [
  ["a[href],area[href],link[href]", "href"],
  ["script[src],img[src],iframe[src],frame[src],source[src],track[src],audio[src],video[src],embed[src],input[src]", "src"],
  ["video[poster]", "poster"],
  ["object[data]", "data"],
  ["button[formaction],input[formaction]", "formaction"],
  ["image[href],use[href]", "href"],
  ["[data-src]", "data-src"],
  ["[data-href]", "data-href"],
  ["[data-poster]", "data-poster"],
];

// Script injected into every proxied page. Rewrites URLs created at runtime,
// namespaces storage / cookies per site, and talks to the browser UI.
// Offline cache for proxied pages and assets. One service worker serves every proxied site.
const PX_SW = String.raw`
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
`;

const AD_HOSTS = "doubleclick.net googlesyndication.com googleadservices.com googletagservices.com adservice.google.com pagead2.googlesyndication.com amazon-adsystem.com adnxs.com adsrvr.org taboola.com outbrain.com criteo.com criteo.net rubiconproject.com pubmatic.com openx.net casalemedia.com indexww.com 33across.com moatads.com adform.net advertising.com adcolony.com applovin.com unityads.unity3d.com smartadserver.com sharethrough.com teads.tv yieldmo.com triplelift.com bidswitch.net mathtag.com media.net contextweb.com lijit.com sovrn.com spotxchat.com spotx.tv improvedigital.com revcontent.com mgid.com zemanta.com adsafeprotected.com serving-sys.com sizmek.com flashtalking.com adroll.com rlcdn.com bluekai.com demdex.net everesttech.net adtechus.com yahoo-ads.com ads.yahoo.com popads.net popcash.net propellerads.com exoclick.com juicyads.com trafficjunky.net adsterra.com clickadu.com hilltopads.net onclickads.net ad.gt adskeeper.com richaudience.com seedtag.com 360yield.com gumgum.com connatix.com primis.tv adthrive.com mediavine.com ezoic.net ezodn.com carbonads.com buysellads.com adblade.com pagead.l.google.com ads.linkedin.com ads.twitter.com ads.pinterest.com ads.tiktok.com analytics.tiktok.com";
const TRK_HOSTS = "google-analytics.com googletagmanager.com scorecardresearch.com quantserve.com quantcount.com chartbeat.com chartbeat.net hotjar.com hotjar.io mixpanel.com amplitude.com segment.io segment.com fullstory.com mouseflow.com crazyegg.com luckyorange.com heap.io heapanalytics.com newrelic.com nr-data.net bugsnag.com sentry-cdn.com hs-analytics.net hs-scripts.com marketo.net munchkin.marketo.net pardot.com omtrdc.net 2o7.net adobedtm.com branch.io appsflyer.com adjust.com kochava.com comscore.com imrworldwide.com nielsen.com krxd.net tapad.com liadm.com id5-sync.com permutive.com parsely.com pingdom.net stats.wp.com clarity.ms px.ads.linkedin.com bat.bing.com snap.licdn.com ct.pinterest.com analytics.twitter.com optimizely.com vwo.com abtasty.com tealiumiq.com tiqcdn.com ensighten.com mookie1.com mc.yandex.ru";
const AD_SETS = (() => { const m = new Map(); for (const h of AD_HOSTS.split(" ")) m.set(h, "ads"); for (const h of TRK_HOSTS.split(" ")) m.set(h, "trk"); return m; })();
// ad / tracker host? walks up the domain (a.b.example.com -> b.example.com -> example.com)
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

const SHIM = String.raw`
(function () {
  var C = window.__PX, ORIGIN = C.origin, HOME = ORIGIN + "/";
  var SKIP = /^\s*(data:|blob:|javascript:|mailto:|tel:|about:|#)/i;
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
  var AB_CSS = "ins.adsbygoogle,.adsbygoogle,[id^=\"google_ads\"],[id^=\"div-gpt-ad\"],[data-ad-slot],[data-google-query-id],iframe[id^=\"google_ads_iframe\"],iframe[src*=\"doubleclick.net\"],iframe[src*=\"googlesyndication.com\"],[id*=\"taboola\"],[class*=\"taboola\"],.OUTBRAIN,[id^=\"outbrain\"],[id^=\"ad-slot\"],.ad-slot,.ad-banner,.ad-container,.advert,.advertisement,.ad-unit,.sponsored-ad,[aria-label=\"Advertisement\"],[aria-label=\"advertisement\"],[data-testid=\"ad\"],#ad-banner,#ads,#advert,.adsbox,.pub_300x250,.textads{display:none!important}";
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
  // mobile site: the page also sees a phone (user agent, touch points)
  if (C.ua) try {
    var MUA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
    var nv = function (k, v) { try { Object.defineProperty(Navigator.prototype, k, { get: function () { return v; }, configurable: true }); } catch (e) {} };
    nv("userAgent", MUA); nv("appVersion", MUA.slice(8)); nv("platform", "Linux armv81"); nv("maxTouchPoints", 5);
    nv("userAgentData", { mobile: true, platform: "Android", brands: [{ brand: "Chromium", version: "140" }, { brand: "Google Chrome", version: "140" }],
      getHighEntropyValues: function () { return Promise.resolve({ mobile: true, platform: "Android", platformVersion: "14.0.0", model: "Pixel 8" }); } });
  } catch (e) {}
  document.addEventListener("DOMContentLoaded", abMeta);
  addEventListener("load", abMeta);

  // fake location: pages see the real site address instead of the proxy
  var FL = (function () {
    function r() { return CFG.spoof ? (real() || location) : location; }
    function nav(v) { location.assign(wrap(v)); }
    var o = {};
    ["origin", "protocol", "host", "hostname", "port", "pathname", "search", "hash"].forEach(function (p) {
      Object.defineProperty(o, p, {
        enumerable: true,
        get: function () { return r()[p]; },
        set: function (v) {
          if (p === "hash") { location.hash = v; return; }
          try { var u = new URL(r().href); u[p] = v; nav(u.href); } catch (e) {}
        }
      });
    });
    Object.defineProperty(o, "href", { enumerable: true, get: function () { return r().href; }, set: function (v) { nav(v); } });
    o.assign = function (u) { nav(u); };
    o.replace = function (u) { location.replace(wrap(u)); };
    o.reload = function () { location.reload(); };
    o.toString = function () { return r().href; };
    o.valueOf = o.toString;
    o.ancestorOrigins = location.ancestorOrigins;
    return o;
  })();
  try {
    Object.defineProperty(window, "__pxL", { get: function () { return FL; }, set: function (v) { FL.href = v; }, configurable: true });
    ["URL", "documentURI"].forEach(function (p) {
      Object.defineProperty(Document.prototype, p, { get: function () { return FL.href; }, configurable: true });
    });
    Object.defineProperty(window, "origin", { get: function () { return FL.origin; }, configurable: true });
  } catch (e) {}

  var realRegP = null;
  // audio + recording indicators, tab mute
  var MUTED = false, mutedByUs = [], streams = [], ctxs = [], lastMedia = "";
  function mediaEls() { return [].slice.call(document.querySelectorAll("audio,video")); }
  function applyMute() {
    mediaEls().forEach(function (m) { if (!m.muted) { m.muted = true; mutedByUs.push(m); } });
    ctxs.forEach(function (c) { try { c.suspend(); } catch (e) {} });
  }
  try {
    var md = navigator.mediaDevices;
    if (md && md.getUserMedia) { var gum = md.getUserMedia.bind(md); md.getUserMedia = function (c) { return gum(c).then(function (s) { streams.push({ s: s, d: 0 }); return s; }); }; }
    if (md && md.getDisplayMedia) { var gdm = md.getDisplayMedia.bind(md); md.getDisplayMedia = function (c) { return gdm(c).then(function (s) { streams.push({ s: s, d: 1 }); return s; }); }; }
  } catch (e) {}
  ["AudioContext", "webkitAudioContext"].forEach(function (n) {
    var O = window[n];
    if (!O) return;
    var W = function (o) { var c = o === undefined ? new O() : new O(o); ctxs.push(c); if (MUTED) { try { c.suspend(); } catch (e) {} } return c; };
    W.prototype = O.prototype;
    window[n] = W;
  });
  document.addEventListener("play", function () { if (MUTED) applyMute(); }, true);
  setInterval(function () {
    if (MUTED) applyMute();
    var a = mediaEls().some(function (m) {
      var snd = !m.muted || mutedByUs.indexOf(m) >= 0;
      var hasA = m.tagName === "AUDIO" || !("webkitAudioDecodedByteCount" in m) || m.webkitAudioDecodedByteCount > 0;
      return !m.paused && !m.ended && m.readyState > 2 && m.volume > 0 && snd && hasA;
    });
    var r = { mic: 0, cam: 0, screen: 0 };
    streams = streams.filter(function (x) { return x.s.getTracks().some(function (t) { return t.readyState === "live"; }); });
    streams.forEach(function (x) { x.s.getTracks().forEach(function (t) { if (t.readyState !== "live") return; if (x.d) r.screen = 1; else if (t.kind === "audio") r.mic = 1; else r.cam = 1; }); });
    var k = a + "|" + r.mic + r.cam + r.screen;
    if (k !== lastMedia) { lastMedia = k; toParent({ type: "px-media", audio: a, rec: r }); }
  }, 700);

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
    var file = /\.(zip|rar|7z|tar|gz|tgz|bz2|xz|exe|msi|dmg|pkg|deb|rpm|apk|ipa|iso|img|bin|jar|crx|xpi|torrent)$/i.test(u.pathname);
    if (a.hasAttribute("download") || file) {
      e.preventDefault(); e.stopPropagation();
      toParent({ type: "px-download", url: u.href, name: a.getAttribute("download") || "" });
    }
  }, true);


  // ---- browser extensions: content scripts and styles, with a small chrome.* stand-in ----
  function extStore(id) {
    var P = "__pxext:" + id + ":";
    function ls() { return window.localStorage; }
    function keys(k) {
      var a = [], i, n;
      if (k == null) { for (i = 0; i < ls().length; i++) { n = ls().key(i); if (n.indexOf(P) === 0) a.push(n.slice(P.length)); } return a; }
      if (typeof k === "string") return [k];
      return Array.isArray(k) ? k : Object.keys(k);
    }
    function done(cb, v) { if (typeof cb === "function") { setTimeout(function () { cb(v); }, 0); return undefined; } return Promise.resolve(v); }
    return {
      get: function (k, cb) {
        if (typeof k === "function") { cb = k; k = null; }
        var o = {}, d = k && typeof k === "object" && !Array.isArray(k) ? k : {};
        keys(k).forEach(function (n) {
          var v = ls().getItem(P + n);
          if (v !== null) { try { o[n] = JSON.parse(v); } catch (e) {} } else if (n in d) o[n] = d[n];
        });
        return done(cb, o);
      },
      set: function (o, cb) { for (var n in o) ls().setItem(P + n, JSON.stringify(o[n])); return done(cb); },
      remove: function (k, cb) { keys(k).forEach(function (n) { ls().removeItem(P + n); }); return done(cb); },
      clear: function (cb) { keys(null).forEach(function (n) { ls().removeItem(P + n); }); return done(cb); }
    };
  }
  function mkChrome(x) {
    var ev = function () { return { addListener: function () {}, removeListener: function () {}, hasListener: function () { return false; } }; };
    var url = function (p) { return ORIGIN + "/__px/ext/" + x.id + "/" + String(p || "").replace(/^\//, ""); };
    var st = extStore(x.id);
    return {
      runtime: {
        id: x.id, lastError: null, getURL: url, getManifest: function () { return x.manifest; },
        sendMessage: function () { var cb = arguments[arguments.length - 1]; if (typeof cb === "function") setTimeout(function () { cb(); }, 0); return Promise.resolve(); },
        connect: function () { return { postMessage: function () {}, disconnect: function () {}, onMessage: ev(), onDisconnect: ev() }; },
        onMessage: ev(), onConnect: ev(), onInstalled: ev(), onStartup: ev()
      },
      extension: { getURL: url },
      storage: { local: st, sync: st, session: st, onChanged: ev() },
      i18n: {
        getMessage: function (k) { var m = x.msgs && (x.msgs[k] || x.msgs[String(k).toLowerCase()]); return m ? String(m.message || "") : ""; },
        getUILanguage: function () { return navigator.language || "en"; }
      },
      tabs: { query: function (q, cb) { return done0(cb, []); }, sendMessage: function () { return Promise.resolve(); } }
    };
  }
  function done0(cb, v) { if (typeof cb === "function") { setTimeout(function () { cb(v); }, 0); return undefined; } return Promise.resolve(v); }
  function runExt(list) {
    (list || []).forEach(function (x) {
      (x.css || []).forEach(function (c) {
        var el = document.createElement("style"); el.textContent = c;
        (document.head || document.documentElement).appendChild(el);
      });
      var run = function () {
        var chr = mkChrome(x);
        (x.js || []).forEach(function (code) {
          try { (new Function("chrome", "browser", code)).call(window, chr, chr); }
          catch (e) { dt("console", { l: "error", t: "[" + x.name + "] " + (e && e.message || e) }); }
        });
      };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
    });
  }

  // fetch / XHR / window.open
  var of = window.fetch;
  if (of) window.fetch = function (input, init) {
    var bk = adKind(typeof input === "string" || input instanceof URL ? input : (input && input.url) || "");
    if (bk) { blocked(bk, "fetch", typeof input === "string" || input instanceof URL ? input : input.url, true); var er = new TypeError("Failed to fetch"); er.__pxb = 1; return Promise.reject(er); }
    if (!CFG.fetch) return of.call(this, input, init);
    try {
      if (typeof input === "string" || input instanceof URL) input = wrap(input);
      else if (input && input.url) {
        var r = input, self = this;
        var hasBody = r.method !== "GET" && r.method !== "HEAD";
        return (hasBody ? r.clone().arrayBuffer() : Promise.resolve(undefined)).then(function (b) {
          var o = { method: r.method, headers: r.headers, credentials: r.credentials, signal: r.signal, body: b };
          if (init) for (var k in init) o[k] = init[k];
          return of.call(self, wrap(r.url), o);
        });
      }
    } catch (e) {}
    return of.call(this, input, init);
  };
  if (navigator.sendBeacon) {
    var sb = navigator.sendBeacon;
    navigator.sendBeacon = function (u, d) { var bk = adKind(u); if (bk) { blocked(bk, "beacon", u); return false; } return sb.call(this, wrap(u), d); };
  }
  var xo = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u) {
    var a = Array.prototype.slice.call(arguments);
    this.__m = m;
    this.__bk = adKind(u); this.__bu = u;
    a[1] = CFG.fetch ? wrap(u) : u;
    return xo.apply(this, a);
  };
  var __oo = window.open;
  window.open = function (u, n, f) {
    if (!u) return null;
    try {
      var abs = new URL(unprox(String(u)), real()).href;
      // real popup windows (login / OAuth) keep their opener so they can talk back to the page
      if (f && /width|height|popup/i.test(String(f))) return __oo.call(window, wrap(abs), n, f);
      if (parent !== window) toParent({ type: "proxy-open", url: abs });
      else location.href = wrap(abs);
    } catch (e) {}
    return null;
  };
  ["Worker", "SharedWorker"].forEach(function (n) {
    var O = window[n];
    if (!O) return;
    var W = function (u, o) { return new O(CFG.workers ? wrap(u) : u, o); };
    W.prototype = O.prototype;
    window[n] = W;
  });
  var OW = window.WebSocket;
  if (OW) {
    var WS = function (u, p) {
      var bk = adKind(u);
      if (bk) { blocked(bk, "ws", u); u = "wss://blocked.invalid/"; }
      else if (CFG.ws) try {
        var a = new URL(String(u), real());
        if (a.protocol === "wss:") a.protocol = "https:";
        else if (a.protocol === "ws:") a.protocol = "http:";
        u = ORIGIN.replace(/^http/, "ws") + "/?url=" + encodeURIComponent(a.href);
      } catch (e) {}
      return p === undefined ? new OW(u) : new OW(u, p);
    };
    WS.prototype = OW.prototype;
    ["CONNECTING", "OPEN", "CLOSING", "CLOSED"].forEach(function (k) { WS[k] = OW[k]; });
    window.WebSocket = WS;
  }
  try {
    if (window.EventSource) {
      var OE = window.EventSource;
      var ES = function (u, o) { var bk = adKind(u); if (bk) { blocked(bk, "es", u); return new OE("http://blocked.invalid/", o); } return new OE(wrap(u), o); };
      ES.prototype = OE.prototype;
      window.EventSource = ES;
    }
  } catch (e) {}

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

  // ---------- per-site storage, cookies, devtools agent, context menu ----------
  var HOSTNAME = (real() || { hostname: "unknown" }).hostname;
  var NS = HOSTNAME + "::";
  function fmt(x) {
    if (typeof x === "string") return x;
    if (x instanceof Error) return x.stack || String(x);
    try { var s = JSON.stringify(x); return s === undefined ? String(x) : s; } catch (e) { return String(x); }
  }
  function dt(k, d) { toParent({ type: "px-dt", k: k, d: d }); }

  function nsStorage(st) {
    function keys() { var a = [], i, k; for (i = 0; i < st.length; i++) { k = st.key(i); if (k.indexOf(NS) === 0) a.push(k.slice(NS.length)); } return a; }
    var api = {
      getItem: function (k) { return st.getItem(NS + k); },
      setItem: function (k, v) { st.setItem(NS + k, v); },
      removeItem: function (k) { st.removeItem(NS + k); },
      clear: function () { keys().forEach(function (k) { st.removeItem(NS + k); }); },
      key: function (i) { var a = keys(); return i < a.length ? a[i] : null; }
    };
    return new Proxy(api, {
      get: function (t, p) {
        if (p === "length") return keys().length;
        if (typeof p === "string" && !(p in t)) { var v = st.getItem(NS + p); return v === null ? undefined : v; }
        return t[p];
      },
      set: function (t, p, v) { st.setItem(NS + p, String(v)); return true; },
      deleteProperty: function (t, p) { st.removeItem(NS + p); return true; },
      has: function (t, p) { return p in t || (typeof p === "string" && st.getItem(NS + p) !== null); },
      ownKeys: function () { return keys(); },
      getOwnPropertyDescriptor: function (t, p) {
        if (typeof p === "string" && st.getItem(NS + p) !== null) return { value: st.getItem(NS + p), writable: true, enumerable: true, configurable: true };
      }
    });
  }
  var LSP, SSP;
  try {
    LSP = nsStorage(window.localStorage); SSP = nsStorage(window.sessionStorage);
    Object.defineProperty(window, "localStorage", { get: function () { return LSP; }, configurable: true });
    Object.defineProperty(window, "sessionStorage", { get: function () { return SSP; }, configurable: true });
  } catch (e) {}
  try {
    if (window.indexedDB) {
      var idb = window.indexedDB;
      var idbw = {
        open: function (n, v) { return v === undefined ? idb.open(NS + n) : idb.open(NS + n, v); },
        deleteDatabase: function (n) { return idb.deleteDatabase(NS + n); },
        cmp: function (a, b) { return idb.cmp(a, b); },
        databases: function () {
          return idb.databases().then(function (l) {
            return l.filter(function (d) { return d.name.indexOf(NS) === 0; }).map(function (d) { return { name: d.name.slice(NS.length), version: d.version }; });
          });
        }
      };
      Object.defineProperty(window, "indexedDB", { get: function () { return idbw; }, configurable: true });
    }
  } catch (e) {}
  try {
    if (window.caches) {
      var cs = window.caches;
      var cw = {
        open: function (n) { return cs.open(NS + n); },
        has: function (n) { return cs.has(NS + n); },
        "delete": function (n) { return cs["delete"](NS + n); },
        keys: function () { return cs.keys().then(function (l) { return l.filter(function (n) { return n.indexOf(NS) === 0; }).map(function (n) { return n.slice(NS.length); }); }); },
        match: function (r, o) { return cs.match(r, o); }
      };
      Object.defineProperty(window, "caches", { get: function () { return cw; }, configurable: true });
    }
  } catch (e) {}

  // cookies: the Worker keeps them as px!<domain>!<hex name> cookies
  function hex(s) { return Array.prototype.map.call(new TextEncoder().encode(s), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function unhex(h) { var a = []; for (var i = 0; i < h.length; i += 2) a.push(parseInt(h.substr(i, 2), 16)); return new TextDecoder().decode(new Uint8Array(a)); }
  try {
    var cdesc = Object.getOwnPropertyDescriptor(Document.prototype, "cookie");
    Object.defineProperty(document, "cookie", {
      configurable: true,
      get: function () {
        var out = [];
        (cdesc.get.call(document) || "").split(/;\s*/).forEach(function (p) {
          if (p.indexOf("px!") !== 0) return;
          var eq = p.indexOf("="), parts = p.slice(0, eq).split("!"), dom = parts[1];
          if (dom && parts[2] && (HOSTNAME === dom || HOSTNAME.slice(-dom.length - 1) === "." + dom)) out.push(unhex(parts[2]) + p.slice(eq));
        });
        return out.join("; ");
      },
      set: function (v) {
        var segs = String(v).split(/;\s*/), nv = segs[0], eq = nv.indexOf("=");
        if (eq < 1) return;
        var name = nv.slice(0, eq).trim(), val = nv.slice(eq + 1), dom = HOSTNAME, keep = [];
        segs.slice(1).forEach(function (a) {
          var i = a.indexOf("="), k = (i < 0 ? a : a.slice(0, i)).trim().toLowerCase(), x = i < 0 ? "" : a.slice(i + 1);
          if (k === "domain") { var d = x.trim().replace(/^\./, "").toLowerCase(); if (HOSTNAME === d || HOSTNAME.slice(-d.length - 1) === "." + d) dom = d; }
          else if (k === "max-age" || k === "expires") keep.push(a);
        });
        cdesc.set.call(document, "px!" + dom + "!" + hex(name) + "=" + val + "; Path=/; Secure; SameSite=None; Partitioned" + (keep.length ? "; " + keep.join("; ") : ""));
      }
    });
  } catch (e) {}

  // devtools agent: console, network, DOM, storage, eval
  ["log", "info", "warn", "error", "debug"].forEach(function (l) {
    var o = console[l];
    console[l] = function () {
      try { dt("console", { l: l, t: Array.prototype.map.call(arguments, fmt).join(" ") }); } catch (e) {}
      return o.apply(console, arguments);
    };
  });
  addEventListener("error", function (e) { dt("console", { l: "error", t: (e.message || "Error") + " (" + unprox(e.filename || "") + ":" + e.lineno + ")" }); });
  addEventListener("unhandledrejection", function (e) { dt("console", { l: "error", t: "Unhandled rejection: " + fmt(e.reason) }); });
  var f2 = window.fetch;
  if (f2) window.fetch = function (i, n) {
    var t0 = Date.now(), m = (n && n.method) || (i && i.method) || "GET", u = typeof i === "string" ? i : (i && i.url) || String(i);
    var p = f2.apply(this, arguments);
    p.then(function (r) { dt("net", { m: m, u: unprox(u), s: r.status, t: Date.now() - t0, ty: "fetch" }); }, function (x) { if (x && x.__pxb) return; dt("net", { m: m, u: unprox(u), s: 0, t: Date.now() - t0, ty: "fetch" }); });
    return p;
  };
  var xs = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function () {
    var x = this, t0 = Date.now();
    if (x.__bk) {
      blocked(x.__bk, "xhr", x.__bu);
      setTimeout(function () { ["error", "loadend"].forEach(function (n) { try { x.dispatchEvent(new Event(n)); } catch (e) {} if (typeof x["on" + n] === "function") try { x["on" + n](new Event(n)); } catch (e) {} }); }, 0);
      return;
    }
    x.addEventListener("loadend", function () { dt("net", { m: x.__m || "GET", u: unprox(x.responseURL || ""), s: x.status, t: Date.now() - t0, ty: "xhr" }); });
    return xs.apply(this, arguments);
  };
  function snapshot() {
    var o = { cookies: [], ls: [], ss: [], idb: [] }, i, k;
    (document.cookie || "").split(/;\s*/).forEach(function (c) { if (c) { var e = c.indexOf("="); o.cookies.push([c.slice(0, e), c.slice(e + 1)]); } });
    try { for (i = 0; i < LSP.length; i++) { k = LSP.key(i); o.ls.push([k, LSP.getItem(k)]); } } catch (e) {}
    try { for (i = 0; i < SSP.length; i++) { k = SSP.key(i); o.ss.push([k, SSP.getItem(k)]); } } catch (e) {}
    var done = function () { dt("storage", o); };
    if (window.indexedDB && window.indexedDB.databases) window.indexedDB.databases().then(function (l) { o.idb = l.map(function (d) { return d.name + " (v" + d.version + ")"; }); done(); }, done); else done();
  }
  function clearSite() {
    (document.cookie || "").split(/;\s*/).forEach(function (c) { var n = c.split("=")[0]; if (n) document.cookie = n + "=; Max-Age=0"; });
    try { LSP.clear(); SSP.clear(); } catch (e) {}
    try { if (window.indexedDB && indexedDB.databases) indexedDB.databases().then(function (l) { l.forEach(function (d) { indexedDB.deleteDatabase(d.name); }); }); } catch (e) {}
    try { if (window.caches) caches.keys().then(function (l) { l.forEach(function (n) { caches["delete"](n); }); }); } catch (e) {}
    setTimeout(function () { location.reload(); }, 300);
  }
  addEventListener("message", function (e) {
    var d = e.data;
    if (e.source !== parent || !d || d.type !== "px-dt-cmd") return;
    if (d.cmd === "ext") runExt(d.list);
    else if (d.cmd === "cfg") { for (var k in d.cfg) CFG[k] = d.cfg[k]; if ("ab" in d.cfg) abCSS(!!CFG.ab); if (d.cfg.offline === false && realRegP) realRegP.then(function (r) { r.unregister(); }, function () {}); }
    else if (d.cmd === "dom") dt("dom", { html: document.documentElement.outerHTML.slice(0, 400000) });
    else if (d.cmd === "source") fetch(location.href).then(function (r) { return r.text(); }).then(function (t) { dt("source", { text: t.slice(0, 400000) }); }, function (x) { dt("source", { text: String(x) }); });
    else if (d.cmd === "storage") snapshot();
    else if (d.cmd === "mute") {
      MUTED = !!d.on;
      if (MUTED) applyMute();
      else { mutedByUs.forEach(function (m) { m.muted = false; }); mutedByUs = []; ctxs.forEach(function (c) { try { c.resume(); } catch (e) {} }); }
    }
    else if (d.cmd === "offline") {
      if (!d.on && navigator.serviceWorker) navigator.serviceWorker.getRegistrations().then(function () {});
    }
    else if (d.cmd === "clearcache") {
      try { if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage("clear"); } catch (e) {}
      dt("toast", { t: "Saved pages cleared" });
    }
    else if (d.cmd === "pip") {
      var vs = [].slice.call(document.querySelectorAll("video")).sort(function (a, b) { return b.videoWidth * b.videoHeight - a.videoWidth * a.videoHeight; });
      var v = vs[0];
      if (!v) dt("toast", { t: "No video found on this page" });
      else if (document.pictureInPictureElement) document.exitPictureInPicture();
      else if (v.requestPictureInPicture) v.requestPictureInPicture().catch(function (x) { dt("toast", { t: "Picture in picture failed: " + ((x && x.name) || x) }); });
      else dt("toast", { t: "Picture in picture is not supported here" });
    }
    else if (d.cmd === "clearsite") clearSite();
    else if (d.cmd === "eval") {
      try { Promise.resolve((0, eval)(d.code)).then(function (r) { dt("evalres", { t: fmt(r) }); }, function (x) { dt("evalres", { t: fmt(x), err: 1 }); }); }
      catch (x) { dt("evalres", { t: fmt(x), err: 1 }); }
    }
  });

  // custom right-click menu is drawn by the browser UI
  document.addEventListener("contextmenu", function (e) {
    if (e.defaultPrevented) return;
    e.preventDefault();
    var t = e.target, a = t.closest ? t.closest("a[href]") : null, im = t.closest ? t.closest("img[src]") : null;
    toParent({ type: "px-ctx", x: e.clientX, y: e.clientY, link: a ? unprox(a.href) : "", img: im ? unprox(im.src) : "", sel: String(getSelection()) });
  });
  document.addEventListener("mousedown", function () { toParent({ type: "px-click" }); }, true);
  function combo(e) {
    var k = e.key;
    if (!k || k === "Control" || k === "Shift" || k === "Alt" || k === "Meta") return "";
    var p = [];
    if (e.ctrlKey || e.metaKey) p.push("Ctrl");
    if (e.altKey) p.push("Alt");
    if (e.shiftKey) p.push("Shift");
    p.push(k.length === 1 ? k.toUpperCase() : k === " " ? "Space" : k);
    return p.join("+");
  }
  addEventListener("keydown", function (e) {
    if (!(e.ctrlKey || e.altKey || e.metaKey || /^F\d+$/.test(e.key))) return;
    var c = combo(e);
    if (c && CFG.keys && CFG.keys.indexOf(c) >= 0) { e.preventDefault(); toParent({ type: "px-key", combo: c }); }
  }, true);
  toParent({ type: "px-hello", url: C.real });
})();
`;

// ---------------------------------------------------------------------------

const enc = new TextEncoder();
const dec = new TextDecoder();
const hex = (s) => [...enc.encode(s)].map((b) => b.toString(16).padStart(2, "0")).join("");
const unhex = (h) => dec.decode(new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16))));

function fixSlashes(s) {
  return s.replace(/^(https?):\/+/i, "$1://");
}

// proxied form of an absolute URL: ORIGIN/?url=<encoded>#hash
function prox(origin, abs, suf) {
  const i = abs.indexOf("#");
  return origin + "/?url=" + encodeURIComponent(i < 0 ? abs : abs.slice(0, i)) + (suf || "") + (i < 0 ? "" : abs.slice(i));
}

// Cookie jar: upstream cookies are stored in the browser as px!<domain>!<hex name>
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
      "px!" + dom + "!" + hex(name) + "=" + val + "; Path=/; Secure; SameSite=None; Partitioned" +
        (http ? "; HttpOnly" : "") + (keep.length ? "; " + keep.join("; ") : "")
    );
  }
}

// Which real page made this request (from the proxied Referer), if any.
function pageOf(request, origin) {
  try {
    const r = new URL(request.headers.get("Referer") || "");
    if (r.origin !== origin) return null;
    const t = r.searchParams.get("url");
    if (t) return new URL(t);
    // page address mirrored into the path: rebuild it from the last site this browser loaded
    const ck = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)__px=([^;]+)/);
    if (ck) return new URL(r.pathname + r.search, decodeURIComponent(ck[1]) + "/");
  } catch {}
  return null;
}

function errorPage(title, msg, status) {
  const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  return new Response(
    "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>" +
      "<title>" + esc(title) + "</title><body style='font:16px system-ui;max-width:560px;margin:15vh auto;padding:0 20px;color:#202124'>" +
      "<h2>" + esc(title) + "</h2><p>" + esc(msg) + "</p>",
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Access-Control-Allow-Origin": "*" } }
  );
}

function rewriteCss(css, base, wrap) {
  return css
    .replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi, (m, q, u) =>
      /^\s*(data:|blob:|#)/i.test(u) ? m : 'url("' + wrap(u, base) + '")')
    .replace(/@import\s+(["'])([^"']+)\1/gi, (m, q, u) => '@import "' + wrap(u, base) + '"');
}

function rewriteSrcset(v, base, wrap) {
  return v
    .split(",")
    .map((part) => {
      const s = part.trim();
      if (!s) return s;
      const i = s.search(/\s/);
      const u = i < 0 ? s : s.slice(0, i);
      const d = i < 0 ? "" : s.slice(i);
      return wrap(u, base) + d;
    })
    .join(", ");
}

const LOC_RE = /\b(?:window|document|self|globalThis|top|parent)\s*\.\s*location\b(?!\s*:)|(?<![\w$.])location(?=\s*(?:\.\s*(?:href|origin|host|hostname|protocol|pathname|search|hash|port|assign|replace|reload|toString|ancestorOrigins)\b|=(?!=)))/g;

function rewriteJs(js, base, wrap, page = true) {
  const ok = (u) => /^(\.{0,2}\/|https?:\/\/)/i.test(u);
  js = js
    .replace(/(\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"'\n]+)\2/g, (m, p, q, u) => (ok(u) ? p + q + wrap(u, base) + q : m))
    .replace(/(\bimportScripts\s*\(\s*)(["'])([^"'\n]+)\2/g, (m, p, q, u) => (ok(u) ? p + q + wrap(u, base) + q : m));
  return page ? js.replace(LOC_RE, "__pxL") : js;
}

function rewriteM3u8(t, base, wrap) {
  return t
    .split("\n")
    .map((l) => {
      const s = l.trim();
      if (!s) return l;
      if (s[0] === "#") return l.replace(/URI="([^"]+)"/g, (m, u) => 'URI="' + wrap(u, base) + '"');
      return wrap(s, base);
    })
    .join("\n");
}

function rewriteManifest(t, base, wrap) {
  try {
    const j = JSON.parse(t);
    for (const k of ["start_url", "scope"]) if (typeof j[k] === "string") j[k] = wrap(j[k], base);
    for (const k of ["icons", "screenshots"]) {
      if (Array.isArray(j[k])) for (const i of j[k]) if (i && i.src) i.src = wrap(i.src, base);
    }
    return JSON.stringify(j);
  } catch {
    return t;
  }
}

function rewriteSvg(t, base, wrap) {
  return rewriteCss(t, base, wrap).replace(/((?:xlink:)?href)=(["'])([^"'#][^"']*)\2/gi, (m, a, q, u) =>
    SKIP.test(u) ? m : a + "=" + q + wrap(u, base) + q
  );
}

function rewriteHtml(res, base, wrap, shimTag, ab) {
  let injected = false;
  let styleBuf = "";
  const inject = {
    element(el) {
      if (injected) return;
      injected = true;
      el.prepend(shimTag, { html: true });
    },
  };

  let rw = new HTMLRewriter()
    .on("html", inject)
    .on("head", inject)
    .on("body", inject)
    .on("base", { element(el) { el.remove(); } })
    .on('meta[name="referrer" i]', { element(el) { el.remove(); } })
    .on("[integrity]", { element(el) { el.removeAttribute("integrity"); } })
    .on("[crossorigin]", { element(el) { el.removeAttribute("crossorigin"); } })
    .on("meta[http-equiv]", {
      element(el) {
        const k = (el.getAttribute("http-equiv") || "").toLowerCase();
        if (k.includes("content-security-policy")) el.remove();
        else if (k === "refresh") {
          const c = el.getAttribute("content") || "";
          el.setAttribute("content", c.replace(/(url\s*=\s*)['"]?([^'";]+)['"]?/i, (m, p, u) => p + wrap(u, base)));
        }
      },
    })
    .on("[srcset]", {
      element(el) { el.setAttribute("srcset", rewriteSrcset(el.getAttribute("srcset"), base, wrap)); },
    })
    .on("[style]", {
      element(el) { el.setAttribute("style", rewriteCss(el.getAttribute("style"), base, wrap)); },
    })
    .on("style", {
      text(t) {
        styleBuf += t.text;
        if (t.lastInTextNode) {
          t.replace(rewriteCss(styleBuf, base, wrap), { html: true });
          styleBuf = "";
        } else {
          t.remove();
        }
      },
    });

  if (ab) {
    // static ad / tracker elements are cut out of the page; a marker tells the shim to count them
    for (const [sel, ty] of [["script[src]", "script"], ["img[src]", "image"], ["iframe[src]", "frame"], ["embed[src]", "frame"], ["link[rel=preload][href],link[rel=prefetch][href]", "script"]]) {
      rw = rw.on(sel, {
        element(el) {
          const v = el.getAttribute("src") || el.getAttribute("href") || "";
          let k = "";
          try { k = adKind(new URL(v.trim(), base).hostname); } catch {}
          if (k) el.replace('<meta name="px-blocked" content="' + k + "|" + ty + "|" + encodeURIComponent(v) + '">', { html: true });
        },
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
    },
  });

  rw = rw.on("form", {
    element(el) {
      const act = el.getAttribute("action");
      let abs;
      try { abs = new URL((act || "").trim(), base); } catch { return; }
      if ((el.getAttribute("method") || "get").toLowerCase() === "get") {
        // a GET form replaces the query of its action, so the target travels in a hidden field
        abs.search = ""; abs.hash = "";
        el.setAttribute("action", "/");
        el.append('<input type="hidden" name="__pxu" value="' + abs.href.replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '"><input type="hidden" name="__pxf" value="1">', { html: true });
      } else {
        el.setAttribute("action", wrap(abs.href, base));
      }
    },
  });

  for (const [selector, attr] of URL_ATTRS) {
    rw = rw.on(selector, {
      element(el) {
        const v = el.getAttribute(attr);
        if (v) el.setAttribute(attr, wrap(v, base));
      },
    });
  }
  return rw.transform(res);
}

export default {
  async fetch(request) {
    const inc = new URL(request.url);
    const origin = inc.origin;

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS",
          "Access-Control-Allow-Headers": request.headers.get("Access-Control-Request-Headers") || "*",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    // the ad blocker and mobile-site flags travel with every link so they survive navigation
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
      // a GET form submitted by the browser: its fields become the target's query
      try {
        const t = new URL(inc.searchParams.get("__pxu"));
        const p = new URLSearchParams(inc.search);
        p.delete("__pxu"); p.delete("__pxf");
        t.search = p.toString();
        raw = t.href;
      } catch {}
    }
    const rawMode = inc.searchParams.get("raw") === "1";
    const ab = abF;
    if (!raw && inc.pathname === "/__px/sw.js") {
      return new Response(PX_SW, { headers: { "Content-Type": "application/javascript", "Service-Worker-Allowed": "/", "Cache-Control": "no-cache" } });
    }

    if (!raw && inc.pathname === "/__px/crx") {
      // extension package from the Chrome Web Store or Microsoft Edge Add-ons
      const cors = { "Access-Control-Allow-Origin": "*" };
      const id = inc.searchParams.get("id") || "";
      if (!/^[a-p]{32}$/.test(id)) return new Response("Bad extension id", { status: 400, headers: cors });
      const x = encodeURIComponent("id=" + id + "&installsource=ondemand&uc");
      const src = inc.searchParams.get("s") === "edge"
        ? "https://edge.microsoft.com/extensionwebstorebase/v1/crx?response=redirect&prodversion=140.0.0.0&x=" + x
        : "https://clients2.google.com/service/update2/crx?response=redirect&prodversion=140.0.0.0&acceptformat=crx2,crx3&x=" + x;
      const r = await fetch(src, { headers: { "User-Agent": UA }, redirect: "follow" });
      if (!r.ok) return new Response("The store returned " + r.status, { status: 502, headers: cors });
      return new Response(r.body, { headers: Object.assign({ "Content-Type": "application/x-chrome-extension" }, cors) });
    }

    if (!raw) {
      // old-style /https://site/path links
      const legacy = inc.pathname.match(/^\/(https?:\/+.*)$/i);
      if (legacy) return Response.redirect(prox(origin, fixSlashes(legacy[1]) + inc.search), 307);

      // a root-relative request that slipped past the rewriting: send it to the right site
      const page = pageOf(request, origin);
      if (page) return Response.redirect(wrap(inc.pathname + inc.search, page), 307);

      if (inc.pathname === "/" && request.headers.get("sec-fetch-dest") !== "iframe") return new Response("Proxy is running. Use /?url=https://example.com");

      // no usable Referer: fall back to the last site this browser loaded
      const ck = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)__px=([^;]+)/);
      if (ck) {
        try {
          return Response.redirect(wrap(inc.pathname + inc.search, new URL(decodeURIComponent(ck[1]) + "/")), 307);
        } catch {}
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
    if (hasBody || (reqOrigin && reqOrigin !== "null")) headers.set("Origin", pageUrl ? pageUrl.origin : base.origin);

    let res;
    try {
      res = await fetch(base.href, {
        method: request.method,
        headers,
        body: hasBody ? request.body : undefined,
        redirect: "manual",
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

    // Redirects: keep the browser inside the proxy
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
      const shimTag =
        "<script>window.__PX=" +
        JSON.stringify({ origin, real: base.href, ab: ab ? 1 : 0, ua: mob ? "m" : "", ads: AD_HOSTS, trk: TRK_HOSTS }).replace(/</g, "\\u003c") +
        ";" + SHIM + "</script>";
      return rewriteHtml(new Response(res.body, init), base, wrap, shimTag, ab);
    }

    const mime = type.split(";")[0].trim();
    const ext = ((base.pathname.match(/\.([a-z0-9]+)$/i) || [])[1] || "").toLowerCase();
    const kind =
      /css/.test(mime) || ext === "css" ? "css" :
      /javascript|ecmascript/.test(mime) || ext === "js" || ext === "mjs" ? "js" :
      /mpegurl/.test(mime) || ext === "m3u8" ? "m3u8" :
      /manifest\+json/.test(mime) || ext === "webmanifest" ? "manifest" :
      /svg/.test(mime) || ext === "svg" ? "svg" : "";

    if (kind) {
      const text = await res.text();
      const fn = { css: rewriteCss, js: rewriteJs, m3u8: rewriteM3u8, manifest: rewriteManifest, svg: rewriteSvg }[kind];
      const dest = request.headers.get("sec-fetch-dest") || "";
      return new Response(fn(text, base, wrap, !/worker/.test(dest)), init);
    }

    return new Response(res.body, init);
  },
};
