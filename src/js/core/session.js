// Saving and restoring open tabs
"use strict";

function saveTabs() {
  if (document.body.classList.contains("appmode")) return;
  jset("wb_tabs", { a: tabs.indexOf(active), g: groups, t: tabs.map((t) => ({ u: t.url, ti: t.title, g: t.group, m: t.mode, i: t.internal, ia: t.iarg, ua: t.ua })) });
}
function restore() {
  const d = S.restore ? jget("wb_tabs", null) : null;
  if (!d || !Array.isArray(d.t) || !d.t.length) return false;
  groups = Array.isArray(d.g) ? d.g : [];
  gid = Math.max(1, ...groups.map((g) => g.id + 1));
  d.t.forEach((x) => tabs.push({ id: nid++, url: x.u || "", title: x.ti || "", loading: false, iframe: null, internal: x.u ? null : x.i || "newtab", iarg: x.ia || "", group: x.g || null, mode: x.m || null, ua: x.ua || null, logs: [], net: [], dom: "", source: "", stor: null, lazy: !!x.u }));
  active = tabs[Math.min(Math.max(d.a, 0), tabs.length - 1)];
  regroup();
  if (active.lazy) { active.lazy = false; load(active, active.url); } else refresh();
  return true;
}
