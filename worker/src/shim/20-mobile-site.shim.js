// SHIM PART - Mobile site: the page sees a phone. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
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
