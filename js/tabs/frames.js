// Page frames: proxy, direct and fetch-and-display modes
"use strict";

function load(t, u) {
  const mode = t.mode || S.method;
  if (mode === "window") {
    window.open(proxied(u), "_blank");
    return;
  }
  if (mode === "fetch") { loadFetch(t, u); return; }
  t.internal = null; t.url = u; t.title = mode === "direct" ? hostOf(u) : ""; t.loading = true;
  t.logs = []; t.net = []; t.dom = ""; t.source = ""; t.stor = null; t.lazy = false; t.abn = 0;
  addHist(u, "");
  mkFrame(t, "proxy");
  t.iframe.removeAttribute("srcdoc");
  t.iframe.src = mode === "direct" ? u : proxied(u, t);
  clearTimeout(t.to);
  t.to = setTimeout(() => { t.loading = false; renderTabs(); }, 20000);
  refresh();
}

const baseQ = () => (S.proxy ? withHttps(S.proxy).replace(/\/+$/, "") + "/?url=" : withHttps(PQ));
const FETCH_NAV = 'document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a||e.defaultPrevented||e.button!==0)return;var h=a.href;if(/^https?:/i.test(h)){e.preventDefault();parent.postMessage({type:"px-fetch-nav",url:h},"*")}},true);document.addEventListener("submit",function(e){var f=e.target;if((f.method||"get").toLowerCase()!=="get")return;e.preventDefault();var u=new URL(f.action||document.baseURI);new FormData(f).forEach(function(v,k){if(typeof v==="string")u.searchParams.set(k,v)});parent.postMessage({type:"px-fetch-nav",url:u.href},"*")},true);';

function mkFrame(t, kind) {
  if (t.iframe && t.iframe.dataset.kind !== kind) { t.iframe.remove(); t.iframe = null; }
  if (t.iframe) return;
  const f = document.createElement("iframe");
  f.dataset.kind = kind;
  if (kind === "fetch") f.setAttribute("sandbox", "allow-scripts allow-forms allow-popups allow-modals allow-downloads");
  else f.setAttribute("allow", allowAttr());
  f.addEventListener("load", () => { t.loading = false; renderTabs(); });
  content.appendChild(f);
  t.iframe = f;
}

// Fetch and display: the Worker downloads the page untouched and it is shown in a sandboxed frame
async function loadFetch(t, u, fromHistory) {
  t.internal = null; t.url = u; t.title = hostOf(u); t.loading = true; t.lazy = false; addHist(u, "");
  if (!fromHistory) { t.fh = (t.fh || []).slice(0, (t.fi === undefined ? -1 : t.fi) + 1); t.fh.push(u); t.fi = t.fh.length - 1; }
  mkFrame(t, "fetch");
  refresh();
  const token = (t.ft = (t.ft || 0) + 1);
  try {
    const r = await fetch(baseQ() + encodeURIComponent(u) + "&raw=1");
    let final = u;
    try { final = new URL(r.url).searchParams.get("url") || u; } catch {}
    const type = (r.headers.get("content-type") || "").toLowerCase();
    if (type.includes("html")) {
      let html = await r.text();
      if (token !== t.ft) return;
      const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (m) t.title = m[1].replace(/\s+/g, " ").trim().slice(0, 120);
      html = html.replace(/<meta[^>]+http-equiv\s*=\s*["']?content-security-policy[^>]*>/gi, "");
      const inject = '<base href="' + esc(final) + '"><script>' + FETCH_NAV + "<\/script>";
      html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (x) => x + inject) : inject + html;
      t.url = final;
      t.iframe.srcdoc = html;
    } else {
      const b = await r.blob();
      if (token !== t.ft) return;
      t.url = final;
      t.iframe.removeAttribute("srcdoc");
      t.iframe.src = URL.createObjectURL(b);
    }
  } catch (err) {
    if (token === t.ft) t.iframe.srcdoc = '<body style="font:15px system-ui;padding:30px">Could not fetch this page.<br><small>' + esc(err.message) + "</small></body>";
  }
  t.loading = false;
  refresh();
}
function toggleFetch(t) {
  t.mode = (t.mode || S.method) === "fetch" ? "proxy" : "fetch";
  if (t.url) load(t, t.url); else refresh();
}

function toggleDirect(t) {
  const eff = t.mode || S.method;
  t.mode = eff === "direct" ? "proxy" : "direct";
  if (t.url) load(t, t.url); else refresh();
}
