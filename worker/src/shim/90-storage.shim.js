// SHIM PART - Per-site storage and cookies. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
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
