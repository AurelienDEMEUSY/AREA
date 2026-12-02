#!/usr/bin/env bash
# PoC 17 — reproduction non interactive (~4 min). Écrit results/results.json et results/RESULTS.md.
# Conteneurs/volumes poc-17-*, ports hôte 48010-48026 ; tout est supprimé à la fin (images conservées).
set -uo pipefail
cd "$(dirname "$0")"
APP="$PWD/src/app.mjs"
cleanup() { pkill -f "$APP" 2>/dev/null; docker compose down -v --remove-orphans >/dev/null 2>&1; }
trap cleanup EXIT
loc() { grep -cv -E '^\s*(#|//|$)' "$@" | awk -F: '{s+=$NF} END{print s}'; }
START=$(date +%s)
rm -rf results/raw results/logs; mkdir -p results/raw results/logs
npm ci --no-audit --no-fund --loglevel=error || exit 1
cleanup
docker compose up -d --wait db >/dev/null || exit 1
t=$(date +%s.%N)
docker exec -i poc-17-db psql -U postgres -d area -X -q -v ON_ERROR_STOP=1 < sql/schema.sql || exit 1
SEED_S=$(awk -v a="$t" -v b="$(date +%s.%N)" 'BEGIN{printf "%.1f", b-a}')
docker compose up -d sql-exporter prometheus grafana >/dev/null || exit 1
node src/bench.mjs > results/logs/bench.log 2>&1 || { echo "bench KO"; tail -40 results/logs/bench.log; exit 1; }
docker logs poc-17-sql-exporter > results/logs/sql-exporter.log 2>&1
jq -n --arg seed "$SEED_S" --arg total "$(( $(date +%s) - START ))" \
  --arg pg "$(docker exec poc-17-db psql -U postgres -Atc 'show server_version')" \
  --arg node "$(node --version)" \
  --arg prom "$(docker exec poc-17-prometheus prometheus --version 2>&1 | head -n 1)" \
  --arg sqlexp "$(docker exec poc-17-sql-exporter /bin/sql_exporter --version 2>&1 | head -n 1)" \
  --argjson digests "$(for i in postgres:18.7 burningalchemist/sql_exporter:0.24.14 prom/prometheus:v3.16.0 grafana/grafana:13.2.7; do docker image inspect "$i" --format '{{index .RepoDigests 0}}'; done | jq -R . | jq -s .)" \
  --argjson npm "$(node -e 'const l=require("./package-lock.json").packages;console.log(JSON.stringify(Object.fromEntries(["@prometheus-io/client","prom-client","@opentelemetry/sdk-metrics","@opentelemetry/exporter-prometheus","@opentelemetry/api","pg"].map(n=>[n,l["node_modules/"+n]?.version]))))')" \
  --argjson loc "$(jq -n --arg a "$(loc src/metrics/pgscrape.mjs)" --arg b "$(loc src/metrics/promclient.mjs)" --arg c "$(loc src/metrics/otel.mjs)" --arg d "$(loc sql_exporter/sql_exporter.yml sql_exporter/area.collector.yml)" '{pgscrape:($a|tonumber),promclient:($b|tonumber),otel:($c|tonumber),sqlexporter:($d|tonumber)}')" \
  '{seed_s:($seed|tonumber), total_s:($total|tonumber), postgres:$pg, node:$node, prometheus:$prom, sql_exporter:$sqlexp, image_digests:$digests, npm:$npm, loc:$loc}' > results/raw/meta.json
node src/report.mjs
echo "OK -> results/results.json, results/RESULTS.md"
