#!/usr/bin/env bash
# PoC 08 — reproduit toutes les mesures depuis un clone propre (non interactif).
# Ports utilisés : 45011-45016. Durée attendue : 3-6 min.
set -euo pipefail
cd "$(dirname "$0")"
export NG_CLI_ANALYTICS=false CI=1
(cd bench && npm ci --no-audit --no-fund --loglevel=error && npx playwright install chromium >/dev/null)
node bench/measure.mjs "$@"
