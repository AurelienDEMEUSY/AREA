#!/usr/bin/env bash
# Runs INSIDE the poc-10-<fw> image. /src = app source (read-only), /work = build volume,
# /cache = Gradle/npm/pub caches volume, /out = host results dir.
# Usage: container-build.sh <fw> <cold|warm>
set -euo pipefail
export LC_ALL=C.UTF-8
FW=$1 MODE=$2
OUT=/out/$FW-$MODE
mkdir -p "$OUT" /work
: > "$OUT/steps.tsv"
exec > >(tee "$OUT/build.log") 2>&1
trap 'chown -R "${HOST_UID:-0}:${HOST_GID:-0}" "$OUT"' EXIT

export GRADLE_USER_HOME=/cache/gradle npm_config_cache=/cache/npm PUB_CACHE=/cache/pub CI=1
export EXPO_NO_TELEMETRY=1 NEXT_TELEMETRY_DISABLED=1
# Memory caps (shared machine): override any project gradle.properties via GRADLE_USER_HOME.
mkdir -p "$GRADLE_USER_HOME"
cat > "$GRADLE_USER_HOME/gradle.properties" <<'EOF'
org.gradle.jvmargs=-Xmx3g -XX:MaxMetaspaceSize=1g -Dfile.encoding=UTF-8
org.gradle.workers.max=4
org.gradle.daemon=false
kotlin.compiler.execution.strategy=in-process
org.gradle.caching=true
EOF

step() { # step <name> <cmd...> : run and record wall-clock seconds
  local name=$1; shift; local t0=$EPOCHREALTIME rc=0
  echo "::step $name :: $*"
  "$@" || rc=$?
  awk -v n="$name" -v a="$t0" -v b="$EPOCHREALTIME" -v rc="$rc" \
    'BEGIN{printf "%s\t%.1f\t%s\n", n, b-a, (rc==0?"ok":"FAILED(rc=" rc ")")}' >> "$OUT/steps.tsv"
  [ "$rc" = 0 ] || exit "$rc"
}

cp -a /src/. /work/
cd /work
# Warm run = rebuild after a one-line source change, with every cache present.
if [ "$MODE" = warm ]; then
  case $FW in
    expo|rncli) echo "// warm $(date +%s)" >> App.tsx ;;
    capacitor) echo "// warm $(date +%s)" >> src/App.tsx ;;
    flutter) echo "// warm $(date +%s)" >> lib/main.dart ;;
    kotlin) echo "// warm $(date +%s)" >> app/src/main/java/com/area/poc/kotlin/MainActivity.kt ;;
  esac
fi

npm_install() { if [ -d node_modules ]; then echo "node_modules present"; else npm ci --no-audit --no-fund; fi; }

case $FW in
  expo)
    step npm_ci npm_install
    step expo_prebuild npx expo prebuild -p android --no-install
    step gradle_assembleRelease bash -c 'cd android && ./gradlew assembleRelease --console=plain'
    APK=android/app/build/outputs/apk/release/app-release.apk ;;
  rncli)
    step npm_ci npm_install
    step gradle_assembleRelease bash -c 'cd android && ./gradlew assembleRelease --console=plain'
    APK=android/app/build/outputs/apk/release/app-release.apk ;;
  capacitor)
    step npm_ci npm_install
    step vite_build npm run build
    [ -d android ] || step cap_add npx cap add android
    step cap_sync npx cap sync android
    step gradle_assembleRelease bash -c 'cd android && ./gradlew assembleRelease --console=plain'
    APK=android/app/build/outputs/apk/release/app-release-unsigned.apk ;;
  flutter)
    # android/ is regenerated from the official template (kept out of git).
    [ -d android ] || step flutter_create flutter create --platforms=android --org com.area.poc --project-name area_poc_flutter --no-pub .
    step flutter_pub_get flutter pub get
    step flutter_build_apk flutter build apk --release
    APK=build/app/outputs/flutter-apk/app-release.apk ;;
  kotlin)
    step gradle_assembleRelease ./gradlew assembleRelease --console=plain
    APK=app/build/outputs/apk/release/app-release-unsigned.apk ;;
  *) echo "unknown fw $FW"; exit 2 ;;
esac

# Signing: same strategy for every framework. A throw-away RSA keystore is generated in the
# container, then apksigner re-signs the Gradle output (replaces any debug signature).
# For real releases, mount a persistent keystore as a Docker secret instead (same command).
KS_PASS=$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n'); export KS_PASS
rm -f /tmp/release.jks
step keystore keytool -genkeypair -keystore /tmp/release.jks -alias area -keyalg RSA -keysize 2048 \
  -validity 10000 -storepass:env KS_PASS -keypass:env KS_PASS -dname "CN=AREA PoC $FW, O=Epitech, C=FR"
step apksigner_sign apksigner sign --ks /tmp/release.jks --ks-pass env:KS_PASS --out "$OUT/$FW.apk" "$APK"
rm -f "$OUT/$FW.apk.idsig"
apksigner verify --verbose --print-certs "$OUT/$FW.apk" > "$OUT/apksigner.txt" 2>&1 && echo ok > "$OUT/apksigner.status" || echo FAILED > "$OUT/apksigner.status"
aapt2 dump badging "$OUT/$FW.apk" > "$OUT/badging.txt" 2>&1 || true
# 16 KB page-size alignment of native libs (Play requirement since 2025-11).
zipalign -c -P 16 4 "$OUT/$FW.apk" > "$OUT/zipalign16k.txt" 2>&1 && echo ok > "$OUT/zipalign16k.status" || echo FAILED > "$OUT/zipalign16k.status"
unzip -l "$OUT/$FW.apk" | grep -oE 'lib/[^/]+/' | sort -u | tr -d '\n' > "$OUT/abis.txt" || true
stat -c %s "$OUT/$FW.apk" > "$OUT/apk.bytes"
echo "::done $FW $MODE"
