#!/usr/bin/env bash
# Builds work/bench: the generated monorepo + every task-runner and lint/format candidate, installed with pnpm.
set -euo pipefail
source "$(dirname "$0")/env.sh"
B=$W/bench
node "$ROOT/scripts/gen.mjs" "$B"
cp "$ROOT"/configs/{*.js,*.json,.oxlintrc.json,.prettierrc.json,.oxfmtrc.json,.prettierignore} "$B"/
node -e '
const fs = require("fs"); const f = process.argv[1]; const p = JSON.parse(fs.readFileSync(f));
p.packageManager = "pnpm@" + process.argv[2];   // turbo 2 refuses to run without it
Object.assign(p.devDependencies, {
  turbo: "2.11.13", nx: "24.1.0",
  eslint: "10.16.0", "@eslint/js": "10.0.1", "typescript-eslint": "8.74.0", globals: "17.15.0",
  "eslint-plugin-react-hooks": "7.1.1", "eslint-plugin-jsx-a11y": "6.10.2",
  prettier: "3.10.1", "@biomejs/biome": "2.6.9", oxlint: "1.96.0", "oxlint-tsgolint": "7.0.2009", oxfmt: "0.81.0",
});
fs.writeFileSync(f, JSON.stringify(p, null, 2) + "\n");' "$B/package.json" "$PNPM_V"
cd "$B"
git init -q .   # turbo/nx/biome hash and ignore files through git; nothing is committed
pnpm install --store-dir "$C/pm-pnpm/store" --cache-dir "$C/pm-pnpm/cache" --no-frozen-lockfile > "$RAW/logs/bench-install.log" 2>&1
B=$B; export B
