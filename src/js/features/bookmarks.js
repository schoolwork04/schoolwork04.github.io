// Bookmarks and the bookmarks bar
"use strict";

// ---------------- bookmarks ----------------
const isMarked = (u) => !!u && marks.some((m) => m.url === u);
function updateStar() {
  const on = !!active && isMarked(active.url);
  $("#star").textContent = on ? "★" : "☆";
  $("#star").classList.toggle("on", on);
}
function toggleMark() {
  const t = active;
  if (!t || !t.url) return;
  const i = marks.findIndex((m) => m.url === t.url);
  if (i >= 0) marks.splice(i, 1); else marks.push({ title: t.title || hostOf(t.url), url: t.url });
  saveMarks(); renderMarks(); updateStar();
}
function renderMarks() {
  const b = $("#marks");
  b.style.display = S.bar ? "flex" : "none";
  b.innerHTML = "";
  marks.forEach((m, i) => {
    const x = document.createElement("button");
    x.className = "mk"; x.append(iconEl(m.url), document.createTextNode(m.title)); x.title = m.url;
    x.onclick = () => (active ? go(active, m.url) : newTab(m.url));
    x.oncontextmenu = (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      showMenu(ev.clientX, ev.clientY, [
        { label: "Open in new tab", fn: () => newTab(m.url) },
        { label: "Rename…", fn: () => { const n = prompt("Bookmark name", m.title); if (n) { m.title = n; saveMarks(); renderMarks(); } } },
        { label: "Delete", fn: () => { marks.splice(i, 1); saveMarks(); renderMarks(); updateStar(); } },
      ]);
    };
    b.appendChild(x);
  });
  if (!marks.length) b.innerHTML = '<span class="dim">No bookmarks yet. Click the star in the address bar.</span>';
}
