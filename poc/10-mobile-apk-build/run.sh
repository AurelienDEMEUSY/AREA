#!/usr/bin/env bash
# PoC 10 - reproducible Android APK builds in Docker.
# Usage: ./run.sh expo|flutter|kotlin|capacitor|rncli|all   (several names allowed)
# Needs: docker, bash, python3. Writes results/results.json and results/RESULTS.md.
set -euo pipefail
cd "$(dirname "$0")"
ROOT=$PWD
ALL=(expo flutter kotlin capacitor rncli)
[ $# -eq 0 ] && { echo "usage: $0 expo|flutter|kotlin|capacitor|rncli|all"; exit 2; }
TARGETS=("$@"); [ "$1" = all ] && TARGETS=("${ALL[@]}")
MEM_LIMIT=${MEM_LIMIT:-8g}      # hard cap per build container
MIN_FREE_GB=${MIN_FREE_GB:-6}   # wait until this much RAM is available before a build
mkdir -p results

src_dir() { case $1 in expo) echo apps/expo-app ;; *) echo "apps/$1" ;; esac; }

wait_for_memory() {
  for _ in $(seq 1 60); do
    local avail; avail=$(awk '/MemAvailable/{print int($2/1048576)}' /proc/meminfo)
    echo "[mem] available=${avail}GiB (need ${MIN_FREE_GB})"; free -g | sed -n 2p
    [ "$avail" -ge "$MIN_FREE_GB" ] && return 0; sleep 30
  done
  echo "not enough free memory, aborting"; exit 1
}

# Samples container memory every ~2 s, prints the peak in MiB when the container stops.
sample_peak() {
  local name=$1 peak=0 v
  while [ "$(docker inspect -f '{{.State.Running}}' "$name" 2>/dev/null)" = true ]; do
    v=$(docker stats --no-stream --format '{{.MemUsage}}' "$name" 2>/dev/null | awk '{
      n=$1; u=n; gsub(/[0-9.]/,"",u); gsub(/[^0-9.]/,"",n);
      m=(u=="GiB")?n*1024:(u=="MiB")?n:(u=="KiB")?n/1024:0; printf "%d", m}')
    [ -n "$v" ] && [ "$v" -gt "$peak" ] && peak=$v
    sleep 2
  done
  echo "$peak"
}

build_one() { # build_one <fw> <cold|warm>
  local fw=$1 mode=$2 name="poc-10-$1-build" t0 rc=0 peak
  wait_for_memory
  docker rm -f "$name" >/dev/null 2>&1 || true
  rm -rf "results/$fw-$mode"
  t0=$(date +%s)
  docker run -d --name "$name" --memory "$MEM_LIMIT" \
    -e HOST_UID="$(id -u)" -e HOST_GID="$(id -g)" \
    -v "$ROOT/$(src_dir "$fw")":/src:ro -v "$ROOT/scripts":/scripts:ro -v "$ROOT/results":/out \
    -v "poc-10-$fw-work":/work -v "poc-10-$fw-cache":/cache \
    "poc-10-$fw" "$fw" "$mode" >/dev/null
  peak=$(sample_peak "$name")
  rc=$(docker wait "$name")
  printf 'total_s=%s\nexit_code=%s\npeak_mem_mib=%s\noom_killed=%s\n' "$(( $(date +%s) - t0 ))" "$rc" "$peak" \
    "$(docker inspect -f '{{.State.OOMKilled}}' "$name")" > "results/$fw-$mode.run"
  docker rm -f "$name" >/dev/null
  echo "[$fw/$mode] exit=$rc total=$(( $(date +%s) - t0 ))s peak=${peak}MiB"
  return "$rc"
}

for fw in "${TARGETS[@]}"; do
  echo "=================== $fw ==================="
  t0=$(date +%s)
  if docker build -t "poc-10-$fw" -f "docker/$fw.Dockerfile" docker/ > "results/image-$fw.log" 2>&1; then irc=0; else irc=$?; fi
  printf 'image_build_s=%s\nimage_exit=%s\nimage_bytes=%s\ndockerfile_steps=%s\n' "$(( $(date +%s) - t0 ))" "$irc" \
    "$(docker image inspect -f '{{.Size}}' "poc-10-$fw" 2>/dev/null || echo 0)" \
    "$(grep -cE '^(FROM|RUN|COPY|ADD|ENV|ARG|WORKDIR|USER|ENTRYPOINT|CMD)\b' "docker/$fw.Dockerfile")" > "results/$fw-image.run"
  [ "$irc" = 0 ] || { echo "image build failed, see results/image-$fw.log"; continue; }
  # Cold = no Gradle/npm/pub cache, no previous build output.
  docker volume rm -f "poc-10-$fw-work" "poc-10-$fw-cache" >/dev/null
  if build_one "$fw" cold; then build_one "$fw" warm || true; fi
done

python3 scripts/summarize.py
