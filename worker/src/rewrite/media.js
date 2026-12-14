// Playlists, web app manifests and SVG
import { SKIP } from "../config.js";
import { rewriteCss } from "./css.js";

export function rewriteM3u8(t, base, wrap) {
  return t
    .split("\n")
    .map((l) => {
      const s = l.trim();
      if (!s) return l;
      if (s[0] === "#") return l.replace(/URI="([^"]+)"/g, (m, u) => 'URI="' + wrap(u, base) + '"');
      return wrap(s, base);
    })
    .join("\n");
}

export function rewriteManifest(t, base, wrap) {
  try {
    const j = JSON.parse(t);
    for (const k of ["start_url", "scope"]) if (typeof j[k] === "string") j[k] = wrap(j[k], base);
    for (const k of ["icons", "screenshots"]) {
      if (Array.isArray(j[k])) for (const i of j[k]) if (i && i.src) i.src = wrap(i.src, base);
    }
    return JSON.stringify(j);
  } catch {
    return t;
  }
}

export function rewriteSvg(t, base, wrap) {
  return rewriteCss(t, base, wrap).replace(/((?:xlink:)?href)=(["'])([^"'#][^"']*)\2/gi, (m, a, q, u) =>
    SKIP.test(u) ? m : a + "=" + q + wrap(u, base) + q
  );
}

