# Web Browser

A browser-style page that loads sites through a Cloudflare Worker proxy.

## Layout

```
index.html              page skeleton only (toolbar, panels); loads the files below
css/                    styles, one file per area
  base.css layout.css tabs.css toolbar.css menus.css devtools.css pages.css
  features/             adblock, downloads, extensions, mobile-site
js/                     scripts, loaded in this order (they share one global scope)
  core/                 util, settings, proxy address, url parsing, messages, session
  tabs/                 tab state, page frames, switching/closing/grouping
  ui/                   tab strip, menus
  features/             adblock, audio, bookmarks, devtools, downloads, extensions,
                        history, icons, mobile-site, permissions, shortcuts
  pages/                new tab, history, settings
  wiring.js main.js     button wiring and start-up
sw.js manifest.webmanifest   app shell cache and install info

worker/                 the proxy (deploy with `npx wrangler deploy` from this folder)
  wrangler.toml         entry src/index.js, plus rules that load *.shim.js and *.sw.js as text
  src/index.js          request handler
  src/config.js         user agents, dropped headers, URL attributes
  src/proxy/            cookie jar, which-page-made-this-request, error page
  src/rewrite/          html, css, js, playlists/manifests/svg
  src/features/         adblock (host lists), crx (extension download)
  src/shim/             script injected into every page, one file per concern (keep the order)
  src/sw/               offline cache service worker
  src/util/             url helpers
```

Internal pages use `webbrowser://` (`settings`, `history`, `downloads`, `extensions`). `chrome://` addresses still work.

Adding a feature: put its styles in `css/features/<name>.css` and its code in `js/features/<name>.js`, then add the two tags to `index.html` (and the paths to `sw.js`). Page-side behaviour goes in a new `src/shim/NN-name.shim.js`.
