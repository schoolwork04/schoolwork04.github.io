// Start-up
"use strict";

matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applySettings);

applySettings();
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => {});
fingerprint().then((f) => { if (f.built && !f.ok) toast("Proxy address does not match its SHA-256 fingerprint"); });
const appId = /^#app=(.+)$/.exec(location.hash);
if (!(appId && startAppMode(appId[1])) && !restore()) newTab(S.home || null);
