#!/usr/bin/env bash
# PoC 18 — durable execution engines vs pg-boss. Non-interactive: install, pull, run all tests, write results/, cleanup.
# Env overrides: CANDIDATES=pgboss,dbos,temporal,inngest,hatchet TESTS=abcdheg N_G=2000 REVIEW_S=60 G_RUNS=3 G_CAP_S=600 MERGE=1
set -euo pipefail
cd "$(dirname "$0")"

cleanup() { docker compose --profile temporal --profile inngest --profile hatchet down -v --remove-orphans >/dev/null 2>&1 || true; }
trap cleanup EXIT

command -v docker >/dev/null || { echo "docker requis" >&2; exit 1; }
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' || { echo "Node >= 22 requis" >&2; exit 1; }

npm ci --no-audit --no-fund --loglevel=error
docker compose --profile temporal --profile inngest --profile hatchet pull -q # outside the measured startup times
cleanup # fresh state: no workflow left over from a previous run
mkdir -p results
# a laptop suspend in the middle of a run stretched one test to 1 h 50 (2026-12-02): block sleep while measuring
INHIBIT=(); command -v systemd-inhibit >/dev/null && INHIBIT=(systemd-inhibit --what=sleep:idle --who=poc-18 --why="mesures PoC 18")
"${INHIBIT[@]}" node src/run.js 2>&1 | tee results/run.log
echo "Résultats : results/results.json et results/RESULTS.md"
