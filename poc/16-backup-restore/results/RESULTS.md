# PoC 16 — résultats bruts (2026-12-02T06:02Z)

Jeu de données : 1000 users, 2000 tokens, 5000 workflows, 200000 executions, 5000 pg-boss jobs ; taille de la base 130.9 Mo ; seed 3.3 s. Durée totale du run : 333.1 s.

## Mise en place, sauvegarde, restauration (scénario évaluateur : TRUNCATE des tables produit + DROP SCHEMA pgboss)

| Candidat | Conteneurs | Lignes de config | Sauvegarde | Taille | Restauration (1 commande) | Code retour | Données identiques (comptes + md5) | pg-boss refonctionne | Écriture postérieure à la sauvegarde conservée | PITR démontré |
|---|---|---|---|---|---|---|---|---|---|---|
| pg_dump -Fc + cron (sidecar) | 2 | 29 | 0.9 s | 15.9 Mo | 1.7 s | 0 | oui | oui | **non** | **non** |
| pg_dumpall + cron (sidecar) | 2 | 29 | 1.0 s | 16.4 Mo | 2.2 s | 0 | oui | oui | **non** | **non** |
| postgres-backup-local | 2 | 19 | 0.6 s | 18.2 Mo | 3.0 s | 0 | oui | oui | **non** | **non** |
| pgBackRest | 2 | 56 | 4.0 s | 55.1 Mo | 3.8 s | 0 | oui | oui | oui | oui |
| WAL-G | 2 | 67 | 2.4 s | 82.6 Mo | 10.3 s | 0 | oui | oui | oui | oui |

Physique : taille = dépôt complet (sauvegarde de base + WAL archivés pendant le seed) ; base seule : pgBackRest 22.7 Mo, WAL-G 34.9 Mo.

## Perte de données mesurée (crash : écritures 1/s, puis conteneur tué ET volume supprimé, restauration « dernier état »)

| Candidat | Écritures pendant la fenêtre | Survivantes après restauration | Fenêtre perdue | Restauration | Code retour |
|---|---|---|---|---|---|
| pg_dump -Fc + cron (sidecar) | 5 | 0 | 5.5 s | 4.3 s | 0 |
| pg_dumpall + cron (sidecar) | non mesuré | non mesuré | non mesuré | non mesuré | non mesuré |
| postgres-backup-local | non mesuré | non mesuré | non mesuré | non mesuré | non mesuré |
| pgBackRest | 25 | 18 | 8.7 s | 3.2 s | 0 |
| WAL-G | 25 | 17 | 9.7 s | 2.9 s | 0 |

## Planification, stockage, jetons

| Candidat | Sauvegarde planifiée observée | Attente | Témoin en clair trouvé (grep) | Jeton connu en clair trouvé | Jetons uniquement chiffrés |
|---|---|---|---|---|---|
| pg_dump -Fc + cron (sidecar) | oui | 46.3 s | 1 | 0 | oui |
| pg_dumpall + cron (sidecar) | oui | 47.4 s | 1 | 0 | oui |
| postgres-backup-local | oui | 32.2 s | 1 | 0 | oui |
| pgBackRest | oui | 55.4 s | 4 | 0 | oui |
| WAL-G | oui | 53.5 s | 4 | 0 | oui |

## Versions

- postgres : `18.7 (Debian 18.7-1.pgdg13+5)`
- pg_dump_sidecar : `pg_dump (PostgreSQL) 18.7`
- pg_dump_backup_local : `pg_dump (PostgreSQL) 18.0 (Debian 18.0-1.pgdg13+3)`
- image postgres:18.7 : `postgres@sha256:64c8b0d31e4ab6ea665e8426ea406a94bf52de3c05b3a4a8bf713704eefa9328`
- image postgres:18.7-alpine : `postgres@sha256:0115267ab5a509022df9319c77be365cef335adb71556c75f60f5360ee247e71`
- image prodrigestivill/postgres-backup-local:18-debian-d257e5d : `prodrigestivill/postgres-backup-local@sha256:f70742ebe42b2277689b028d1fd15aa80f77cffa01da163cc9f85a6ff1866e7f`
- pgbackrest : `pgBackRest 2.60.1`
- wal-g : `wal-g version v3.0.10	c4f30d4	2026.11.17_20:44:42	PostgreSQL`
