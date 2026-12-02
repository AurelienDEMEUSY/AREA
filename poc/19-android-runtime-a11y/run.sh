#!/usr/bin/env bash
# PoC 19 - run the 5 PoC 10 APKs on a headless KVM Android emulator in Docker, measure runtime + accessibility.
# Usage: ./run.sh [expo rncli flutter kotlin capacitor]   Needs: docker, /dev/kvm. Non-interactive.
# Writes results/results.json and results/RESULTS.md (+ raw.json, dumps/, emulator.log).
set -euo pipefail
cd "$(dirname "$0")"
ROOT=$PWD
APPS=("$@"); [ $# -eq 0 ] && APPS=(expo rncli flutter kotlin capacitor)
P10=${P10:-$ROOT/../10-mobile-apk-build/results}
IMG=poc-19-emulator NAME=poc-19-emu
[ -e /dev/kvm ] || { echo "no /dev/kvm"; exit 1; }

mkdir -p results/apks
for fw in "${APPS[@]}"; do   # copy, never use PoC 10's files in place
  cp "$P10/$fw-warm/$fw.apk" "results/apks/$fw.apk"
  cp "$P10/$fw-warm/badging.txt" "results/apks/$fw.badging.txt"
done
sha256sum results/apks/*.apk > results/apks/SHA256SUMS

t0=$(date +%s)
docker build --progress=plain -t "$IMG" -f docker/emulator.Dockerfile docker > results/image-build.log 2>&1 || { tail -30 results/image-build.log; exit 1; }
echo "image_build_s=$(( $(date +%s) - t0 ))" > results/image.txt
docker image inspect -f 'image_size_bytes={{.Size}}' "$IMG" >> results/image.txt

docker rm -f "$NAME" >/dev/null 2>&1 || true
trap 'docker exec "$NAME" chown -R "$(id -u):$(id -g)" /results 2>/dev/null; docker rm -f "$NAME" >/dev/null 2>&1 || true' EXIT
docker run -d --name "$NAME" --device /dev/kvm --memory 6g \
  -v "$ROOT/scripts":/scripts:ro -v "$ROOT/results/apks":/apks:ro -v "$ROOT/results":/results \
  --entrypoint sleep "$IMG" infinity > /dev/null
docker exec "$NAME" rm -rf /results/dumps /results/raw.json /results/results.json /results/RESULTS.md  # files may be root-owned
docker exec "$NAME" bash /scripts/boot.sh
docker exec "$NAME" python3 /scripts/measure.py "${APPS[@]}"
docker exec "$NAME" python3 /scripts/analyze.py /results
