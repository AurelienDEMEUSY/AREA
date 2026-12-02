#!/usr/bin/env bash
# Restauration en une commande : ./dump/restore-pgdump.sh [fichier]   (défaut : la sauvegarde la plus récente)
# Recrée la base "area" (même si le volume a disparu) puis pg_restore.
set -euo pipefail
cd "$(dirname "$0")"
docker compose up -d --wait db dump
F=${1:-$(docker compose exec -T dump sh -c 'ls -1 /backups/pgdump/area-*.dump | tail -n 1')}
echo "restauration de $F"
docker compose exec -T dump sh -c "dropdb --if-exists --force area && createdb area && pg_restore --exit-on-error -d area '$F'"
