#!/bin/sh
# pg_dumpall (rôles + toutes les bases) en SQL gzip, horodaté UTC, rétention 7 jours.
set -eu -o pipefail
[ -f /etc/pgenv ] && . /etc/pgenv
mkdir -p /backups/pgdumpall
f=/backups/pgdumpall/cluster-$(date -u +%Y%m%dT%H%M%SZ).sql.gz
pg_dumpall -l postgres --clean --if-exists | gzip -1 > "$f.part" && mv "$f.part" "$f"
find /backups/pgdumpall -name 'cluster-*.sql.gz' -mtime +7 -delete
echo "$f"
