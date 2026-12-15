// Extensions: the webbrowser://extensions page (all extensions) and webbrowser://extensions/<id> (details and permissions)
"use strict";

function renderExtensions(p, t) {
  const id = t && t.iarg;
  if (id) { EXTREADY.then(() => { const x = EXT.find((y) => y.id.toLowerCase() === id.toLowerCase()); if (x) xDetails(p, t, x); else { t.iarg = ""; renderExtensions(p, t); } }); return; }
  p.innerHTML = '<div class="sbar"><b>Extensions</b><input id="xq" placeholder="Search extensions" autocomplete="off"></div><div class="sw"><main style="padding-top:16px;max-width:none">' +
    '<div class="card"><div class="row"><span>Add an extension<small>Paste an extension ID or a Chrome Web Store / Microsoft Edge Add-ons link, or load a .crx / .zip file</small></span></div>' +
    '<div class="row" style="gap:8px"><select id="xs"><option value="chrome">Chrome Web Store</option><option value="edge">Microsoft Edge Add-ons</option></select><input class="tx" id="xi" placeholder="Extension ID or store link" autocomplete="off"><button class="btn" id="xa">Add</button><button class="btn" id="xf">Load file…</button><input type="file" id="xfi" accept=".crx,.zip" hidden></div>' +
    '<p id="xmsg"></p></div>' +
    '<div class="xhead"><h2 style="margin:0">All extensions</h2><label class="xtog">Pin new extensions to the toolbar <input type="checkbox" id="xpn"></label></div>' +
    '<div class="xgrid" id="xl"></div>' +
    '<p class="xnote">Extensions run their page scripts and styles inside the pages you open here. Background pages, popups and browser-level features (tabs, requests, bookmarks) are not supported, so extensions that depend on them will do nothing.</p></main></div>';
  const msg = (m, bad) => { const e = $("#xmsg"); if (e) { e.textContent = m; e.style.color = bad ? "#d93025" : ""; } };
  const add = async (fn) => { try { msg("Installing…"); await EXTREADY; const r = await fn(); msg("Added " + r.name); drawPins(); drawX(); } catch (e) { msg(String(e.message || e), true); } };
  $("#xa").onclick = () => {
    const v = $("#xi").value.trim(), eid = (v.match(/[a-p]{32}/g) || []).pop();
    if (!eid) return msg("Couldn't find an extension ID in that", true);
    add(() => addFromStore(eid, /microsoftedge/i.test(v) ? "edge" : $("#xs").value));
  };
  $("#xf").onclick = () => $("#xfi").click();
  $("#xfi").onchange = (e) => { const f = e.target.files[0]; if (f) add(async () => installExt(await f.arrayBuffer(), null)); };
  $("#xpn").checked = S.pinnew !== false;
  $("#xpn").onchange = (e) => { S.pinnew = e.target.checked; save(); };
  $("#xq").oninput = () => drawX();
  function drawX() {
    const l = $("#xl"); if (!l) return;
    const q = ($("#xq").value || "").toLowerCase();
    const list = EXT.filter((x) => !q || (x.name + " " + x.desc).toLowerCase().includes(q));
    l.innerHTML = list.length ? "" : "<p>No extensions" + (q ? " match that search" : " installed") + ".</p>";
    list.forEach((x) => {
      const c = document.createElement("div"); c.className = "xcard";
      c.innerHTML = '<div class="xtop"><div class="xic"></div><div class="xtx"><b></b><small></small></div></div><div class="xbot"><button class="btn xd">Details</button><button class="btn xr2">Remove</button><label class="xsw"><input type="checkbox"><i></i></label></div>';
      c.querySelector(".xic").appendChild(xIcon(x, 36));
      c.querySelector("b").textContent = x.name;
      c.querySelector("small").textContent = x.desc || "";
      const cb = c.querySelector("input"); cb.checked = x.enabled;
      cb.onchange = () => { x.enabled = cb.checked; saveExt(x); drawPins(); toast("Reload open pages to apply"); };
      c.querySelector(".xd").onclick = () => go(t, "webbrowser://extensions/" + x.id);
      c.querySelector(".xr2").onclick = () => { if (confirm("Remove " + x.name + "?")) { removeExt(x); drawX(); } };
      l.appendChild(c);
    });
  }
  EXTREADY.then(drawX);
}

function xDetails(p, t, x) {
  const src = x.store === "chrome" ? "Chrome Web Store" : x.store === "edge" ? "Microsoft Edge Add-ons" : "A file you loaded";
  const perms = xPermList(x), mode = x.access || "auto";
  p.innerHTML = '<div class="sbar"><a class="xback" id="xb" href="#">← Extensions</a></div><div class="sw"><main style="padding-top:16px;max-width:760px">' +
    '<div class="card xdet"><div class="xtop"><div class="xic" id="xic"></div><div class="xtx"><b id="xnm"></b><small id="xds"></small></div><label class="xsw"><input type="checkbox" id="xon"><i></i></label></div></div>' +
    '<h2>Toolbar</h2><div class="card"><div class="row"><span>Pin to toolbar<small>Show the icon next to the address bar</small></span><input type="checkbox" id="xpin"></div></div>' +
    '<h2>Site access</h2><div class="card"><div class="row"><span>Allow this extension to read and change your data on sites<small>Applies to sites the extension asks for</small></span>' +
    '<select id="xmode"><option value="click">When you click the extension</option><option value="sites">On specific sites</option><option value="auto">On all sites</option></select></div>' +
    '<div class="row" id="xsr" style="display:block"><span>Allowed sites<small>One site per line, for example example.com</small></span><textarea id="xsites" rows="4" class="tx" style="width:100%;margin-top:8px;box-sizing:border-box"></textarea></div></div>' +
    '<h2>Permissions</h2><div class="card" id="xperm"></div>' +
    '<h2>Details</h2><div class="card" id="xinfo"></div>' +
    '<div style="margin-top:20px"><button class="btn" id="xrm">Remove extension</button></div></main></div>';
  $("#xb").onclick = (e) => { e.preventDefault(); go(t, "webbrowser://extensions"); };
  $("#xic").appendChild(xIcon(x, 48));
  $("#xnm").textContent = x.name + (x.version ? "  v" + x.version : "");
  $("#xds").textContent = x.desc || "";
  $("#xon").checked = x.enabled;
  $("#xon").onchange = (e) => { x.enabled = e.target.checked; saveExt(x); drawPins(); toast("Reload open pages to apply"); };
  $("#xpin").checked = !!x.pinned;
  $("#xpin").onchange = (e) => { x.pinned = e.target.checked; saveExt(x); drawPins(); };
  $("#xmode").value = mode;
  const showSites = () => { $("#xsr").style.display = $("#xmode").value === "sites" ? "block" : "none"; };
  showSites();
  $("#xsites").value = (x.sites || []).join("\n");
  $("#xmode").onchange = () => { x.access = $("#xmode").value; saveExt(x); showSites(); };
  $("#xsites").onchange = () => {
    x.sites = $("#xsites").value.split(/\s+/).map((s) => s.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "")).filter(Boolean);
    saveExt(x);
  };
  const pm = $("#xperm");
  pm.innerHTML = perms.length ? "" : '<div class="row"><span>This extension needs no special permissions.</span></div>';
  perms.forEach((q) => {
    const r = document.createElement("div"); r.className = "row";
    r.innerHTML = "<span></span>";
    r.firstChild.textContent = q.t;
    if (!q.ok) { const s = document.createElement("small"); s.textContent = "Not supported in this browser, so it has no effect"; r.firstChild.appendChild(s); }
    pm.appendChild(r);
  });
  const info = [["ID", x.id], ["Source", src], ["Manifest version", x.mv || "?"], ["Pages it can change", x.cs.length ? x.cs.length + " rule" + (x.cs.length > 1 ? "s" : "") : "None"]];
  if (x.bg) info.push(["Background / popup", "Not supported here"]);
  const inf = $("#xinfo");
  info.forEach(([k, v]) => { const r = document.createElement("div"); r.className = "row"; r.innerHTML = "<span><small></small></span><span></span>"; r.firstChild.firstChild.textContent = k; r.lastChild.textContent = v; r.lastChild.style.cssText = "word-break:break-all;text-align:right"; inf.appendChild(r); });
  $("#xrm").onclick = () => { if (confirm("Remove " + x.name + "?")) { removeExt(x); go(t, "webbrowser://extensions"); } };
}
