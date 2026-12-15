// Extensions: storage (IndexedDB), reading .crx/.zip packages and installing
"use strict";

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
  const strs = (m.permissions || []).filter((p) => typeof p === "string");
  const rec = {
    id: (source && source.id) || ("local-" + String(m.name || "ext").replace(/\W+/g, "").slice(0, 20) + "-" + Date.now().toString(36)).toLowerCase(),
    name: tr(m.name) || "Extension", version: m.version || "", desc: tr(m.description), enabled: true, store: (source && source.store) || "file",
    cs, msgs, mv: m.manifest_version, bg: !!(m.background || m.action || m.browser_action || m.page_action), popup: !!((m.action || m.browser_action || m.page_action || {}).default_popup),
    perms: strs.filter((p) => !/:\/\/|^<all_urls>$/.test(p)),
    hosts: [...strs.filter((p) => /:\/\/|^<all_urls>$/.test(p)), ...(m.host_permissions || [])],
    pinned: S.pinnew !== false, access: "auto", sites: [],
  };
  const ic = m.icons || (m.action || m.browser_action || {}).default_icon;
  const ip = typeof ic === "string" ? ic : ic && (ic["48"] || ic["32"] || ic["64"] || ic["128"] || ic["16"] || Object.values(ic)[0]);
  if (ip) {
    try {
      const bytes = await z.read(String(ip).replace(/^\//, ""));
      if (bytes && bytes.length < 150000) rec.icon = "data:" + (/\.svg$/i.test(ip) ? "image/svg+xml" : /\.jpe?g$/i.test(ip) ? "image/jpeg" : "image/png") + ";base64," + b64(bytes);
    } catch {}
  }
  const i = EXT.findIndex((x) => x.id === rec.id);
  if (i >= 0) { const o = EXT[i]; Object.assign(rec, { enabled: o.enabled, pinned: o.pinned, access: o.access, sites: o.sites }); EXT[i] = rec; } else EXT.push(rec);
  await xput(rec);
  return rec;
}
function b64(bytes) { let s = ""; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return btoa(s); }
const saveExt = (x) => xput(x);
function removeExt(x) { EXT = EXT.filter((y) => y !== x); xdel(x.id); drawPins(); }
async function addFromStore(id, st) {
  const r = await fetch(new URL(baseQ()).origin + "/__px/crx?s=" + st + "&id=" + id);
  if (!r.ok) throw new Error("The store returned " + r.status);
  return installExt(await r.arrayBuffer(), { id, store: st });
}
