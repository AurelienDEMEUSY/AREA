#!/usr/bin/env bash
# PoC 16 — reproduction non interactive (~10 min). Écrit results/results.json et results/RESULTS.md.
# Conteneurs/volumes préfixés poc-16-, port hôte 48000 ; tout est supprimé à la fin (les images sont conservées).
set -uo pipefail
cd "$(dirname "$0")"
ROOT=$PWD
KV=results/raw/kv.tsv
KEY=$(openssl rand -hex 32)                       # clé de chiffrement du jeu de données, jamais écrite sur disque
KNOWN='ya29.a0POC16-known-plaintext-token-DO-NOT-LEAK'
CONTROL='evaluator.control@area.test'             # témoin positif : valeur en clair présente en base
export PG_URL=postgres://postgres:poc@127.0.0.1:48000/area

now() { date +%s.%N; }
since() { awk -v a="$1" -v b="$(now)" 'BEGIN{printf "%.2f", b-a}'; }
put() { printf '%s\t%s\t%s\n' "$1" "$2" "$3" >> "$KV"; echo "  [$1] $2 = $3"; }
dc() { docker compose -f "$STACK/compose.yml" "$@"; }
psqlc() { dc exec -T db psql -U postgres -d area -X -At "$@"; }
verify() { dc exec -T db psql -U postgres -d area -X -At -v ON_ERROR_STOP=1 -v token_key="$KEY" -v known_token="$KNOWN" -f - < sql/verify.sql 2>&1 | tail -n 1; }
destroy() { psqlc -c "TRUNCATE users, workflows, executions, oauth_tokens CASCADE; DROP SCHEMA pgboss CASCADE;" >/dev/null; }
loc() { grep -cv -E '^\s*(#|--|$)' "$@" | awk -F: '{s+=$NF} END{print s}'; }
block() { awk -v s="  $2:" '$0==s{p=1;print;next} p&&/^(  )?[a-z]/{p=0} p' "$1"; }
scan() {  # stdin = contenu décompressé de la sauvegarde ; compte le témoin en clair et le jeton connu
  local out; out=$(grep -a -o -F -e "$CONTROL" -e "$KNOWN" | sort | uniq -c)
  put "$1" grep_control_hits "$(awk -v s="$CONTROL" '$2==s{print $1}' <<<"$out" | grep . || echo 0)"
  put "$1" grep_token_plaintext_hits "$(awk -v s="$KNOWN" '$2==s{print $1}' <<<"$out" | grep . || echo 0)"
}
seed() {
  dc exec -T db psql -U postgres -d area -X -q -v ON_ERROR_STOP=1 -v token_key="$KEY" -v known_token="$KNOWN" -f - < sql/schema.sql || return 1
  node src/boss.mjs seed
}
check_restore() {  # $1 candidat, $2 empreinte avant destruction
  local after; after=$(verify)
  echo "$after" > "results/logs/verify-$1.json"
  if [ "$after" = "$2" ] && grep -q '"known_token_decrypts" : true' <<<"$after"; then put "$1" restore_data_identical true; else put "$1" restore_data_identical false; fi
  if node src/boss.mjs check >> "results/logs/boss-$1.log" 2>&1; then put "$1" product_pgboss_fetch_ok true; else put "$1" product_pgboss_fetch_ok false; fi
}
crash_test() {  # $1 candidat, $2 nb de secondes d'écritures avant le crash, $3 commande de restauration
  local c=$1 ref; ref=$(date +%s.%N)
  for i in $(seq "$2"); do psqlc -c "insert into pitr_marker(label) values ('crash-$c-$i')" >/dev/null; sleep 1; done
  local crash; crash=$(date +%s.%N)
  dc kill db >/dev/null 2>&1; dc rm -f db >/dev/null 2>&1; docker volume rm "poc-16-${STACK}_pgdata" >/dev/null
  local t rc; t=$(now); $3 > "results/logs/crash-restore-$c.log" 2>&1; rc=$?; put "$c" crash_restore_exit $rc; put "$c" crash_restore_s "$(since "$t")"
  put "$c" crash_markers_written "$2"
  [ $rc -eq 0 ] || return  # restauration en échec : pas de mesure de perte
  local surv last; surv=$(psqlc -c "select count(*) from pitr_marker where label like 'crash-$c-%'")
  last=$(psqlc -c "select coalesce(extract(epoch from max(at)), 0) from pitr_marker where label like 'crash-$c-%'")
  put "$c" crash_markers_survived "${surv:-0}"
  put "$c" crash_data_loss_window_s "$(awk -v c="$crash" -v l="${last:-0}" -v r="$ref" 'BEGIN{x=(l>r?l:r); printf "%.1f", c-x}')"
}
wait_new_backup() {  # $1 candidat, $2 commande qui affiche la dernière sauvegarde, $3 délai max (s), $4 valeur avant activation du cron
  local n t=$T_CRON  # attente mesurée depuis l'activation du cron
  for _ in $(seq "$3"); do n=$(eval "$2"); [ -n "$n" ] && [ "$n" != "$4" ] && break; sleep 1; done
  if [ -n "$n" ] && [ "$n" != "$4" ]; then put "$1" scheduled_backup_observed true; put "$1" scheduled_backup_wait_s "$(since "$t")"; put "$1" scheduled_backup_name "$n"
  else put "$1" scheduled_backup_observed false; fi
}

cleanup() {
  for s in dump pgbackrest walg; do docker compose -f "$s/compose.yml" down -v --remove-orphans >/dev/null 2>&1; done
  docker run --rm -v "$ROOT:/w" postgres:18.7 rm -rf /w/backups >/dev/null 2>&1
}
trap cleanup EXIT
START=$(now)
rm -rf results/raw results/logs; mkdir -p results/raw results/logs
npm ci --no-audit --no-fund --loglevel=error || exit 1
cleanup
mkdir -p backups/{pgdump,pgdumpall,backup-local,pgbackrest,walg} && chmod -R 777 backups

# ---------------------------------------------------------------- sauvegardes logiques
STACK=dump
echo "== pile dump (pg_dump, pg_dumpall, postgres-backup-local)"
dc up -d --wait db dump backup-local || exit 1
t=$(now); seed > results/logs/seed-dump.log 2>&1 || { echo "seed KO"; cat results/logs/seed-dump.log; exit 1; }
put dataset seed_s "$(since "$t")"
put dataset db_bytes "$(psqlc -c "select pg_database_size('area')")"
put dataset rows "$(psqlc -c "select (select count(*) from users)||' users, '||(select count(*) from oauth_tokens)||' tokens, '||(select count(*) from workflows)||' workflows, '||(select count(*) from executions)||' executions, '||(select count(*) from pgboss.job)||' pg-boss jobs'")"
put versions postgres "$(psqlc -c 'show server_version')"
put versions pg_dump_sidecar "$(dc exec -T dump pg_dump --version)"
put versions pg_dump_backup_local "$(dc exec -T backup-local pg_dump --version)"
for img in postgres:18.7 postgres:18.7-alpine prodrigestivill/postgres-backup-local:18-debian-d257e5d; do
  put versions "image $img" "$(docker image inspect "$img" --format '{{index .RepoDigests 0}}')"
done

for c in pgdump pgdumpall backup-local; do
  echo "-- $c"
  put "$c" containers 2
  case $c in
    pgdump) put $c config_loc $(( $(block dump/compose.yml dump | loc -) + $(loc dump/backup-pgdump.sh dump/restore-pgdump.sh) ));;
    pgdumpall) put $c config_loc $(( $(block dump/compose.yml dump | loc -) + $(loc dump/backup-pgdumpall.sh dump/restore-pgdumpall.sh) ));;
    backup-local) put $c config_loc $(( $(block dump/compose.yml backup-local | loc -) + $(loc dump/restore-backup-local.sh) ));;
  esac
  snap=$(verify); echo "$snap" > "results/logs/snapshot-$c.json"
  t=$(now)
  case $c in
    pgdump) f=$(dc exec -T dump /scripts/backup-pgdump.sh); svc=dump;;
    pgdumpall) f=$(dc exec -T dump /scripts/backup-pgdumpall.sh); svc=dump;;
    backup-local) dc exec -T backup-local /backup.sh > results/logs/backup-local.log 2>&1
                  f=$(dc exec -T backup-local sh -c 'ls -1 /backups/last/area-2*.sql.gz | tail -n 1'); svc=backup-local;;
  esac
  put "$c" backup_s "$(since "$t")"
  put "$c" backup_file "$f"
  put "$c" backup_bytes "$(dc exec -T $svc stat -c %s "$f")"
  if [ $c = pgdump ]; then dc exec -T dump pg_restore -f - "$f" | scan $c; else dc exec -T $svc gunzip -c "$f" | scan $c; fi
  psqlc -c "insert into pitr_marker(label) values ('after-backup-$c')" >/dev/null
  destroy
  t=$(now); ./dump/restore-$c.sh > "results/logs/restore-$c.log" 2>&1; put "$c" restore_exit $?
  put "$c" restore_s "$(since "$t")"
  put "$c" restore_error_lines "$(grep -c ERROR "results/logs/restore-$c.log")"
  check_restore "$c" "$snap"
  put "$c" write_after_backup_kept "$(psqlc -c "select count(*) > 0 from pitr_marker where label = 'after-backup-$c'")"
done

echo "-- crash + perte du volume (pg_dump)"
dc exec -T dump /scripts/backup-pgdump.sh >/dev/null
crash_test pgdump 5 ./dump/restore-pgdump.sh

echo "-- planification (cron chaque minute / @every 20s)"
L_PD="dc exec -T dump sh -c 'ls /backups/pgdump/*.dump | tail -n 1'"
L_PDA="dc exec -T dump sh -c 'ls /backups/pgdumpall/*.sql.gz | tail -n 1'"
L_BL="dc exec -T backup-local sh -c 'ls /backups/last/area-2*.sql.gz | tail -n 1'"
n_pd=$(eval "$L_PD"); n_pda=$(eval "$L_PDA"); n_bl=$(eval "$L_BL")
T_CRON=$(now); CRON_SCHEDULE='* * * * *' CRON_JOB='/scripts/backup-pgdump.sh && /scripts/backup-pgdumpall.sh' dc up -d dump >/dev/null 2>&1
BL_SCHEDULE='@every 20s' dc up -d backup-local >/dev/null 2>&1
wait_new_backup backup-local "$L_BL" 60 "$n_bl"
wait_new_backup pgdump "$L_PD" 75 "$n_pd"
wait_new_backup pgdumpall "$L_PDA" 30 "$n_pda"
put dump backups_listing "$(dc exec -T dump sh -c 'ls /backups/pgdump /backups/pgdumpall' | tr '\n' ' ')"
dc down -v >/dev/null 2>&1

# ---------------------------------------------------------------- sauvegardes physiques + WAL
for c in pgbackrest walg; do
  STACK=$c
  echo "== pile $c"
  t=$(now); dc build > "results/logs/build-$c.log" 2>&1 || { echo "build KO"; tail -20 "results/logs/build-$c.log"; exit 1; }
  put "$c" image_build_s "$(since "$t")"
  dc up -d --wait db > /dev/null || exit 1
  put "$c" containers 2
  put "$c" config_loc "$(loc image/Dockerfile $c/compose.yml $c/restore.sh $( [ $c = pgbackrest ] && echo pgbackrest/pgbackrest.conf || echo walg/walg.json ))"
  if [ $c = pgbackrest ]; then
    put versions pgbackrest "$(dc exec -T db pgbackrest version)"
    dc exec -T -u postgres db pgbackrest --stanza=area stanza-create > results/logs/stanza.log 2>&1 || { cat results/logs/stanza.log; exit 1; }
    backup() { dc exec -T -u postgres db pgbackrest --stanza=area --type=full backup; }
    last() { dc exec -T -u postgres db pgbackrest --stanza=area info --output=json | jq -r '.[0].backup[-1].label // empty'; }
    basesize() { dc exec -T -u postgres db pgbackrest --stanza=area info --output=json | jq '.[0].backup[-1].info.repository.delta'; }
    unpack='*.zst) zstd -dcq "$f";;'
  else
    put versions wal-g "$(dc exec -T db wal-g --version | head -n 1)"
    backup() { dc exec -T -u postgres db wal-g --config /etc/wal-g/walg.json backup-push /var/lib/postgresql/18/docker; }
    last() { dc exec -T -u postgres db wal-g --config /etc/wal-g/walg.json backup-list --json 2>/dev/null | jq -r '.[-1].backup_name // empty' 2>/dev/null; }
    basesize() { dc exec -T -u postgres db wal-g --config /etc/wal-g/walg.json backup-list --detail --json 2>/dev/null | jq '.[-1].compressed_size'; }
    unpack='*.lz4) lz4 -dcq "$f";;'
  fi
  seed > "results/logs/seed-$c.log" 2>&1 || { echo "seed KO"; tail "results/logs/seed-$c.log"; exit 1; }
  t=$(now); backup > "results/logs/backup-$c.log" 2>&1; put "$c" backup_exit $?
  put "$c" backup_s "$(since "$t")"
  put "$c" backup_bytes "$(dc exec -T db du -sb /backups/$c | cut -f1)"
  put "$c" backup_base_bytes "$(basesize)"
  put "$c" backup_label "$(last)"
  # Scénario évaluateur : écriture après la sauvegarde de base, puis destruction ; PITR à l'heure d'avant destruction.
  psqlc -c "insert into pitr_marker(label) values ('after-backup-$c')" >/dev/null
  snap=$(verify); echo "$snap" > "results/logs/snapshot-$c.json"
  T=$(psqlc -c "select now()"); sleep 1
  destroy
  t=$(now); ./$c/restore.sh "$T" > "results/logs/restore-$c.log" 2>&1; put "$c" restore_exit $?
  put "$c" restore_s "$(since "$t")"
  put "$c" restore_target "$T"
  check_restore "$c" "$snap"
  put "$c" write_after_backup_kept "$(psqlc -c "select count(*) > 0 from pitr_marker where label = 'after-backup-$c'")"
  dc exec -T db sh -c "find /backups/$c -type f | while read -r f; do case \"\$f\" in $unpack *) cat \"\$f\";; esac; done" | scan $c
  # Crash : écritures pendant 25 s (archive_timeout = 20 s) puis perte du conteneur ET du volume.
  t=$(now); backup > "results/logs/backup2-$c.log" 2>&1; put "$c" backup2_s "$(since "$t")"
  crash_test "$c" 25 "./$c/restore.sh"
  echo "-- planification"
  n0=$(last)
  T_CRON=$(now); CRON_SCHEDULE='* * * * *' dc up -d cron >/dev/null 2>&1
  wait_new_backup "$c" last 90 "$n0"
  dc down -v >/dev/null 2>&1
done

put run total_s "$(since "$START")"
node src/report.mjs
echo "OK -> results/results.json, results/RESULTS.md"
