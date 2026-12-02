#!/usr/bin/env bash
# Part C: lint/format time on the generated codebase + rule coverage on the seeded fixture.
set -uo pipefail
source "$(dirname "$0")/env.sh"
B=$W/bench
[ -d "$B/node_modules" ] || bash "$ROOT/scripts/bench-setup.sh"
cd "$B"
X=$B/node_modules/.bin
rm -rf apps/*/dist packages/*/dist
(cd packages/shared && "$X/tsc" -p tsconfig.build.json)   # type-aware rules need the built shared types
SRC="apps packages"
SEED=apps/web/seeds/seeded.tsx
prepass() { "$X/oxlint" $SRC; a=$?; "$X/eslint" -c eslint.typed-only.config.js $SRC; return $(( a | $? )); }

for t in eslint biome oxlint prettier oxfmt; do kv "lint/$t/version" "$("$X/$t" --version 2>&1 | grep -m1 -oE '[0-9]+\.[0-9]+\.[0-9]+')"; done
kv lint/tsgolint/version "$(node -p 'require("oxlint-tsgolint/package.json").version')"
kv lint/files "$(find $SRC -path '*/node_modules' -prune -o -path '*/dist' -prune -o \( -name '*.ts' -o -name '*.tsx' \) -print | wc -l)"
kv lint/lines "$(find $SRC -path '*/node_modules' -prune -o -path '*/dist' -prune -o \( -name '*.ts' -o -name '*.tsx' \) -print | xargs cat | wc -l)"

for i in $(seq "$RUNS"); do
  tm lint/eslint "$X/eslint" $SRC
  tm lint/biome "$X/biome" lint $SRC
  tm lint/oxlint "$X/oxlint" $SRC
  tm lint/oxlint-type-aware "$X/oxlint" --type-aware $SRC
  tm lint/oxlint+eslint-typed prepass
  tm fmt/prettier "$X/prettier" --check $SRC
  tm fmt/biome "$X/biome" format $SRC
  tm fmt/oxfmt "$X/oxfmt" --check $SRC
done

# Rule coverage on the seeded fixture (raw outputs parsed by summarize.mjs)
"$X/eslint" -f json "$SEED" > "$RAW/cov-eslint.json" 2>>"$RAW/logs/cov.log"
"$X/eslint" -c eslint.typed-only.config.js -f json "$SEED" > "$RAW/cov-eslint-typed.json" 2>>"$RAW/logs/cov.log"
"$X/biome" lint --reporter=github "$SEED" > "$RAW/cov-biome.txt" 2>>"$RAW/logs/cov.log"
"$X/oxlint" --format=github "$SEED" > "$RAW/cov-oxlint.txt" 2>>"$RAW/logs/cov.log"
"$X/oxlint" --type-aware --format=github "$SEED" > "$RAW/cov-oxlint-type-aware.txt" 2>>"$RAW/logs/cov.log"
cp "$SEED" "$RAW/seeded.tsx"
exit 0
