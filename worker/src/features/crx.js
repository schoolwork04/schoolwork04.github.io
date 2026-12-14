// Extension packages from the Chrome Web Store or Microsoft Edge Add-ons (/__px/crx?s=chrome|edge&id=...)
import { UA } from "../config.js";

export async function handleCrx(inc) {
      // extension package from the Chrome Web Store or Microsoft Edge Add-ons
      const cors = { "Access-Control-Allow-Origin": "*" };
      const id = inc.searchParams.get("id") || "";
      if (!/^[a-p]{32}$/.test(id)) return new Response("Bad extension id", { status: 400, headers: cors });
      const x = encodeURIComponent("id=" + id + "&installsource=ondemand&uc");
      const src = inc.searchParams.get("s") === "edge"
        ? "https://edge.microsoft.com/extensionwebstorebase/v1/crx?response=redirect&prodversion=140.0.0.0&x=" + x
        : "https://clients2.google.com/service/update2/crx?response=redirect&prodversion=140.0.0.0&acceptformat=crx2,crx3&x=" + x;
      const r = await fetch(src, { headers: { "User-Agent": UA }, redirect: "follow" });
      if (!r.ok) return new Response("The store returned " + r.status, { status: 502, headers: cors });
      return new Response(r.body, { headers: Object.assign({ "Content-Type": "application/x-chrome-extension" }, cors) });
}
