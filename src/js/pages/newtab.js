// New tab page
"use strict";

// ---------------- internal pages ----------------
function renderPage() {
  const p = $("#page"), t = active;
  if (!t || !t.internal) { p.hidden = true; return; }
  p.hidden = false;
  if (t.internal === "settings") {
    p.innerHTML = settingsHTML();
    fingerprint().then((f) => { const el = $("#tfp"); if (el) el.textContent = "Proxy address fingerprint (SHA-256): " + f.a.slice(0, 16) + "\u2026 " + (f.built ? (f.ok ? "\u2713 matches the build" : "\u26a0 does not match the build") : "(not built from secrets)"); });
    return;
  }
  if (t.internal === "history") { renderHistory(p, t); return; }
  if (t.internal === "downloads") { renderDownloads(p, t); return; }
  if (t.internal === "extensions") { renderExtensions(p, t); return; }
  if (t.internal === "apps") { renderApps(p, t); return; }
  p.innerHTML = '<div class="ntp"><h1>Web Browser</h1><form id="nf"><input id="nq" placeholder="Search or type a URL" autocomplete="off"></form><div class="tiles"></div></div>';
  const tiles = p.querySelector(".tiles");
  marks.slice(0, 9).forEach((m) => {
    const b = document.createElement("button");
    b.className = "tile";
    b.innerHTML = "<i></i><span></span>";
    b.querySelector("i").appendChild(iconEl(m.url));
    b.querySelector("span").textContent = m.title;
    b.onclick = () => go(t, m.url);
    tiles.appendChild(b);
  });
  const add = document.createElement("button");
  add.className = "tile";
  add.innerHTML = "<i>+</i><span>Add shortcut</span>";
  add.onclick = () => {
    const u = prompt("Website address (e.g. example.com)");
    const n = u && normalize(u);
    if (!n || n.startsWith("webbrowser://")) return;
    const name = prompt("Name", hostOf(n));
    marks.push({ title: name || hostOf(n), url: n });
    saveMarks(); renderMarks(); renderPage();
  };
  tiles.appendChild(add);
  $("#nf").onsubmit = (e) => { e.preventDefault(); go(t, $("#nq").value); };
}
