#!/usr/bin/env bash
# PoC 19 extension: what does TalkBack actually SPEAK in the 5 apps?
# Installs eSpeak NG (pinned APK) as the TTS engine, turns on TalkBack verbose logging, walks every screen
# with "next item" gestures and records each utterance. Usage: scripts/talkback.sh [expo rncli flutter kotlin capacitor]
# Needs the poc-19-emulator image (./run.sh builds it) and results/apks/. Writes results/talkback/ only.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD OUT=$PWD/results/talkback NAME=poc-19-tb IMG=poc-19-emulator
ESPEAK_URL=https://github.com/espeak-ng/espeak-ng/releases/download/1.52.0/espeak-1.52.0-signed.apk
ESPEAK_SHA=741b46abf84d843f9b0cce80136f60ffee9b9fe591601b9701aa2a9ff99c9ddf
[ -e /dev/kvm ] || { echo "no /dev/kvm"; exit 1; }
docker image inspect "$IMG" >/dev/null || { echo "build the image first: ./run.sh"; exit 1; }
power() { echo "$1 $(date +%FT%T) profile=$(powerprofilesctl get 2>/dev/null || echo unknown) cpu_avg_mhz=$(awk '/MHz/{s+=$4;n++}END{printf "%.0f",s/n}' /proc/cpuinfo)" >> "$OUT/host.txt"; }

mkdir -p "$OUT/tts"; : > "$OUT/host.txt"
[ "$(powerprofilesctl get 2>/dev/null)" != power-saver ] || { echo "host in power-saver: refusing to measure"; exit 1; }
power start
apk=$OUT/tts/espeak-1.52.0-signed.apk
[ -f "$apk" ] || curl -fsSLo "$apk" "$ESPEAK_URL"
echo "$ESPEAK_SHA  $apk" | sha256sum -c -   # pinned: refuse any other binary

docker rm -f "$NAME" >/dev/null 2>&1 || true
trap 'docker exec "$NAME" chown -R "$(id -u):$(id -g)" /results 2>/dev/null; docker rm -f "$NAME" >/dev/null 2>&1 || true' EXIT
docker run -d --name "$NAME" --device /dev/kvm --memory 6g \
  -v "$ROOT/scripts":/scripts:ro -v "$ROOT/results/apks":/apks:ro -v "$OUT":/results \
  --entrypoint sleep "$IMG" infinity > /dev/null
t0=$(date +%s)
docker exec "$NAME" bash /scripts/boot.sh
docker exec "$NAME" python3 /scripts/talkback.py "$@"
power end
echo "total_s=$(( $(date +%s) - t0 ))" | tee -a "$OUT/host.txt"
