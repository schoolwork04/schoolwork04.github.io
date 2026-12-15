// Extensions: which pages an extension may run on, site access levels and permission text
"use strict";

function matchRe(p) {
  if (p === "<all_urls>") return /^(https?|file|ftp):\/\//;
  const m = /^(\*|https?|file|ftp):\/\/([^/]*)(\/.*)$/.exec(p); if (!m) return null;
  const e = (x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  const h = m[2] === "*" ? "[^/]*" : m[2].startsWith("*.") ? "(?:[^/]*\\.)?" + e(m[2].slice(2)) : e(m[2]);
  try { return new RegExp("^" + (m[1] === "*" ? "https?" : m[1]) + ":\\/\\/" + h + "(?::\\d+)?" + m[3].split("*").map(e).join(".*") + "$"); } catch { return null; }
}
const hits = (list, url) => list.some((p) => { const r = matchRe(p); return r && r.test(url); });
// "run" = runs here now, "ask" = wants access (waiting for a click), "none" = does not apply here, "off" = disabled
function xState(x, url, t) {
  if (!x.enabled) return "off";
  if (!x.cs.some((c) => hits(c.matches, url) && !hits(c.exclude, url))) return "none";
  let host = "";
  try { host = new URL(url).hostname; } catch {}
  const mode = x.access || "auto";
  if (mode === "auto") return "run";
  if (mode === "sites") return (x.sites || []).some((s) => host === s || host.endsWith("." + s)) ? "run" : "ask";
  return t && t.xgrant && t.xgrant[x.id] === host ? "run" : "ask";
}
function extFor(url, t, only) {
  const out = [];
  EXT.forEach((x) => {
    if (only ? x.id !== only : xState(x, url, t) !== "run") return;
    const js = [], css = [];
    x.cs.forEach((c) => { if (hits(c.matches, url) && !hits(c.exclude, url)) { js.push(...c.js); css.push(...c.css); } });
    if (js.length || css.length) out.push({ id: x.id, name: x.name, js, css, msgs: x.msgs, manifest: { name: x.name, version: x.version, manifest_version: x.mv } });
  });
  return out;
}
// let an extension in on this tab's current site (until the tab leaves it)
function xAllow(t, x) {
  if (!t || !t.url) return;
  let host = "";
  try { host = new URL(t.url).hostname; } catch { return; }
  t.xgrant = Object.assign({}, t.xgrant, { [x.id]: host });
  const l = extFor(t.url, t, x.id);
  if (l.length) send(t, { cmd: "ext", list: l });
}
function xSites(x) { return [...new Set([...(x.hosts || []), ...x.cs.flatMap((c) => c.matches)])]; }
const X_PERMS = {
  tabs: "See the addresses of your tabs", activeTab: "Use the current tab when you click the extension", storage: "Store data in this browser",
  unlimitedStorage: "Store a lot of data in this browser", cookies: "Read and change cookies", clipboardRead: "Read what you copy", clipboardWrite: "Change what you copy",
  notifications: "Show notifications", contextMenus: "Add items to the right-click menu", history: "Read your browsing history", bookmarks: "Read and change your bookmarks",
  downloads: "Manage your downloads", webRequest: "Watch and block web requests", declarativeNetRequest: "Block content on pages", scripting: "Run scripts on pages",
  alarms: "Run timers", identity: "Know your signed-in account", nativeMessaging: "Talk to programs on your computer", geolocation: "Know your location",
  management: "Manage other extensions", webNavigation: "Watch page loads", sidePanel: "Show a side panel", offscreen: "Run hidden pages", idle: "Know when you are idle",
};
// permissions that need browser-level features this page can't offer
const X_NOSUPPORT = ["tabs", "activeTab", "webRequest", "declarativeNetRequest", "history", "bookmarks", "downloads", "contextMenus", "notifications", "management", "webNavigation", "sidePanel", "offscreen", "nativeMessaging", "identity", "alarms", "cookies"];
function xPermList(x) {
  const out = [], sites = xSites(x);
  if (sites.some((s) => s === "<all_urls>" || /^\*:\/\/\*\/|^https?:\/\/\*\//.test(s))) out.push({ t: "Read and change all your data on all websites", ok: true });
  else sites.slice(0, 8).forEach((s) => { const m = /^[^:]+:\/\/([^/]+)/.exec(s); out.push({ t: "Read and change your data on " + (m ? m[1] : s), ok: true }); });
  if (sites.length > 8) out.push({ t: "…and " + (sites.length - 8) + " more sites", ok: true });
  (x.perms || []).forEach((p) => out.push({ t: X_PERMS[p] || "Use the \"" + p + "\" permission", ok: !X_NOSUPPORT.includes(p), p }));
  return out;
}
