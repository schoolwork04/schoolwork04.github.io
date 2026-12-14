// JavaScript rewriting (fake location)

export const LOC_RE = /\b(?:window|document|self|globalThis|top|parent)\s*\.\s*location\b(?!\s*:)|(?<![\w$.])location(?=\s*(?:\.\s*(?:href|origin|host|hostname|protocol|pathname|search|hash|port|assign|replace|reload|toString|ancestorOrigins)\b|=(?!=)))/g;

export function rewriteJs(js, base, wrap, page = true) {
  const ok = (u) => /^(\.{0,2}\/|https?:\/\/)/i.test(u);
  js = js
    .replace(/(\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"'\n]+)\2/g, (m, p, q, u) => (ok(u) ? p + q + wrap(u, base) + q : m))
    .replace(/(\bimportScripts\s*\(\s*)(["'])([^"'\n]+)\2/g, (m, p, q, u) => (ok(u) ? p + q + wrap(u, base) + q : m));
  return page ? js.replace(LOC_RE, "__pxL") : js;
}

