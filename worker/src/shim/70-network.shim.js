// SHIM PART - fetch, XHR, window.open, workers, WebSocket. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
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
