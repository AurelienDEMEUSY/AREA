#!/usr/bin/env bash
# PoC 01 — reproduces everything: build images, contract tests, benchmarks, results/, cleanup.
# Requires: Docker, python3 (stdlib only). Expected duration: ~15 min with cached images
# (12 candidates x ~70 s of load), + ~6-8 min the first time (Rust/Spring/.NET builds).
# Knobs: CANDIDATES="hono fastify" RUNS=3 DURATION=10s SERVER_CPUS=2-3 LOAD_CPUS=8-11
set -euo pipefail
cd "$(dirname "$0")"
cleanup() {
  docker ps -aq --filter 'name=^poc-01-' | xargs -r docker rm -f >/dev/null 2>&1 || true
  docker network rm poc-01-net >/dev/null 2>&1 || true
}
trap cleanup EXIT
docker pull -q ghcr.io/hatoo/oha:1.17.0 >/dev/null
python3 bench.py
