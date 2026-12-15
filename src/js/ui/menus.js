// Right-click menus, tab search and the main menu
"use strict";

// ---------------- menus & popups ----------------
function showMenu(x, y, items, keep) {
  if (keep) hideMenu(); else closePopups();
  const m = $("#ctx");
  m.innerHTML = "";
  items.forEach((it) => {
    if (it === "-") { const s = document.createElement("div"); s.className = "sep"; m.appendChild(s); return; }
    const d = document.createElement("div");
    d.className = "mi"; d.textContent = it.label;
    d.onclick = () => { hideMenu(); if (it.fn) it.fn(); };
    m.appendChild(d);
  });
  m.hidden = false;
  m.style.left = Math.max(4, Math.min(x, innerWidth - m.offsetWidth - 4)) + "px";
  m.style.top = Math.max(4, Math.min(y, innerHeight - m.offsetHeight - 4)) + "px";
}
const hideMenu = () => { $("#ctx").hidden = true; };
const closePopups = () => { hideMenu(); $("#tsearch").hidden = true; if (typeof xClose === "function") xClose(); };

function tabMenu(ev, t) {
  ev.preventDefault(); ev.stopPropagation();
  const it = [
    { label: "New tab to the right", fn: () => newTab(null, { after: t, group: t.group }) },
    { label: "Reload", fn: () => t.url && load(t, t.url) },
    { label: "Duplicate", fn: () => newTab(t.url, { after: t, group: t.group }) },
    "-",
    { label: "Add tab to new group", fn: () => newGroup(t) },
  ];
  groups.filter((g) => g.id !== t.group).forEach((g) => it.push({ label: "Add to group: " + (g.name || g.color), fn: () => { t.group = g.id; regroup(); refresh(); } }));
  if (t.group) it.push({ label: "Remove from group", fn: () => { t.group = null; regroup(); refresh(); } });
  it.push("-",
    { label: (t.mode || S.method) === "direct" ? "Load via proxy" : "Load directly in an iframe", fn: () => toggleDirect(t) },
    { label: (t.mode || S.method) === "fetch" ? "Load via proxy" : "Fetch and display (sandboxed)", fn: () => toggleFetch(t) },
    "-",
    { label: t.muted ? "Unmute tab" : "Mute tab", fn: () => toggleMute(t) },
    { label: "Close tab", fn: () => closeTab(t) },
    { label: "Close other tabs", fn: () => { tabs.filter((x) => x !== t).forEach(closeTab); activate(t); } },
    { label: "Close tabs to the right", fn: () => tabs.slice(tabs.indexOf(t) + 1).forEach(closeTab) });
  showMenu(ev.clientX, ev.clientY, it);
}

function groupMenu(ev, g) {
  ev.preventDefault(); ev.stopPropagation();
  const it = [
    { label: "Rename group…", fn: () => { const n = prompt("Group name", g.name); if (n !== null) { g.name = n; renderTabs(); } } },
    { label: g.collapsed ? "Expand group" : "Collapse group", fn: () => { g.collapsed = !g.collapsed; renderTabs(); } },
    "-",
  ];
  COLORNAMES.forEach((c) => it.push({ label: "Color: " + c, fn: () => { g.color = c; renderTabs(); } }));
  it.push("-",
    { label: "Ungroup", fn: () => { tabs.forEach((t) => { if (t.group === g.id) t.group = null; }); regroup(); refresh(); } },
    { label: "Close group", fn: () => tabs.filter((t) => t.group === g.id).forEach(closeTab) });
  showMenu(ev.clientX, ev.clientY, it);
}

function openTabSearch(anchor) {
  closePopups();
  const p = $("#tsearch");
  p.innerHTML = '<input id="tsq" placeholder="Search tabs" autocomplete="off"><div id="tsl"></div>';
  p.hidden = false;
  const r = anchor.getBoundingClientRect();
  p.style.left = Math.max(4, Math.min(r.left, innerWidth - 350)) + "px";
  p.style.top = r.bottom + 4 + "px";
  const draw = () => {
    const q = $("#tsq").value.toLowerCase(), l = $("#tsl");
    l.innerHTML = "";
    const match = (a) => !q || (a.title || "").toLowerCase().includes(q) || (a.url || "").toLowerCase().includes(q);
    const head = (h) => { const d = document.createElement("div"); d.className = "sh"; d.textContent = h; l.appendChild(d); };
    const row = (a, fn) => { const d = document.createElement("div"); d.className = "mi"; d.textContent = a.title || a.url || "New Tab"; d.title = a.url || ""; d.onclick = () => { p.hidden = true; fn(); }; l.appendChild(d); };
    const open = tabs.filter(match);
    head("Open tabs (" + open.length + ")");
    open.forEach((t) => row(t, () => activate(t)));
    const rc = closedTabs.filter(match);
    if (rc.length) { head("Recently closed"); rc.forEach((c) => row(c, () => newTab(c.url))); }
  };
  draw();
  $("#tsq").oninput = draw;
  $("#tsq").focus();
}

function mainMenu() {
  const r = $("#menubtn").getBoundingClientRect();
  showMenu(r.right - 220, r.bottom + 4, [
    { label: "New tab", fn: () => newTab() },
    { label: "New tab in new group", fn: () => newGroup(newTab()) },
    "-",
    { label: "Bookmark this tab (Ctrl+D)", fn: toggleMark },
    { label: (S.bar ? "Hide" : "Show") + " bookmarks bar", fn: () => { S.bar = !S.bar; save(); renderMarks(); } },
    { label: (S.vertical ? "Use horizontal tabs" : "Use vertical tabs"), fn: () => { S.vertical = !S.vertical; save(); refresh(); } },
    { label: "Search tabs", fn: () => openTabSearch($("#menubtn")) },
    "-",
    { label: uaOf(active) === "m" ? "Request desktop site" : "Request mobile site", fn: () => toggleUA(active) },
    { label: "Load this tab directly in an iframe", fn: () => active && toggleDirect(active) },
    { label: "Picture in picture", fn: pip },
    { label: "History", fn: () => go(active || newTab(), "webbrowser://history") },
    { label: "Downloads", fn: () => go(active || newTab(), "webbrowser://downloads") },
    { label: "Apps", fn: () => go(active || newTab(), "webbrowser://apps") },
    ...(active && !active.internal && active.url ? [{ label: "Install this site as an app", fn: () => installApp(active) }] : []),
    ...(installPrompt ? [{ label: "Install Web Browser", fn: () => installPrompt.prompt() }] : []),
    { label: "Extensions", fn: () => go(active || newTab(), "webbrowser://extensions") },
    { label: "Developer tools (F12)", fn: toggleDev },
    { label: "Clear site data (all open tabs)", fn: clearAllSites },
    "-",
    { label: "Settings", fn: () => go(active || newTab(), "webbrowser://settings") },
  ]);
}
function pageMenu(t, d) {
  if (t !== active) return;
  const r = t.iframe.getBoundingClientRect();
  const it = [
    { label: "Back", fn: () => nav("back") },
    { label: "Forward", fn: () => nav("forward") },
    { label: "Reload", fn: () => nav("reload") },
    "-",
  ];
  if (d.link) it.push({ label: "Open link in new tab", fn: () => newTab(d.link, { after: t, group: t.group }) }, { label: "Save link as\u2026", fn: () => startDownload(d.link) }, { label: "Copy link address", fn: () => copy(d.link) }, "-");
  if (d.img) it.push({ label: "Open image in new tab", fn: () => newTab(d.img, { after: t, group: t.group }) }, { label: "Save image as\u2026", fn: () => startDownload(d.img) }, { label: "Copy image address", fn: () => copy(d.img) }, "-");
  if (d.sel) it.push({ label: "Copy", fn: () => copy(d.sel) }, "-");
  it.push(
    { label: isMarked(t.url) ? "Remove bookmark" : "Bookmark this page", fn: toggleMark },
    { label: uaOf(t) === "m" ? "Request desktop site" : "Request mobile site", fn: () => toggleUA(t) },
    { label: "Picture in picture", fn: pip },
    { label: "View page source", fn: () => openDev("sources") },
    { label: "Inspect", fn: () => openDev("elements") });
  showMenu(r.left + d.x, r.top + d.y, it);
}
