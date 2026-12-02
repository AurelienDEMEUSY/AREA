#!/usr/bin/env bash
# PoC 14 — reproduction non interactive (~2-3 min). Écrit results/results.json et results/RESULTS.md.
# Prérequis : Linux avec espaces de noms utilisateur non privilégiés (unshare -Ur), iproute2, Node 24.
set -uo pipefail
cd "$(dirname "$0")"
unset http_proxy https_proxy HTTP_PROXY HTTPS_PROXY all_proxy ALL_PROXY NODE_USE_ENV_PROXY
mkdir -p results && rm -f results/results.json results/RESULTS.md results/tests.txt results/blocked-calls.jsonl results/matrix.log
npm ci --no-audit --no-fund --loglevel=error || exit 1
netns/enter.sh true || { echo "unshare -Urnm indisponible : impossible de créer le réseau isolé" >&2; exit 1; }
netns/enter.sh node --test --test-concurrency=1 test/*.test.mjs 2>&1 | tee results/tests.txt
netns/enter.sh node src/matrix.mjs 2> results/matrix.log || { tail -20 results/matrix.log >&2; echo "matrice en échec" >&2; exit 1; }
node src/report.mjs > /dev/null
echo "OK -> results/results.json, results/RESULTS.md"
