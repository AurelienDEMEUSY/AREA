# PoC 03 — Quel SGBD pour AREA ? (dédoublonnage, atomicité, JSON, cascades)

## Question

AREA stocke des données relationnelles (utilisateurs, abonnements, jetons délégués chiffrés, workflows, nœuds, exécutions), une configuration JSON par nœud, et doit : dédoublonner les événements de hooks livrés plusieurs fois **en concurrence**, faire « marquer l'événement traité + créer l'exécution + enfiler le job » de façon **atomique**, supprimer un compte **en cascade**, et laisser des workers se partager une file (**SKIP LOCKED**). Le candidat pressenti est PostgreSQL 18 ; on le met en concurrence au lieu de le supposer.

## Candidats (versions exactes)

| SGBD | Image Docker | Driver Node |
|---|---|---|
| PostgreSQL 18.7 | `postgres:18.7` | `pg` 8.23.1 |
| MySQL 8.4.13 (LTS) | `mysql:8.4.13` | `mysql2` 3.26.0 |
| MySQL 9.7.4 | `mysql:9.7.4` | `mysql2` 3.26.0 |
| MariaDB 11.8.10 (LTS) | `mariadb:11.8.10` | `mysql2` 3.26.0 |
| MongoDB 8.0.38 (replica set mono-nœud, requis pour les transactions) | `mongo:8.0.38` | `mongodb` 7.9.1 |
| SQLite 3.54.1 (WAL, `busy_timeout` 10 s) | — (embarqué) | `node:sqlite` de Node 24.22.3 |
| CockroachDB 26.4.1 (mono-nœud, `--insecure`) | `cockroachdb/cockroach:v26.4.1` | `pg` 8.23.1 |

Configuration par défaut de chaque serveur (durabilité incluse : `fsync`, binlog MySQL…), sauf `max_connections` relevé pour accepter 100 connexions.

## Méthode

Un harnais Node unique (`src/harness.mjs`), les SGBD testés **un par un** (un seul conteneur actif). Pour chaque SGBD :

- **(g) Démarrage** : 3 démarrages à froid (volume vide, initialisation incluse) chronométrés de `docker compose up` à la première requête réussie (sonde toutes les 100 ms) ; puis healthcheck Docker, 10 s de repos, RAM médiane de 3 `docker stats`.
- **(a) Dédup** : 1 000 événements × 20 livraisons = 20 000 appels, 100 connexions concurrentes, ordre « en rafale » (les 20 doublons d'un événement se suivent → ~5 clés × 20 doublons en vol simultanément). Idiome « insérer si absent et dire si j'ai gagné » de chaque SGBD, plusieurs variantes. Échauffement puis 3 runs (médiane). Correct = exactement 1 000 gagnants, aucune clé à 2 gagnants, 1 000 lignes, 0 erreur.
- **(b) Atomicité** : transaction insérant l'événement, l'exécution et le job, exception avant `COMMIT` → 0/0/0 ; contre-épreuve avec commit → 1/1/1.
- **(c) DDL transactionnel** : `BEGIN; CREATE TABLE; ALTER TABLE ADD COLUMN; SELECT` sur une table absente → `ROLLBACK` : la table existe-t-elle encore ? (Mongo : `createCollection` + `createIndex` + insert en double dans une transaction.)
- **(d) JSON** : 20 000 nœuds, filtre sur `config.trigger.repo` avec l'index idiomatique (GIN `jsonb_path_ops` + `@>` ; colonne générée indexée MySQL/MariaDB ; index d'expression SQLite ; index inversé CockroachDB ; index sur chemin Mongo), `EXPLAIN` doit citer l'index ; débit de 1 000 requêtes (médiane de 3).
- **(e) Cascade** : suppression d'un utilisateur (2 jetons, 3 workflows × 4 nœuds, 2 événements, 2 exécutions) → plus aucune ligne liée, et l'autre utilisateur intact. FK déclarées au niveau table (MySQL 8.4 ignore les `REFERENCES` en ligne).
- **(f) SKIP LOCKED** : deux transactions concurrentes réclament chacune une ligne (doivent obtenir des lignes distinctes sans attendre), puis 10 workers vident 1 000 jobs (chaque job réclamé une seule fois). Sans SKIP LOCKED : équivalent idiomatique (Mongo `findOneAndUpdate`, SQLite `UPDATE … RETURNING`).

## Résultats

> **Run complet interrompu** à la demande du coordinateur : seul PostgreSQL a été mesuré aux paramètres complets (1000×20, 100 connexions, 3 runs) → `results/RESULTS.md`. Les autres lignes viennent de **runs exploratoires réels à paramètres réduits** (logs bruts dans `results/exploratory-*.log`, `results/full-run-interrupted.log`). Ce qui n'apparaît pas est **non mesuré, interrompu**.

### (a) Dédoublonnage concurrent

| SGBD | Variante | Paramètres | Correct | Gagnants | Erreurs | ops/s |
|---|---|---|---|---|---|---|
| PostgreSQL 18.7 | `INSERT … ON CONFLICT DO NOTHING RETURNING id` | 1000×20, 3 runs | **oui** | 1000/1000/1000 | 0 | 7619 (médiane) |
| SQLite 3.54.1 | `ON CONFLICT DO NOTHING RETURNING` (autocommit) | 1000×20, 1 run | oui au 2e essai ; **84× `database is locked`** au 1er | 1000 | 0 / 84 | 1427 – 2213 |
| SQLite 3.54.1 | idem dans `BEGIN IMMEDIATE` | 1000×20, 1 run | oui | 1000 | 0 | 2212 |
| MySQL 8.4.13 | `INSERT IGNORE` | 1000×20, 1 run | oui (run complet interrompu : `correct=false`, détail perdu) | 1000 | 0 | 146 (578 au run complet) |
| MySQL 8.4.13 | `ON DUPLICATE KEY UPDATE id=id`, flags mysql2 par défaut | 1000×20, 1 run | **non** : 20 000 « gagnants » (CLIENT_FOUND_ROWS) | 20000 | 0 | 506 |
| MySQL 8.4.13 | idem avec `flags: ['-FOUND_ROWS']` | 1000×20, 1 run | oui | 1000 | 0 | 581 |
| MySQL 9.7.4 | `INSERT IGNORE` / ODKU sans FOUND_ROWS / ODKU défaut | 100×20, 1 run | oui / oui / **non** (2000 gagnants) | 100 / 100 / 2000 | 0 | 900 / 1806 / 5286 |
| MariaDB 11.8.10 | `INSERT IGNORE` | 100×20, 1 run | oui | 100 | 0 | 14911 |
| MariaDB 11.8.10 | ODKU sans FOUND_ROWS / `INSERT IGNORE … RETURNING` | 100×20, 1 run | **non** : 22 et 571 `ER_LOCK_DEADLOCK` | 100 | 22 / 571 | 14626 / 10045 |
| MongoDB 8.0.38 | `insertOne` + index unique (E11000 = perdu) / `updateOne upsert $setOnInsert` | 100×20, 1 run | oui / oui | 100 | 0 | 7550 / 5587 |
| CockroachDB 26.4.1 | `ON CONFLICT DO NOTHING RETURNING` | 100×20, 1 run | oui | 100 | 0 | 7307 |

### (b)–(f) Correction (runs exploratoires, sauf PostgreSQL complet)

| SGBD | (b) rollback complet | (c) DDL annulé | (d) index JSON utilisé (EXPLAIN) | (e) cascade | (f) SKIP LOCKED |
|---|---|---|---|---|---|
| PostgreSQL | oui | **oui** | oui (GIN, `Bitmap Index Scan`) | oui | oui ; 1000/1000 jobs uniques, 0 erreur |
| SQLite | oui | **oui** | oui (index d'expression `json_extract`) | oui **seulement avec `PRAGMA foreign_keys=ON`** (défaut OFF : 29 lignes orphelines) | non (erreur de syntaxe) ; `UPDATE … RETURNING` : 1000/1000 |
| MySQL 8.4 | oui | **non** (commit implicite : table + colonne restent) | oui (colonne générée, et l'expression `->>` est substituée) | oui | oui ; 1000/1000 mais **1009 deadlocks** retentés |
| MySQL 9.7 | oui | **non** | oui | **NON : 4 `hook_events` orphelins** (FK violée) | oui ; 1000/1000, deadlocks |
| MariaDB 11.8 | oui | **non** | oui (colonne générée) | oui | oui ; 1000/1000, 3 deadlocks |
| MongoDB 8.0 | oui (replica set requis) | oui (collection annulée) | oui (`IXSCAN`) | **pas de cascade** : 29 orphelins ; suppression manuelle en transaction OK (7 requêtes) | non ; `findOneAndUpdate` : 1000/1000 |
| CockroachDB 26.4 | oui | **non** (`autocommit_before_ddl=true` par défaut) | oui (index inversé) | oui | oui ; 1000/1000 |

**Anomalie MySQL 9.7.4 confirmée à la main** (`src/mysql-cascade-repro.sql`) : avec la valeur par défaut `innodb_native_foreign_keys=OFF` (FK gérées par la couche SQL), une cascade à deux niveaux laisse `h_left=4` ; le même script sur un MySQL 9.7.4 lancé avec `--innodb-native-foreign-keys=ON` donne `h_left=0`.

### (g) Exploitation

| SGBD | Image (Mo) | Démarrage à froid → 1re requête (ms) | RAM repos (MiB) | Licence |
|---|---|---|---|---|
| PostgreSQL 18.7 | 666 | 5649 / 6533 / 8153 (médiane 6533) | 31 (run exploratoire) | PostgreSQL License |
| MySQL 8.4.13 | 1084 | 34159 / 58785 / 29564 | 434 (run exploratoire) | GPLv2 |
| MySQL 9.7.4 | 1242 | 142120 (1 run, machine saturée) | non mesuré, interrompu | GPLv2 |
| MariaDB 11.8.10 | 452 | 8139 (1 run) | non mesuré, interrompu | GPLv2 |
| MongoDB 8.0.38 | 1284 | 90378 (1 run, saturée) | non mesuré, interrompu | SSPL v1 (non OSI) |
| CockroachDB 26.4.1 | 683 | 8066 – 51483 (runs isolés) ; **1 sortie en code 1 inexpliquée** au démarrage | non mesuré, interrompu | CockroachDB Software License (propriétaire) |
| SQLite | 0 (embarqué) | — | — | Domaine public |

Piège d'infra trouvé : sans `init: true`, un healthcheck `pg_isready` orphelin est réapé par postmaster (PID 1) qui croit à un crash et **redémarre tout PostgreSQL** (observé dans le PoC 04) ; corrigé dans les deux `docker-compose.yml`.

## Verdict

**PostgreSQL 18 est confirmé.** C'est le seul candidat qui passe *tous* les tests de correction sans réglage : dédup exacte avec un idiome qui dit qui a gagné, DDL transactionnel (migrations annulables), JSONB + GIN, cascades, SKIP LOCKED sans deadlock, licence permissive, image et RAM modestes.
- MySQL/MariaDB : pas de DDL transactionnel, pièges de dédup (`FOUND_ROWS` de mysql2, deadlocks MariaDB sur ODKU/RETURNING), deadlocks sous SKIP LOCKED, et **cascade incorrecte en MySQL 9.7 par défaut** → éliminés.
- MongoDB : correct pour la dédup mais ni FK ni cascade (suppression de compte à coder et maintenir), replica set obligatoire, SSPL → non adapté à un modèle relationnel.
- SQLite : correct mais un seul écrivain (`database is locked` sous 100 écrivains sans `BEGIN IMMEDIATE`), FK désactivées par défaut, pas de SKIP LOCKED → acceptable seulement pour un mono-processus.
- CockroachDB : correct sauf DDL non transactionnel par défaut ; licence propriétaire et lourdeur sans bénéfice pour AREA.

## Limites

- **Chiffres provisoires** : mesurés pendant que d'autres PoC chargeaient fortement la machine (load average ≈ 20-28 sur 16 cœurs, disque NVMe en btrfs). Les durées de démarrage et les débits peuvent varier d'un ordre de grandeur ; seuls les résultats de correction (oui/non, erreurs) sont robustes. Le coordinateur relance `run.sh` à vide.
- Un seul client Node : au-delà de quelques milliers d'opérations/s, le harnais lui-même peut devenir le goulot.
- SQLite : la « concurrence » est simulée par 100 threads (`worker_threads`), chacun avec sa connexion ; en production AREA n'aurait qu'un processus.
- MongoDB : WiredTiger réserve par défaut ~50 % de la RAM de l'hôte, la RAM au repos n'est pas comparable telle quelle.
- CockroachDB : licence propriétaire (CockroachDB Software License) ; mono-nœud non sécurisé, non représentatif d'un cluster.
- Pas de test de sauvegarde/restauration (seulement mentionné).

## Reproduction

```bash
./run.sh                               # tout : images, npm ci, tests, results/results.json + results/RESULTS.md, nettoyage
DBS=postgres,sqlite RUNS=3 ./run.sh    # sous-ensemble
docker exec -i <conteneur mysql 9.7> mysql -uroot -ppoc < src/mysql-cascade-repro.sql   # repro minimale de l'anomalie de cascade
```

Prérequis : Docker, Node ≥ 24, ports 42001-42006 libres. Conteneurs/volumes préfixés `poc-03-`, supprimés en fin de script.
