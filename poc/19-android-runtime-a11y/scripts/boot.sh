#!/usr/bin/env bash
# Inside the container: start the headless emulator, wait for full boot, prepare the device.
set -euo pipefail
T0=$(date +%s)
nohup emulator -avd poc19 -no-window -gpu swiftshader_indirect -no-audio -no-boot-anim -no-snapshot \
  -wipe-data -accel on -memory 3072 -cores 4 > /results/emulator.log 2>&1 &
adb wait-for-device
for _ in $(seq 1 180); do
  [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 2
done
[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] || { echo "boot timeout"; exit 1; }
echo "boot_s=$(( $(date +%s) - T0 ))" > /results/boot.txt
adb root >/dev/null; sleep 3; adb wait-for-device
for k in window_animation_scale transition_animation_scale animator_duration_scale; do
  adb shell settings put global $k 0
done
adb shell settings put system screen_off_timeout 1800000
adb shell svc power stayon true
adb shell wm dismiss-keyguard || true
sleep 10
echo "booted in $(( $(date +%s) - T0 )) s"
