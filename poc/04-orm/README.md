# PoC 04 — Quel ORM TypeScript sur PostgreSQL 18 pour AREA ?

## Question

Pour le backend AREA (dédoublonnage des événements de hooks, « marquer l'événement + créer l'exécution + enfiler le job » de façon atomique, configuration JSON par nœud, migrations relisibles), quel accès aux données retenir ? Le candidat pressenti est **Drizzle + pg-boss** ; on le met en concurrence au lieu de le supposer.

## Candidats (versions exactes, toutes épinglées dans `package.json`)

| Candidat | Paquets | Notes |
|---|---|---|
| SQL brut (référence) | `pg` 8.23.1 | |
| Drizzle ORM | `drizzle-orm` 0.45.4, `drizzle-kit` 0.31.11 | branche stable ; la 1.0 (rc.6) n'est pas testée ici |
| Prisma | `prisma`, `@prisma/client`, `@prisma/adapter-pg` 7.10.1 | **7 épinglé** : `npm i prisma` installe aujourd'hui `8.0.0-rc.36` (tag `latest`) ; la 8 RC n'est pas testée |
| TypeORM | `typeorm` 1.1.3 | entités en `EntitySchema` (pas de décorateurs) |
| Kysely | `kysely` 0.29.9 | query builder typé |
| MikroORM | `@mikro-orm/core`, `@mikro-orm/postgresql` 7.2.13 | entités `defineEntity` |
| Sequelize (référence historique) | `sequelize` 6.37.8, `pg-hstore` 2.3.4 | |
| File de jobs | `pg-boss` 12.40.1 | adaptateurs fournis : `fromDrizzle`, `fromKysely`, `fromPrisma`, `fromKnex` |
| Outillage | Node 24.22.3 (type stripping natif, pas de `tsx`), TypeScript 7.0.2, PostgreSQL 18.7 (`postgres:18.7`) | |

## Méthode

Un seul PostgreSQL 18.7 (conteneur `poc-04-postgres`, port hôte 42010, healthcheck `pg_isready`). Tables identiques pour tous, créées en SQL brut (`hook_events` avec `dedup_key UNIQUE`, `nodes` avec `config JSONB` + index GIN `jsonb_path_ops` **et** index B-tree d'expression `(config->'trigger'->>'repo')`). Chaque ORM implémente la même interface (`src/common.ts`) dans `src/orms/<orm>.ts`.

- **(a) Dédup** : 100 clés × 50 appels parallèles sur la même clé (pool de 50), 3 runs. On compte gagnants, erreurs, lignes en base. D'abord l'API idiomatique, puis le meilleur contournement.
- **(b) Enqueue transactionnel** : dans la transaction de l'ORM, insertion de l'événement + `boss.send()` partageant la transaction (adaptateur pg-boss officiel si disponible, sinon `executeSql` maison), puis exception → l'événement **et** le job doivent disparaître ; contre-épreuve avec commit.
- **(c) JSONB** : filtre sur `config.trigger.repo` avec l'API idiomatique de chaque ORM. Le SQL réellement émis est capturé (patch de `pg.Client.prototype.query`, tous les ORM passent par `pg`) puis passé à `EXPLAIN` avec ses paramètres.
- **(d) Migrations** : même changement v1 → v2 (+ colonne `processed_at`, + index `nodes.workflow_id`) ; SQL généré sauvegardé dans `results/migrations/`.
- **(e) Bench** séquentiel : 10 000 inserts par lots de 100, 10 000 `SELECT` par PK, 1 000 filtres JSONB ; échauffement puis médiane de 3 runs ; `VACUUM ANALYZE` après insertion, GIN en `fastupdate = off` pour que le coût ne dépende pas du vidage de la pending list.
- **(f) Empreinte** : `npm install` isolé du runtime (et du runtime + CLI), taille `du -sb` et nombre de paquets (`npm ls --all`) ; démarrage à froid dans un process neuf (import, init + 1re requête), médiane de 5 ; étape de codegen.
- **(g)** `tsc --noEmit` (TypeScript 7.0.2) sur tout le code.

## Résultats

> **Run complet non effectué** (interrompu à la demande du coordinateur). Les chiffres ci-dessous viennent de **runs exploratoires réels** : KEYS=10 (au lieu de 100) × 50 appels parallèles, 1 run, machine saturée (load ≈ 25). Logs bruts : `results/exploratory-*.log` ; (d), (f), (g) sont complets dans `results/RESULTS.md`. `results/main.json` ne contient plus que le dernier run (Prisma).

### (a) Dédup (10 clés × 50 appels parallèles) et (b) enqueue pg-boss transactionnel

| ORM | Variante idiomatique → résultat | Meilleur contournement → résultat | (b) rollback efface événement **et** job |
|---|---|---|---|
| pg brut | `ON CONFLICT DO NOTHING RETURNING` → oui, 0 erreur | — | oui (executeSql sur le PoolClient) |
| Drizzle 0.45.4 | `.onConflictDoNothing().returning()` → **oui, 0 erreur, sait qui gagne** | — | oui (`fromDrizzle(tx, sql)`) |
| Prisma 7.10.1 | `upsert(update: {})` → **non : 448 puis 490 erreurs P2002**, ne dit pas qui gagne | `create` + catch P2002, `createManyAndReturn({skipDuplicates})`, `$queryRaw ON CONFLICT` → oui, 0 erreur ; `upsert` avec `update` non vide → 0 erreur mais ne dit pas qui gagne | oui (`fromPrisma(tx)`) |
| TypeORM 1.1.3 | `insert` + catch 23505 → oui | `upsert(skipUpdateIfNoValuesChanged)`, QB `.orIgnore().returning('id')` → oui | oui (adaptateur maison `queryRunner.query`) |
| Kysely 0.29.9 | `.onConflict(doNothing).returning('id')` → oui, 0 erreur | — | oui (`fromKysely(trx)`) |
| MikroORM 7.2.13 | `create` + `flush` + catch `UniqueConstraintViolationException` → oui | QB `.onConflict().ignore()` → oui ; `em.upsert` ne dit pas qui gagne | **non** via `em.getConnection().execute()` (`42P02 there is no parameter $1`) ; **oui** via `fromKysely(em.getTransactionContext())` |
| Sequelize 6.37.8 | `findOrCreate` → oui | `create` + catch, `bulkCreate({ignoreDuplicates})` → oui | oui (adaptateur maison `sequelize.query({bind, transaction})`) |

### (c) Filtre JSONB sur `config.trigger.repo` (SQL émis réellement capturé puis `EXPLAIN`)

| ORM | API | SQL | Index utilisé |
|---|---|---|---|
| pg brut, Drizzle, Kysely | gabarit SQL `config @> $1::jsonb` (Drizzle/Kysely n'ont pas d'opérateur JSONB typé) | `@>` | oui (GIN) |
| TypeORM | `JsonContains({...})` | `"config" ::jsonb @> $1` | oui (GIN) |
| MikroORM | `find(Node, { config: { trigger: { repo } } })` | `config->'trigger'->>'repo' = '…'` (valeur **inlinée**) | oui (B-tree d'expression) |
| Prisma | `{ path: ['trigger','repo'], equals }` | `(config #> ARRAY[$1,$2]::text[])::jsonb = $3` | **non** (Seq Scan) |
| Sequelize | `{ config: { trigger: { repo } } }` | `(config #>> '{trigger,repo}') = '…'` | **non** (Seq Scan : expression différente de l'index) |

### (d) Migrations (complet)

Drizzle-kit, Prisma (`migrate diff`, hors ligne), TypeORM et MikroORM (diff contre une base) génèrent tous un SQL relisible et équivalent (`ALTER TABLE … ADD processed_at` + `CREATE INDEX`), voir `results/migrations/*.sql`. Kysely, Sequelize, pg : migrations à écrire à la main.

### (e) Bench exploratoire (1 run, machine saturée — ordres de grandeur seulement)

| ORM | Insert lignes/s | Select PK req/s | Filtre JSONB req/s |
|---|---|---|---|
| pg brut | 515 – 1393 | 6729 – 11718 | 504 – 4713 |
| Drizzle | 261 – 21292 | 6045 – 6471 | 378 – 5433 |
| Prisma | 1094 – 1934 | 2071 – 4100 | 183 – 266 |
| TypeORM | 6822 – 10407 | 1462 – 6570 | 431 – 689 |
| Kysely | 239 – 760 | 3847 – 6075 | 2108 – 7651 |
| MikroORM | 1131 – 2579 | 2011 – 2276 | 1366 – 1404 |
| Sequelize | 10988 | 4219 | 532 |

Les inserts varient d'un facteur 80 pour un même ORM entre deux runs : bruit de la machine + vidage de la pending list GIN (corrigé ensuite par `fastupdate=off`, pas encore re-mesuré). **Non concluant.**

### (f) Empreinte (complet, voir `results/RESULTS.md`)

| ORM | Runtime Mo / paquets | + CLI Mo / paquets | Process → 1re requête (ms, médiane 5) | Codegen |
|---|---|---|---|---|
| pg | 0.5 / 14 | — | 64 | non |
| Drizzle | 11 / 15 | 54.7 / 31 | 1305 (mesure bruitée ; import isolé ≈ 220 ms ensuite) | non |
| Prisma | 78 / 23 | 285.5 / 156 | 356 | **oui** (`prisma generate`, 1544 ms) |
| TypeORM | 24.2 / 42 | — | 206 | non |
| Kysely | 2.2 / 15 | — | 273 | non |
| MikroORM | 5.2 / 22 | — | 271 | non |
| Sequelize | 17.4 / 36 | — | 161 | non |

### (g) `tsc --noEmit` (TypeScript 7.0.2) : **OK, 0 erreur** sur tout le code.

## Verdict (provisoire)

**Drizzle 0.45 + pg-boss est confirmé**, avec Kysely comme alternative équivalente : idiome de dédup exact et sans erreur, adaptateur pg-boss officiel qui partage la transaction (rollback efface aussi le job), migrations SQL générées hors ligne, empreinte faible, pas de codegen. Limite : pas d'opérateur JSONB typé (gabarit `sql`` ` nécessaire, mais il utilise bien l'index GIN).
- Prisma 7 : l'API idiomatique (`upsert`) échoue en concurrence (P2002) et son filtre JSON n'utilise aucun index ; codegen et ~285 Mo d'outillage.
- MikroORM : correct mais pg-boss nécessite un détournement (contexte Kysely interne) ; valeurs JSON inlinées dans le SQL.
- Sequelize : filtre JSON non indexé par défaut ; historique.
- TypeORM 1.x : fonctionne (y compris `JsonContains` indexé) mais pas d'adaptateur pg-boss.

## Limites

- **Chiffres provisoires** : mesurés pendant que d'autres PoC chargeaient la machine (load average ≈ 20-28 sur 16 cœurs). Les écarts de débit < ×2 ne sont pas significatifs ; le coordinateur relance `run.sh` à vide.
- Bench séquentiel mono-connexion : il mesure le surcoût par requête de l'ORM, pas le débit maximal du serveur.
- MikroORM : chaque requête du bench passe par `em.fork()` (contexte « par requête » réaliste, mais coût d'identity map inclus).
- Migrations TypeORM / MikroORM : le diff est obtenu par l'API programmatique utilisée par leurs CLI (`SchemaBuilder.log()`, `getUpdateSchemaSQL()`), pas par la CLI elle-même ; le paquet `@mikro-orm/migrations` n'est pas installé.
- Drizzle 1.0 RC et Prisma 8 RC non testés.
- `npm` 12 bloque les scripts `postinstall` par défaut (`esbuild`, `@prisma/engines`) : sans effet observé ici (`prisma generate`, `prisma migrate diff` et `drizzle-kit generate` fonctionnent).

## Reproduction

```bash
./run.sh                    # ~ quelques minutes ; écrit results/results.json et results/RESULTS.md, puis supprime le conteneur
ORMS=drizzle,kysely ./run.sh  # sous-ensemble
```

Prérequis : Docker, Node ≥ 24 (type stripping), port 42010 libre.
Fichiers : `src/main.ts` (a, b, c, e), `src/migrations.ts` (d), `src/footprint.ts` + `src/cold.ts` (f), `src/report.ts`, `src/orms/*.ts`, `drizzle/`, `prisma/`.
