// Drawing the tab strip, groups and address bar
"use strict";

// ---------------- rendering ----------------
function refresh() {
  renderTabs(); showFrames(); updateOmni(); updateStar(); renderMarks(); renderPage(); renderDev(); saveTabs();
}

function showFrames() {
  tabs.forEach((t) => { if (t.iframe) { t.iframe.style.display = t === active && !t.internal ? "block" : "none"; t.iframe.classList.toggle("mob", uaOf(t) === "m" && (t.mode || S.method) === "proxy"); } });
  content.classList.toggle("mobbg", !!active && !active.internal && uaOf(active) === "m" && (active.mode || S.method) === "proxy");
}

function renderTabs() {
  document.body.classList.toggle("vert", !!S.vertical);
  document.body.classList.toggle("dock-bottom", S.devdock === "bottom");
  document.body.classList.toggle("dock-right", S.devdock !== "bottom");
  document.body.classList.toggle("vcol", !!S.vertical && !!S.vcollapsed);
  document.documentElement.style.setProperty("--vw", (S.vwidth || 240) + "px");
  $("#vcollapse").innerHTML = S.vcollapsed ? "&raquo;" : "&laquo;";
  $("#vcollapse").title = S.vcollapsed ? "Expand sidebar" : "Collapse sidebar";
  const host = S.vertical ? $("#vlist") : $("#tabs");
  $("#tabs").innerHTML = ""; $("#vlist").innerHTML = "";
  let lastG = null;
  tabs.forEach((t) => {
    const g = t.group ? groups.find((x) => x.id === t.group) : null;
    if (g && g.id !== lastG) host.appendChild(chipEl(g));
    lastG = g ? g.id : null;
    if (g && g.collapsed && t !== active) return;
    host.appendChild(tabEl(t, g));
  });
  document.title = appTitle || "Web Browser";
}

function tabEl(t, g) {
  const el = document.createElement("div");
  el.className = "tab" + (t === active ? " active" : "");
  if (g) el.style.setProperty("--gc", COLORS[g.color]);
  el.title = t.title || t.url || "New Tab";
  const ic = document.createElement("span");
  ic.className = "ic";
  if (t.loading) ic.classList.add("spin"); else if (t.url) ic.appendChild(iconEl(t.url)); else ic.textContent = t.internal === "settings" ? "⚙" : t.internal === "history" ? "\u{1F552}" : t.internal === "downloads" ? "\u2B07" : t.internal === "extensions" ? "\u{1F9E9}" : "\u{1F310}";
  const tt = document.createElement("span");
  tt.className = "tt";
  tt.textContent = t.title || (t.url ? hostOf(t.url) : t.internal === "settings" ? "Settings" : t.internal === "history" ? "History" : t.internal === "downloads" ? "Downloads" : t.internal === "extensions" ? "Extensions" : t.internal === "apps" ? "Apps" : "New Tab");
  const x = document.createElement("button");
  x.className = "x"; x.textContent = "×"; x.title = "Close tab";
  x.onmousedown = (e) => e.stopPropagation();
  x.onclick = (e) => { e.stopPropagation(); closeTab(t); };
  el.onmousedown = (e) => { if (e.button === 0 && t !== active) activate(t); };
  el.onauxclick = (e) => { if (e.button === 1) closeTab(t); };
  el.oncontextmenu = (e) => tabMenu(e, t);
  const parts = [ic, tt], r = t.rec;
  if (r && (r.mic || r.cam || r.screen)) {
    const d = document.createElement("span");
    d.className = "rec";
    d.title = "Using " + [r.mic && "microphone", r.cam && "camera", r.screen && "screen"].filter(Boolean).join(", ");
    parts.push(d);
  }
  if (t.audio || t.muted) {
    const b = document.createElement("button");
    b.className = "spk"; b.title = t.muted ? "Unmute tab" : "Mute tab";
    b.innerHTML = t.muted ? SPK_OFF : SPK_ON;
    b.onmousedown = (e) => e.stopPropagation();
    b.onclick = (e) => { e.stopPropagation(); toggleMute(t); };
    parts.push(b);
  }
  el.append(...parts, x);
  return el;
}

function chipEl(g) {
  const c = document.createElement("span");
  c.className = "chip";
  c.style.setProperty("--gc", COLORS[g.color]);
  c.textContent = g.name || (g.collapsed ? "…" : " ");
  c.title = "Tab group " + (g.name || g.color);
  c.onclick = () => { g.collapsed = !g.collapsed; renderTabs(); };
  c.oncontextmenu = (e) => groupMenu(e, g);
  return c;
}

function updateOmni() {
  if (!active) return;
  $("#framebtn").classList.toggle("on", (active.mode || S.method) === "direct");
  appUI();
  $("#fetchbtn").classList.toggle("on", (active.mode || S.method) === "fetch");
  abUI();
  $("#uabtn").classList.toggle("on", uaOf(active) === "m");
  $("#uabtn").title = uaOf(active) === "m" ? "Mobile site (click for desktop site)" : "Request mobile site";
  if (document.activeElement === omni) return;
  omni.value = active.internal ? (active.internal === "newtab" ? "" : "webbrowser://" + active.internal + (active.iarg ? "/" + active.iarg : "")) : active.url;
}
