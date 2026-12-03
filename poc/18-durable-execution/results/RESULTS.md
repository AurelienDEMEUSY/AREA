# Résultats PoC 18 : moteurs d'exécution durable vs pg-boss

Exécution du 2026-12-02T19:17:15.623Z, Node v24.22.3, durée 354 s. Workers : 1 processus, concurrence 20. (c) 200 workflows, (g) 2000 workflows à 2 étapes, revue humaine (e) avec délai 60 s.

Reprise du 2026-12-02T21:44:17.140Z : temporal, tests abcdheg ((g) 3 runs, plafond 600 s par run), durée 545 s ; ces tests remplacent ceux du run initial. Machine au début : loadavg 1.42 2.01 2.75, profil balanced, CPU 1351 MHz ; à la fin : loadavg 4.37 4.46 3.64, profil balanced, CPU 1399 MHz.

Reprise du 2026-12-02T21:53:38.644Z : pgboss, dbos, inngest, hatchet, tests g ((g) 3 runs, plafond 600 s par run), durée 976 s ; ces tests remplacent ceux du run initial. Machine au début : loadavg 4.03 4.37 3.62, profil balanced, CPU 962 MHz ; à la fin : loadavg 4.84 5.57 5.16, profil balanced, CPU 860 MHz.

## Synthèse (OK / ÉCHEC par test)

| Candidat | (a) atomicité | (b) crash | (c) arrêt/200/redémarrage | (d) retries + rejeu | (e) revue humaine | (h) run AREA | (g) débit |
|---|---|---|---|---|---|---|---|
| pg-boss + mini-moteur maison | OK | OK | OK | OK | OK | OK | OK |
| DBOS Transact | OK | OK | OK | OK | OK | OK | OK |
| Temporal (serveur + PostgreSQL) | ÉCHEC | OK | OK | OK | OK | OK | OK |
| Inngest (self-hosted) | ÉCHEC | ÉCHEC | OK | OK | OK | OK | OK |
| Hatchet (hatchet-lite) | ÉCHEC | OK | OK | OK | OK | OK | OK |

## Débit et empreinte (f, g)

| Candidat | workflows/s | latence p50 / p99 (ms) | démarrages/s | conteneurs en plus | images (Mo) | moteur prêt (ms) | worker prêt (ms) | RAM repos (Mio) | RAM pic pendant (g) (Mio) | Licence |
|---|---|---|---|---|---|---|---|---|---|---|
| pg-boss + mini-moteur maison | 44 (min 42, max 45, médiane de 3 runs) | 1127 / 3297 | 44 | 0 | postgres:18.7 666 | 199 | 212 | postgres 112, worker 80 | postgres 269, worker 213 | MIT |
| DBOS Transact | 90 (min 79, max 97, médiane de 3 runs) | 9133 / 17695 | 315 | 0 | postgres:18.7 666 | 2883 | 346 | postgres 54, worker 75 | postgres 141, worker 201 | MIT |
| Temporal (serveur + PostgreSQL) | 15 (min 14, max 15, médiane de 3 runs) | 53825 / 100644 | 58 | 1 | server:1.32.2 168, postgres:18.7 666 | 9397 | 392 | temporal 80, postgres 153, worker 187 | temporal 458, postgres 339, worker 406 | MIT (SDK et serveur) |
| Inngest (self-hosted) | 58 (min 54, max 58, médiane de 3 runs) | 19779 / 34233 | 17241 | 2 | inngest:v1.53.0 302, valkey:9.2.1 176, postgres:18.7 666 | 3878 | 243 | inngest 64, valkey 13, postgres 45, worker 124 | inngest 257, valkey 33, postgres 437, worker 339 | SDK Apache-2.0 ; serveur SSPL-1.0 + « Apache 2.0 Future License » (DOSP) |
| Hatchet (hatchet-lite) | 12 (min 9, max 13, médiane de 3 runs) | 83202 / 149589 | 63 | 1 | hatchet-lite:v0.122.0 320, postgres:18.7 666 | 6497 | 604 | hatchet 75, postgres 190, worker 157 | hatchet 1021, postgres 1390, worker 248 | MIT |

## Détail par candidat

### pg-boss + mini-moteur maison

Versions : pg-boss 12.40.1, pg 8.23.1, PostgreSQL 18.7

- (a) OK : transactionnel ; orphelin après rollback : non
- (b) OK : repris par un autre worker après 13.7 s ; step1 ×1, step2 démarré ×2, terminé ×1
- (c) OK : 200/200, 0 doublon(s), exécutés pendant l'arrêt : 0, vidage 3.2 s
- (d) OK : délais 2037 / 3479 ms ; échec terminal visible : oui (3 tentatives) ; rejeu : oui
- (e) OK : signal→reprise 194 ms, valeur « edited-by-human » ; expiration à 60.2 s, statut completed
- (h) OK : 13 lignes AREA + 80 lignes de moteur maison ; réactions 1/1 (condition vraie), 0/0 (fausse)
- (d) méthode de rejeu : boss.redrive(dead-letter, ids) : 1 job(s) remis en file
- (d) échec terminal tel que vu par le moteur : {"raw":"job en dead-letter (wf-dlq)","error":"bug not fixed yet"}
- (g) démarrage : 1 appel par workflow, 50 en parallèle, 2000/2000 terminés (minimum sur les runs)
  - (g) run 1 : début loadavg 3.56 4.26 3.60, profil balanced, CPU 1752 MHz, fin loadavg 5.46 4.65 3.77, profil balanced, CPU 1774 MHz ; 44 workflows/s, 2000/2000 terminés, p50 1053 ms, p99 3561 ms
  - (g) run 2 : début loadavg 5.46 4.65 3.77, profil balanced, CPU 2578 MHz, fin loadavg 4.50 4.55 3.78, profil balanced, CPU 1002 MHz ; 42 workflows/s, 2000/2000 terminés, p50 1187 ms, p99 3261 ms
  - (g) run 3 : début loadavg 4.50 4.55 3.78, profil balanced, CPU 1164 MHz, fin loadavg 3.86 4.39 3.76, profil balanced, CPU 1350 MHz ; 45 workflows/s, 2000/2000 terminés, p50 1127 ms, p99 3297 ms

### DBOS Transact

Versions : @dbos-inc/dbos-sdk 5.7.0, PostgreSQL 18.7

- (a) OK : transactionnel ; orphelin après rollback : non
- (b) OK : pas repris par un autre worker en 60 s ; repris par le même executorID en 4.2 s ; step1 ×1, step2 démarré ×2, terminé ×1
- (c) OK : 200/200, 0 doublon(s), exécutés pendant l'arrêt : 0, vidage 4.5 s
- (d) OK : délais 1013 / 2038 ms ; échec terminal visible : oui (3 tentatives) ; rejeu : oui
- (e) OK : signal→reprise 133 ms, valeur « edited-by-human » ; expiration à 60.1 s, statut completed
- (h) OK : 11 lignes AREA ; réactions 1/1 (condition vraie), 0/0 (fausse)
- (d) méthode de rejeu : client.forkWorkflow(id, 0) -> nouveau workflow ba0d3068-07fd-46dc-bd57-5c0e44ff2847
- (d) échec terminal tel que vu par le moteur : {"raw":"ERROR","error":"Step fixme has exceeded its maximum of 3 retries. Previous errors: Error 1: bug not fixed yet. Error 2: bug not fixed yet. Error 3: bug not fixed yet"}
- (g) démarrage : 1 appel par workflow, 50 en parallèle, 2000/2000 terminés (minimum sur les runs)
  - (g) run 1 : début loadavg 3.23 4.22 3.72, profil balanced, CPU 1166 MHz, fin loadavg 3.48 4.19 3.72, profil balanced, CPU 1466 MHz ; 90 workflows/s, 2000/2000 terminés, p50 10278 ms, p99 17695 ms
  - (g) run 2 : début loadavg 3.48 4.19 3.72, profil balanced, CPU 965 MHz, fin loadavg 3.82 4.21 3.74, profil balanced, CPU 1138 MHz ; 97 workflows/s, 2000/2000 terminés, p50 6381 ms, p99 14841 ms
  - (g) run 3 : début loadavg 3.82 4.21 3.74, profil balanced, CPU 1502 MHz, fin loadavg 3.70 4.17 3.74, profil balanced, CPU 819 MHz ; 79 workflows/s, 2000/2000 terminés, p50 9133 ms, p99 18779 ms

### Temporal (serveur + PostgreSQL)

Versions : @temporalio/* 1.27.0, temporalio/server:1.32.2 (frontend, history, matching, worker dans un processus) sur PostgreSQL 18.7 (plugin postgres12), schéma par temporalio/admin-tools:1.32.2

- (a) ÉCHEC : hors transaction ; orphelin après rollback : oui
- (b) OK : repris par un autre worker après 10.4 s ; step1 ×1, step2 démarré ×2, terminé ×1
- (c) OK : 200/200, 0 doublon(s), exécutés pendant l'arrêt : 0, vidage 5.3 s
- (d) OK : délais 1052 / 2053 ms ; échec terminal visible : oui (3 tentatives) ; rejeu : oui
- (e) OK : signal→reprise 198 ms, valeur « edited-by-human » ; expiration à 60.2 s, statut completed
- (h) OK : 8 lignes AREA ; réactions 1/1 (condition vraie), 0/0 (fausse)
- (d) méthode de rejeu : workflowService.resetWorkflowExecution (reset au 1er WorkflowTaskCompleted, event 4)
- (d) échec terminal tel que vu par le moteur : {"raw":"FAILED","error":"Workflow execution failed <- Activity task failed <- bug not fixed yet"}
- (g) démarrage : 1 appel par workflow, 50 en parallèle, 2000/2000 terminés (minimum sur les runs)
  - (g) run 1 : début loadavg 1.01 1.72 2.56, profil balanced, CPU 977 MHz, fin loadavg 5.20 3.16 2.98, profil balanced, CPU 1215 MHz ; 15 workflows/s, 2000/2000 terminés, p50 54681 ms, p99 100644 ms
  - (g) run 2 : début loadavg 5.20 3.16 2.98, profil balanced, CPU 1098 MHz, fin loadavg 5.64 4.14 3.38, profil balanced, CPU 1196 MHz ; 15 workflows/s, 2000/2000 terminés, p50 51025 ms, p99 99193 ms
  - (g) run 3 : début loadavg 5.64 4.14 3.38, profil balanced, CPU 958 MHz, fin loadavg 4.66 4.52 3.65, profil balanced, CPU 1293 MHz ; 14 workflows/s, 2000/2000 terminés, p50 53825 ms, p99 101735 ms

### Inngest (self-hosted)

Versions : inngest (SDK) 4.27.0, inngest/inngest:v1.53.0 (`inngest start`) + valkey/valkey:9.2.1 + PostgreSQL 18.7

- (a) ÉCHEC : hors transaction ; orphelin après rollback : oui
- (b) ÉCHEC : pas repris par un autre worker en 60 s (repris plus tard, 167 s après le kill ; terminé ×0) ; step1 ×1, step2 démarré ×1, terminé ×0
- (c) OK : 200/200, 0 doublon(s), exécutés pendant l'arrêt : 0, vidage 9.2 s
- (d) OK : délais 18037 / 56106 ms ; échec terminal visible : oui (3 tentatives) ; rejeu : oui
- (e) OK : signal→reprise 631 ms, valeur « edited-by-human » ; expiration à 60.1 s, statut completed
- (h) OK : 9 lignes AREA ; réactions 1/1 (condition vraie), 0/0 (fausse)
- (d) méthode de rejeu : nouvel envoi de l'événement (id différent) : pas d'API REST de rejeu en self-hosted utilisée
- (d) échec terminal tel que vu par le moteur : {"raw":"Failed","error":"bug not fixed yet"}
- (g) démarrage : lots de 100 (API batch), 2000/2000 terminés (minimum sur les runs)
  - (g) run 1 : début loadavg 3.32 4.06 3.71, profil balanced, CPU 1097 MHz, fin loadavg 5.00 4.45 3.86, profil balanced, CPU 1299 MHz ; 58 workflows/s, 2000/2000 terminés, p50 16831 ms, p99 34047 ms
  - (g) run 2 : début loadavg 5.00 4.45 3.86, profil balanced, CPU 1780 MHz, fin loadavg 12.15 6.32 4.51, profil balanced, CPU 1678 MHz ; 58 workflows/s, 2000/2000 terminés, p50 20915 ms, p99 34233 ms
  - (g) run 3 : début loadavg 12.15 6.32 4.51, profil balanced, CPU 1290 MHz, fin loadavg 12.46 7.08 4.84, profil balanced, CPU 1541 MHz ; 54 workflows/s, 2000/2000 terminés, p50 19779 ms, p99 36351 ms

### Hatchet (hatchet-lite)

Versions : @hatchet-dev/typescript-sdk 1.49.2, ghcr.io/hatchet-dev/hatchet/hatchet-lite:v0.122.0, PostgreSQL 18.7 (file de messages PostgreSQL)

- (a) ÉCHEC : hors transaction ; orphelin après rollback : oui
- (b) OK : repris par un autre worker après 46.3 s ; step1 ×1, step2 démarré ×2, terminé ×1
- (c) OK : 200/200, 0 doublon(s), exécutés pendant l'arrêt : 0, vidage 15.3 s
- (d) OK : délais 2478 / 5071 ms ; échec terminal visible : oui (3 tentatives) ; rejeu : oui
- (e) OK : signal→reprise 50873 ms, valeur « edited-by-human » ; expiration à 70.8 s, statut completed
- (h) OK : 13 lignes AREA ; réactions 1/1 (condition vraie), 0/0 (fausse)
- (d) méthode de rejeu : hatchet.runs.replay({ ids })
- (d) échec terminal tel que vu par le moteur : {"raw":"FAILED","error":"bug not fixed yet"}
- (g) démarrage : lots de 100 (API batch), 2000/2000 terminés (minimum sur les runs)
  - (g) run 1 : début loadavg 8.97 6.69 4.77, profil balanced, CPU 917 MHz, fin loadavg 7.20 7.35 5.38, profil balanced, CPU 1963 MHz ; 12 workflows/s, 2000/2000 terminés, p50 83202 ms, p99 149589 ms
  - (g) run 2 : début loadavg 7.20 7.35 5.38, profil balanced, CPU 2122 MHz, fin loadavg 4.97 5.63 5.08, profil balanced, CPU 1788 MHz ; 9 workflows/s, 2000/2000 terminés, p50 104178 ms, p99 183060 ms
  - (g) run 3 : début loadavg 4.97 5.63 5.08, profil balanced, CPU 1820 MHz, fin loadavg 5.64 5.75 5.21, profil balanced, CPU 3024 MHz ; 13 workflows/s, 2000/2000 terminés, p50 79571 ms, p99 125150 ms

## Provenance

Run initial : pg-boss, DBOS (a..h) du run 19:15 UTC (sommeil bloqué par systemd-inhibit) ; Inngest et Hatchet (a..h) du run complet 17:03 UTC. Reprise du 2026-12-02 à 21:44 UTC (voir reruns) : Temporal entièrement remesuré (a..h, (g)) sur serveur temporalio/server:1.32.2 + PostgreSQL 18.7, ce qui remplace les résultats du serveur de dev SQLite ; (g) remesuré pour les cinq candidats, 3 runs chacun, plafond 600 s par run, même concurrence de worker (20), à la suite, profil d'énergie « balanced » (le profil « power-saver » a été quitté avant le premier run). Empreinte (f) au repos remesurée au démarrage de la reprise pour tous. Mesure complémentaire Temporal avec 512 shards d'historique : results/temporal-512-shards.json.
