// Messages between this page and proxied pages
"use strict";

// ---------------- messages from proxied pages ----------------
const send = (t, msg) => { try { t.iframe.contentWindow.postMessage(Object.assign({ type: "px-dt-cmd" }, msg), "*"); } catch {} };
const cfg = () => ({ ab: S.adblock ? 1 : 0, ws: S.ws, fetch: S.fetch, workers: S.workers, spoof: S.spoof, offline: S.offline, keys: keyList() });
const pushCfg = () => tabs.forEach((t) => t.iframe && send(t, { cmd: "cfg", cfg: cfg() }));
const clearAllSites = () => { if (confirm("Clear cookies, storage and IndexedDB for all open sites?")) tabs.forEach((t) => t.iframe && send(t, { cmd: "clearsite" })); };

addEventListener("message", (e) => {
  const d = e.data;
  if (!d || typeof d !== "object") return;
  const t = tabs.find((x) => x.iframe && x.iframe.contentWindow === e.source);
  if (!t) return;
  switch (d.type) {
    case "proxy-nav":
      t.url = d.url; t.title = d.title || ""; t.loading = false; addHist(t.url, t.title); saveTabs();
      if (t === active && document.activeElement !== omni) omni.value = t.url;
      renderTabs(); updateStar(); break;
    case "proxy-loading":
      t.loading = true; renderTabs();
      clearTimeout(t.to);
      t.to = setTimeout(() => { t.loading = false; renderTabs(); }, 15000);
      break;
    case "proxy-open": newTab(d.url, { after: t, group: t.group }); break;
    case "px-hello":
      EXTREADY.then(() => { const l = extFor(d.url || t.url || "", t); if (l.length) send(t, { cmd: "ext", list: l }); });
      t.logs = []; t.net = []; t.dom = ""; t.source = ""; t.stor = null; t.abn = 0; t.manifest = ""; appUI();
      if (t === active) abUI();
      send(t, { cmd: "cfg", cfg: cfg() });
      t.audio = false; t.rec = null;
      if (t.muted) send(t, { cmd: "mute", on: true });
      if (t === active) renderDev();
      break;
    case "px-dt": dtMsg(t, d); break;
    case "px-ab": abNote(t, d); break;
    case "px-manifest": t.manifest = d.href; if (d.name && !t.title) t.title = d.name; appUI(); break;
    case "px-download": startDownload(d.url, d.name); break;
    case "px-ctx": pageMenu(t, d); break;
    case "px-click": closePopups(); xClose(); break;
    case "px-key": runKey(d.combo); break;
    case "px-fetch-nav": if ((t.mode || S.method) === "fetch") go(t, d.url); break;
    case "px-media": {
      const was = JSON.stringify([t.audio, t.rec]);
      t.audio = !!d.audio; t.rec = d.rec;
      if (was !== JSON.stringify([t.audio, t.rec])) renderTabs();
      break;
    }
  }
});

function dtMsg(t, d) {
  const k = d.k, x = d.d;
  if (k === "console") { t.logs.push(x); if (t.logs.length > 500) t.logs.shift(); }
  else if (k === "net") { t.net.push(x); if (t.net.length > 400) t.net.shift(); }
  else if (k === "dom") t.dom = x.html;
  else if (k === "source") t.source = x.text;
  else if (k === "storage") t.stor = x;
  else if (k === "toast") toast(x.t);
  else if (k === "evalres") t.logs.push({ l: x.err ? "error" : "result", t: x.t });
  if (t === active && devOpen) renderDev();
}

function nav(c) {
  const t = active;
  if (!t || !t.iframe || t.internal) return;
  if ((t.mode || S.method) === "fetch") {
    if (c === "reload") loadFetch(t, t.url, true);
    else if (c === "back" && t.fi > 0) { t.fi--; loadFetch(t, t.fh[t.fi], true); }
    else if (c === "forward" && t.fh && t.fi < t.fh.length - 1) { t.fi++; loadFetch(t, t.fh[t.fi], true); }
    return;
  }
  if (c === "reload") { load(t, t.url); return; }
  try { t.iframe.contentWindow.postMessage({ type: "proxy-cmd", cmd: c }, "*"); } catch {}
}
