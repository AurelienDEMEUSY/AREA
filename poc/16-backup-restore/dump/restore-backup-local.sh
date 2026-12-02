#!/usr/bin/env bash
# Restauration en une commande : ./dump/restore-backup-local.sh [fichier]   (défaut : backups/backup-local/last/ le plus récent)
set -euo pipefail
cd "$(dirname "$0")"
docker compose up -d --wait db backup-local
F=${1:-$(docker compose exec -T backup-local sh -c 'ls -1 /backups/last/area-2*.sql.gz | tail -n 1')}
echo "restauration de $F"
docker compose exec -T backup-local sh -c "export PGHOST=\$POSTGRES_HOST PGUSER=\$POSTGRES_USER PGPASSWORD=\$POSTGRES_PASSWORD;
  dropdb --if-exists --force area && createdb area && gunzip -c '$F' | psql -X -q -v ON_ERROR_STOP=1 -d area"
