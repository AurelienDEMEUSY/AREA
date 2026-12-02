# Shared settings, sourced by the other scripts. Pinned tool versions live here.
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
W=$ROOT/work            # generated workspaces (gitignored)
C=$ROOT/.cache          # private caches: never touches ~/.npm, ~/.bun, pnpm store or Yarn global folder
RAW=$ROOT/results/raw
RUNS=${RUNS:-3}
PNPM_V=12.25.1
YARN_V=4.19.0
export COREPACK_HOME=$C/corepack COREPACK_ENABLE_DOWNLOAD_PROMPT=0 COREPACK_ENABLE_STRICT=0 COREPACK_ENABLE_AUTO_PIN=0
export TURBO_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1 NX_NO_CLOUD=true NX_DAEMON=false NX_TUI=false NX_SKIP_NX_CACHE=false
export EXPO_NO_TELEMETRY=1 YARN_ENABLE_TELEMETRY=0 npm_config_update_notifier=false
mkdir -p "$W" "$C/bin" "$RAW/logs"
# corepack shims so that turbo/nx/scripts find `pnpm` and `yarn` on PATH with the pinned versions.
printf '#!/bin/sh\nexec corepack pnpm@%s "$@"\n' "$PNPM_V" > "$C/bin/pnpm"
printf '#!/bin/sh\nexec corepack yarn@%s "$@"\n' "$YARN_V" > "$C/bin/yarn"
chmod +x "$C/bin/pnpm" "$C/bin/yarn"
export PATH=$C/bin:$PATH

# tm <label> <cmd...> : runs cmd, appends "label<TAB>ms<TAB>exit" to timings.tsv, output to logs/<label>.log
tm() {
  local label=$1; shift
  local log=$RAW/logs/${label//\//_}.log t0 rc ms
  echo "=== $(date +%T) $*" >> "$log"
  t0=$(date +%s%N); "$@" >> "$log" 2>&1; rc=$?
  ms=$(( ($(date +%s%N) - t0) / 1000000 ))
  printf '%s\t%s\t%s\n' "$label" "$ms" "$rc" >> "$RAW/timings.tsv"
  echo "[$label] ${ms} ms exit=$rc"
  return $rc
}
# kv <key> <value> : one measured fact (size, pass/fail, version...)
kv() { printf '%s\t%s\n' "$1" "$2" >> "$RAW/facts.tsv"; echo "  $1 = $2"; }
