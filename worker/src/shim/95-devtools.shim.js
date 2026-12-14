// SHIM PART - Developer tools agent and context menu. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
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
