# Résultats PoC 18 : moteurs d'exécution durable vs pg-boss

Exécution du 2026-12-02T19:17:15.623Z, Node v24.22.3, durée 354 s. Workers : 1 processus, concurrence 20. (c) 200 workflows, (g) 2000 workflows à 2 étapes, revue humaine (e) avec délai 60 s.

## Synthèse (OK / ÉCHEC par test)

| Candidat | (a) atomicité | (b) crash | (c) arrêt/200/redémarrage | (d) retries + rejeu | (e) revue humaine | (h) run AREA | (g) débit |
|---|---|---|---|---|---|---|---|
| pg-boss + mini-moteur maison | OK | OK | OK | OK | OK | OK | OK |
| DBOS Transact | OK | OK | OK | OK | OK | OK | OK |

## Débit et empreinte (f, g)

| Candidat | workflows/s | latence p50 / p99 (ms) | démarrages/s | conteneurs en plus | images (Mo) | moteur prêt (ms) | worker prêt (ms) | RAM repos (Mio) | RAM pic pendant (g) (Mio) | Licence |
|---|---|---|---|---|---|---|---|---|---|---|
| pg-boss + mini-moteur maison | 48 | 1111 / 2515 | 49 | 0 | postgres:18.7 666 | 710 | 1073 | postgres 110, worker 80 | postgres 248, worker 155 | MIT |
| DBOS Transact | 79 | 8884 / 18202 | 282 | 0 | postgres:18.7 666 | 3056 | 1108 | postgres 55, worker 74 | postgres 131, worker 145 | MIT |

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
- (g) démarrage : 1 appel par workflow, 50 en parallèle, 2000/2000 terminés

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
- (g) démarrage : 1 appel par workflow, 50 en parallèle, 2000/2000 terminés
