// CSS and srcset rewriting

export function rewriteCss(css, base, wrap) {
  return css
    .replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi, (m, q, u) =>
      /^\s*(data:|blob:|#)/i.test(u) ? m : 'url("' + wrap(u, base) + '")')
    .replace(/@import\s+(["'])([^"']+)\1/gi, (m, q, u) => '@import "' + wrap(u, base) + '"');
}

export function rewriteSrcset(v, base, wrap) {
  return v
    .split(",")
    .map((part) => {
      const s = part.trim();
      if (!s) return s;
      const i = s.search(/\s/);
      const u = i < 0 ? s : s.slice(0, i);
      const d = i < 0 ? "" : s.slice(i);
      return wrap(u, base) + d;
    })
    .join(", ");
}

