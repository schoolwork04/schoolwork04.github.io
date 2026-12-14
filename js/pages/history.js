// History page
"use strict";

function renderHistory(p, t) {
  p.innerHTML = '<div class="sbar"><b>History</b><input id="hq" placeholder="Search history" autocomplete="off"><button class="btn" id="hclear">Clear all</button></div><div class="sw"><main style="padding-top:16px"><div class="card" id="hl"></div></main></div>';
  const draw = () => {
    const q = $("#hq").value.toLowerCase(), l = $("#hl");
    l.innerHTML = "";
    const items = hist.filter((h) => !q || h.url.toLowerCase().includes(q) || (h.title || "").toLowerCase().includes(q)).slice(0, 300);
    if (!items.length) l.innerHTML = "<p>No history.</p>";
    items.forEach((h) => {
      const r = document.createElement("div");
      r.className = "row"; r.style.cursor = "pointer";
      const left = document.createElement("span");
      left.style.cssText = "display:flex;gap:10px;align-items:center;min-width:0;overflow:hidden";
      const tx = document.createElement("span");
      tx.style.cssText = "min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
      tx.textContent = h.title || hostOf(h.url);
      const sm = document.createElement("small");
      sm.textContent = h.url;
      tx.appendChild(sm);
      left.append(iconEl(h.url), tx);
      const tm = document.createElement("small");
      tm.style.whiteSpace = "nowrap"; tm.textContent = new Date(h.t).toLocaleString();
      r.append(left, tm);
      r.onclick = () => go(t, h.url);
      l.appendChild(r);
    });
  };
  $("#hq").oninput = draw;
  $("#hclear").onclick = () => { if (confirm("Clear all browsing history?")) { hist = []; saveHist(); draw(); } };
  draw();
}
