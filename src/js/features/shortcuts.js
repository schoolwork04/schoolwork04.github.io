// Keyboard shortcuts and picture in picture
"use strict";

// ---------------- keyboard shortcuts ----------------
let capturing = null;
function cycle(d) { const i = tabs.indexOf(active); if (tabs.length > 1) activate(tabs[(i + d + tabs.length) % tabs.length]); }
function pip() {
  const t = active;
  if (!t || !t.iframe || t.internal) return toast("Open a page with a video first");
  if (["direct", "fetch"].includes(t.mode || S.method)) return toast("Picture in picture needs the proxy mode");
  const m = { type: "px-dt-cmd", cmd: "pip" };
  try { t.iframe.contentWindow.postMessage(m, { targetOrigin: "*", includeUserActivation: true }); }
  catch { t.iframe.contentWindow.postMessage(m, "*"); }
}
function toggleFs() {
  if (document.fullscreenElement) { document.exitFullscreen(); return; }
  document.documentElement.requestFullscreen().then(() => { try { navigator.keyboard && navigator.keyboard.lock(); } catch {} }).catch(() => {});
}
const ACTIONS = {
  newtab: ["New tab", "Ctrl+T", () => newTab()],
  closetab: ["Close tab", "Ctrl+W", () => active && closeTab(active)],
  reopen: ["Reopen closed tab", "Ctrl+Shift+T", () => { const c = closedTabs.shift(); if (c) newTab(c.url); }],
  nexttab: ["Next tab", "Ctrl+Tab", () => cycle(1)],
  prevtab: ["Previous tab", "Ctrl+Shift+Tab", () => cycle(-1)],
  focus: ["Focus address bar", "Ctrl+L", () => omni.focus()],
  bookmark: ["Bookmark this tab", "Ctrl+D", toggleMark],
  tabsearch: ["Search tabs", "Ctrl+Shift+A", () => openTabSearch($(S.vertical ? "#vsearch" : "#tsbtn"))],
  devtools: ["Developer tools", "F12", toggleDev],
  reload: ["Reload", "Ctrl+R", () => nav("reload")],
  back: ["Back", "Alt+ArrowLeft", () => nav("back")],
  forward: ["Forward", "Alt+ArrowRight", () => nav("forward")],
  history: ["History", "Ctrl+H", () => go(active || newTab(), "webbrowser://history")],
  downloads: ["Downloads", "Ctrl+J", () => go(active || newTab(), "webbrowser://downloads")],
  settings: ["Settings", "Ctrl+,", () => go(active || newTab(), "webbrowser://settings")],
  pip: ["Picture in picture", "Alt+P", pip],
  fullscreen: ["Fullscreen", "F11", toggleFs],
};
const keyOf = (id) => (S.keys && S.keys[id] !== undefined ? S.keys[id] : ACTIONS[id][1]);
const keyList = () => Object.keys(ACTIONS).map(keyOf).filter(Boolean);
function combo(e) {
  const k = e.key;
  if (!k || k === "Control" || k === "Shift" || k === "Alt" || k === "Meta") return "";
  const p = [];
  if (e.ctrlKey || e.metaKey) p.push("Ctrl");
  if (e.altKey) p.push("Alt");
  if (e.shiftKey) p.push("Shift");
  p.push(k.length === 1 ? k.toUpperCase() : k === " " ? "Space" : k);
  return p.join("+");
}
function runKey(c) {
  for (const id in ACTIONS) if (c && keyOf(id) === c) { ACTIONS[id][2](); return true; }
  return false;
}
addEventListener("keydown", (e) => {
  if (capturing) {
    e.preventDefault(); e.stopPropagation();
    if (e.key === "Escape") { capturing = null; renderPage(); return; }
    let c = "";
    if (e.key !== "Backspace" && e.key !== "Delete") { c = combo(e); if (!c) return; }
    S.keys = Object.assign({}, S.keys, { [capturing]: c });
    capturing = null; save(); renderPage(); pushCfg();
    return;
  }
  if (e.key === "Escape") closePopups();
  const c = combo(e);
  if (!c) return;
  const typing = e.target.matches && e.target.matches("input,textarea,select");
  if (typing && !(e.ctrlKey || e.altKey || e.metaKey || /^F\d+$/.test(e.key))) return;
  if (runKey(c)) e.preventDefault();
}, true);
