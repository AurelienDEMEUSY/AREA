#!/usr/bin/env bash
# PoC 03 — reproduit tout depuis un clone propre : install, conteneurs (un SGBD à la fois), tests, rapport, nettoyage.
# Variables optionnelles : DBS=postgres,mysql84,... EVENTS=1000 DUPS=20 CONC=100 RUNS=3 STARTS=3
set -euo pipefail
cd "$(dirname "$0")"

cleanup() { docker compose down -v --remove-orphans >/dev/null 2>&1 || true; rm -rf .data; }
trap cleanup EXIT

for img in postgres:18.7 mysql:8.4.13 mysql:9.7.4 mariadb:11.8.10 mongo:8.0.38 cockroachdb/cockroach:v26.4.1; do
  docker image inspect "$img" >/dev/null 2>&1 || docker pull -q "$img"
done
npm ci --no-audit --no-fund --loglevel=error
cleanup
mkdir -p results
start=$(date +%s)
node src/harness.mjs            # écrit results/results.json ; démarre/arrête chaque conteneur (healthcheck inclus)
node src/report.mjs             # écrit results/RESULTS.md
echo "PoC 03 terminé en $(( $(date +%s) - start )) s"
