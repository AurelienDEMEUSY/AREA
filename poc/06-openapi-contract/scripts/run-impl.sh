#!/usr/bin/env bash
# Usage: run-impl.sh <impl> <app_port> <prism_port>
# For each variant (none + 3 drifts): start the server, export/lint the spec (none only),
# run Vitest+ajv, Vitest through a Prism proxy, and Schemathesis. Raw outputs go to results/raw/<impl>/<variant>/.
set -uo pipefail
IMPL=$1 PORT=$2 PPORT=$3
ROOT=$(cd "$(dirname "$0")/.." && pwd)
CT=$ROOT/contract-tests
PRISM_IMG=stoplight/prism:5.15.10
ST_IMG=ghcr.io/schemathesis/schemathesis:v4.34.4
ms() { date +%s%3N; }

start_server() {
  cd "$ROOT/impls/$IMPL"
  case $IMPL in
    nest-*) PORT=$PORT DRIFT=$1 exec node dist/main.js ;;
    fastapi) DRIFT=$1 exec .venv/bin/uvicorn main:app --host 127.0.0.1 --port "$PORT" --log-level warning ;;
    *) PORT=$PORT DRIFT=$1 exec node src/server.ts ;;
  esac
}

for V in none rename omit status409; do
  OUT=$ROOT/results/raw/$IMPL/$V; rm -rf "$OUT"; mkdir -p "$OUT"
  if curl -s -o /dev/null "http://127.0.0.1:$PORT"; then echo "port $PORT already in use" >&2; exit 1; fi
  start_server "$V" >"$OUT/server.log" 2>&1 &
  SPID=$!
  for _ in $(seq 1 100); do curl -sf "http://127.0.0.1:$PORT/openapi.json" -o /dev/null && break; sleep 0.2; done
  if [ "$V" = none ]; then
    curl -s "http://127.0.0.1:$PORT/openapi.json" | jq . > "$ROOT/results/specs/$IMPL.json"
    curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/docs" -L > "$OUT/docs_status.txt"
    (cd "$CT" && npx redocly lint "$ROOT/results/specs/$IMPL.json" --format=json > "$OUT/redocly-recommended.json" 2>/dev/null
     npx redocly lint "$ROOT/results/specs/$IMPL.json" --extends=minimal --format=json > "$OUT/redocly-minimal.json" 2>/dev/null)
  fi

  # Runtime behaviour under drift: what does the server actually send for an existing workflow?
  curl -s -o "$OUT/get_wf1.body" -w '%{http_code}' "http://127.0.0.1:$PORT/workflows/wf_1" > "$OUT/get_wf1.status"

  # 1. Vitest + ajv
  T0=$(ms); (cd "$CT" && API_URL=http://127.0.0.1:$PORT CONTRACT_MODE=ajv npx vitest run contract.test.ts --reporter=json --outputFile="$OUT/vitest.json" >/dev/null 2>&1); echo $(( $(ms) - T0 )) > "$OUT/vitest.ms"

  # 2. Prism proxy (same scenarios, traffic through the proxy). -m false: multiprocess mode crashes in 5.15.10 (cluster.isPrimary undefined)
  T0=$(ms)
  docker run -d --rm --name "poc-06-prism-$IMPL" --network host $PRISM_IMG proxy -m false -h 127.0.0.1 -p "$PPORT" \
    "http://127.0.0.1:$PORT/openapi.json" "http://127.0.0.1:$PORT" >/dev/null
  for _ in $(seq 1 120); do curl -s -o /dev/null "http://127.0.0.1:$PPORT/me" && break; sleep 0.5; done
  (cd "$CT" && API_URL=http://127.0.0.1:$PORT TARGET_URL=http://127.0.0.1:$PPORT CONTRACT_MODE=prism npx vitest run contract.test.ts --reporter=json --outputFile="$OUT/prism.json" >/dev/null 2>&1)
  docker logs "poc-06-prism-$IMPL" > "$OUT/prism.log" 2>&1; docker rm -f "poc-06-prism-$IMPL" >/dev/null 2>&1
  echo $(( $(ms) - T0 )) > "$OUT/prism.ms"

  # 3. Schemathesis, all checks, fixed seed
  T0=$(ms)
  docker run --rm --name "poc-06-st-$IMPL-$V" --network host --user "$(id -u):$(id -g)" -v "$OUT:/out" $ST_IMG run \
    "http://127.0.0.1:$PORT/openapi.json" --checks all -H 'Authorization: Bearer secret-token' \
    --max-examples 30 --seed 42 --report junit --report-junit-path /out/schemathesis.xml > "$OUT/schemathesis.txt" 2>&1
  echo $? > "$OUT/schemathesis.exit"; echo $(( $(ms) - T0 )) > "$OUT/schemathesis.ms"

  # 4. Dredd (archived project): best effort
  T0=$(ms)
  (cd "$ROOT/tools/dredd" && timeout 120 npx dredd "$ROOT/results/specs/$IMPL.json" "http://127.0.0.1:$PORT" --reporter=xunit --output="$OUT/dredd.xml" > "$OUT/dredd.txt" 2>&1)
  echo $? > "$OUT/dredd.exit"; echo $(( $(ms) - T0 )) > "$OUT/dredd.ms"

  kill $SPID 2>/dev/null; wait $SPID 2>/dev/null
done
