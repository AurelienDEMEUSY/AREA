# Résultats PoC 05 : files de jobs

Source : run de développement complet du 2026-12-02 (00:11:55 → 00:22:10 UTC, 617 s), journal brut dans `results/run-dev-complet.log`.
Le run officiel via `run.sh` a été **interrompu** (demande du coordinateur) après le test (a) du premier candidat : `results.json` n'a pas été régénéré.
Mesures provisoires : machine partagée chargée (load ~20 sur 16 CPU). Données PostgreSQL/Valkey/RabbitMQ sur tmpfs.

## Débit (g) : 20 000 jobs, 2 processus × concurrence 5, médiane de 3 runs

| Candidat | Enqueue (jobs/s) | Traitement (jobs/s) | Latence enqueue→début sous rafale p50 / p99 (ms) | Latence à vide p50 / p99 (ms) | Runs (traitement jobs/s) |
|---|---|---|---|---|---|
| SQL maison SKIP LOCKED | 200 000 | 4 921 | 964 / 1 905 | 30 / 76 | 4 778, 6 631, 4 921 |
| pg-boss 12.40.1 | 6 562 | 4 796 | 567 / 1 024 | 3 / 12 | 6 037, 4 796, 3 724 |
| Graphile Worker 0.18.0 | 2 690 | 871 | 9 182 / 12 942 | 2 / 4 | 871, 731, 2 432 |
| BullMQ 6.7.10 backend PostgreSQL | 8 699 | 4 947 | 629 / 1 385 | 2 / 4 | 4 947, 4 925, 4 969 |
| BullMQ 6.7.10 sur Valkey 9.2.1 | 3 329 | 2 612 | 591 / 992 | 2 / 21 | 2 612, 1 836, 2 884 |
| RabbitMQ 4.4.1 (amqplib 2.4.3) | 9 341 | 8 396 | 249 / 624 | 1 / 5 | 4 618, 8 396, 9 916 |

## Empreinte (h)

| Candidat | Conteneurs en plus (si PostgreSQL déjà présent) | RAM au repos | RAM pic pendant (g) | Licence |
|---|---|---|---|---|
| SQL maison | 0 | postgres 122,9 Mio* | postgres 160,2 Mio* | code maison |
| pg-boss | 0 | idem | postgres 273,3 Mio* | MIT |
| Graphile Worker | 0 | idem | postgres 145,2 Mio* | MIT |
| BullMQ backend PG | 0 | idem | postgres 423 Mio* | MIT |
| BullMQ Valkey | 1 | valkey 15 Mio | valkey 65,1 Mio | MIT + BSD-3-Clause |
| RabbitMQ | 1 | rabbitmq 167,9 Mio | rabbitmq 205,7 Mio | MIT + MPL-2.0 |

\* mémoire cgroup (`docker stats`) incluant les données sur tmpfs et les shared_buffers ; la correction « hors tmpfs » est codée dans `run.js` mais n'a pas été mesurée (run interrompu). Le pic PostgreSQL est cumulatif (candidats exécutés à la suite dans la même instance).

## Tests fonctionnels

| Test | SQL maison | pg-boss | Graphile Worker | BullMQ PG | BullMQ Valkey | RabbitMQ |
|---|---|---|---|---|---|---|
| (a) enqueue transactionnel | OK (rollback → absent, commit → présent) | OK (option `db`) | OK (`graphile_worker.add_job` en SQL) | NON : pas d'API transaction, job orphelin après rollback | NON : job orphelin après rollback | NON : message orphelin après rollback |
| (b) SIGKILL pendant un job (médiane de 3) | ré-exécuté après 10,0 s (bail 10 s), 0 perte | 11,1 s (15,1 / 10,6 / 11,1 ; heartbeat 10 s) | **ÉCHEC** : non ré-exécuté en 45 s (verrou 4 h par défaut) | 10,3 s (lockDuration 10 s) | 10,2 s | 0,14 s (connexion AMQP fermée → redelivery) |
| (c) arrêt, 1000 jobs, redémarrage | 1000/1000, 0 doublon, 205 ms | 1000/1000, 0 doublon, 203 ms | 1000/1000, 0 doublon, 257 ms | 1000/1000, 0 doublon, 415 ms | 1000/1000, 0 doublon, 259 ms | 1000/1000, 0 doublon, 154 ms |
| (d) backoff observé (base 1 s) | 1 012 / 2 016 ms | 1 467 / 3 501 ms (jitter) | 4 003 / 8 009 ms (formule fixe, non configurable) | 1 005 / 2 002 ms | 1 029 / 2 006 ms | 1 004 / 2 003 ms |
| (d) dead-letter puis rejeu | OK / OK | OK (`deadLetter` + `redrive`) | OK / OK* | OK / OK | OK / OK | OK (DLX) / OK (pelletage DLQ) |
| (e) 3 répliques, tick 10 s, 60 s | [1,1,1,1,1,1,1] | [3,1,1,1] : 1re exécution ~30 s après démarrage, 3 jobs créés dans la même transaction (rattrapage) | non mesuré (bug du harness : crontab invalide, corrigé ensuite, pas re-mesuré) ; cron à la minute seulement | [1,1,1,1,1,1,1] | [1,1,1,1,1,1] | non supporté (pas de planificateur) |
| (f) job à +60 s, worker tué à 20 s, relancé à 30 s | 1 exécution, +78 ms | 1, +179 ms | 1, +924 ms | 1, +19 ms | 1, +85 ms | 1, +15 ms (TTL + DLX) |

Baseline naïve (node-cron dans chaque réplique, comme `@nestjs/schedule`) : [3,3,3,3,3,3] → 3 exécutions par tick.

\* Graphile : `workerUtils.rescheduleJobs({ attempts: 0 })` ignore `0` (`options.attempts || null` dans 0.18.0) donc le job reste « épuisé ». Contournement : appel SQL direct `graphile_worker.reschedule_jobs(ids, now(), null, 0, null)`, mesuré OK dans ce run.
