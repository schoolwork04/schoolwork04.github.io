// Developer tools panel
"use strict";

// ---------------- developer tools ----------------
let devOpen = false, devPanel = "console";
function openDev(p) { devOpen = true; if (p) devPanel = p; $("#dev").hidden = false; renderDev(); }
function toggleDev() { if (devOpen) { devOpen = false; $("#dev").hidden = true; } else openDev(); }

function renderDev() {
  if (!devOpen) return;
  $$("#devbar [data-p]").forEach((b) => b.classList.toggle("on", b.dataset.p === devPanel));
  const t = active, body = $("#devbody");
  if (!t || t.internal || !t.iframe) { body.innerHTML = '<p class="dim">Open a page to inspect it.</p>'; return; }
  if (["direct", "fetch"].includes(t.mode || S.method)) { body.innerHTML = '<p class="dim">This tab is loaded directly in an iframe, so it can\'t be inspected. Switch it back to the proxy.</p>'; return; }

  if (devPanel === "console") {
    let list = $("#clist");
    if (!list) {
      body.innerHTML = '<div id="clist"></div><input id="cin" placeholder="Run JavaScript in the page…" autocomplete="off">';
      $("#cin").onkeydown = (ev) => {
        if (ev.key === "Enter" && ev.target.value) {
          const code = ev.target.value;
          t.logs.push({ l: "input", t: code }); ev.target.value = "";
          send(t, { cmd: "eval", code }); renderDev();
        }
      };
      list = $("#clist");
    }
    list.innerHTML = "";
    t.logs.forEach((l) => {
      const d = document.createElement("div");
      d.className = "log " + l.l;
      d.textContent = (l.l === "input" ? "› " : l.l === "result" ? "← " : "") + l.t;
      list.appendChild(d);
    });
    list.scrollTop = list.scrollHeight;
    return;
  }
  if (devPanel === "elements") {
    body.innerHTML = '<div style="padding:6px 8px"><button class="btn" id="dref">Refresh</button></div><pre></pre>';
    $("#dref").onclick = () => send(t, { cmd: "dom" });
    body.querySelector("pre").textContent = (t.dom || "Loading the page DOM…").replace(/></g, ">\n<");
    if (!t.dom) send(t, { cmd: "dom" });
    return;
  }
  if (devPanel === "sources") {
    body.innerHTML = '<div style="padding:6px 8px"><button class="btn" id="dref">Reload source</button></div><pre></pre>';
    $("#dref").onclick = () => send(t, { cmd: "source" });
    body.querySelector("pre").textContent = t.source || "Loading page source…";
    if (!t.source) send(t, { cmd: "source" });
    return;
  }
  if (devPanel === "network") {
    body.innerHTML = "<table><tr><th>Method</th><th>Status</th><th>Type</th><th>Time</th><th>URL</th></tr>" +
      t.net.map((n) => "<tr><td>" + esc(n.m) + "</td><td>" + (n.s === "BLOCKED" ? '<b style="color:#d93025">BLOCKED</b>' : n.s || "failed") + "</td><td>" + esc(n.ty) + "</td><td>" + n.t + " ms</td><td title=\"" + esc(n.u) + "\">" + esc(n.u) + "</td></tr>").join("") + "</table>" +
      (t.net.length ? "" : '<p class="dim">No fetch / XHR requests yet.</p>');
    return;
  }
  if (devPanel === "application") {
    const s = t.stor;
    if (!s) { body.innerHTML = '<p class="dim">Loading…</p>'; send(t, { cmd: "storage" }); return; }
    const tbl = (title, rows) => '<div class="sh">' + title + " (" + rows.length + ")</div><table>" +
      (rows.map((r) => "<tr><td>" + esc(r[0]) + "</td><td>" + esc(r[1]) + "</td></tr>").join("") || '<tr><td class="dim">empty</td></tr>') + "</table>";
    body.innerHTML = '<div style="padding:6px 8px"><button class="btn" id="dr">Refresh</button> <button class="btn" id="dc" style="background:#d93025">Clear site data</button></div>' +
      tbl("Cookies", s.cookies) + tbl("Local storage", s.ls) + tbl("Session storage", s.ss) + tbl("IndexedDB", s.idb.map((x) => [x, ""]));
    $("#dr").onclick = () => { t.stor = null; renderDev(); };
    $("#dc").onclick = () => { if (confirm("Clear cookies, storage and IndexedDB for this site?")) { send(t, { cmd: "clearsite" }); t.stor = null; } };
  }
}
