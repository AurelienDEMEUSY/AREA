#!/usr/bin/env bash
# Relance séquentielle de tous les PoC (sauf 10, trop long) sur machine au repos.
cd "$(dirname "$0")/.."
SUM=_rerun/summary.tsv
printf "poc\texit\tdurée_s\tdébut\n" > $SUM
for d in 12-keypath-substitution 13-token-encryption 11-auth-oidc-pkce 09-builder-accessibility 08-web-frameworks 07-api-client-codegen 06-openapi-contract 02-runtimes 05-job-queues 04-orm 03-database-dedup 01-backend-frameworks; do
  s=$(date +%s); echo "START $d $(date +%T) load=$(cut -d' ' -f1 /proc/loadavg)"
  (cd $d && timeout 3600 ./run.sh) > _rerun/$d.log 2>&1; e=$?
  printf "%s\t%s\t%s\t%s\n" $d $e $(( $(date +%s)-s )) "$(date -d @$s +%T)" >> $SUM
  echo "END $d exit=$e $(( $(date +%s)-s ))s"
done
echo "ALL DONE"
