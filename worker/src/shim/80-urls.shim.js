// SHIM PART - URL properties, history, links, forms, new elements, address reports. Plain text pasted inside one function in shim/index.js.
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
