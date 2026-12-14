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

## Links

```
- <https://ddtfg.vercel.app/>
- <https://kuvas.vercel.app/>
- <https://546237.vercel.app/>
- <https://dekugy.vercel.app/>
- <https://bqz617x.vercel.app/>
- <https://fmx926r.vercel.app/>
- <https://fqv942r.vercel.app/>
- <https://hkv841m.vercel.app/>
- <https://jqn845x.vercel.app/>
- <https://jrw295n.vercel.app/>
- <https://jzx361m.vercel.app/>
- <https://kqw518x.vercel.app/>
- <https://mkw937v.vercel.app/>
- <https://mvp274z.vercel.app/>
- <https://nfx752p.vercel.app/>
- <https://nqw816v.vercel.app/>
- <https://nrx592w.vercel.app/>
- <https://nxv943z.vercel.app/>
- <https://pqr692x.vercel.app/>
- <https://pxm573z.vercel.app/>
- <https://qmk731z.vercel.app/>
- <https://qtn682w.vercel.app/>
- <https://qwp629n.vercel.app/>
- <https://rzt936m.vercel.app/>
- <https://rzx514p.vercel.app/>
- <https://tkn438v.vercel.app/>
- <https://tqz671k.vercel.app/>
- <https://trv495k.vercel.app/>
- <https://uydgdyu.vercel.app/>
- <https://vjk483z.vercel.app/>
- <https://vxm392r.vercel.app/>
- <https://vxt864p.vercel.app/>
- <https://vzr429k.vercel.app/>
- <https://wkn827p.vercel.app/>
- <https://wpr528m.vercel.app/>
- <https://wzp573q.vercel.app/>
- <https://xkp735m.vercel.app/>
- <https://xqv729m.vercel.app/>
- <https://xtr814v.vercel.app/>
- <https://zfp268n.vercel.app/>
- <https://zmn357k.vercel.app/>
- <https://zpt483k.vercel.app/>
- <https://zqx683n.vercel.app/>
- <https://yu0t0be.vercel.app/>
- <https://khbdwfvd.vercel.app/>
- <https://webbrowse.vercel.app/>
- <https://kdcuygs.onrender.com/>
- <https://wdfgoiuygb.vercel.app/>
- <https://fgdhjcmffnj.vercel.app/>
- <https://reiyfdgijds.vercel.app/>
- <https://browserpsroxy.vercel.app/>
- <https://azsxdrctfyghuj.vercel.app/>
- <https://webbrowser.statichost.page/>
- <https://kuvas.354271744.workers.dev/>
- <https://webbrowser-7m0x.onrender.com/>
- <https://67aintfunnynomore.vercel.app/>
- <https://*-kuvas.354271744.workers.dev/>
- <https://schoolwork04-github-io.354271744.workers.dev/>
- <https://*-schoolwork04-github-io.354271744.workers.dev/>
- <https://raw.githack.com/eymc-group/kuvas/main/index.html>
- <https://raw.githack.com/schoolwork04/schoolwork04.github.io/main/index.html>
- <https://htmlpreview.github.io/?https://github.com/eymc-group/kuvas/blob/main/index.html>
- <https://preview.evotec.xyz/?url=https://github.com/eymc-group/kuvas/blob/main/index.html>
- <https://html-preview.github.io/?url=https://github.com/eymc-group/kuvas/blob/main/index.html>
- <https://htmlpreview.github.io/?https://github.com/schoolwork04/schoolwork04.github.io/blob/main/index.html>
- <https://preview.evotec.xyz/?url=https://github.com/schoolwork04/schoolwork04.github.io/blob/main/index.html>
- <https://htmlpreview.github.io/?url=https://github.com/schoolwork04/schoolwork04.github.io/blob/main/index.html>

```
