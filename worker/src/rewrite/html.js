// HTML rewriting: links, forms, scripts and the injected shim
import { URL_ATTRS } from "../config.js";
import { adKind } from "../features/adblock.js";
import { rewriteCss, rewriteSrcset } from "./css.js";
import { rewriteJs } from "./js.js";

export function rewriteHtml(res, base, wrap, shimTag, ab) {
  let injected = false;
  let styleBuf = "";
  const inject = {
    element(el) {
      if (injected) return;
      injected = true;
      el.prepend(shimTag, { html: true });
    },
  };

  let rw = new HTMLRewriter()
    .on("html", inject)
    .on("head", inject)
    .on("body", inject)
    .on("base", { element(el) { el.remove(); } })
    .on('meta[name="referrer" i]', { element(el) { el.remove(); } })
    .on("[integrity]", { element(el) { el.removeAttribute("integrity"); } })
    .on("[crossorigin]", { element(el) { el.removeAttribute("crossorigin"); } })
    .on("meta[http-equiv]", {
      element(el) {
        const k = (el.getAttribute("http-equiv") || "").toLowerCase();
        if (k.includes("content-security-policy")) el.remove();
        else if (k === "refresh") {
          const c = el.getAttribute("content") || "";
          el.setAttribute("content", c.replace(/(url\s*=\s*)['"]?([^'";]+)['"]?/i, (m, p, u) => p + wrap(u, base)));
        }
      },
    })
    .on("[srcset]", {
      element(el) { el.setAttribute("srcset", rewriteSrcset(el.getAttribute("srcset"), base, wrap)); },
    })
    .on("[style]", {
      element(el) { el.setAttribute("style", rewriteCss(el.getAttribute("style"), base, wrap)); },
    })
    .on("style", {
      text(t) {
        styleBuf += t.text;
        if (t.lastInTextNode) {
          t.replace(rewriteCss(styleBuf, base, wrap), { html: true });
          styleBuf = "";
        } else {
          t.remove();
        }
      },
    });

  if (ab) {
    // static ad / tracker elements are cut out of the page; a marker tells the shim to count them
    for (const [sel, ty] of [["script[src]", "script"], ["img[src]", "image"], ["iframe[src]", "frame"], ["embed[src]", "frame"], ["link[rel=preload][href],link[rel=prefetch][href]", "script"]]) {
      rw = rw.on(sel, {
        element(el) {
          const v = el.getAttribute("src") || el.getAttribute("href") || "";
          let k = "";
          try { k = adKind(new URL(v.trim(), base).hostname); } catch {}
          if (k) el.replace('<meta name="px-blocked" content="' + k + "|" + ty + "|" + encodeURIComponent(v) + '">', { html: true });
        },
      });
    }
  }

  let sbuf = "", sjs = false;
  rw = rw.on("script:not([src])", {
    element(el) {
      const t = (el.getAttribute("type") || "").toLowerCase();
      sjs = !t || /javascript|ecmascript|module/.test(t);
      sbuf = "";
    },
    text(t) {
      if (!sjs) return;
      sbuf += t.text;
      if (t.lastInTextNode) {
        t.replace(rewriteJs(sbuf, base, wrap), { html: true });
        sbuf = "";
      } else t.remove();
    },
  });

  rw = rw.on("form", {
    element(el) {
      const act = el.getAttribute("action");
      let abs;
      try { abs = new URL((act || "").trim(), base); } catch { return; }
      if ((el.getAttribute("method") || "get").toLowerCase() === "get") {
        // a GET form replaces the query of its action, so the target travels in a hidden field
        abs.search = ""; abs.hash = "";
        el.setAttribute("action", "/");
        el.append('<input type="hidden" name="__pxu" value="' + abs.href.replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '"><input type="hidden" name="__pxf" value="1">', { html: true });
      } else {
        el.setAttribute("action", wrap(abs.href, base));
      }
    },
  });

  for (const [selector, attr] of URL_ATTRS) {
    rw = rw.on(selector, {
      element(el) {
        const v = el.getAttribute(attr);
        if (v) el.setAttribute(attr, wrap(v, base));
      },
    });
  }
  return rw.transform(res);
}

