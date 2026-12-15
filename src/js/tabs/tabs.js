// Switching, closing and grouping tabs
"use strict";

function activate(t) { active = t; if (t.lazy) { t.lazy = false; load(t, t.url); return; } refresh(); if (!t.url && !t.internal) omni.focus(); }

function closeTab(t) {
  const i = tabs.indexOf(t);
  if (i < 0) return;
  if (t.url) { closedTabs.unshift({ url: t.url, title: t.title }); closedTabs.length = Math.min(closedTabs.length, 12); }
  clearTimeout(t.to);
  if (t.iframe) t.iframe.remove();
  tabs.splice(i, 1);
  regroup();
  if (!tabs.length) { newTab(); return; }
  if (active === t) active = tabs[Math.min(i, tabs.length - 1)];
  if (active.lazy) { active.lazy = false; load(active, active.url); return; }
  refresh();
}

function regroup() {
  const order = [], seen = new Set();
  tabs.forEach((t) => {
    if (!t.group) { order.push(t); return; }
    if (seen.has(t.group)) return;
    seen.add(t.group);
    tabs.filter((x) => x.group === t.group).forEach((x) => order.push(x));
  });
  tabs = order;
  groups = groups.filter((g) => tabs.some((t) => t.group === g.id));
}

function newGroup(t) {
  const g = { id: gid++, name: "", color: COLORNAMES[gid % COLORNAMES.length], collapsed: false };
  groups.push(g); t.group = g.id; regroup(); refresh();
  const n = prompt("Name this group (optional)", "");
  if (n) { g.name = n; renderTabs(); }
}
