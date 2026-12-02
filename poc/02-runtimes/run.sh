#!/usr/bin/env bash
# PoC 02 — same Hono app + minimal NestJS 12 app on Node 22/24/26, Bun, Deno (official Docker images),
# plus pg / pg-boss / drizzle-orm checks against PostgreSQL 18 (host port 41050).
# Requires: Docker, python3 (stdlib only). Expected duration: ~7 min (5 runtimes x 2 apps x ~35 s of load + builds).
# Knobs: RUNS=3 DURATION=10s SERVER_CPUS=2-3 LOAD_CPUS=8-11
set -euo pipefail
cd "$(dirname "$0")"
cleanup() {
  docker ps -aq --filter 'name=^poc-02-' | xargs -r docker rm -f >/dev/null 2>&1 || true
  docker network rm poc-02-net >/dev/null 2>&1 || true
}
trap cleanup EXIT
for img in ghcr.io/hatoo/oha:1.17.0 postgres:18.7; do docker pull -q "$img" >/dev/null; done
python3 bench.py
