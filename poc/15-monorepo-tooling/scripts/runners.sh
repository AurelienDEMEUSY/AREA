#!/usr/bin/env bash
# Part B: task runners. lint + test + build over the whole workspace, cold then cached (second run, no change).
set -uo pipefail
source "$(dirname "$0")/env.sh"
B=$W/bench
[ -d "$B/node_modules" ] || bash "$ROOT/scripts/bench-setup.sh"
cd "$B"
X=$B/node_modules/.bin
cold_reset() { rm -rf apps/*/dist packages/*/dist .turbo apps/*/.turbo packages/*/.turbo .nx node_modules/.cache apps/*/node_modules/.vite; }
r_none()  { for t in build lint test; do pnpm -r --workspace-concurrency=4 run $t || return 1; done; }
r_turbo() { "$X/turbo" run build lint test --concurrency=4 --output-logs=new-only; }
r_nx()    { "$X/nx" run-many -t build lint test --parallel=4 --outputStyle=static; }

kv runner/turbo/version "$("$X/turbo" --version)"
kv runner/nx/version "$("$X/nx" --version 2>/dev/null | grep -m1 -oE '[0-9]+\.[0-9]+\.[0-9]+')"
kv runner/turbo/config_loc "$(grep -cv '^\s*$' turbo.json)"
kv runner/nx/config_loc "$(grep -cv '^\s*$' nx.json)"
kv runner/none/config_loc 0
kv runner/turbo/install_bytes "$(du -scbL node_modules/turbo node_modules/.pnpm/@turbo+* 2>/dev/null | tail -1 | cut -f1)"
kv runner/nx/install_bytes "$(du -scbL node_modules/nx node_modules/.pnpm/@nx+* 2>/dev/null | tail -1 | cut -f1)"

for r in none turbo nx; do
  for i in $(seq "$RUNS"); do
    cold_reset
    tm "runner/$r/cold" "r_$r"
    tm "runner/$r/cached" "r_$r"
  done
done
# proof that the second run was served from cache
kv runner/turbo/cache_proof "$(grep -E 'Cached:' "$RAW/logs/runner_turbo_cached.log" | tail -1 | tr -s ' ')"
kv runner/nx/cache_proof "$(grep -oE 'Nx read the output from the cache[^.]*' "$RAW/logs/runner_nx_cached.log" | tail -1)"
