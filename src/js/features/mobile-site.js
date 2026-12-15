// Request mobile or desktop site per tab
"use strict";

// ---- mobile / desktop site ----
const uaOf = (t) => (t && t.ua) || S.ua;
function toggleUA(t) {
  if (!t) return;
  t.ua = uaOf(t) === "m" ? "d" : "m";
  toast(t.ua === "m" ? "Requesting the mobile site" : "Requesting the desktop site");
  if (t.url && !t.internal && (t.mode || S.method) === "proxy") load(t, t.url);
  refresh(); saveTabs();
}
