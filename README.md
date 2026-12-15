# Web Browser

A browser-style page that loads sites through a Cloudflare Worker proxy.

## Layout

```
index.html              THE SITE: one self-contained file (all CSS + JS inlined). Generated, don't edit.
build.mjs               node build.mjs  -> rebuilds index.html from src/
src/index.template.html page skeleton (toolbar, panels)
src/order.json          load order of the css and js files
src/css/                styles, one file per area (features/ for adblock, downloads, extensions, mobile-site, webapps)
src/js/                 scripts, one file per area, share one global scope
  core/ tabs/ ui/ pages/ features/ (adblock, audio, bookmarks, devtools, downloads,
  extensions/, history, icons, mobile-site, permissions, shortcuts, webapps) wiring.js main.js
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

Internal pages use `webbrowser://` (`settings`, `history`, `downloads`, `extensions`, `apps`). `chrome://` addresses still work.

Adding a feature: put styles in `src/css/features/<name>.css`, code in `src/js/features/<name>.js`, list both in `src/order.json`, run `node build.mjs`, commit `index.html`. Page-side behaviour goes in a new `worker/src/shim/NN-name.shim.js`.

## 🌐 Mirrors

> [`ddtfg`](https://ddtfg.vercel.app/)
>
> [`kuvas`](https://kuvas.vercel.app/)
>
> [`546237`](https://546237.vercel.app/)
>
> [`dekugy`](https://dekugy.vercel.app/)
>
> [`bqz617x`](https://bqz617x.vercel.app/)
>
> [`fmx926r`](https://fmx926r.vercel.app/)
>
> [`fqv942r`](https://fqv942r.vercel.app/)
>
> [`hkv841m`](https://hkv841m.vercel.app/)
>
> [`jqn845x`](https://jqn845x.vercel.app/)
>
> [`jrw295n`](https://jrw295n.vercel.app/)
>
> [`jzx361m`](https://jzx361m.vercel.app/)
>
> [`kqw518x`](https://kqw518x.vercel.app/)
>
> [`mkw937v`](https://mkw937v.vercel.app/)
>
> [`mvp274z`](https://mvp274z.vercel.app/)
>
> [`nfx752p`](https://nfx752p.vercel.app/)
>
> [`nqw816v`](https://nqw816v.vercel.app/)
>
> [`nrx592w`](https://nrx592w.vercel.app/)
>
> [`nxv943z`](https://nxv943z.vercel.app/)
>
> [`pqr692x`](https://pqr692x.vercel.app/)
>
> [`pxm573z`](https://pxm573z.vercel.app/)
>
> [`qmk731z`](https://qmk731z.vercel.app/)
>
> [`qtn682w`](https://qtn682w.vercel.app/)
>
> [`qwp629n`](https://qwp629n.vercel.app/)
>
> [`rzt936m`](https://rzt936m.vercel.app/)
>
> [`rzx514p`](https://rzx514p.vercel.app/)
>
> [`tkn438v`](https://tkn438v.vercel.app/)
>
> [`tqz671k`](https://tqz671k.vercel.app/)
>
> [`trv495k`](https://trv495k.vercel.app/)
>
> [`uydgdyu`](https://uydgdyu.vercel.app/)
>
> [`vjk483z`](https://vjk483z.vercel.app/)
>
> [`vxm392r`](https://vxm392r.vercel.app/)
>
> [`vxt864p`](https://vxt864p.vercel.app/)
>
> [`vzr429k`](https://vzr429k.vercel.app/)
>
> [`wkn827p`](https://wkn827p.vercel.app/)
>
> [`wpr528m`](https://wpr528m.vercel.app/)
>
> [`wzp573q`](https://wzp573q.vercel.app/)
>
> [`xkp735m`](https://xkp735m.vercel.app/)
>
> [`xqv729m`](https://xqv729m.vercel.app/)
>
> [`xtr814v`](https://xtr814v.vercel.app/)
>
> [`zfp268n`](https://zfp268n.vercel.app/)
>
> [`zmn357k`](https://zmn357k.vercel.app/)
>
> [`zpt483k`](https://zpt483k.vercel.app/)
>
> [`zqx683n`](https://zqx683n.vercel.app/)
>
> [`yu0t0be`](https://yu0t0be.vercel.app/)
>
> [`khbdwfvd`](https://khbdwfvd.vercel.app/)
>
> [`webbrowse`](https://webbrowse.vercel.app/)
>
> [`kdcuygs`](https://kdcuygs.onrender.com/)
>
> [`wdfgoiuygb`](https://wdfgoiuygb.vercel.app/)
>
> [`fgdhjcmffnj`](https://fgdhjcmffnj.vercel.app/)
>
> [`reiyfdgijds`](https://reiyfdgijds.vercel.app/)
>
> [`browserpsroxy`](https://browserpsroxy.vercel.app/)
>
> [`azsxdrctfyghuj`](https://azsxdrctfyghuj.vercel.app/)
>
> [`webbrowser`](https://webbrowser.statichost.page/)
>
> [`kuvas-worker`](https://kuvas.354271744.workers.dev/)
>
> [`webbrowser-7m0x`](https://webbrowser-7m0x.onrender.com/)
>
> [`67aintfunnynomore`](https://67aintfunnynomore.vercel.app/)
>
> [`*-kuvas-worker`](https://*-kuvas.354271744.workers.dev/)
>
> [`schoolwork04-worker`](https://schoolwork04-github-io.354271744.workers.dev/)
>
> [`*-schoolwork04-worker`](https://*-schoolwork04-github-io.354271744.workers.dev/)
>
> [`kuvas-raw`](https://raw.githack.com/eymc-group/kuvas/main/index.html)
>
> [`schoolwork04-raw`](https://raw.githack.com/schoolwork04/schoolwork04.github.io/main/index.html)
>
> [`kuvas-htmlpreview`](https://htmlpreview.github.io/?https://github.com/eymc-group/kuvas/blob/main/index.html)
>
> [`kuvas-evotec`](https://preview.evotec.xyz/?url=https://github.com/eymc-group/kuvas/blob/main/index.html)
>
> [`kuvas-html-preview`](https://html-preview.github.io/?url=https://github.com/eymc-group/kuvas/blob/main/index.html)
>
> [`schoolwork04-htmlpreview`](https://htmlpreview.github.io/?https://github.com/schoolwork04/schoolwork04.github.io/blob/main/index.html)
>
> [`schoolwork04-evotec`](https://preview.evotec.xyz/?url=https://github.com/schoolwork04/schoolwork04.github.io/blob/main/index.html)
>
> [`schoolwork04-html-preview`](https://htmlpreview.github.io/?url=https://github.com/schoolwork04/schoolwork04.github.io/blob/main/index.html)
