#!/usr/bin/env bash
# Part A: package managers. Same generated AREA monorepo installed by each candidate.
set -uo pipefail
source "$(dirname "$0")/env.sh"
PMS=${PMS:-"npm pnpm yarn-nm yarn-pnp bun"}

node "$ROOT/scripts/gen.mjs" "$W/base"

lockfile() { case $1 in npm) echo package-lock.json ;; pnpm) echo pnpm-lock.yaml ;; yarn-*) echo yarn.lock ;; bun) echo bun.lock ;; esac; }

prep() { # prep <pm> <dir>
  rm -rf "$2"; cp -r "$W/base" "$2"; cd "$2"
  case $1 in
    npm) sed -i 's/"workspace:\*"/"*"/' apps/*/package.json packages/*/package.json ;;  # npm has no workspace: protocol
    yarn-nm) printf 'nodeLinker: node-modules\nenableTelemetry: false\n' > .yarnrc.yml ;;
    yarn-pnp) printf 'nodeLinker: pnp\nenableTelemetry: false\n' > .yarnrc.yml ;;
  esac
}

clean_modules() { rm -rf node_modules apps/*/node_modules packages/*/node_modules .yarn .pnp.cjs .pnp.loader.mjs; }

install() { # install <pm> fresh|frozen  (cwd = workspace, cache = $PC)
  local frozen=$([ "$2" = frozen ] && echo 1)
  case $1 in
    npm) if [ -n "$frozen" ]; then npm ci --no-audit --no-fund --cache "$PC"; else npm install --no-audit --no-fund --cache "$PC"; fi ;;
    pnpm) pnpm install --store-dir "$PC/store" --cache-dir "$PC/cache" ${frozen:+--frozen-lockfile} $([ -z "$frozen" ] && echo --no-frozen-lockfile) ;;
    yarn-*) [ -f yarn.lock ] || touch yarn.lock   # an empty yarn.lock marks the project root
      YARN_GLOBAL_FOLDER=$PC YARN_ENABLE_GLOBAL_CACHE=true YARN_ENABLE_IMMUTABLE_INSTALLS=$([ -n "$frozen" ] && echo true || echo false) yarn install ${frozen:+--immutable} ;;
    bun) BUN_INSTALL_CACHE_DIR=$PC bun install ${frozen:+--frozen-lockfile} ;;
  esac
}

run_script() { # run_script <pm> <dir> <script>
  (cd "$2" && case $1 in npm) npm run "$3" ;; pnpm) pnpm run "$3" ;; yarn-*) yarn run "$3" ;; bun) bun run "$3" ;; esac)
}

pm_version() { case $1 in npm) npm -v ;; pnpm) pnpm -v ;; yarn-*) yarn -v ;; bun) bun -v ;; esac; }

for pm in $PMS; do
  echo "################ $pm"
  d=$W/pm-$pm; PC=$C/pm-$pm; lf=$(lockfile "$pm")
  prep "$pm" "$d"
  kv "pm/$pm/version" "$(pm_version "$pm" 2>/dev/null | tail -1)"
  ok=0
  # 1) clean install: no lockfile, no cache
  for i in $(seq "$RUNS"); do
    clean_modules; rm -f "$lf"; rm -rf "$PC"; [ "${pm%-*}" = yarn ] && touch yarn.lock
    tm "pm/$pm/clean" install "$pm" fresh && ok=1 && cp "$lf" "$W/$pm.$lf"
  done
  if [ $ok = 0 ]; then kv "pm/$pm/install" FAIL; cd "$ROOT"; continue; fi
  kv "pm/$pm/install" OK
  # 2) lockfile + cold cache
  for i in $(seq "$RUNS"); do
    clean_modules; rm -rf "$PC"; cp "$W/$pm.$lf" "$lf"
    tm "pm/$pm/lock-cold" install "$pm" frozen
  done
  # 3) lockfile + warm cache
  for i in $(seq "$RUNS"); do
    clean_modules; cp "$W/$pm.$lf" "$lf"
    tm "pm/$pm/lock-warm" install "$pm" frozen
  done
  # footprint of the last install (hard links counted once inside the project)
  paths=$(ls -d node_modules apps/*/node_modules packages/*/node_modules .yarn .pnp.cjs .pnp.loader.mjs 2>/dev/null)
  kv "pm/$pm/project_bytes" "$(du -scb $paths | tail -1 | cut -f1)"
  kv "pm/$pm/project_files" "$(find $paths -type f | wc -l)"
  kv "pm/$pm/cache_bytes" "$(du -sb "$PC" | cut -f1)"
  kv "pm/$pm/lockfile_lines" "$(wc -l < "$lf")"
  kv "pm/$pm/layout" "$( [ -d node_modules/.pnpm ] && echo isolated-pnpm || { [ -d node_modules/.bun ] && echo isolated-bun; } || { [ -f .pnp.cjs ] && echo pnp; } || echo hoisted)"
  # phantom dependency: packages/shared imports rxjs, declared only by apps/server
  out=$(cd packages/shared && if [ "$pm" = yarn-pnp ]; then yarn node phantom.mjs; else node phantom.mjs; fi 2>&1 | tail -1)
  kv "pm/$pm/phantom" "$out"
  # compatibility: builds through the package manager's own `run`
  tm "pm/$pm/build-shared" run_script "$pm" packages/shared build
  tm "pm/$pm/build-server" run_script "$pm" apps/server build && kv "pm/$pm/nest_build" "$(ls apps/server/dist/main.js >/dev/null 2>&1 && echo PASS || echo FAIL)" || kv "pm/$pm/nest_build" FAIL
  tm "pm/$pm/build-web" run_script "$pm" apps/web build && kv "pm/$pm/vite_build" PASS || kv "pm/$pm/vite_build" FAIL
  if tm "pm/$pm/expo-export" run_script "$pm" apps/mobile export && ls apps/mobile/dist/_expo/static/js/android/* >/dev/null 2>&1; then
    kv "pm/$pm/metro" PASS; kv "pm/$pm/metro_bundle_bytes" "$(du -cb apps/mobile/dist/_expo/static/js/android/* | tail -1 | cut -f1)"
  else kv "pm/$pm/metro" FAIL; fi
  cd "$ROOT"
  [ "${KEEP:-0}" = 1 ] || rm -rf "$d"   # ~1 GB per workspace
done
