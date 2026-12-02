#!/usr/bin/env bash
# PoC 13 — reproduction non interactive (~1 min). Écrit results/results.json et results/RESULTS.md.
set -uo pipefail
cd "$(dirname "$0")"
C=poc-13-pg; PORT=46030
export PG_CONTAINER=$C PG_URL="postgres://postgres:poc@127.0.0.1:$PORT/postgres" API_PORT=46031
cleanup() { docker rm -f "$C" >/dev/null 2>&1 || true; }
trap cleanup EXIT
mkdir -p results/logs && rm -f results/*.json results/logs/*
npm ci --no-audit --no-fund --loglevel=error || exit 1
cleanup
# Mot de passe "poc" : conteneur jetable lié à 127.0.0.1 uniquement.
docker run -d --name "$C" -e POSTGRES_PASSWORD=poc -p 127.0.0.1:$PORT:5432 postgres:18 \
  -c log_statement=all -c shared_preload_libraries=pg_stat_statements -c pg_stat_statements.track=all >/dev/null || exit 1
for i in $(seq 60); do timeout 5 docker exec "$C" psql -U postgres -h 127.0.0.1 -Atc 'select 1' >/dev/null 2>&1 && break; sleep 1; done
docker image inspect postgres:18 --format '{{.Id}}' > results/postgres-image.txt
node --test test/*.test.mjs 2>&1 | tee results/tests.txt
node src/local-experiments.mjs > results/local.json || echo "local-experiments a échoué" >&2
node src/pg-experiments.mjs > results/pg.json || { echo "pg-experiments a échoué" >&2; rm -f results/pg.json; }
node src/report.mjs > /dev/null
echo "OK -> results/results.json, results/RESULTS.md"
