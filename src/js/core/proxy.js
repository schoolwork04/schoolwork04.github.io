// Proxy address (built from secrets), proxied() URLs and the address fingerprint
"use strict";

// Addresses injected at build time from the GitHub secrets "url" and "url2" (see .github/build.py)
const BUILD = { url: "__URL__", url2: "__URL2__", h1: "__URL_SHA__", h2: "__URL2_SHA__" };
const built = (v, d) => (v && !/^__/.test(v) ? v : d);
const FALLBACK = "https://proxy.354271744.workers.dev/";
const PP = built(BUILD.url2, FALLBACK);
const PQ = built(BUILD.url, FALLBACK + "?url=");
const withHttps = (x) => (/^https?:\/\//i.test(x) ? x : "https://" + x);
const sha256 = async (x) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(x)))].map((b) => b.toString(16).padStart(2, "0")).join("");
function proxied(u, t) {
  const x = (S.adblock ? "&ab=1" : "") + ((t && t.ua || S.ua) === "m" ? "&ua=m" : "");
  if (S.fmt === "path" && !S.proxy) return withHttps(PP).replace(/\/*$/, "/") + u;
  if (S.proxy) {
    const b = withHttps(S.proxy).replace(/\/+$/, "") + "/";
    return S.fmt === "path" ? b + u : b + "?url=" + encodeURIComponent(u) + x;
  }
  return withHttps(PQ) + encodeURIComponent(u) + x;
}
async function fingerprint() {
  const a = await sha256(PQ), b = await sha256(PP);
  const ok = !built(BUILD.h1, "") || (a === BUILD.h1 && b === BUILD.h2);
  return { a, b, ok, built: !!built(BUILD.h1, "") };
}
