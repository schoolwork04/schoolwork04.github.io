// Downloads: progress, saving files and the downloads page
"use strict";

// ---- downloads ----
// Files are fetched through the Worker (raw mode) with progress, then saved from memory.
let DL = jget("wb_dl", []).map((d) => (d.state === "progress" ? Object.assign(d, { state: "failed", err: "Interrupted" }) : d));
const DLRUN = {}; // id -> { ctrl, blob }
const saveDL = () => jset("wb_dl", DL.slice(0, 200));
const fmtSize = (n) => (n >= 1073741824 ? (n / 1073741824).toFixed(1) + " GB" : n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : n >= 1024 ? Math.round(n / 1024) + " KB" : n + " B");
function fileName(u, cd) {
  let n = "";
  const m = cd && /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
  if (m) { try { n = decodeURIComponent(m[1]); } catch { n = m[1]; } }
  if (!n) { try { n = decodeURIComponent(new URL(u).pathname.split("/").filter(Boolean).pop() || ""); } catch {} }
  return (n || "download").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 150);
}
function dlUI() {
  const run = DL.filter((d) => d.state === "progress");
  const b = $("#dlbtn"); if (!b) return;
  b.classList.toggle("busy", run.length > 0);
  const tot = run.reduce((a, d) => a + (d.size || 0), 0), got = run.reduce((a, d) => a + d.got, 0);
  b.querySelector("#dln i") && (b.querySelector("#dln i").style.width = (tot ? Math.min(100, (got / tot) * 100) : 50) + "%");
  if (active && active.internal === "downloads") drawDL();
}
async function startDownload(url, name, existing) {
  url = String(url || "");
  if (!/^https?:\/\//i.test(url)) return;
  const d = existing || { id: Date.now() + "-" + Math.random().toString(36).slice(2, 6), url, name: name || fileName(url), size: 0, got: 0, t: Date.now() };
  Object.assign(d, { state: "progress", got: 0, err: "", t: Date.now() });
  if (!existing) DL.unshift(d);
  const ctrl = new AbortController();
  DLRUN[d.id] = { ctrl, blob: null };
  saveDL(); dlUI(); toast("Downloading " + d.name);
  try {
    const r = await fetch(baseQ() + encodeURIComponent(url) + "&raw=1", { signal: ctrl.signal });
    if (!r.ok) throw new Error("Server returned " + r.status);
    d.size = +r.headers.get("Content-Length") || 0;
    if (!name && !existing) d.name = fileName(url, r.headers.get("Content-Disposition"));
    d.type = (r.headers.get("Content-Type") || "").split(";")[0];
    const parts = [], rd = r.body.getReader();
    let last = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      parts.push(value); d.got += value.length;
      if (Date.now() - last > 150) { last = Date.now(); dlUI(); }
    }
    const blob = new Blob(parts, { type: d.type || "application/octet-stream" });
    DLRUN[d.id].blob = blob; d.size = d.got; d.state = "done";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = d.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast("Downloaded " + d.name);
  } catch (e) {
    d.state = ctrl.signal.aborted ? "cancelled" : "failed";
    d.err = ctrl.signal.aborted ? "" : String(e.message || e);
  }
  saveDL(); dlUI();
}
function drawDL() {
  const l = $("#dll"); if (!l) return;
  const q = ($("#dq") && $("#dq").value.toLowerCase()) || "";
  const items = DL.filter((d) => !q || d.name.toLowerCase().includes(q) || d.url.toLowerCase().includes(q));
  l.innerHTML = items.length ? "" : "<p>No downloads.</p>";
  items.forEach((d) => {
    const r = document.createElement("div"); r.className = "dlrow";
    const run = DLRUN[d.id], ext = (d.name.split(".").pop() || "").toLowerCase();
    const icon = /^(png|jpe?g|gif|webp|svg|bmp|ico)$/.test(ext) ? "\u{1F5BC}" : /^(mp4|mkv|webm|mov|avi)$/.test(ext) ? "\u{1F39E}" : /^(mp3|wav|ogg|flac|m4a)$/.test(ext) ? "\u{1F3B5}" : /^(zip|rar|7z|tar|gz)$/.test(ext) ? "\u{1F5DC}" : /^(pdf|docx?|txt|xlsx?|pptx?)$/.test(ext) ? "\u{1F4C4}" : "\u{1F4E6}";
    const status = d.state === "progress" ? fmtSize(d.got) + (d.size ? " of " + fmtSize(d.size) : "") + "\u2026"
      : d.state === "done" ? fmtSize(d.size) + " \u2022 " + new Date(d.t).toLocaleString()
      : d.state === "cancelled" ? "Cancelled" : "Failed" + (d.err ? " \u2014 " + d.err : "");
    r.innerHTML = '<div class="ic"></div><div class="nm"><b></b><small class="u"></small><small class="s"></small></div><div class="acts"></div>';
    r.querySelector(".ic").textContent = icon;
    r.querySelector("b").textContent = d.name;
    r.querySelector(".u").textContent = d.url;
    const st = r.querySelector(".s"); st.textContent = status; if (d.state === "failed") st.classList.add("bad");
    if (d.state === "progress") { const b = document.createElement("div"); b.className = "bar"; b.innerHTML = "<i></i>"; b.firstChild.style.width = (d.size ? (d.got / d.size) * 100 : 40) + "%"; r.querySelector(".nm").appendChild(b); }
    const a = r.querySelector(".acts");
    const btn = (t, fn) => { const b = document.createElement("button"); b.className = "btn"; b.textContent = t; b.onclick = fn; a.appendChild(b); };
    if (d.state === "progress") btn("Cancel", () => run && run.ctrl.abort());
    else {
      if (d.state === "done" && run && run.blob) btn("Open", () => window.open(URL.createObjectURL(run.blob), "_blank"));
      if (d.state === "done" && run && run.blob) btn("Save again", () => { const x = document.createElement("a"); x.href = URL.createObjectURL(run.blob); x.download = d.name; document.body.appendChild(x); x.click(); x.remove(); });
      if (d.state !== "done" || !(run && run.blob)) btn("Retry", () => startDownload(d.url, d.name, d));
      btn("Remove", () => { DL = DL.filter((x) => x !== d); delete DLRUN[d.id]; saveDL(); dlUI(); drawDL(); });
    }
    l.appendChild(r);
  });
}
function renderDownloads(p) {
  p.innerHTML = '<div class="sbar"><b>Downloads</b><input id="dq" placeholder="Search downloads" autocomplete="off"><button class="btn" id="dclear">Clear all</button></div><div class="sw"><main style="padding-top:16px"><div class="card" id="dll"></div></main></div>';
  $("#dq").oninput = drawDL;
  $("#dclear").onclick = () => { if (confirm("Remove all downloads from the list? Saved files are not deleted.")) { DL.filter((d) => d.state === "progress").forEach((d) => DLRUN[d.id] && DLRUN[d.id].ctrl.abort()); DL = []; saveDL(); dlUI(); drawDL(); } };
  drawDL();
}
