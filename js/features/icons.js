// Real website icons (favicons)
"use strict";

// real site icons
function globeEl() { const g = document.createElement("span"); g.className = "fi"; g.textContent = "\u{1F310}"; g.style.fontSize = "13px"; return g; }
function iconEl(url) {
  if (!/^https?:/i.test(url || "")) return globeEl();
  const h = hostOf(url), srcs = ["https://www.google.com/s2/favicons?domain=" + h + "&sz=64", "https://icons.duckduckgo.com/ip3/" + h + ".ico"];
  let i = 0;
  const img = new Image();
  img.className = "fi"; img.alt = ""; img.referrerPolicy = "no-referrer";
  img.onerror = () => { i++; if (i < srcs.length) img.src = srcs[i]; else img.replaceWith(globeEl()); };
  img.src = srcs[0];
  return img;
}
