# PoC 16 — Sauvegarde et restauration (SYS-BACKUP)

## Question

SYS-BACKUP : « Ne me dites pas que vous avez des sauvegardes, restaurez-en une. » Il faut des sauvegardes **horodatées, planifiées, stockées hors du conteneur de la base**, une **commande unique documentée** qui restaure, un évaluateur qui **détruit les données puis voit le produit refonctionner** sur les données d'avant, une **perte maximale annoncée qui découle du calendrier**, et des jetons tiers **chiffrés dans les sauvegardes** (ou une documentation de ce qui les protège).

Toute la donnée AREA est dans PostgreSQL 18 : utilisateurs, jetons OAuth chiffrés (`bytea`), workflows (nœuds JSONB), exécutions, **et la file pg-boss**. Quel outil retenir, et quelle perte de données réelle annoncer ?

## Candidats et versions exactes

| Candidat | Version / image | Principe |
|---|---|---|
| `pg_dump -Fc` + `pg_restore`, conteneur annexe cron | `postgres:18.7-alpine` (pg_dump 18.7, crond busybox) | dump logique compressé, horodaté UTC, rétention 7 jours (`dump/backup-pgdump.sh`) |
| `pg_dumpall` + `psql`, même conteneur annexe | idem | rôles + toutes les bases, SQL gzip (`dump/backup-pgdumpall.sh`) |
| postgres-backup-local | `prodrigestivill/postgres-backup-local:18-debian-d257e5d` (pg_dump 18.0, image du 2025-09-26) | image clé en main : pg_dump planifié, rétention jour/semaine/mois |
| pgBackRest | 2.60.1 (APT PGDG, publié le 2026-11-16) dans une image `postgres:18.7` (`image/Dockerfile`) | sauvegarde physique complète + archivage continu du WAL (`archive_command`), zstd |
| WAL-G | v3.0.10 (binaire officiel `wal-g-pg-24.04-amd64`, sha256 vérifié, publié le 2026-11-17), même image | sauvegarde de base physique + `wal-push`, lz4, cible système de fichiers |

Base : PostgreSQL 18.7 (`postgres:18.7`). pg-boss 12.40.1 (vrai schéma `pgboss`). Barman (optionnel dans la consigne) n'a **pas** été testé : il recouvre pgBackRest (sauvegarde physique + WAL) et demande en plus SSH ou streaming depuis un hôte dédié.

## Méthode

Tout est dans `run.sh` (non interactif, ~7 min) :

1. **Jeu de données** (`sql/schema.sql` + `src/boss.mjs seed`) : 1 000 utilisateurs, 2 000 jetons OAuth **chiffrés** (`bytea`, AES via pgcrypto pour fabriquer le chiffré ; la clé est générée par `run.sh` et n'est écrite ni sur disque ni en base), 5 000 workflows (nœuds JSONB), 200 000 exécutions (nœuds avec entrées/sorties), et le vrai schéma pg-boss 12 avec 5 000 jobs et une planification. Base d'environ 131 Mo. Un rôle applicatif `area_app` est créé par `initdb/01-roles.sql` (un `pg_dump` ne contient pas les rôles).
2. **Empreinte** (`sql/verify.sql`) : nombre de lignes et md5 ordonné de chaque table produit (`users`, `oauth_tokens`, `workflows`, `executions`, `pgboss.job`, `pgboss.schedule`), plus le déchiffrement du jeton connu.
3. **Scénario évaluateur** : on sauvegarde (chronométré), on écrit une ligne témoin **après** la sauvegarde, on prend l'empreinte, puis on détruit : `TRUNCATE users, workflows, executions, oauth_tokens CASCADE; DROP SCHEMA pgboss CASCADE;`. On lance ensuite **la commande unique** de restauration (chronométrée, de l'appel jusqu'à une base qui accepte les écritures) :
   - `./dump/restore-pgdump.sh`, `./dump/restore-pgdumpall.sh`, `./dump/restore-backup-local.sh` : dernière sauvegarde ;
   - `./pgbackrest/restore.sh "<heure>"`, `./walg/restore.sh "<heure>"` : **PITR** à l'heure notée juste avant la destruction (un « dernier état » rejouerait aussi la destruction). Si la base tourne encore, le script force d'abord l'archivage du segment WAL courant.

   Réussite = empreinte identique à celle d'avant la destruction **et** le jeton connu se déchiffre **et** pg-boss redémarre et traite un job restauré (`src/boss.mjs check`). Pour les outils WAL, la ligne témoin écrite après la sauvegarde de base doit aussi être revenue : c'est la preuve du PITR.
4. **Crash** : écritures d'un marqueur par seconde (5 s pour pg_dump, 25 s pour les outils WAL avec `archive_timeout = 20 s`), puis `docker kill` du conteneur de la base **et suppression de son volume**, et restauration « dernier état » avec la même commande. On compte les marqueurs survivants et la fenêtre réellement perdue.
5. **Planification** : chaque conteneur cron est relancé avec `* * * * *` (`@every 20s` pour postgres-backup-local), et on attend qu'une nouvelle sauvegarde horodatée apparaisse.
6. **Jetons** : la sauvegarde est décompressée (`pg_restore -f -`, `gunzip`, `zstd -dc`, `lz4 -dc` sur tous les fichiers du dépôt, WAL compris) et on cherche en clair le jeton connu (`ya29.a0POC16-known-plaintext-token-DO-NOT-LEAK`). Le **témoin positif** est l'e-mail `evaluator.control@area.test`, stocké en clair : il doit être trouvé, ce qui prouve que la recherche voit bien le contenu.
7. **Complexité** : nombre de conteneurs et lignes de configuration non vides et hors commentaires. Dumps : bloc du service dans `dump/compose.yml` + scripts de sauvegarde et de restauration. Outils WAL : `image/Dockerfile` + `compose.yml` (base comprise, puisqu'il faut une image et une commande dédiées) + fichier de configuration + `restore.sh`.

Les sauvegardes sont écrites dans `./backups/` (dossier de l'**hôte**, monté en bind mount) : elles survivent à `docker rm` du conteneur et à la suppression du volume de la base, ce que le scénario « crash » vérifie.

## Résultats (exécution réelle du 2026-12-02, `results/RESULTS.md`, run complet 5 min 33 s)

Jeu de données : 1 000 utilisateurs, 2 000 jetons, 5 000 workflows, 200 000 exécutions, 5 000 jobs pg-boss. La base fait 130,9 Mo.

### Scénario évaluateur (TRUNCATE des tables produit + DROP SCHEMA pgboss, puis une commande)

| Candidat | Conteneurs | Lignes de config | Sauvegarde | Taille | Restauration | Données identiques (comptes + md5, jeton déchiffré) | pg-boss traite un job restauré | Écriture postérieure à la sauvegarde récupérée (PITR) |
|---|---|---|---|---|---|---|---|---|
| pg_dump -Fc + cron | 2 (base + `postgres:18.7-alpine`) | 29 | 0,9 s | 15,9 Mo | **1,7 s** | oui | oui | non (attendu) |
| pg_dumpall + cron | 2 | 29 | 1,0 s | 16,4 Mo | 2,2 s | oui | oui | non (attendu) |
| postgres-backup-local | 2 | 19 | 0,6 s | 18,2 Mo | 3,0 s | oui | oui | non (attendu) |
| pgBackRest | 2 (image construite + cron) | 56 | 4,0 s | 55,1 Mo (base seule : 22,7 Mo) | 3,8 s | oui | oui | **oui** |
| WAL-G | 2 (même image + cron) | 67 | 2,4 s | 82,6 Mo (base seule : 34,9 Mo) | 10,3 s | oui | oui | **oui** |

Taille pour les outils WAL : le dépôt entier, c'est-à-dire la sauvegarde de base plus le WAL archivé pendant le seed. Les temps de restauration de WAL-G varient d'un run à l'autre : 4,5 s, 3,4 s puis 10,3 s sur les trois runs complets. Ceux de pgBackRest sont restés entre 3,8 et 4,1 s.

Les restaurations PITR ont visé l'heure relevée une seconde avant la destruction (`2026-12-02 05:58:28.131028+00` pour pgBackRest, `2026-12-02 06:00:24.158882+00` pour WAL-G). Avec `pgbackrest check` ou `pg_switch_wal()` avant l'arrêt, **aucune écriture antérieure à la destruction n'est perdue**.

### Perte de données réelle : crash, conteneur tué **et** volume supprimé, restauration « dernier état »

| Candidat | Écritures (1/s) avant le crash | Retrouvées | Fenêtre perdue | Restauration |
|---|---|---|---|---|
| pg_dump -Fc + cron | 5 (après le dernier dump) | 0 | 5,5 s, soit **tout depuis le dernier dump** | 4,3 s (base réinitialisée puis pg_restore) |
| pgBackRest (`archive_timeout = 20 s`) | 25 | 18 | **8,7 s** | 3,2 s |
| WAL-G (`archive_timeout = 20 s`) | 25 | 17 | **9,7 s** | 2,9 s |

Ce crash n'a été mesuré ni pour pg_dumpall ni pour postgres-backup-local : leur mécanisme est le même que celui de pg_dump (tout ce qui suit le dernier dump est perdu).

**Perte maximale à annoncer, qui découle du calendrier :**

| Mécanisme | Calendrier | Perte maximale |
|---|---|---|
| pg_dump / pg_dumpall / backup-local | `0 * * * *` (toutes les heures) | **1 h** (plus la durée du dump, environ 1 s ici) |
| pgBackRest / WAL-G | sauvegarde complète quotidienne + WAL continu, `archive_timeout = 60 s` | **≈ 1 min** pour un crash avec perte du volume ; **≈ 0** si la base répond encore (on force l'archivage avant de restaurer) |

Sans `archive_timeout`, la valeur par défaut est 0 : un segment WAL n'est archivé qu'une fois plein (16 Mo). Pour une base peu active comme AREA, la perte ne serait donc **pas bornée**.

### Planification, stockage, jetons

| Candidat | Sauvegarde planifiée observée (`* * * * *`) | Nom horodaté | Témoin en clair trouvé | Jeton connu en clair trouvé |
|---|---|---|---|---|
| pg_dump -Fc + cron | oui (46 s après activation) | `area-20261202T055800Z.dump` | 1 | **0** |
| pg_dumpall + cron | oui (47 s) | `cluster-20261202T055801Z.sql.gz` | 1 | **0** |
| postgres-backup-local (`@every 20s`) | oui (32 s) | `last/area-20261202-055747.sql.gz` | 1 | **0** |
| pgBackRest | oui (55 s) | label `20261202-060001F` | 4 (base + WAL) | **0** |
| WAL-G | oui (54 s) | `base_000000030000000000000010` : pas d'heure dans le nom, mais dans les métadonnées (`backup-list`) | 4 | **0** |

Toutes les sauvegardes sont écrites dans `./backups` sur l'hôte, en dehors du conteneur et du volume de la base. Le scénario « crash » le prouve : le volume a été supprimé et la restauration a fonctionné.

### Échecs rencontrés (gardés comme résultats)

- **Run 2 : `restore-pgdump.sh` a échoué après la perte du volume** (`dropdb: connection to server at "db" … Connection refused`). Le healthcheck `pg_isready` passait par le socket Unix. Or, pendant l'`initdb` d'un volume neuf, l'entrypoint officiel lance un serveur **temporaire qui n'écoute que sur le socket** : `docker compose up --wait` déclarait la base « healthy » trop tôt. Correctif : healthcheck en TCP (`pg_isready -h 127.0.0.1`). Le run 1 était passé par chance, le run 3 est passé après le correctif. C'est exactement le cas « l'évaluateur supprime le volume » : à tester avant la soutenance.
- Run 1 : la planification de postgres-backup-local semblait ne jamais produire de fichier. En réalité, le lien symbolique `last/area-latest.sql.gz` se trie après les fichiers horodatés, si bien que `ls | tail -1` renvoyait toujours ce lien. Erreur du script de test, corrigée (`area-2*`). Le même piège guette un script de restauration écrit à la main.

## Verdict

**pg_dump au format custom, planifié par un conteneur cron (`postgres:18.7-alpine` + crond), dans un dossier de l'hôte, avec `dump/restore-pgdump.sh` comme commande unique.** La perte maximale annoncée est de **1 h** (sauvegarde horaire).

- Il satisfait chaque point de SYS-BACKUP au moindre coût : image officielle, 29 lignes, sauvegarde en environ 1 s, restauration en 1,7 s. La commande se lance **sans argument** et marche aussi bien après des `TRUNCATE`/`DROP` qu'après la perte du volume. Le dump inclut le schéma pg-boss, donc la file de travail revient aussi. Le format custom permet de restaurer une seule table (`pg_restore -t`).
- **pgBackRest** est l'option à retenir si une perte d'une heure est jugée inacceptable : PITR démontré, perte mesurée de 8,7 s avec `archive_timeout = 20 s`, `check` intégré qui force l'archivage avant restauration, rétention et compression zstd, et dépôt le plus petit des deux outils WAL. En contrepartie : une image construite (PostgreSQL + pgBackRest), une base reconfigurée (`archive_mode`, `archive_command`, `archive_timeout`), un arrêt de la base pendant la restauration, et **une heure cible à fournir** quand l'évaluateur a détruit des données dans une base encore en marche. Un « dernier état » rejouerait alors la destruction, ce qui n'a pas été mesuré ici.
- **WAL-G** fait de même, mais la configuration de restauration (`restore_command`, `recovery_target_time`, `recovery.signal`) est à écrire à la main (67 lignes), le dépôt est plus gros (lz4) et le nom de sauvegarde n'est pas horodaté.
- **pg_dumpall** n'apporte que les rôles. Ceux-ci sont déjà recréés par `initdb/` : la restauration sur un cluster existant produit 2 erreurs bénignes (`current user cannot be dropped`, `role "postgres" already exists`) et le dump embarque les hachés de mots de passe des rôles.
- **postgres-backup-local** est le plus court (19 lignes) et gère une rétention jour/semaine/mois. Mais l'image date du 2025-09-26 (pg_dump 18.0 face à un serveur 18.7), le format est du SQL brut (pas de restauration sélective), et il faut écrire soi-même le script de restauration.
- **Jetons** : 0 occurrence du jeton connu dans les 5 formats décompressés, alors que le témoin en clair est trouvé à chaque fois. Les jetons restent du chiffré parce qu'ils sont chiffrés **par l'application** (PoC 13) et que la clé n'est ni en base ni dans les sauvegardes. **À documenter** : la clé (`AREA_TOKEN_KEYS`) doit être sauvegardée à part, sinon une restauration rend les jetons illisibles (il faudrait refaire les OAuth), et jamais dans `./backups`. Les e-mails et les hachés de mots de passe, eux, sont en clair dans les sauvegardes : le dossier `./backups` doit être protégé (droits, chiffrement du disque, ou `repo1-cipher-type` de pgBackRest, non mesuré ici).

## Limites

- Sauvegardes sur le **même hôte** que la base, dans un autre dossier : cela protège contre la perte du conteneur ou du volume, pas contre la perte de la machine. Une copie hors site (rsync, S3/MinIO : `repo1-type=s3` pour pgBackRest, `WALG_S3_PREFIX` pour WAL-G) n'a pas été mesurée.
- `archive_timeout = 20 s` pour tenir la mesure en moins de 15 min. La perte de 1 min annoncée pour 60 s est une extrapolation (perte bornée par `archive_timeout` + durée du push), non mesurée.
- Un seul run de crash de 5 ou 25 s par candidat, et des temps sur une seule machine (16 CPU, SSD) avec une base de 131 Mo. pg_dump croît avec la taille de la base. pgBackRest et WAL-G peuvent faire des sauvegardes différentielles ou delta, non testées.
- Barman non testé. La restauration « dernier état » après une destruction SQL, avec une base vivante, n'a pas été mesurée pour les outils WAL.
- Le chiffré des jetons du jeu de données est fabriqué avec pgcrypto (AES-CBC). L'application réelle utilise AES-256-GCM (PoC 13). Le test ne porte que sur la présence ou l'absence du jeton en clair dans les sauvegardes.

## Reproduction

```bash
cd poc/16-backup-restore
./run.sh                 # npm ci, 3 piles Docker poc-16-* successives (port 48000), supprimées à la fin (~6 min)
cat results/RESULTS.md   # tableaux ; results/results.json ; journaux dans results/logs/

# Démonstration manuelle (pile pg_dump) :
docker compose -f dump/compose.yml up -d --wait
docker compose -f dump/compose.yml exec dump /scripts/backup-pgdump.sh      # ou attendre le cron horaire
docker compose -f dump/compose.yml exec db psql -U postgres -d area -c 'TRUNCATE users CASCADE'
./dump/restore-pgdump.sh                                                    # LA commande de restauration
# pgBackRest : ./pgbackrest/restore.sh "2026-12-02 10:00:00+00"   (sans argument : dernier état archivé)
```
