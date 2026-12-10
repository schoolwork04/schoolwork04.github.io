# Web-browser
A web browser that loads sites through a Cloudflare Worker.

- `index.html` – the browser (tabs, groups, history, bookmarks, devtools, settings, shortcuts)
- `worker/` – the proxy Worker (`worker.js`) and `wrangler.toml` (includes the `global_fetch_strictly_public` flag)
- `.github/build.py` – fills in the repository secrets `url` (`…/?url=`) and `url2` (`…/`) at deploy time

Set Settings → Pages → Source to "GitHub Actions" to use the secrets.
