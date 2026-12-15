// Web apps (PWAs): install a site as an app, the Apps page, and app windows
"use strict";

let APPS = jget("wb_apps", []);
let appTitle = ""; // set in an app window so the window is named after the app
const saveApps = () => jset("wb_apps", APPS);
const appKey = (u) => { let h = 0; for (const c of u) h = (h * 31 + c.charCodeAt(0)) | 0; return "app" + (h >>> 0).toString(36); };
let installPrompt = null; // the browser's own "install this page" event (for Web Browser itself)
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; });
addEventListener("appinstalled", () => { installPrompt = null; toast("Web Browser installed"); });

const inScope = (a, u) => u.startsWith(a.scope);
const appFor = (u) => APPS.find((a) => u && inScope(a, u));

// the install button in the address bar shows for pages that declare a manifest
function appUI() {
  const b = $("#appbtn"); if (!b) return;
  const t = active, show = t && !t.internal && t.url && t.manifest && !appFor(t.url);
  b.hidden = !show;
  if (show) b.title = "Install " + (t.title || hostOf(t.url));
}
const urlToDataUrl = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(""); r.readAsDataURL(blob); });
async function rawGet(u) { return fetch(baseQ() + encodeURIComponent(u) + "&raw=1"); }

async function installApp(t) {
  if (!t || !t.url || t.internal) return;
  let m = {}, base = t.url;
  if (t.manifest) { try { const r = await rawGet(t.manifest); if (r.ok) { m = await r.json(); base = t.manifest; } } catch {} }
  const abs = (u, b) => { try { return new URL(u, b || base).href; } catch { return ""; } };
  const start = abs(m.start_url || t.url) || t.url;
  const name = String(m.name || m.short_name || t.title || hostOf(t.url)).slice(0, 60);
  const scope = m.scope ? abs(m.scope) : new URL("./", start).href;
  let icon = "";
  const ics = (m.icons || []).map((i) => ({ src: abs(i.src), n: parseInt(String(i.sizes || "0").split(" ").pop(), 10) || 0 })).filter((i) => i.src);
  ics.sort((a, b) => (Math.abs(a.n - 192) - Math.abs(b.n - 192)));
  for (const i of ics.slice(0, 2)) {
    try { const r = await rawGet(i.src); if (r.ok) { const b = await r.blob(); if (b.size < 300000 && /image/.test(b.type)) { icon = await urlToDataUrl(b); break; } } } catch {}
  }
  const app = { id: appKey(start), name, start, scope: start.startsWith(scope) ? scope : new URL("./", start).href, icon, color: m.theme_color || "", t: Date.now() };
  APPS = APPS.filter((a) => a.id !== app.id).concat(app);
  saveApps(); appUI();
  toast("Installed " + name);
  return app;
}
function appIconEl(a, px) {
  const s = px || 40;
  if (a.icon) { const i = document.createElement("img"); i.src = a.icon; i.width = i.height = s; i.className = "xi"; i.alt = ""; return i; }
  return xIcon({ name: a.name }, s);
}
function openApp(a) {
  const w = window.open(location.href.split("#")[0] + "#app=" + a.id, "wbapp-" + a.id, "popup=yes,width=1100,height=760");
  if (!w) go(newTab(), a.start);
}
function renderApps(p, t) {
  p.innerHTML = '<div class="sbar"><b>Apps</b></div><div class="sw"><main style="padding-top:16px;max-width:none">' +
    '<div class="card"><div class="row"><span>Install a site as an app<small>Open a site, then click the install button in the address bar, or use the menu</small></span><button class="btn" id="apin">Install the current tab</button><button class="btn" id="apself" hidden>Install Web Browser</button></div></div>' +
    '<div class="xgrid" id="apl" style="margin-top:20px"></div></main></div>';
  const cur = tabs.find((x) => x !== t && !x.internal && x.url) || null;
  $("#apin").onclick = () => { const s = active && !active.internal && active.url ? active : cur; if (s) installApp(s).then(() => renderApps(p, t)); else toast("Open a site first"); };
  $("#apself").hidden = !installPrompt;
  $("#apself").onclick = () => installPrompt && installPrompt.prompt();
  const l = $("#apl");
  l.innerHTML = APPS.length ? "" : "<p>No apps installed.</p>";
  APPS.forEach((a) => {
    const c = document.createElement("div"); c.className = "xcard";
    c.innerHTML = '<div class="xtop"><div class="xic"></div><div class="xtx"><b></b><small></small></div></div><div class="xbot"><button class="btn xd">Open</button><button class="btn xr2">Remove</button></div>';
    c.querySelector(".xic").appendChild(appIconEl(a, 40));
    c.querySelector("b").textContent = a.name; c.querySelector("small").textContent = hostOf(a.start);
    c.querySelector(".xd").onclick = () => openApp(a);
    c.querySelector(".xr2").onclick = () => { if (confirm("Remove " + a.name + "?")) { APPS = APPS.filter((x) => x !== a); saveApps(); appUI(); renderApps(p, t); } };
    l.appendChild(c);
  });
}
// an app window: just the page, with back / reload and no tabs
function startAppMode(id) {
  const a = APPS.find((x) => x.id === id);
  if (!a) return false;
  document.body.classList.add("appmode");
  appTitle = a.name; document.title = a.name;
  if (a.color) document.documentElement.style.setProperty("--tool", a.color);
  const t = newTab(a.start);
  omni.readOnly = true;
  return true;
}
