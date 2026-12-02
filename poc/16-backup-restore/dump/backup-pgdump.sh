#!/bin/sh
# pg_dump au format custom (compressé, restauration sélective possible), horodaté UTC, rétention 7 jours.
set -eu
[ -f /etc/pgenv ] && . /etc/pgenv
mkdir -p /backups/pgdump
f=/backups/pgdump/area-$(date -u +%Y%m%dT%H%M%SZ).dump
pg_dump -Fc -f "$f.part" && mv "$f.part" "$f"
find /backups/pgdump -name 'area-*.dump' -mtime +7 -delete
echo "$f"
