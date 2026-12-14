// SHIM PART - Download links go to the Downloads page. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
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
