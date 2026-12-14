// Browsing history storage
"use strict";

// history, saved tabs
let hist = jget("wb_hist", []);
const saveHist = () => jset("wb_hist", hist.slice(0, 1000));
function addHist(url, title) {
  if (!url) return;
  if (hist[0] && hist[0].url === url) { if (title) hist[0].title = title; }
  else hist.unshift({ url, title: title || "", t: Date.now() });
  saveHist();
}
