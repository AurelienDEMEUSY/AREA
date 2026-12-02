# Résultats PoC 03 — bases de données

Généré le 2026-12-02T00:19:26.545Z — Node v24.22.3, 16 CPU Intel(R) Core(TM) 7 240H, 15 GiB, Docker 29.10.1.
Paramètres : {"EVENTS":1000,"DUPS":20,"CONC":100,"RUNS":3,"STARTS":3}. Chiffres provisoires si d'autres charges tournaient sur la machine.

## (a) Dédoublonnage concurrent

1000 événements × 20 livraisons, 100 connexions concurrentes, médiane de 3 runs.

| SGBD | Variante | Correct | Gagnants par run | Clés à >1 gagnant | Lignes en base | Erreurs (total runs) | ops/s (médiane) |
|---|---|---|---|---|---|---|---|
| postgres | `on_conflict_do_nothing_returning` | oui | 1000 / 1000 / 1000 | 0 / 0 / 0 | 1000 / 1000 / 1000 | 0 | 7619 |

## (b) Atomicité, (c) DDL transactionnel, (e) cascade, (f) SKIP LOCKED

| SGBD | (b) rollback complet | (c) schéma annulé après échec | (e) cascade complète | (f) SKIP LOCKED natif | (f) 2 workers : lignes distinctes | (f) 10 workers / 1000 jobs : uniques | (f) erreurs |
|---|---|---|---|---|---|---|---|
| postgres | oui | oui | oui | oui | oui | 1000/1000 en 1122 ms | 0 |

## (d) Filtre sur clé JSON imbriquée indexée

20 000 nœuds, 2 000 valeurs distinctes de `config.trigger.repo` (10 lignes attendues).

| SGBD | Requête | Index utilisé (EXPLAIN) | Lignes | requêtes/s (médiane) |
|---|---|---|---|---|
| postgres | containment | oui | 10/10 | 3116 |

## (g) Exploitation

| SGBD | Version mesurée | Image | Taille image (Mo) | Démarrage à froid → 1re requête (ms, médiane ; runs) | RAM au repos (MiB) | Licence |
|---|---|---|---|---|---|---|
| postgres | 18.7 (Debian 18.7-1.pgdg13+5) | postgres:18.7 | 666 | 6533 (8153, 6533, 5649) | 31 | PostgreSQL License (permissive, type MIT/BSD) |
