#!/usr/bin/env bash
# PoC 12 — reproduction non interactive. Écrit results/results.json et results/RESULTS.md.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p results
npm ci --no-audit --no-fund --loglevel=error
node --test test/*.test.mjs 2>&1 | tee results/tests.txt || true   # un échec est consigné, pas masqué
node src/matrix.mjs > results/matrix.json
node src/bench.mjs > results/bench.json
node src/report.mjs > /dev/null
echo "OK -> results/results.json, results/RESULTS.md"
