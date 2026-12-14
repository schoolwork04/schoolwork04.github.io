// Cloudflare Worker: web proxy backend.
//
//   Proxy URL:  https://YOUR-WORKER.workers.dev/?url=https://example.com
//   (use it with index.html, or open that URL directly)
//
// To let this Worker proxy OTHER Workers on your own account (e.g. your site's
// API Workers), add the compatibility flag  global_fetch_strictly_public
// (Dashboard > this Worker > Settings > Runtime > Compatibility flags).


import PX_SW from "./sw/offline.sw.js";
import { SHIM } from "./shim/index.js";
import { UA, UA_MOBILE, SKIP, DROP } from "./config.js";
import { AD_HOSTS, TRK_HOSTS, adKind } from "./features/adblock.js";
import { handleCrx } from "./features/crx.js";
import { fixSlashes, prox } from "./util/urls.js";
import { jarGet, jarSet } from "./proxy/cookies.js";
import { pageOf, errorPage } from "./proxy/page.js";
import { rewriteCss } from "./rewrite/css.js";
import { rewriteJs } from "./rewrite/js.js";
import { rewriteM3u8, rewriteManifest, rewriteSvg } from "./rewrite/media.js";
import { rewriteHtml } from "./rewrite/html.js";

export default {
  async fetch(request) {
    const inc = new URL(request.url);
    const origin = inc.origin;

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS",
          "Access-Control-Allow-Headers": request.headers.get("Access-Control-Request-Headers") || "*",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    // the ad blocker and mobile-site flags travel with every link so they survive navigation
    const abF = inc.searchParams.get("ab") === "1", mob = inc.searchParams.get("ua") === "m";
    const SUF = (abF ? "&ab=1" : "") + (mob ? "&ua=m" : "");
    const wrap = (u, b) => {
      try {
        if (!u || SKIP.test(u)) return u;
        return prox(origin, new URL(u.trim(), b).href, SUF);
      } catch {
        return u;
      }
    };

    let raw = inc.searchParams.get("url");
    if (!raw && inc.searchParams.has("__pxu")) {
      // a GET form submitted by the browser: its fields become the target's query
      try {
        const t = new URL(inc.searchParams.get("__pxu"));
        const p = new URLSearchParams(inc.search);
        p.delete("__pxu"); p.delete("__pxf");
        t.search = p.toString();
        raw = t.href;
      } catch {}
    }
    const rawMode = inc.searchParams.get("raw") === "1";
    const ab = abF;
    if (!raw && inc.pathname === "/__px/sw.js") {
      return new Response(PX_SW, { headers: { "Content-Type": "application/javascript", "Service-Worker-Allowed": "/", "Cache-Control": "no-cache" } });
    }

    if (!raw && inc.pathname === "/__px/crx") return handleCrx(inc);

    if (!raw) {
      // old-style /https://site/path links
      const legacy = inc.pathname.match(/^\/(https?:\/+.*)$/i);
      if (legacy) return Response.redirect(prox(origin, fixSlashes(legacy[1]) + inc.search), 307);

      // a root-relative request that slipped past the rewriting: send it to the right site
      const page = pageOf(request, origin);
      if (page) return Response.redirect(wrap(inc.pathname + inc.search, page), 307);

      if (inc.pathname === "/" && request.headers.get("sec-fetch-dest") !== "iframe") return new Response("Proxy is running. Use /?url=https://example.com");

      // no usable Referer: fall back to the last site this browser loaded
      const ck = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)__px=([^;]+)/);
      if (ck) {
        try {
          return Response.redirect(wrap(inc.pathname + inc.search, new URL(decodeURIComponent(ck[1]) + "/")), 307);
        } catch {}
      }
      return errorPage("Not found", "Use /?url=https://example.com", 404);
    }

    if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;

    let base;
    try {
      base = new URL(raw);
    } catch {
      return errorPage("Bad URL", raw, 400);
    }
    if (!/^https?:$/.test(base.protocol) || base.host === inc.host) {
      return errorPage("Bad target", "That address can't be proxied.", 400);
    }

    if ((request.headers.get("Upgrade") || "").toLowerCase() === "websocket") {
      const h = new Headers(request.headers);
      h.set("Origin", base.origin);
      h.set("User-Agent", mob ? UA_MOBILE : UA);
      return fetch(base.href, { headers: h });
    }

    const headers = new Headers();
    const BLOCK = /^(host|origin|referer|cookie|user-agent|accept-encoding|connection|content-length|cf-|x-forwarded-|x-real-ip|sec-)/i;
    for (const [k, v] of request.headers) if (!BLOCK.test(k)) headers.set(k, v);
    headers.set("User-Agent", mob ? UA_MOBILE : UA);
    const pageUrl = pageOf(request, origin);
    headers.set("Referer", pageUrl ? pageUrl.href : base.origin + "/");
    if (!headers.has("Accept-Language")) headers.set("Accept-Language", "en-US,en;q=0.9");
    if (ab && adKind(base.hostname)) {
      return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "X-PX-Blocked": "1" } });
    }
    const jar = jarGet(request, base.hostname);
    const cookieHdr = [jar, base.hostname.endsWith("youtube.com") && !/SOCS=/.test(jar) ? "SOCS=CAI; CONSENT=YES+1" : ""].filter(Boolean).join("; ");
    if (cookieHdr) headers.set("Cookie", cookieHdr);
    headers.set("Sec-CH-UA", '"Chromium";v="140", "Not=A?Brand";v="24", "Google Chrome";v="140"');
    headers.set("Sec-CH-UA-Mobile", mob ? "?1" : "?0");
    headers.set("Sec-CH-UA-Platform", mob ? '"Android"' : '"Windows"');
    const hasBody = request.method !== "GET" && request.method !== "HEAD";
    const reqOrigin = request.headers.get("Origin");
    if (hasBody || (reqOrigin && reqOrigin !== "null")) headers.set("Origin", pageUrl ? pageUrl.origin : base.origin);

    let res;
    try {
      res = await fetch(base.href, {
        method: request.method,
        headers,
        body: hasBody ? request.body : undefined,
        redirect: "manual",
      });
    } catch (e) {
      return errorPage("Could not reach " + base.host, e.message, 502);
    }

    if (res.status === 404 && base.hostname.endsWith(".workers.dev")) {
      const peek = await res.clone().text();
      if (peek.length < 100 && peek.includes("1042")) {
        return errorPage(
          "Blocked by Cloudflare (error 1042)",
          "This proxy Worker cannot call another Worker on your account. Add the compatibility flag global_fetch_strictly_public to the proxy Worker (Settings > Runtime > Compatibility flags), then redeploy.",
          502
        );
      }
    }

    const out = new Headers(res.headers);
    for (const h of DROP) out.delete(h);
    out.set("Access-Control-Allow-Origin", "*");
    out.set("Access-Control-Expose-Headers", "Content-Disposition, Content-Length, Content-Type, Content-Range");
    out.set("Access-Control-Expose-Headers", "*");
    out.set("Referrer-Policy", "same-origin");
    jarSet(res, base.hostname, out);

    // Redirects: keep the browser inside the proxy
    if (res.status >= 300 && res.status < 400 && res.headers.get("Location")) {
      out.set("Location", wrap(res.headers.get("Location"), base) + (rawMode ? "&raw=1" : ""));
      return new Response(null, { status: res.status, headers: out });
    }

    const type = (res.headers.get("Content-Type") || "").toLowerCase();
    const init = { status: res.status, statusText: res.statusText, headers: out };

    if (!res.body) return new Response(null, init);

    if (rawMode) return new Response(res.body, init);

    if (type.includes("html")) {
      out.append("Set-Cookie", "__px=" + encodeURIComponent(base.origin) + "; Path=/; Secure; SameSite=None; Partitioned");
      const shimTag =
        "<script>window.__PX=" +
        JSON.stringify({ origin, real: base.href, ab: ab ? 1 : 0, ua: mob ? "m" : "", ads: AD_HOSTS, trk: TRK_HOSTS }).replace(/</g, "\\u003c") +
        ";" + SHIM + "</script>";
      return rewriteHtml(new Response(res.body, init), base, wrap, shimTag, ab);
    }

    const mime = type.split(";")[0].trim();
    const ext = ((base.pathname.match(/\.([a-z0-9]+)$/i) || [])[1] || "").toLowerCase();
    const kind =
      /css/.test(mime) || ext === "css" ? "css" :
      /javascript|ecmascript/.test(mime) || ext === "js" || ext === "mjs" ? "js" :
      /mpegurl/.test(mime) || ext === "m3u8" ? "m3u8" :
      /manifest\+json/.test(mime) || ext === "webmanifest" ? "manifest" :
      /svg/.test(mime) || ext === "svg" ? "svg" : "";

    if (kind) {
      const text = await res.text();
      const fn = { css: rewriteCss, js: rewriteJs, m3u8: rewriteM3u8, manifest: rewriteManifest, svg: rewriteSvg }[kind];
      const dest = request.headers.get("sec-fetch-dest") || "";
      return new Response(fn(text, base, wrap, !/worker/.test(dest)), init);
    }

    return new Response(res.body, init);
  },
};

