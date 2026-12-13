# Web Browser roadmap

Rule: one feature at a time. Build it, test it, push it, tick it off here and in memory, then start the next.

## Done
- [x] Proxy Worker with cookies, storage, redirects, location spoof, path mirroring
- [x] Tabs, groups, vertical tabs, tab search, bookmarks, history, saved tabs, shortcuts, PiP
- [x] Tab audio / mute / recording indicators, site permission settings
- [x] Offline page cache (service worker on the Worker), GET forms fixed, fetch mode, DevTools dock

## Build order (steps per feature)
1. **Ad blocker** (spec: ad-blocker file) — Worker-side filter engine (domain Set, `||domain^` rules) → shim blocks fetch/XHR/WebSocket/EventSource/script/iframe/img → cosmetic CSS + MutationObserver → stats and DevTools "BLOCKED" rows → toolbar shield + Settings toggle (synced) → EasyList import hook
2. **Download manager** — intercept download links/Content-Disposition → panel with progress → history in localStorage → retry → pause/resume via Range
3. **Split view** — second iframe pane → vertical/horizontal → drag divider → pick tab for each side
4. **Pinned tabs** — pin from tab menu → small pinned tab style → persist → block close
5. **Workspaces** — workspace list → tabs/history/bookmarks per workspace → switcher UI
6. **Command palette** (Ctrl+Shift+P) — action registry (reuse ACTIONS) → fuzzy list → run
7. **Reader mode** — extract article in the shim → clean view → font size/theme → reading time
8. **Tracker blocker** — separate tracker list and counter, own toggle
9. **Web apps** — install site as PWA-style shortcut → own window
10. **Performance manager** — per-tab memory/CPU estimates → task manager panel (Shift+Esc)
11. Tab previews, tab suspender, tab search upgrades, tab recovery
12. Quick notes, page highlighter, web clipper
13. Bookmark sidebar, tags, dead link checker
14. DevTools upgrades: request inspector, storage editor, request blocker
15. Clear data button, container tabs, website dark mode, translation, custom CSS/JS per site
16. URL rules, custom search engines (`yt cats`), shortcut editor (done)
17. Screenshots, media panel, AI panel, sync (Gist/KV), extensions, local file viewer, permissions UI, task manager

## Limits (cannot be built here)
- Google, ChatGPT, YouTube video, Amazon, Discord and sites behind bot checks block Cloudflare addresses. A Worker cannot get past that.
- Real per-site service workers: all proxied sites share one address, so only one shared service worker (the offline cache) is possible. A custom domain with wildcard subdomains would allow separate origins per site.
