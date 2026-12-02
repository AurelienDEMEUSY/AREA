#!/usr/bin/env bash
# PoC 04 — reproduit tout depuis un clone propre : install, codegen Prisma, PostgreSQL 18 (healthcheck), tests, rapport, nettoyage.
# Variables optionnelles : ORMS=raw,drizzle,prisma,typeorm,kysely,mikroorm,sequelize KEYS=100 PAR=50 RUNS=3
set -euo pipefail
cd "$(dirname "$0")"
export DATABASE_URL=postgresql://postgres:poc@127.0.0.1:42010/poc

cleanup() { docker compose down -v --remove-orphans >/dev/null 2>&1 || true; rm -rf .mig .footprint; }
trap cleanup EXIT

npm ci --no-audit --no-fund --loglevel=error
npx prisma generate                       # seule étape de codegen parmi les candidats
mkdir -p results
{ echo "tsc $(npx tsc --version)"; npx tsc --noEmit -p . && echo "OK : 0 erreur"; } > results/tsc.txt 2>&1 || echo "ÉCHEC (voir ci-dessus)" >> results/tsc.txt
cleanup
docker compose up -d --wait               # postgres:18.7 + healthcheck pg_isready
start=$(date +%s)
node src/main.ts                          # (a) (b) (c) (e) -> results/main.json
node src/migrations.ts                    # (d) -> results/migrations.json + results/migrations/*.sql
node src/footprint.ts                     # (f) -> results/footprint.json
node src/report.ts                        # -> results/results.json + results/RESULTS.md
echo "PoC 04 terminé en $(( $(date +%s) - start )) s"
