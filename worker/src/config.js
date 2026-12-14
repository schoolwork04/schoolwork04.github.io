// Shared constants: browser identities, headers dropped from upstream, URL attributes to rewrite

export const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
export const UA_MOBILE =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";

export const SKIP = /^\s*(data:|blob:|javascript:|mailto:|tel:|about:|#)/i;

export const DROP = [
  "content-security-policy", "content-security-policy-report-only", "x-frame-options",
  "content-encoding", "content-length", "set-cookie", "set-cookie2",
  "strict-transport-security", "cross-origin-opener-policy", "cross-origin-embedder-policy",
  "cross-origin-resource-policy", "permissions-policy", "report-to", "nel", "alt-svc",
  "clear-site-data", "referrer-policy",
];

export const URL_ATTRS = [
  ["a[href],area[href],link[href]", "href"],
  ["script[src],img[src],iframe[src],frame[src],source[src],track[src],audio[src],video[src],embed[src],input[src]", "src"],
  ["video[poster]", "poster"],
  ["object[data]", "data"],
  ["button[formaction],input[formaction]", "formaction"],
  ["image[href],use[href]", "href"],
  ["[data-src]", "data-src"],
  ["[data-href]", "data-href"],
  ["[data-poster]", "data-poster"],
];
