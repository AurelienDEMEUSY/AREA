#!/usr/bin/env bash
# PoC 05 — job queues. Non-interactive: install, start infra (healthchecks), run all tests, write results/, cleanup.
# Env overrides: CANDIDATES=skiplocked,pgboss,... N_PERF=20000 RUNS=3 TESTS=abcdefg
set -euo pipefail
cd "$(dirname "$0")"

cleanup() { docker compose down -v --remove-orphans >/dev/null 2>&1 || true; }
trap cleanup EXIT

command -v docker >/dev/null || { echo "docker requis" >&2; exit 1; }
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' || { echo "Node >= 22 requis" >&2; exit 1; }

npm ci --no-audit --no-fund --loglevel=error
cleanup # fresh state: no leftover jobs from a previous run
docker compose up -d --wait
mkdir -p results
node src/run.js 2>&1 | tee results/run.log
echo "Résultats : results/results.json et results/RESULTS.md"
