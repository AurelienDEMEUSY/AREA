# Résultats PoC 03 — bases de données

Généré le 2026-12-02T05:14:55.480Z — Node v24.22.3, 16 CPU Intel(R) Core(TM) 7 240H, 15 GiB, Docker 29.10.1.
Paramètres : {"EVENTS":1000,"DUPS":20,"CONC":100,"RUNS":3,"STARTS":3}. Chiffres provisoires si d'autres charges tournaient sur la machine.

## (a) Dédoublonnage concurrent

1000 événements × 20 livraisons, 100 connexions concurrentes, médiane de 3 runs.

| SGBD | Variante | Correct | Gagnants par run | Clés à >1 gagnant | Lignes en base | Erreurs (total runs) | ops/s (médiane) |
|---|---|---|---|---|---|---|---|
| postgres | `on_conflict_do_nothing_returning` | oui | 1000 / 1000 / 1000 | 0 / 0 / 0 | 1000 / 1000 / 1000 | 0 | 14931 |
| mysql84 | `insert_ignore` | non | 1000 / 1000 / 1000 | 0 / 0 / 0 | 1000 / 1000 / 1000 | 98× ER_LOCK_DEADLOCK Deadlock found when trying to get lock; try restartin | 5019 |
| mysql84 | `odku_default_flags` | non | 20000 / 20000 / 20000 | 1000 / 1000 / 1000 | 1000 / 1000 / 1000 | 0 | 5765 |
| mysql84 | `odku_no_found_rows` | non | 1000 / 1000 / 999 | 0 / 0 / 0 | 1000 / 1000 / 999 | 39× ER_LOCK_DEADLOCK Deadlock found when trying to get lock; try restartin | 5709 |
| mysql97 | `insert_ignore` | non | 1000 / 1000 / 1000 | 0 / 0 / 0 | 1000 / 1000 / 1000 | 185× ER_LOCK_DEADLOCK Deadlock found when trying to get lock; try restartin | 5931 |
| mysql97 | `odku_default_flags` | non | 20000 / 20000 / 20000 | 1000 / 1000 / 1000 | 1000 / 1000 / 1000 | 0 | 5527 |
| mysql97 | `odku_no_found_rows` | oui | 1000 / 1000 / 1000 | 0 / 0 / 0 | 1000 / 1000 / 1000 | 0 | 3257 |
| mariadb | `insert_ignore` | non | 1000 / 995 / 999 | 0 / 0 / 0 | 1000 / 995 / 999 | 12083× ER_LOCK_DEADLOCK Deadlock found when trying to get lock; try restartin | 17827 |
| mariadb | `odku_default_flags` | non | 19677 / 19788 / 19560 | 988 / 994 / 985 | 993 / 996 / 993 | 975× ER_LOCK_DEADLOCK Deadlock found when trying to get lock; try restartin | 22236 |
| mariadb | `odku_no_found_rows` | non | 990 / 992 / 991 | 0 / 0 / 0 | 990 / 992 / 991 | 1204× ER_LOCK_DEADLOCK Deadlock found when trying to get lock; try restartin | 23631 |
| mariadb | `insert_ignore_returning` | non | 992 / 1000 / 993 | 0 / 0 / 0 | 992 / 1000 / 993 | 10153× ER_LOCK_DEADLOCK Deadlock found when trying to get lock; try restartin | 20312 |
| mongo | `insert_unique_index` | oui | 1000 / 1000 / 1000 | 0 / 0 / 0 | 1000 / 1000 / 1000 | 0 | 8501 |
| mongo | `upsert_setOnInsert` | oui | 1000 / 1000 / 1000 | 0 / 0 / 0 | 1000 / 1000 / 1000 | 0 | 9080 |
| sqlite | `on_conflict_do_nothing_returning` | oui | 1000 / 1000 / 1000 | 0 / 0 / 0 | 1000 / 1000 / 1000 | 0 | 13056 |
| sqlite | `begin_immediate_on_conflict_returning` | oui | 1000 / 1000 / 1000 | 0 / 0 / 0 | 1000 / 1000 / 1000 | 0 | 4509 |
| cockroach | `on_conflict_do_nothing_returning` | oui | 1000 / 1000 / 1000 | 0 / 0 / 0 | 1000 / 1000 / 1000 | 0 | 5734 |

## (b) Atomicité, (c) DDL transactionnel, (e) cascade, (f) SKIP LOCKED

| SGBD | (b) rollback complet | (c) schéma annulé après échec | (e) cascade complète | (f) SKIP LOCKED natif | (f) 2 workers : lignes distinctes | (f) 10 workers / 1000 jobs : uniques | (f) erreurs |
|---|---|---|---|---|---|---|---|
| postgres | oui | oui | oui | oui | oui | 1000/1000 en 636 ms | 0 |
| mysql84 | oui | non (table restée) | oui | oui | oui | 1000/1000 en 6818 ms | 1009× ER_LOCK_DEADLOCK Deadlock found when trying to get |
| mysql97 | oui | non (table restée) | non restants {"users":0,"oauth_tokens":0,"workflows":0,"nodes":0,"hook_events":4,"executions":0} | oui | oui | 1000/1000 en 1434 ms | 1009× ER_LOCK_DEADLOCK Deadlock found when trying to get |
| mariadb | oui | non (table restée) | oui | oui | oui | 1000/1000 en 670 ms | 9× ER_LOCK_DEADLOCK Deadlock found when trying to get |
| mongo | oui | oui | non natif (orphelins : {"users":0,"oauth_tokens":2,"workflows":3,"nodes":12,"hook_events":6,"executions":6}) ; suppression manuelle en transaction : oui | non | — | 1000/1000 en 1311 ms | 0 |
| sqlite | oui | oui | oui ; sans PRAGMA foreign_keys=ON : non | non (ERR_SQLITE_ERROR near "FOR": syntax erro) | — | 1000/1000 en 1331 ms | 0 |
| cockroach | oui | non (table restée) ; avec autocommit_before_ddl=false : oui | oui | oui | oui | 1000/1000 en 2749 ms | 0 |

## (d) Filtre sur clé JSON imbriquée indexée

20 000 nœuds, 2 000 valeurs distinctes de `config.trigger.repo` (10 lignes attendues).

| SGBD | Requête | Index utilisé (EXPLAIN) | Lignes | requêtes/s (médiane) |
|---|---|---|---|---|
| postgres | containment | oui | 10/10 | 10893 |
| mysql84 | generated_column | oui | 10/10 | 21390 |
| mysql84 | json_expression | oui | 10/10 | 17003 |
| mysql97 | generated_column | oui | 10/10 | 20574 |
| mysql97 | json_expression | oui | 10/10 | 23234 |
| mariadb | generated_column | oui | 10/10 | 25842 |
| mariadb | json_expression | non | 10/10 | 122 |
| mongo | dotted_path_index | oui | 10/10 | 5790 |
| sqlite | expression_index | oui | 10/10 | 171562 |
| cockroach | containment | oui | 10/10 | 3016 |

## (g) Exploitation

| SGBD | Version mesurée | Image | Taille image (Mo) | Démarrage à froid → 1re requête (ms, médiane ; runs) | RAM au repos (MiB) | Licence |
|---|---|---|---|---|---|---|
| postgres | 18.7 (Debian 18.7-1.pgdg13+5) | postgres:18.7 | 666 | 3333 (2985, 3421, 3333) | 33 | PostgreSQL License (permissive, type MIT/BSD) |
| mysql84 | 8.4.13 | mysql:8.4.13 | 1084 | 11086 (12779, 11086, 10693) | 430 | GPLv2 (Community Edition ; licence commerciale Oracle disponible) |
| mysql97 | 9.7.4 | mysql:9.7.4 | 1242 | 12618 (8686, 12920, 12618) | 434 | GPLv2 (Community Edition ; licence commerciale Oracle disponible) |
| mariadb | 11.8.10-MariaDB-ubu2404 | mariadb:11.8.10 | 452 | 8012 (9019, 6152, 8012) | 125 | GPLv2 |
| mongo | 8.0.38 | mongo:8.0.38 | 1284 | 953 (953, 944, 1043) | 132 | SSPL v1 (Server Side Public License, non OSI) |
| sqlite | 3.54.1 | embarqué | 0 | bibliothèque embarquée (node:sqlite), pas de serveur | — | Domaine public |
| cockroach | CockroachDB CCL v26.4.1 (x86_64-pc-linux-gnu, built 2026/11/12 19:17:49, go1.26.10) | cockroachdb/cockroach:v26.4.1 | 683 | 1456 (1456, 1111, 1806) | 299 | CockroachDB Software License (propriétaire, source disponible ; gratuit sous conditions, télémétrie obligatoire en version gratuite) |
