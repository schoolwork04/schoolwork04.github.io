// Extensions: pinned icons next to the address bar and the Extensions menu (full access / no access)
"use strict";

function xIcon(x, px) {
  const s = px || 20;
  if (x.icon) { const i = document.createElement("img"); i.src = x.icon; i.width = i.height = s; i.className = "xi"; i.alt = ""; return i; }
  const d = document.createElement("span");
  let h = 0;
  for (const c of x.name || "") h = (h * 31 + c.charCodeAt(0)) % 360;
  d.className = "xi xl"; d.textContent = (x.name || "?").trim().charAt(0).toUpperCase();
  d.style.cssText = "width:" + s + "px;height:" + s + "px;line-height:" + s + "px;font-size:" + Math.round(s * 0.6) + "px;background:hsl(" + h + ",55%,45%)";
  return d;
}
const X_PIN_SVG = '<svg width="16" height="16" viewBox="0 0 24 24"><path d="M16 9V4h1V2H7v2h1v5l-2 3v2h5v7h2v-7h5v-2z"/></svg>';
const X_DOTS_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';

// pinned extensions sit beside the puzzle button
function drawPins() {
  const box = $("#xpins"); if (!box) return;
  box.innerHTML = "";
  EXT.filter((x) => x.enabled && x.pinned).forEach((x) => {
    const b = document.createElement("button");
    b.className = "xpin"; b.title = x.name; b.appendChild(xIcon(x, 20));
    b.onclick = () => xClick(x);
    b.oncontextmenu = (e) => { e.preventDefault(); xRowMenu(e.clientX, e.clientY, x, false); };
    box.appendChild(b);
  });
}
// no popup support: a click lets a click-only extension in, otherwise it opens the extension's page
function xClick(x) {
  if (active && active.url && xState(x, active.url, active) === "ask") { xAllow(active, x); toast(x.name + " allowed on this site"); return; }
  go(active || newTab(), "webbrowser://extensions/" + x.id);
}
function xRowMenu(px, py, x, keep) {
  let host = "";
  try { host = new URL((active && active.url) || "").hostname; } catch {}
  const mode = x.access || "auto", here = host && (x.sites || []).includes(host);
  const set = (m, h) => {
    x.access = m;
    if (h) x.sites = [...new Set([...(x.sites || []), h])];
    saveExt(x); toast("Reload the page to apply"); if (!$("#xpop").hidden) drawXPop();
  };
  const items = [
    { label: x.pinned ? "Unpin from toolbar" : "Pin to toolbar", fn: () => { x.pinned = !x.pinned; saveExt(x); drawPins(); if (!$("#xpop").hidden) drawXPop(); } },
    { label: "Manage extension", fn: () => { xClose(); go(active || newTab(), "webbrowser://extensions/" + x.id); } },
    { label: "Remove extension…", fn: () => { if (confirm("Remove " + x.name + "?")) { removeExt(x); if (!$("#xpop").hidden) drawXPop(); } } },
  ];
  if (x.cs.length) items.push("-", { label: "This can read and change site data" },
    { label: (mode === "click" ? "✓ " : "    ") + "When you click the extension", fn: () => set("click") },
    ...(host ? [{ label: (mode === "sites" && here ? "✓ " : "    ") + "On " + host, fn: () => set("sites", host) }] : []),
    { label: (mode === "auto" ? "✓ " : "    ") + "On all sites", fn: () => set("auto") });
  showMenu(px, py, items, keep);
}
function xClose() { const p = $("#xpop"); if (p) p.hidden = true; $("#xbtn").classList.remove("on"); }
function xToggle() {
  const p = $("#xpop");
  if (!p.hidden) { xClose(); return; }
  closePopups(); drawXPop(); p.hidden = false; $("#xbtn").classList.add("on");
  const r = $("#xbtn").getBoundingClientRect();
  p.style.top = r.bottom + 6 + "px";
  p.style.right = Math.max(8, innerWidth - r.right - 4) + "px";
}
function drawXPop() {
  const p = $("#xpop"), url = (active && !active.internal && active.url) || "";
  p.innerHTML = '<div class="xh"><b>Extensions</b><button class="xclose" title="Close">✕</button></div><div class="xbody"></div>' +
    '<div class="xfoot"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg><span>Manage extensions</span></div>';
  p.querySelector(".xclose").onclick = xClose;
  p.querySelector(".xfoot").onclick = () => { xClose(); go(active || newTab(), "webbrowser://extensions"); };
  const body = p.querySelector(".xbody");
  const on = EXT.filter((x) => x.enabled).sort((a, b) => a.name.localeCompare(b.name));
  if (!on.length) { body.innerHTML = '<p class="xnone">No extensions installed.</p>'; return; }
  const groups = [
    ["run", "Full access", "These extensions can see and change information on this site."],
    ["ask", "Requested access", "These extensions want to see and change information on this site. Click one to allow it."],
    ["none", "No access needed", "These extensions don’t need to see and change information on this site."],
  ];
  groups.forEach(([st, title, desc]) => {
    const list = on.filter((x) => (url ? xState(x, url, active) : "none") === st);
    if (!list.length) return;
    const h = document.createElement("div"); h.className = "xsec"; h.textContent = title; body.appendChild(h);
    const d = document.createElement("div"); d.className = "xdesc"; d.textContent = desc; body.appendChild(d);
    list.forEach((x) => {
      const r = document.createElement("div"); r.className = "xrow";
      r.appendChild(xIcon(x, 20));
      const n = document.createElement("span"); n.className = "xn"; n.textContent = x.name; r.appendChild(n);
      if (st === "ask") {
        const a = document.createElement("button"); a.className = "btn xallow"; a.textContent = "Allow";
        a.onclick = () => { xAllow(active, x); drawXPop(); }; r.appendChild(a);
      }
      const pin = document.createElement("button"); pin.className = "xib pinb" + (x.pinned ? " on" : ""); pin.title = x.pinned ? "Unpin" : "Pin"; pin.innerHTML = X_PIN_SVG;
      pin.onclick = () => { x.pinned = !x.pinned; saveExt(x); drawPins(); drawXPop(); };
      const dots = document.createElement("button"); dots.className = "xib"; dots.title = "More actions"; dots.innerHTML = X_DOTS_SVG;
      dots.onclick = (e) => { const b = dots.getBoundingClientRect(); xRowMenu(b.left, b.bottom + 2, x, true); e.stopPropagation(); };
      r.appendChild(pin); r.appendChild(dots); body.appendChild(r);
    });
  });
}
document.addEventListener("mousedown", (e) => { if (!e.target.closest("#xpop,#xbtn,#ctx")) xClose(); });
EXTREADY.then(drawPins);
