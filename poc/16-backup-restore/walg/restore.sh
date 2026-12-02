#!/usr/bin/env bash
# Restauration en une commande : ./walg/restore.sh ["2026-12-02 10:00:00+00"]
#   sans argument : jusqu'au dernier WAL archivé ; avec une heure : PITR (état juste avant la destruction).
set -euo pipefail
cd "$(dirname "$0")"
dc() { docker compose "$@"; }
W="wal-g --config /etc/wal-g/walg.json"
# Base encore vivante : on force l'archivage du segment WAL courant et on attend qu'il soit poussé.
if dc exec -T -u postgres db pg_isready -q 2>/dev/null; then
  seg=$(dc exec -T -u postgres db psql -Atc "select pg_walfile_name(pg_switch_wal())")
  for _ in $(seq 120); do
    [ "$(dc exec -T -u postgres db psql -Atc "select coalesce(last_archived_wal >= '$seg', false) from pg_stat_archiver")" = t ] && break
    sleep 0.5
  done
fi
dc stop db
dc run --rm --no-deps -T -u postgres -e TARGET="${1:-}" db bash -euc "
  mkdir -p \$PGDATA && chmod 700 \$PGDATA && find \$PGDATA -mindepth 1 -delete
  $W backup-fetch \$PGDATA LATEST
  sed -i '/^restore_command\|^recovery_target/d' \$PGDATA/postgresql.auto.conf
  echo \"restore_command = '$W wal-fetch %f %p'\" >> \$PGDATA/postgresql.auto.conf
  if [ -n \"\$TARGET\" ]; then
    echo \"recovery_target_time = '\$TARGET'\" >> \$PGDATA/postgresql.auto.conf
    echo \"recovery_target_action = 'promote'\" >> \$PGDATA/postgresql.auto.conf
  fi
  touch \$PGDATA/recovery.signal"
dc up -d --wait db
until [ "$(dc exec -T db psql -U postgres -Atc 'select pg_is_in_recovery()')" = f ]; do sleep 0.5; done
echo "restauration terminée"
