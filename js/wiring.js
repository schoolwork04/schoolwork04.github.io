// Button and mouse wiring for the toolbar and panels
"use strict";

// ---------------- wiring ----------------
$("#newtab").onclick = () => newTab();
$("#vnew").onclick = () => newTab();
$("#vcollapse").onclick = () => { S.vcollapsed = !S.vcollapsed; save(); renderTabs(); };
$("#vgrip").onmousedown = (e) => {
  e.preventDefault();
  if (S.vcollapsed) return;
  const g = $("#vgrip");
  g.classList.add("drag"); content.style.pointerEvents = "none";
  const move = (ev) => { S.vwidth = Math.max(160, Math.min(520, ev.clientX)); document.documentElement.style.setProperty("--vw", S.vwidth + "px"); };
  const up = () => { removeEventListener("mousemove", move); removeEventListener("mouseup", up); g.classList.remove("drag"); content.style.pointerEvents = ""; save(); };
  addEventListener("mousemove", move); addEventListener("mouseup", up);
};
$("#voff").onclick = () => { S.vertical = false; save(); refresh(); };
$("#tsbtn").onclick = (e) => { e.stopPropagation(); openTabSearch($("#tsbtn")); };
$("#vsearch").onclick = (e) => { e.stopPropagation(); openTabSearch($("#vsearch")); };
$("#back").onclick = () => nav("back");
$("#fwd").onclick = () => nav("forward");
$("#reload").onclick = () => nav("reload");
$("#star").onclick = toggleMark;
$("#framebtn").onclick = () => active && toggleDirect(active);
$("#fetchbtn").onclick = () => active && toggleFetch(active);
$("#abbtn").onclick = () => setAdblock(!S.adblock);
$("#uabtn").onclick = () => toggleUA(active);
$("#xbtn").onclick = () => go(active || newTab(), "webbrowser://extensions");
$("#dlbtn").onclick = () => go(active || newTab(), "webbrowser://downloads");
$("#devbtn").onclick = toggleDev;
$("#devclose").onclick = toggleDev;
$("#menubtn").onclick = (e) => { e.stopPropagation(); mainMenu(); };
$$("#devbar [data-p]").forEach((b) => (b.onclick = () => { devPanel = b.dataset.p; renderDev(); }));
omni.addEventListener("focus", () => omni.select());
omni.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { go(active, omni.value); omni.blur(); }
  if (e.key === "Escape") { omni.blur(); updateOmni(); }
});

$("#devgrip").onmousedown = (e) => {
  e.preventDefault();
  content.style.pointerEvents = "none";
  const move = (ev) => {
    const r = document.documentElement.style;
    if (S.devdock === "bottom") r.setProperty("--dh", Math.max(120, Math.min(innerHeight - 200, innerHeight - ev.clientY)) + "px");
    else r.setProperty("--dw", Math.max(260, Math.min(innerWidth - 300, innerWidth - ev.clientX)) + "px");
  };
  const up = () => { removeEventListener("mousemove", move); removeEventListener("mouseup", up); content.style.pointerEvents = ""; };
  addEventListener("mousemove", move); addEventListener("mouseup", up);
};

document.addEventListener("mousedown", (e) => {
  if (!e.target.closest("#ctx") && !e.target.closest("#tsearch")) closePopups();
});
document.addEventListener("contextmenu", (e) => {
  if (e.target.closest("input,textarea,select")) return;
  e.preventDefault();
  showMenu(e.clientX, e.clientY, [
    { label: "New tab", fn: () => newTab() },
    { label: "Reload", fn: () => nav("reload") },
    { label: "Bookmark this tab", fn: toggleMark },
    { label: "Developer tools", fn: toggleDev },
    { label: "Settings", fn: () => go(active || newTab(), "webbrowser://settings") },
  ]);
});
