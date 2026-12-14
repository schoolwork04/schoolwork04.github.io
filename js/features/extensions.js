// Chrome / Edge extensions: install, match pages, extensions page
"use strict";

// ---- extensions: content scripts and styles from Chrome / Edge extensions ----
const xdb = () => new Promise((res, rej) => { const r = indexedDB.open("wb_ext", 1); r.onupgradeneeded = () => r.result.createObjectStore("ext", { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const xall = () => xdb().then((db) => new Promise((res) => { const q = db.transaction("ext").objectStore("ext").getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); })).catch(() => []);
const xput = (v) => xdb().then((db) => new Promise((res) => { const q = db.transaction("ext", "readwrite").objectStore("ext").put(v); q.onsuccess = q.onerror = () => res(); })).catch(() => {});
const xdel = (id) => xdb().then((db) => new Promise((res) => { const q = db.transaction("ext", "readwrite").objectStore("ext").delete(id); q.onsuccess = q.onerror = () => res(); })).catch(() => {});
let EXT = [];
const EXTREADY = xall().then((l) => { EXT = l; });
const u16 = (b, o) => b[o] | (b[o + 1] << 8), u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
function openZip(buf) {
  let b = new Uint8Array(buf);
  if (b[0] === 0x43 && b[1] === 0x72 && b[2] === 0x32 && b[3] === 0x34) { // CRX: skip its header
    b = b.subarray(u32(b, 4) === 3 ? 12 + u32(b, 8) : 16 + u32(b, 8) + u32(b, 12));
  }
  let e = b.length - 22;
  while (e >= 0 && u32(b, e) !== 0x06054b50) e--;
  if (e < 0) throw new Error("Not a valid extension package");
  const n = u16(b, e + 10), files = {};
  let p = u32(b, e + 16);
  for (let i = 0; i < n && u32(b, p) === 0x02014b50; i++) {
    const nl = u16(b, p + 28), el = u16(b, p + 30), cl = u16(b, p + 32);
    files[new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl))] = { m: u16(b, p + 10), cs: u32(b, p + 20), off: u32(b, p + 42) };
    p += 46 + nl + el + cl;
  }
  return {
    async read(name) {
      const f = files[name]; if (!f) return null;
      const d0 = f.off + 30 + u16(b, f.off + 26) + u16(b, f.off + 28), raw = b.subarray(d0, d0 + f.cs);
      if (f.m === 0) return raw;
      if (f.m !== 8) throw new Error("Unsupported compression in package");
      return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    },
  };
}
async function installExt(buf, source) {
  const z = openZip(buf), txt = async (n) => { const r = await z.read(n); return r ? new TextDecoder().decode(r).replace(/^﻿/, "") : null; };
  const mt = await txt("manifest.json");
  if (!mt) throw new Error("manifest.json not found in the package");
  const m = JSON.parse(mt);
  let msgs = {};
  for (const l of [m.default_locale || "en", "en", "en_US"]) { const t = await txt("_locales/" + l + "/messages.json"); if (t) { try { msgs = JSON.parse(t); } catch {} break; } }
  const tr = (x) => String(x || "").replace(/__MSG_(\w+)__/g, (all, k) => { const v = msgs[k] || msgs[k.toLowerCase()]; return v ? v.message : all; });
  const cs = [];
  for (const c of m.content_scripts || []) {
    const js = [], css = [];
    for (const f of c.js || []) { const t = await txt(f.replace(/^\//, "")); if (t != null) js.push(t); }
    for (const f of c.css || []) { const t = await txt(f.replace(/^\//, "")); if (t != null) css.push(t); }
    cs.push({ matches: c.matches || [], exclude: c.exclude_matches || [], js, css });
  }
  const rec = {
    id: (source && source.id) || "local-" + String(m.name || "ext").replace(/\W+/g, "").slice(0, 20) + "-" + Date.now().toString(36),
    name: tr(m.name) || "Extension", version: m.version || "", desc: tr(m.description), enabled: true, store: (source && source.store) || "file",
    cs, msgs, mv: m.manifest_version, bg: !!(m.background || m.action || m.browser_action || m.page_action),
  };
  const i = EXT.findIndex((x) => x.id === rec.id);
  if (i >= 0) { rec.enabled = EXT[i].enabled; EXT[i] = rec; } else EXT.push(rec);
  await xput(rec);
  return rec;
}
function matchRe(p) {
  if (p === "<all_urls>") return /^(https?|file|ftp):\/\//;
  const m = /^(\*|https?|file|ftp):\/\/([^/]*)(\/.*)$/.exec(p); if (!m) return null;
  const e = (x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  const h = m[2] === "*" ? "[^/]*" : m[2].startsWith("*.") ? "(?:[^/]*\\.)?" + e(m[2].slice(2)) : e(m[2]);
  try { return new RegExp("^" + (m[1] === "*" ? "https?" : m[1]) + ":\\/\\/" + h + "(?::\\d+)?" + m[3].split("*").map(e).join(".*") + "$"); } catch { return null; }
}
const hits = (list, url) => list.some((p) => { const r = matchRe(p); return r && r.test(url); });
function extFor(url) {
  const out = [];
  EXT.forEach((x) => {
    if (!x.enabled) return;
    const js = [], css = [];
    x.cs.forEach((c) => { if (hits(c.matches, url) && !hits(c.exclude, url)) { js.push(...c.js); css.push(...c.css); } });
    if (js.length || css.length) out.push({ id: x.id, name: x.name, js, css, msgs: x.msgs, manifest: { name: x.name, version: x.version, manifest_version: x.mv } });
  });
  return out;
}
function renderExtensions(p) {
  p.innerHTML = '<div class="sbar"><b>Extensions</b></div><div class="sw"><main style="padding-top:16px"><div class="card">' +
    '<div class="row"><span>Add an extension<small>Paste an extension ID or a Chrome Web Store / Microsoft Edge Add-ons link</small></span></div>' +
    '<div class="row" style="gap:8px"><select id="xs"><option value="chrome">Chrome Web Store</option><option value="edge">Microsoft Edge Add-ons</option></select><input class="tx" id="xi" placeholder="Extension ID or store link" autocomplete="off"><button class="btn" id="xa">Add</button></div>' +
    '<div class="row"><span>Load from a file<small>A .crx or .zip extension package</small></span><button class="btn" id="xf">Choose file</button><input type="file" id="xfi" accept=".crx,.zip" hidden></div>' +
    '<p id="xmsg"></p><p>Scripts and styles that extensions add to web pages run inside pages you open here. Background pages, popups, toolbar buttons and browser-level features (tabs, requests, bookmarks) are not supported, so extensions that depend on them will do nothing.</p></div>' +
    '<div class="card" id="xl"></div></main></div>';
  const msg = (t, bad) => { const m = $("#xmsg"); if (m) { m.textContent = t; m.style.color = bad ? "#d93025" : ""; } };
  const add = async (fn) => { try { msg("Installing…"); await EXTREADY; const r = await fn(); msg("Added " + r.name); drawX(); } catch (e) { msg(String(e.message || e), true); } };
  $("#xa").onclick = () => {
    const v = $("#xi").value.trim(), id = (v.match(/[a-p]{32}/g) || []).pop();
    if (!id) return msg("Couldn't find an extension ID in that", true);
    const st = /microsoftedge/i.test(v) ? "edge" : $("#xs").value;
    add(async () => {
      const r = await fetch(new URL(baseQ()).origin + "/__px/crx?s=" + st + "&id=" + id);
      if (!r.ok) throw new Error("The store returned " + r.status);
      return installExt(await r.arrayBuffer(), { id, store: st });
    });
  };
  $("#xf").onclick = () => $("#xfi").click();
  $("#xfi").onchange = (e) => { const f = e.target.files[0]; if (f) add(async () => installExt(await f.arrayBuffer(), null)); };
  function drawX() {
    const l = $("#xl"); if (!l) return;
    l.innerHTML = EXT.length ? "" : "<p>No extensions installed.</p>";
    EXT.forEach((x) => {
      const r = document.createElement("div"); r.className = "xr";
      const sites = [...new Set(x.cs.flatMap((c) => c.matches))];
      r.innerHTML = '<div class="nm"><b></b><small class="d"></small><small class="s"></small></div><label class="sw2"><input type="checkbox"> On</label><button class="btn">Remove</button>';
      r.querySelector("b").textContent = x.name + (x.version ? "  v" + x.version : "");
      r.querySelector(".d").textContent = x.desc || "";
      r.querySelector(".s").textContent = sites.length ? "Runs on: " + sites.slice(0, 3).join(", ") + (sites.length > 3 ? " +" + (sites.length - 3) + " more" : "") : "No page scripts" + (x.bg ? " (background or popup only, not supported)" : "");
      const cb = r.querySelector("input"); cb.checked = x.enabled;
      cb.onchange = () => { x.enabled = cb.checked; xput(x); toast("Reload tabs to apply"); };
      r.querySelector(".btn").onclick = () => { if (confirm("Remove " + x.name + "?")) { EXT = EXT.filter((y) => y !== x); xdel(x.id); drawX(); } };
      l.appendChild(r);
    });
  }
  EXTREADY.then(drawX);
}
