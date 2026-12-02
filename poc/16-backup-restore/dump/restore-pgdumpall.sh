#!/usr/bin/env bash
# Restauration en une commande : ./dump/restore-pgdumpall.sh [fichier]   (défaut : la plus récente)
# Le dump contient DROP DATABASE/ROLE ... IF EXISTS puis tout le cluster ; quelques erreurs bénignes sont attendues
# (le rôle postgres connecté ne peut pas être supprimé/recréé).
set -euo pipefail
cd "$(dirname "$0")"
docker compose up -d --wait db dump
F=${1:-$(docker compose exec -T dump sh -c 'ls -1 /backups/pgdumpall/cluster-*.sql.gz | tail -n 1')}
echo "restauration de $F"
docker compose exec -T dump sh -c "gunzip -c '$F' | psql -X -q -d postgres" 2>&1 | grep 'ERROR' || true
