// Settings page
"use strict";

function permHTML() {
  return '<section id="s-perm"><h2>Site permissions</h2><div class="card">' +
    PERMS.map((p) => '<label class="row"><span>' + p[1] + '</span><input type="checkbox" data-perm="' + p[0] + '"' + (!S.perms || S.perms[p[0]] !== false ? " checked" : "") + "></label>").join("") +
    '<div class="row"><span>Apply now<small>Reloads every open tab with the new permissions</small></span><button class="btn" data-act="reloadall">Reload tabs</button></div>' +
    "<p>These choose what sites in a tab are allowed to ask for. Your browser still asks before a site uses the camera, microphone or location, and that prompt shows the proxy's address, so your answer applies to all proxied sites. A red dot on a tab means it is using the microphone, camera or screen.</p></div></section>";
}

function kbHTML() {
  return '<section id="s-keys"><h2>Keyboard shortcuts</h2><div class="card">' +
    Object.keys(ACTIONS).map((id) => '<div class="row"><span>' + ACTIONS[id][0] + '</span><button class="kbtn" data-key="' + id + '">' + (capturing === id ? "Press keys\u2026" : esc(keyOf(id) || "Not set")) + "</button></div>").join("") +
    '<div class="row"><span>Reset shortcuts<small>Click a shortcut, then press the new keys. Backspace clears it, Esc cancels.</small></span><button class="btn" data-act="resetkeys">Reset</button></div>' +
    "<p>Browsers may keep Ctrl+T, Ctrl+W and Ctrl+Shift+T for themselves. In fullscreen (F11) they can work; otherwise pick Alt shortcuts.</p></div></section>";
}

function settingsHTML() {
  const cb = (k, l, d) => '<label class="row"><span>' + l + (d ? "<small>" + d + "</small>" : "") + '</span><input type="checkbox" data-k="' + k + '"' + (S[k] ? " checked" : "") + "></label>";
  const sel = (k, l, o) => '<label class="row"><span>' + l + '</span><select data-k="' + k + '">' + o.map((x) => '<option value="' + x[0] + '"' + (S[k] === x[0] ? " selected" : "") + ">" + x[1] + "</option>").join("") + "</select></label>";
  const txt = (k, l, ph, d) => '<label class="row"><span>' + l + (d ? "<small>" + d + "</small>" : "") + '</span><input class="tx" data-k="' + k + '" value="' + esc(S[k]) + '" placeholder="' + esc(ph || "") + '"></label>';
  const radio = (v, l, d) => '<label class="row"><span>' + l + "<small>" + d + '</small></span><input type="radio" name="method" data-k="method" value="' + v + '"' + (S.method === v ? " checked" : "") + "></label>";
  return '<div class="sbar"><b>Settings</b><input id="sq" placeholder="Search settings" autocomplete="off"></div><div class="sw"><nav>' +
    '<a data-go="s-app">Appearance</a><a data-go="s-search">Search engine</a><a data-go="s-access">Site access</a><a data-go="s-priv">Privacy and security</a><a data-go="s-perm">Site permissions</a><a data-go="s-keys">Keyboard shortcuts</a><a data-go="s-start">On startup</a><a data-go="s-about">About</a></nav><main>' +
    '<section id="s-app"><h2>Appearance</h2><div class="card">' +
      sel("theme", "Theme", [["light", "Light"], ["dark", "Dark"], ["system", "Same as device"]]) +
      cb("bar", "Show bookmarks bar") + cb("vertical", "Use vertical tabs", "Show tabs in a sidebar on the left") +
      sel("devdock", "Developer tools position", [["right", "Right side"], ["bottom", "Bottom"]]) +
      sel("ua", "Default site version", [["d", "Desktop site"], ["m", "Mobile site"]]) + "</div></section>" +
    '<section id="s-search"><h2>Search engine</h2><div class="card">' +
      sel("engine", "Search engine used in the address bar", [["ddg", "DuckDuckGo"], ["bing", "Bing"], ["brave", "Brave Search"], ["custom", "Custom"]]) +
      txt("custom", "Custom search URL", "https://example.com/?q=%s", "Use %s where the search terms go") + "</div></section>" +
    '<section id="s-access"><h2>Site access</h2><div class="card">' +
      txt("proxy", "Proxy Worker address", "Built-in address", "Leave empty to use the address built into this page") +
      sel("fmt", "Address format", [["query", "/?url=  (encoded)"], ["path", "/https://site  (path)"]]) +
      radio("proxy", "Proxy iframe (recommended)", "The page loads in a frame from your Worker, which rewrites links, scripts and requests") +
      radio("direct", "Direct iframe", "Loads the site straight in a frame, no proxy. Many sites refuse to be framed") +
      radio("window", "New window", "Opens the proxied page in a separate browser window") +
      radio("fetch", "Fetch and display (sandboxed)", "Downloads the page through the Worker and shows it in an isolated frame. Scripts run without cookies or storage, so logins won't work") +
      cb("fetch", "Rewrite fetch / XHR / beacons", "Sends the page's own network requests through the Worker") +
      cb("ws", "Tunnel WebSockets", "Live connections go through the Worker") +
      cb("workers", "Rewrite Web Workers", "Worker and SharedWorker scripts load through the Worker") +
      cb("spoof", "Spoof site location", "Pages see their real address (like youtube.com) instead of the proxy address") +
      cb("offline", "Save pages for offline use", "Keeps copies of pages and files you visit so they can open without a connection") +
      '<p><b>How it works:</b> the Worker fetches each page, rewrites its links, styles and scripts, and keeps cookies and storage separate per site. Service workers are turned off inside proxied pages. Sites that check for bots or block data-center addresses (Google search, some video sites) can still refuse to load.</p>' +
    "</div></section>" +
    '<section id="s-priv"><h2>Privacy and security</h2><div class="card">' +
    '<div class="row"><span>Proxy visit log<small>The proxy owner may keep a log of the sites (hostnames only) loaded through it. Full addresses, cookies and form data are not logged.</small></span></div>' +
      cb("adblock", "Block ads and trackers", "Stops known ad and tracking hosts and hides ad boxes in proxied pages") +
      '<div class="row"><span>Blocked so far<small>' + ABS.blockedRequests + " requests, " + ABS.blockedScripts + " scripts, " + ABS.blockedImages + " images, " + ABS.blockedFrames + " frames, " + ABS.blockedTrackers + ' trackers</small></span><button class="btn" data-act="abreset">Reset</button></div>' +
      '<div class="row"><span>Clear site data<small>Cookies, local storage and IndexedDB for every open site</small></span><button class="btn" data-act="clear">Clear</button></div>' +
      '<div class="row"><span>Clear saved pages<small>Removes offline copies of pages and files</small></span><button class="btn" data-act="clearcache">Clear</button></div>' +
      '<div class="row"><span>Clear browsing history<small>Empties the History page</small></span><button class="btn" data-act="clearhist">Clear</button></div>' +
      '<div class="row"><span>Reset all settings<small>Bookmarks are kept</small></span><button class="btn" data-act="reset">Reset</button></div>' +
      "<p>Cookies and site data for each website are kept in this browser, separately per site. Sites you open through the proxy share one address, so only browse sites you trust while signed in.</p></div></section>" +
    permHTML() +
    kbHTML() +
    '<section id="s-start"><h2>On startup</h2><div class="card">' + cb("restore", "Continue where you left off", "Reopen your tabs from last time") + txt("home", "Home page", "Leave empty for the New Tab page") + "</div></section>" +
    '<section id="s-about"><h2>About</h2><div class="card"><div class="row"><span>Web Browser<small>Test the connection to your proxy Worker</small></span><button class="btn" data-act="test">Test proxy</button></div><p id="tres"></p><p id="tfp"></p></div></section>' +
    "</main></div>";
}

function applySettings() {
  const dark = S.theme === "dark" || (S.theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

$("#page").addEventListener("change", (e) => {
  const pk = e.target.dataset && e.target.dataset.perm;
  if (pk) { S.perms = Object.assign({}, S.perms, { [pk]: e.target.checked }); save(); applyAllow(); toast("Reload tabs to apply"); return; }
  const k = e.target.dataset && e.target.dataset.k;
  if (!k) return;
  S[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
  save(); applySettings();
  if (k === "adblock") { setAdblock(S.adblock); return; }
  if (k === "ua") { refresh(); toast("Applies to pages you load next"); }
  if (k === "vertical" || k === "devdock") renderTabs();
  if (k === "bar") renderMarks();
  if (k === "ws" || k === "fetch" || k === "workers" || k === "spoof" || k === "offline") tabs.forEach((t) => t.iframe && send(t, { cmd: "cfg", cfg: cfg() }));
  updateOmni();
});
$("#page").addEventListener("input", (e) => {
  if (e.target.id === "sq") {
    const q = e.target.value.toLowerCase();
    $$("#page section").forEach((s) => { s.hidden = !!q && !s.textContent.toLowerCase().includes(q); });
  }
});
$("#page").addEventListener("click", (e) => {
  const kid = e.target.dataset && e.target.dataset.key;
  if (kid) { capturing = kid; renderPage(); return; }
  const g = e.target.dataset && e.target.dataset.go;
  if (g) { const s = document.getElementById(g); if (s) s.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  const a = e.target.dataset && e.target.dataset.act;
  if (a === "abreset") { Object.keys(ABS).forEach((x) => (ABS[x] = 0)); jset("wb_abstats", ABS); renderPage(); }
  else if (a === "clear") clearAllSites();
  else if (a === "clearcache") { tabs.forEach((t) => t.iframe && send(t, { cmd: "clearcache" })); toast("Saved pages cleared"); }
  else if (a === "clearhist") { if (confirm("Clear all browsing history?")) { hist = []; saveHist(); toast("History cleared"); } }
  else if (a === "reloadall") { tabs.forEach((t) => t.url && t.iframe && load(t, t.url)); toast("Reloading tabs"); }
  else if (a === "resetkeys") { S.keys = {}; save(); renderPage(); pushCfg(); }
  else if (a === "reset") { if (confirm("Reset all settings to default?")) { S = Object.assign({}, DEF); save(); applySettings(); refresh(); } }
  else if (a === "test") {
    const out = $("#tres");
    out.textContent = "Testing…";
    fetch(proxied("https://example.com"), { cache: "no-store" })
      .then((r) => { out.textContent = r.ok ? "Proxy is working (status " + r.status + ")." : "The Worker answered with status " + r.status + "."; })
      .catch(() => { out.textContent = "Could not reach the Worker. Check the address above, and that you are signed in if Zero Trust is on."; });
  }
});
