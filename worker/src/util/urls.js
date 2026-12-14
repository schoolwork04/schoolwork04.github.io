// URL and hex helpers

export const enc = new TextEncoder();
export const dec = new TextDecoder();
export const hex = (s) => [...enc.encode(s)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const unhex = (h) => dec.decode(new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16))));

export function fixSlashes(s) {
  return s.replace(/^(https?):\/+/i, "$1://");
}

// proxied form of an absolute URL: ORIGIN/?url=<encoded>#hash
export function prox(origin, abs, suf) {
  const i = abs.indexOf("#");
  return origin + "/?url=" + encodeURIComponent(i < 0 ? abs : abs.slice(0, i)) + (suf || "") + (i < 0 ? "" : abs.slice(i));
}

