// Which page made a request, and the error page

// Which real page made this request (from the proxied Referer), if any.
export function pageOf(request, origin) {
  try {
    const r = new URL(request.headers.get("Referer") || "");
    if (r.origin !== origin) return null;
    const t = r.searchParams.get("url");
    if (t) return new URL(t);
    // page address mirrored into the path: rebuild it from the last site this browser loaded
    const ck = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)__px=([^;]+)/);
    if (ck) return new URL(r.pathname + r.search, decodeURIComponent(ck[1]) + "/");
  } catch {}
  return null;
}

export function errorPage(title, msg, status) {
  const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  return new Response(
    "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>" +
      "<title>" + esc(title) + "</title><body style='font:16px system-ui;max-width:560px;margin:15vh auto;padding:0 20px;color:#202124'>" +
      "<h2>" + esc(title) + "</h2><p>" + esc(msg) + "</p>",
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Access-Control-Allow-Origin": "*" } }
  );
}

