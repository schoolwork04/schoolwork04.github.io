// Turns what you type in the address bar into a URL or an internal page
"use strict";

function normalize(s) {
  s = (s || "").trim();
  if (!s) return null;
  if (/^(chrome|webbrowser):\/\//i.test(s)) return "webbrowser://" + s.replace(/^[a-z]+:\/\//i, "").toLowerCase();
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[^\s\/]+\.[a-z]{2,}([\/:?#]\S*)?$/i.test(s)) return "https://" + s;
  const tpl = S.engine === "custom" && S.custom.includes("%s") ? S.custom : (ENGINES[S.engine] || ENGINES.ddg)[1];
  return tpl.replace("%s", encodeURIComponent(s));
}
