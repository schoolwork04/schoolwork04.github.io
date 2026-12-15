// Tab list, new tab and navigation to a URL or internal page
"use strict";

// ---------------- tabs & groups ----------------
let tabs = [], groups = [], active = null, nid = 1, gid = 1, closedTabs = [];
const content = $("#content"), omni = $("#omni");

function newTab(input, o) {
  o = o || {};
  const t = { id: nid++, url: "", title: "", loading: false, iframe: null, internal: "newtab", group: o.group || null, mode: null, logs: [], net: [], dom: "", source: "", stor: null };
  if (o.after && tabs.includes(o.after)) tabs.splice(tabs.indexOf(o.after) + 1, 0, t); else tabs.push(t);
  if (o.activate !== false || !active) active = t;
  if (input) go(t, input);
  regroup(); refresh();
  if (t === active && !input) omni.focus();
  return t;
}

function go(t, input) {
  const u = normalize(input);
  if (!u) return;
  if (u.startsWith("webbrowser://")) {
    const rest = (u.slice(13) || "newtab").split("/");
    t.internal = rest[0]; t.iarg = rest[1] || ""; t.url = ""; t.title = { settings: "Settings", history: "History", downloads: "Downloads", extensions: "Extensions", apps: "Apps" }[t.internal] || "New Tab";
    refresh(); return;
  }
  load(t, u);
}
