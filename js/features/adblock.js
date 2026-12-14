// Ad blocker: toggle, shield button and statistics
"use strict";

// ---- ad blocker stats ----
let ABS = Object.assign({ blockedRequests: 0, blockedScripts: 0, blockedImages: 0, blockedFrames: 0, blockedTrackers: 0 }, jget("wb_abstats", {}));
function abNote(t, d) {
  ABS.blockedRequests++;
  if (d.t === "script") ABS.blockedScripts++;
  else if (d.t === "image") ABS.blockedImages++;
  else if (d.t === "frame") ABS.blockedFrames++;
  if (d.k === "trk") ABS.blockedTrackers++;
  t.abn = (t.abn || 0) + 1;
  clearTimeout(abNote.t); abNote.t = setTimeout(() => jset("wb_abstats", ABS), 800);
  if (t === active) abUI();
}
function abUI() {
  const b = $("#abbtn"); if (!b) return;
  b.classList.toggle("on", !!S.adblock);
  const n = (active && active.abn) || 0, c = $("#abn");
  c.textContent = n > 99 ? "99+" : n; c.classList.toggle("has", n > 0);
  b.title = S.adblock ? "Ad blocker on - " + n + " blocked on this page, " + ABS.blockedRequests + " in total. Click to turn off" : "Ad blocker off. Click to turn on";
}
function setAdblock(on) {
  S.adblock = on; save(); abUI(); pushCfg();
  if (active && active.url && !active.internal && (active.mode || S.method) === "proxy") load(active, active.url);
  if (active && active.internal === "settings") renderPage();
  toast(on ? "Ad blocker on" : "Ad blocker off");
}
