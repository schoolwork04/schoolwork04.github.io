// SHIM PART - Ad and tracker blocking. Plain text pasted inside one function in shim/index.js.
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
