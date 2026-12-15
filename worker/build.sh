#!/bin/sh
# Rebuilds worker.js (the single file Cloudflare deploys) from src/
npx esbuild src/index.js --bundle --format=esm --loader:.shim.js=text --loader:.sw.js=text --target=es2022 --legal-comments=none --outfile=worker.js
