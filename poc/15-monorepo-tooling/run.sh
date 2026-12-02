#!/usr/bin/env bash
# PoC 15 — gestionnaires de paquets, orchestrateurs, lint/format pour le monorepo AREA. Non interactif.
# Usage : ./run.sh [pm] [runners] [lint]   (défaut : les trois). RUNS=3 par défaut, PMS="npm pnpm yarn-nm yarn-pnp bun".
# Écrit results/results.json et results/RESULTS.md. Caches privés dans .cache/ (les caches globaux ne sont pas touchés).
set -uo pipefail
cd "$(dirname "$0")"
PARTS=${*:-pm runners lint}
[ $# -eq 0 ] && rm -rf results/raw
mkdir -p results/raw/logs; touch results/raw/timings.tsv results/raw/facts.tsv
t0=$(date +%s)
for p in $PARTS; do
  # a partial re-run replaces only that part's lines
  pre=$(case $p in pm) echo '^pm/' ;; runners) echo '^runner/' ;; lint) echo '^(lint|fmt)/' ;; esac)
  [ -n "$pre" ] && for f in results/raw/timings.tsv results/raw/facts.tsv; do grep -Ev "$pre" "$f" > "$f.tmp"; mv "$f.tmp" "$f"; done
  case $p in
    pm) bash scripts/pm.sh ;;
    runners) bash scripts/runners.sh ;;
    lint) bash scripts/lint.sh ;;
    *) echo "partie inconnue : $p"; exit 2 ;;
  esac
done
printf 'total_s\t%s\n' "$(( $(date +%s) - t0 ))" >> results/raw/facts.tsv
node scripts/summarize.mjs
