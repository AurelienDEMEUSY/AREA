#!/usr/bin/env bash
# PoC 11 — reproduction non interactive (~5 min). Écrit results/results.json et results/RESULTS.md.
set -uo pipefail
cd "$(dirname "$0")"
KC=poc-11-keycloak; PG=poc-11-pg
export PG_URL="postgres://postgres:poc@127.0.0.1:46040/postgres"
cleanup() { docker rm -f "$KC" "$PG" >/dev/null 2>&1 || true; }
trap cleanup EXIT
mkdir -p results && rm -f results/*
npm ci --no-audit --no-fund --loglevel=error || exit 1
cleanup
node src/keycloak-realm.mjs > keycloak/realm-area.json
# Identifiants factices, conteneurs jetables liés à 127.0.0.1 uniquement.
docker run -d --name "$KC" -p 127.0.0.1:46080:8080 -v "$PWD/keycloak:/opt/keycloak/data/import:ro,Z" \
  -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=poc-admin quay.io/keycloak/keycloak:latest start-dev --import-realm >/dev/null
docker run -d --name "$PG" -e POSTGRES_PASSWORD=poc -p 127.0.0.1:46040:5432 postgres:18 >/dev/null
for i in $(seq 60); do timeout 5 docker exec "$PG" psql -U postgres -h 127.0.0.1 -Atc 'select 1' >/dev/null 2>&1 && break; sleep 1; done
IDPS=panva; KEYCLOAK=0
for i in $(seq 150); do curl -sf -m 2 http://127.0.0.1:46080/realms/area/.well-known/openid-configuration >/dev/null && { IDPS=panva,keycloak; KEYCLOAK=1; break; }; sleep 1; done
[ "$KEYCLOAK" = 1 ] || echo "Keycloak indisponible : scénarios limités à oidc-provider" >&2
docker exec "$KC" /opt/keycloak/bin/kc.sh --version 2>/dev/null | head -1 > results/keycloak-version.txt || true
export IDPS KEYCLOAK
node --test --test-concurrency=1 test/*.test.mjs 2>&1 | grep -v '^oidc-provider' | tee results/tests.txt
node src/run-all.mjs 2> >(grep -v '^oidc-provider' >&2)
node src/report.mjs > /dev/null
echo "OK -> results/results.json, results/RESULTS.md"
