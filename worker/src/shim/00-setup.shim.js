// SHIM PART - Page address, settings and URL helpers. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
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
