// SHIM PART - Fake location: pages see the real site address. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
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
