// SHIM PART - Web apps: tell the browser about the page's manifest so it can offer to install it. Plain text pasted inside one function in shim/index.js.
// Parts share variables, so keep the order of the file names.
  function pxManifest() {
    var l = document.querySelector('link[rel="manifest"]');
    if (l) { try { toParent({ type: "px-manifest", href: unprox(l.href), name: document.title }); } catch (e) {} }
  }
  document.addEventListener("DOMContentLoaded", pxManifest);
