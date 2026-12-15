// Builds the single-file index.html from src/ (run: node build.mjs)
import fs from "node:fs";
const R = (p) => fs.readFileSync(new URL("./src/" + p, import.meta.url), "utf8");
const { css, js } = JSON.parse(R("order.json"));
const safe = (s, tag) => s.replace(new RegExp("</(" + tag + ")", "gi"), "<\\/$1");
const style = css.map((f) => `/* ── css/${f} ── */\n${safe(R("css/" + f), "style").trim()}`).join("\n\n");
const script = js.map((f, i) => {
  let c = R("js/" + f).trim();
  if (i) c = c.replace(/^(["'])use strict\1;?\s*/, "");
  return `/* ── js/${f} ── */\n${safe(c, "script")}`;
}).join("\n\n");
let html = R("index.template.html");
html = html.replace("<!--CSS-->", () => `<style>\n${style}\n</style>`);
html = html.replace("<!--JS-->", () => `<script>\n"use strict";\n${script}\n</script>`);
fs.writeFileSync(new URL("./index.html", import.meta.url), html);
console.log("index.html", (html.length / 1024).toFixed(0) + " KB");
