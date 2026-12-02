#!/usr/bin/env bash
# PoC 07 - API client codegen: starts the NestJS + nestjs-zod server of PoC 06, exports its spec,
# generates a client with 6 tools and measures them. Requirements: Node 24, npm, Docker, curl. Host port 44050.
set -euo pipefail
cd "$(dirname "$0")"
NESTZOD=../06-openapi-contract/impls/nest-zod
START=$(date +%s)
mkdir -p results

npm ci --no-audit --no-fund --loglevel=error
(cd "$NESTZOD" && npm ci --no-audit --no-fund --loglevel=error && npx nest build)
docker pull -q openapitools/openapi-generator-cli:v7.28.0 >/dev/null

if curl -s -o /dev/null http://127.0.0.1:44050; then echo "port 44050 already in use" >&2; exit 1; fi
(cd "$NESTZOD" && PORT=44050 exec node dist/main.js) > results/server.log 2>&1 &
SPID=$!
trap 'kill $SPID 2>/dev/null || true' EXIT
for _ in $(seq 1 100); do curl -sf http://127.0.0.1:44050/openapi.json -o openapi.json && break; sleep 0.2; done

node scripts/measure.mjs > /dev/null
echo "== done in $(( $(date +%s) - START ))s -> results/RESULTS.md"
