// Cookie jar: upstream cookies are kept in the browser as px!<domain>!<hex name>
import { hex, unhex } from "../util/urls.js";

// Cookie jar: upstream cookies are stored in the browser as px!<domain>!<hex name>
export function jarGet(request, host) {
  const out = [];
  for (const part of (request.headers.get("Cookie") || "").split(/;\s*/)) {
    if (!part.startsWith("px!")) continue;
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const [, dom, h] = part.slice(0, eq).split("!");
    if (!dom || !h || !/^([0-9a-f]{2})+$/.test(h)) continue;
    if (host === dom || host.endsWith("." + dom)) out.push(unhex(h) + part.slice(eq));
  }
  return out.join("; ");
}

export function jarSet(res, host, out) {
  const list = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const sc of list) {
    const segs = sc.split(";").map((s) => s.trim());
    const eq = segs[0].indexOf("=");
    if (eq < 1) continue;
    const name = segs[0].slice(0, eq);
    const val = segs[0].slice(eq + 1);
    let dom = host, http = false;
    const keep = [];
    for (const a of segs.slice(1)) {
      const [k, ...v] = a.split("=");
      const key = k.toLowerCase();
      const value = v.join("=");
      if (key === "domain") {
        const d = value.replace(/^\./, "").toLowerCase();
        if (host === d || host.endsWith("." + d)) dom = d;
      } else if (key === "httponly") http = true;
      else if (key === "max-age" || key === "expires") keep.push(a);
    }
    out.append(
      "Set-Cookie",
      "px!" + dom + "!" + hex(name) + "=" + val + "; Path=/; Secure; SameSite=None; Partitioned" +
        (http ? "; HttpOnly" : "") + (keep.length ? "; " + keep.join("; ") : "")
    );
  }
}

