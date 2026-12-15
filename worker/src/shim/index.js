// Builds the script injected into every proxied page from the parts in this folder.
import p0 from "./00-setup.shim.js";
import p1 from "./10-adblock.shim.js";
import p2 from "./20-mobile-site.shim.js";
import p3 from "./30-location.shim.js";
import p4 from "./40-media.shim.js";
import p5 from "./50-downloads.shim.js";
import p6 from "./55-webapp.shim.js";
import p7 from "./60-extensions.shim.js";
import p8 from "./70-network.shim.js";
import p9 from "./80-urls.shim.js";
import p10 from "./90-storage.shim.js";
import p11 from "./95-devtools.shim.js";

export const SHIM = "\n(function () {\n" + [p0, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11].join("\n") + "\n})();\n";
