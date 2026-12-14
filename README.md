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

# Sites

1. [ddtfg](https://ddtfg.vercel.app/)
2. [kuvas](https://kuvas.vercel.app/)
3. [546237](https://546237.vercel.app/)
4. [dekugy](https://dekugy.vercel.app/)
5. [bqz617x](https://bqz617x.vercel.app/)
6. [fmx926r](https://fmx926r.vercel.app/)
7. [fqv942r](https://fqv942r.vercel.app/)
8. [hkv841m](https://hkv841m.vercel.app/)
9. [jqn845x](https://jqn845x.vercel.app/)
10. [jrw295n](https://jrw295n.vercel.app/)
11. [jzx361m](https://jzx361m.vercel.app/)
12. [kqw518x](https://kqw518x.vercel.app/)
13. [mkw937v](https://mkw937v.vercel.app/)
14. [mvp274z](https://mvp274z.vercel.app/)
15. [nfx752p](https://nfx752p.vercel.app/)
16. [nqw816v](https://nqw816v.vercel.app/)
17. [nrx592w](https://nrx592w.vercel.app/)
18. [nxv943z](https://nxv943z.vercel.app/)
19. [pqr692x](https://pqr692x.vercel.app/)
20. [pxm573z](https://pxm573z.vercel.app/)
21. [qmk731z](https://qmk731z.vercel.app/)
22. [qtn682w](https://qtn682w.vercel.app/)
23. [qwp629n](https://qwp629n.vercel.app/)
24. [rzt936m](https://rzt936m.vercel.app/)
25. [rzx514p](https://rzx514p.vercel.app/)
26. [tkn438v](https://tkn438v.vercel.app/)
27. [tqz671k](https://tqz671k.vercel.app/)
28. [trv495k](https://trv495k.vercel.app/)
29. [uydgdyu](https://uydgdyu.vercel.app/)
30. [vjk483z](https://vjk483z.vercel.app/)
31. [vxm392r](https://vxm392r.vercel.app/)
32. [vxt864p](https://vxt864p.vercel.app/)
33. [vzr429k](https://vzr429k.vercel.app/)
34. [wkn827p](https://wkn827p.vercel.app/)
35. [wpr528m](https://wpr528m.vercel.app/)
36. [wzp573q](https://wzp573q.vercel.app/)
37. [xkp735m](https://xkp735m.vercel.app/)
38. [xqv729m](https://xqv729m.vercel.app/)
39. [xtr814v](https://xtr814v.vercel.app/)
40. [zfp268n](https://zfp268n.vercel.app/)
41. [zmn357k](https://zmn357k.vercel.app/)
42. [zpt483k](https://zpt483k.vercel.app/)
43. [zqx683n](https://zqx683n.vercel.app/)
44. [yu0t0be](https://yu0t0be.vercel.app/)
45. [khbdwfvd](https://khbdwfvd.vercel.app/)
46. [webbrowse](https://webbrowse.vercel.app/)
47. [kdcuygs](https://kdcuygs.onrender.com/)
48. [wdfgoiuygb](https://wdfgoiuygb.vercel.app/)
49. [fgdhjcmffnj](https://fgdhjcmffnj.vercel.app/)
50. [reiyfdgijds](https://reiyfdgijds.vercel.app/)
51. [browserpsroxy](https://browserpsroxy.vercel.app/)
52. [azsxdrctfyghuj](https://azsxdrctfyghuj.vercel.app/)
53. [webbrowser.statichost.page](https://webbrowser.statichost.page/)
54. [kuvas Worker](https://kuvas.354271744.workers.dev/)
55. [webbrowser-7m0x](https://webbrowser-7m0x.onrender.com/)
56. [67aintfunnynomore](https://67aintfunnynomore.vercel.app/)
57. [Wildcard Kuvas Worker](https://*-kuvas.354271744.workers.dev/)
58. [schoolwork04 Worker](https://schoolwork04-github-io.354271744.workers.dev/)
59. [Wildcard schoolwork04 Worker](https://*-schoolwork04-github-io.354271744.workers.dev/)
60. [Kuvas Raw Githack](https://raw.githack.com/eymc-group/kuvas/main/index.html)
61. [Schoolwork04 Raw Githack](https://raw.githack.com/schoolwork04/schoolwork04.github.io/main/index.html)
62. [Kuvas HTMLPreview](https://htmlpreview.github.io/?https://github.com/eymc-group/kuvas/blob/main/index.html)
63. [Kuvas Evotec Preview](https://preview.evotec.xyz/?url=https://github.com/eymc-group/kuvas/blob/main/index.html)
64. [Kuvas HTML Preview](https://html-preview.github.io/?url=https://github.com/eymc-group/kuvas/blob/main/index.html)
65. [Schoolwork04 HTMLPreview](https://htmlpreview.github.io/?https://github.com/schoolwork04/schoolwork04.github.io/blob/main/index.html)
66. [Schoolwork04 Evotec Preview](https://preview.evotec.xyz/?url=https://github.com/schoolwork04/schoolwork04.github.io/blob/main/index.html)
67. [Schoolwork04 HTML Preview](https
