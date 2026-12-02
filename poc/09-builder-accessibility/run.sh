#!/usr/bin/env bash
# PoC 09 — reproduit tous les tests d'accessibilité des builders (non interactif). Ports : 45021-45025.
set -euo pipefail
cd "$(dirname "$0")"
(cd bench && npm ci --no-audit --no-fund --loglevel=error && npx playwright install chromium >/dev/null)
node bench/run-all.mjs
