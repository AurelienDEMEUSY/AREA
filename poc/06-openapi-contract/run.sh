#!/usr/bin/env bash
# PoC 06 - OpenAPI contract: builds 6 implementations, exports/lints their specs, then runs
# Vitest+ajv, Prism proxy, Schemathesis and Dredd against the correct version and 3 drift variants.
# Requirements: Node 24, npm, uv, Docker, curl, jq. Host ports 44011-44026.
set -euo pipefail
cd "$(dirname "$0")"
ROOT=$(pwd)
START=$(date +%s)
rm -rf results/raw results/specs; mkdir -p results/raw results/specs
cat /proc/loadavg > results/raw/loadavg.txt

echo "== install"
for d in impls/nest-swagger impls/nest-zod impls/fastify-typebox impls/hono-zod-openapi impls/orpc contract-tests tools/dredd; do
  (cd "$d" && npm ci --no-audit --no-fund --loglevel=error) &
done
(cd impls/fastapi && uv venv -q --allow-existing -p 3.14 .venv && uv pip install -q -p .venv/bin/python -r requirements.txt) &
wait
(cd impls/nest-swagger && npx nest build) & (cd impls/nest-zod && npx nest build) & wait
docker pull -q stoplight/prism:5.15.10 >/dev/null
docker pull -q ghcr.io/schemathesis/schemathesis:v4.34.4 >/dev/null

jq -n --arg node "$(node -v)" --arg py "$(impls/fastapi/.venv/bin/python -V)" \
  --arg st "$(docker run --rm ghcr.io/schemathesis/schemathesis:v4.34.4 --version)" \
  --arg prism "$(docker run --rm stoplight/prism:5.15.10 --version)" \
  --arg redocly "$(cd contract-tests && npx redocly --version)" \
  --arg dredd "$(cd tools/dredd && npx dredd --version 2>/dev/null)" \
  '{node:$node, python:$py, schemathesis:$st, prism:$prism, redocly:$redocly, dredd:$dredd}' > results/raw/versions.json

echo "== contract runs (6 implementations in parallel)"
P=44011
for impl in nest-swagger nest-zod fastify-typebox hono-zod-openapi fastapi orpc; do
  scripts/run-impl.sh "$impl" "$P" $((P + 10)) &
  P=$((P + 1))
done
wait

node scripts/aggregate.mjs > /dev/null
echo "== done in $(( $(date +%s) - START ))s -> results/RESULTS.md"
