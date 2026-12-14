// SHIM PART - Extension content scripts and chrome.* stand-in. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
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
