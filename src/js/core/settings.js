// Default settings, saved settings and search engines
"use strict";

// ---------------- settings / data ----------------
const DEF = { pinnew: true, theme: "light", vertical: false, bar: true, engine: "ddg", custom: "", proxy: "", fmt: "query", devdock: "right", offline: true, restore: true, keys: {}, perms: {}, method: "proxy", ws: true, fetch: true, workers: true, spoof: true, adblock: true, ua: "d", home: "" };
let S = Object.assign({}, DEF, jget("wb_settings", {}));
let marks = jget("wb_marks", []);
const save = () => jset("wb_settings", S);
const saveMarks = () => jset("wb_marks", marks);
const ENGINES = {
  ddg: ["DuckDuckGo", "https://html.duckduckgo.com/html/?q=%s"],
  bing: ["Bing", "https://www.bing.com/search?q=%s"],
  brave: ["Brave Search", "https://search.brave.com/search?q=%s"],
};
const COLORS = { grey: "#5f6368", blue: "#1a73e8", red: "#d93025", yellow: "#f9ab00", green: "#188038", pink: "#d01884", purple: "#9334e6", cyan: "#007b83", orange: "#fa903e" };
const COLORNAMES = Object.keys(COLORS);
