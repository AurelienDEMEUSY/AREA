#!/usr/bin/env bash
# Restauration en une commande : ./pgbackrest/restore.sh ["2026-12-02 10:00:00+00"]
#   sans argument : jusqu'au dernier WAL archivé ; avec une heure : PITR (état juste avant la destruction).
set -euo pipefail
cd "$(dirname "$0")"
dc() { docker compose "$@"; }
# Base encore vivante : `check` force un changement de segment WAL et attend qu'il soit archivé.
if dc exec -T -u postgres db pg_isready -q 2>/dev/null; then dc exec -T -u postgres db pgbackrest --stanza=area check; fi
dc stop db
if [ -n "${1:-}" ]; then target=(--type=time "--target=$1" --target-action=promote); else target=(--type=default); fi
dc run --rm --no-deps -T -u postgres db pgbackrest --stanza=area --delta "${target[@]}" restore
dc up -d --wait db
until [ "$(dc exec -T db psql -U postgres -Atc 'select pg_is_in_recovery()')" = f ]; do sleep 0.5; done
echo "restauration terminée"
