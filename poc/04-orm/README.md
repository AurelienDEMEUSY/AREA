# PoC 04 — Quel ORM TypeScript sur PostgreSQL 18 pour AREA ?

## Question

Pour le backend AREA (dédoublonnage des événements de hooks, « marquer l'événement + créer l'exécution + enfiler le job » de façon atomique, configuration JSON par nœud, migrations relisibles), quel accès aux données retenir ? Le candidat pressenti est **Drizzle + pg-boss** ; on le met en concurrence au lieu de le supposer.

## Candidats (versions exactes, toutes épinglées)

| Candidat | Paquets | Notes |
|---|---|---|
| SQL brut (référence) | `pg` 8.23.1 | |
| Drizzle ORM | `drizzle-orm` 0.45.4, `drizzle-kit` 0.31.11 | branche stable (`latest`) |
| **Drizzle ORM 1.0 RC** (`drizzle-rc`) | `drizzle-orm-rc` = `npm:drizzle-orm@1.0.0-rc.6` (alias dans `package.json`) ; `drizzle-kit` 1.0.0-rc.6 + `drizzle-orm` 1.0.0-rc.6 dans `drizzle-rc/` | tag npm `rc`. drizzle-kit RC importe `drizzle-orm` par son nom et exige `drizzle-orm >= 1.0.0-rc.5` (peer) : sous alias à la racine, il trouverait le 0.45.4 (`npm i` refuse : `ERESOLVE`), d'où le sous-dossier |
| Prisma | `prisma`, `@prisma/client`, `@prisma/adapter-pg` 7.10.1 | **7 épinglé** : `npm i prisma` installe aujourd'hui `8.0.0-rc.36` (tag `latest`) |
| **Prisma 8 RC** (`prisma8`) | sous-paquet `prisma8/` : `prisma` 8.0.0-rc.36 (CLI), `@prisma/orm-postgres` 8.0.0-rc.25 (tag `latest` de ce paquet), `pg` 8.23.1, `temporal-polyfill` 1.0.9 | réécriture TypeScript : nouveaux paquets (`@prisma/client` n'existe plus en 8), contrat `contract.prisma` → `contract.json` + `contract.d.ts` |
| TypeORM | `typeorm` 1.1.3 | entités en `EntitySchema` (pas de décorateurs) |
| Kysely | `kysely` 0.29.9 | query builder typé |
| MikroORM | `@mikro-orm/core`, `@mikro-orm/postgresql` 7.2.13 | entités `defineEntity` |
| Sequelize (référence historique) | `sequelize` 6.37.8, `pg-hstore` 2.3.4 | |
| File de jobs | `pg-boss` 12.40.1 | adaptateurs fournis : `fromDrizzle`, `fromKysely`, `fromPrisma`, `fromKnex` |
| Outillage | Node 24.22.3 (type stripping natif, pas de `tsx`), TypeScript 7.0.2, PostgreSQL 18.7 (`postgres:18.7`) | |

## Méthode

Un seul PostgreSQL 18.7 (conteneur `poc-04-postgres`, port hôte 42010, healthcheck `pg_isready`). Tables identiques pour tous, créées en SQL brut (`hook_events` avec `dedup_key UNIQUE`, `nodes` avec `config JSONB` + index GIN `jsonb_path_ops` **et** index B-tree d'expression `(config->'trigger'->>'repo')`). Chaque ORM implémente la même interface (`src/common.ts`) dans `src/orms/<orm>.ts` ; les deux RC tournent côte à côte avec les versions stables, dans le même process et sur la même base (`src/orms/drizzle-rc.ts`, `src/orms/prisma8.ts`). Prisma 8 reçoit un `pg.Pool` du `pg` racine (option `pg:`), ce qui garde la capture du SQL émis identique aux autres.

- **(a) Dédup** : 100 clés × 50 appels parallèles sur la même clé (pool de 50), 3 runs. On compte gagnants, erreurs, lignes en base. D'abord l'API idiomatique, puis le meilleur contournement.
- **(b) Enqueue transactionnel** : dans la transaction de l'ORM, insertion de l'événement + `boss.send()` partageant la transaction (adaptateur pg-boss officiel si disponible, sinon `executeSql` maison), puis exception → l'événement **et** le job doivent disparaître ; contre-épreuve avec commit.
- **(c) JSONB** : filtre sur `config.trigger.repo` avec l'API idiomatique de chaque ORM. Le SQL réellement émis est capturé (patch de `pg.Client.prototype.query`, tous les ORM passent par `pg`) puis passé à `EXPLAIN` avec ses paramètres.
- **(d) Migrations** : même changement v1 → v2 (+ colonne `processed_at`, + index `nodes.workflow_id`) ; SQL généré sauvegardé dans `results/migrations/`.
- **(e) Bench** séquentiel : 10 000 inserts par lots de 100, 10 000 `SELECT` par PK, 1 000 filtres JSONB ; échauffement puis médiane de 3 runs ; `VACUUM ANALYZE` après insertion, GIN en `fastupdate = off` pour que le coût ne dépende pas du vidage de la pending list.
- **(f) Empreinte** : `npm install` isolé du runtime (et du runtime + CLI), taille `du -sb` et nombre de paquets (`npm ls --all`) ; démarrage à froid dans un process neuf (import, init + 1re requête), médiane de 5 ; étape de codegen.
- **(g)** `tsc --noEmit` (TypeScript 7.0.2) sur tout le code.

## Résultats

Run complet du 2026-12-02 (21:06 → 21:34 UTC), 9 cas, `KEYS=100 PAR=50 RUNS=3`, machine sans autre charge. Détail : `results/RESULTS.md`, brut : `results/results.json`. Les 7 cas stables ont été remesurés dans ce même run (pas de fusion avec l'ancien run) pour que les 9 lignes soient comparables entre elles.

### (a) Dédup (100 clés × 50 appels parallèles, 3 runs) et (b) enqueue pg-boss transactionnel

| ORM | Variante idiomatique → résultat | Contournements → résultat | (b) rollback efface événement **et** job |
|---|---|---|---|
| pg brut | `ON CONFLICT DO NOTHING RETURNING` → oui, 0 erreur | — | oui (executeSql sur le PoolClient) |
| Drizzle 0.45.4 | `.onConflictDoNothing().returning()` → **oui, 0 erreur, sait qui gagne** | — | oui (`fromDrizzle(tx, sql)`) |
| **Drizzle 1.0 RC** | même code, inchangé → **oui, 0 erreur, sait qui gagne** | — | **oui** (`fromDrizzle(tx, sql)` avec le `sql` de la RC) |
| Prisma 7.10.1 | `upsert(update: {})` → **non : 14 683 erreurs P2002** sur 15 000 appels, ne dit pas qui gagne | `create` + catch P2002, `createManyAndReturn({skipDuplicates})`, `$queryRaw ON CONFLICT` → oui, 0 erreur ; `upsert` avec `update` non vide → 0 erreur mais ne dit pas qui gagne | oui (`fromPrisma(tx)`) |
| **Prisma 8 RC** | `upsert({ create, update: {}, conflictOn })` → **0 erreur**, mais ne dit pas qui gagne | `create` + catch `sqlState === '23505'`, `createAll([...], { onConflict: 'skip', conflictOn: ['dedupKey'] })`, `db.raw.sql … ON CONFLICT` → oui, 0 erreur, sait qui gagne | **`fromPrisma(tx)` ne marche plus** ; oui avec un adaptateur maison (voir plus bas) |
| TypeORM 1.1.3 | `insert` + catch 23505 → oui | `upsert(skipUpdateIfNoValuesChanged)`, QB `.orIgnore().returning('id')` → oui | oui (adaptateur maison `queryRunner.query`) |
| Kysely 0.29.9 | `.onConflict(doNothing).returning('id')` → oui, 0 erreur | — | oui (`fromKysely(trx)`) |
| MikroORM 7.2.13 | `create` + `flush` + catch `UniqueConstraintViolationException` → oui | QB `.onConflict().ignore()` → oui ; `em.upsert` ne dit pas qui gagne | oui via `fromKysely(em.getTransactionContext())` (`em.getConnection().execute()` échoue : `42P02`) |
| Sequelize 6.37.8 | `findOrCreate` → oui | `create` + catch, `bulkCreate({ignoreDuplicates})` → oui | oui (adaptateur maison `sequelize.query({bind, transaction})`) |

### (c) Filtre JSONB sur `config.trigger.repo` (SQL émis réellement capturé puis `EXPLAIN`)

| ORM | API | SQL | Index utilisé |
|---|---|---|---|
| pg brut, Drizzle 0.45, **Drizzle 1.0 RC**, Kysely | gabarit SQL `config @> $1::jsonb` (aucun opérateur JSONB typé, RC comprise) | `@>` | oui (GIN) |
| **Prisma 8 RC** | canal brut `db.raw.sql\`… @> ${json}::jsonb\`.returnsRow({…})` : l'ORM n'offre que `eq/neq/lt/…/in/isNull` sur un champ `Json` | `@>` | oui (GIN) |
| TypeORM | `JsonContains({...})` | `"config" ::jsonb @> $1` | oui (GIN) |
| MikroORM | `find(Node, { config: { trigger: { repo } } })` | `config->'trigger'->>'repo' = '…'` (valeur **inlinée**) | oui (B-tree d'expression) |
| Prisma 7 | `{ path: ['trigger','repo'], equals }` | `(config #> ARRAY[$1,$2]::text[])::jsonb = $3` | **non** (Seq Scan) |
| Sequelize | `{ config: { trigger: { repo } } }` | `(config #>> '{trigger,repo}') = '…'` | **non** (Seq Scan) |

### (d) Migrations

Tous les outils à diff produisent le même SQL (`ADD COLUMN processed_at` + `CREATE INDEX nodes_workflow_id_idx`), voir `results/migrations/*.sql`.
- **drizzle-kit 1.0 RC** : hors ligne comme la 0.31, mais nouveau format de dossier (`<horodatage>_<nom>/migration.sql` + `snapshot.json`, plus de `meta/_journal.json`).
- **Prisma 8 RC** : `prisma contract emit` puis `prisma migration plan` (hors ligne). L'artefact est un **`migration.ts`** (opérations TypeScript `this.addColumn(...)`, `this.createIndex(...)`), pas un `.sql` : le SQL ne sort qu'en aperçu (`prisma migration show --json`).
- Kysely, Sequelize, pg : migrations à écrire à la main.

### (e) Bench séquentiel (médiane de 3 runs)

Run du 03/12/2026, machine au repos, profil d'énergie `performance`, sur secteur (relevé dans `results/results.json`, `meta.powerAtStart` / `meta.powerAtEnd`), 255 s pour les 9 cas.

| ORM | Insert lignes/s | Select PK req/s | Filtre JSONB req/s |
|---|---|---|---|
| pg brut | 42700 | 25220 | 11699 |
| Drizzle 0.45.4 | 31694 | 13769 | 10153 |
| Drizzle 1.0 RC | 23238 | 21485 | 9817 |
| Prisma 7.10.1 | 14952 | 8053 | 318 |
| Prisma 8 RC | 21809 | 8432 | 6202 |
| TypeORM | 23711 | 12171 | 9088 |
| Kysely | 25657 | 19983 | 9460 |
| MikroORM | 23380 | 8269 | 4187 |
| Sequelize | 22706 | 12929 | 784 |

Un run précédent (02/12 au soir) avait tourné en profil `power-saver` (CPU entre 0,46 et 0,95 GHz) avec des débits 4 à 25 fois plus bas et très bruités ; il est remplacé par celui-ci. Écarts qui tiennent : le filtre JSONB de Prisma 7 reste 30 fois plus lent que Drizzle (Seq Scan), Prisma 8 le ramène au niveau des autres (index GIN via `@>`). Entre Drizzle 0.45 et 1.0 RC, l'insertion est plus rapide en 0.45 et la lecture par clé en 1.0 RC : pas de gain net à migrer.

### (f) Empreinte

| ORM | Runtime Mo / paquets | + CLI Mo / paquets | Process → 1re requête (ms) | Codegen |
|---|---|---|---|---|
| pg | 0.5 / 14 | — | 88 | non |
| Drizzle 0.45.4 | 11 / 15 | 54.7 / 31 | 297 | non |
| **Drizzle 1.0 RC** | **5.5 / 15** | **13 / 16** | 136 | non |
| Prisma 7.10.1 | 78 / 23 | 285.5 / 156 | 153 | oui (`prisma generate`, 583 ms) |
| **Prisma 8 RC** | 58 / **90** | 186.3 / 206 | 415 | oui (`prisma contract emit`, 691 ms ; contrat 29 Kio) |
| TypeORM | 24.2 / 42 | — | 152 | non |
| Kysely | 2.2 / 15 | — | 136 | non |
| MikroORM | 5.2 / 22 | — | 206 | non |
| Sequelize | 17.4 / 36 | — | 165 | non |



### (g) `tsc --noEmit` (TypeScript 7.0.2) : **OK, 0 erreur** sur tout le code (RC comprises).

## Release candidates : changements cassants rencontrés

**Drizzle 1.0.0-rc.6** — aucun changement de code pour notre usage :
- `src/orms/drizzle-rc.ts` est une copie de `drizzle.ts` où seuls les imports changent (`drizzle-orm` → `drizzle-orm-rc`) ; le schéma `pgTable` aussi. `drizzle({ connection })`, `onConflictDoNothing().returning()`, `db.transaction`, `tx.execute` et le gabarit `sql` se comportent pareil ; tsc passe sans modification.
- pg-boss : **`fromDrizzle(tx, sql)` fonctionne tel quel** (rollback 0/0, commit 1/1) à condition de passer le `sql` de la RC.
- Cassant côté outillage : drizzle-kit 1.0 RC refuse un dossier de migrations 0.x (`Your migrations folder format is outdated, please run drizzle-kit up`) ; `drizzle-kit up` le convertit (vérifié sur un dossier généré par 0.31.11), puis `generate` repart normalement. Et drizzle-kit RC ne peut pas cohabiter avec drizzle-orm 0.45 dans le même `package.json` (peer `drizzle-orm >= 1.0.0-rc.5`).
- Toujours pas d'opérateur JSONB typé dans l'API (les types de `arrayContains` acceptent désormais une colonne non tableau, mais attendent sa valeur complète ; non testé ici) : le gabarit `sql` reste nécessaire.

**Prisma 8.0.0-rc.36 / `@prisma/orm-postgres` 8.0.0-rc.25** — tout le code d'accès est à réécrire :
- Paquets : `@prisma/client` + `@prisma/adapter-pg` remplacés par `@prisma/orm-postgres` (peer : `pg`, `temporal-polyfill`) ; `schema.prisma` + `prisma generate` remplacés par `contract.prisma` (`// use prisma-8`, types `Json(storage: jsonb)`, `DateTime(precision: 6)`) + `prisma contract emit`.
- `prisma.config.ts` : la forme Prisma 7 (`defineConfig` de `prisma/config`) est refusée (`CLI.CONFIG_MISSING_MARKER`) ; il faut `definePrismaConfig({ orm: ormConfig({...}) })`. Surtout, la CLI 8 **remonte jusqu'au `.git` en enchaînant tous les `prisma.config.ts`** : lancée dans `prisma8/`, elle lisait celui de Prisma 7 du dossier parent et s'arrêtait, même avec `--config`. Il faut `parent: false` dans la config du sous-paquet.
- Client : `new PrismaClient({ adapter })` → `postgres({ contract, pg: pool })` ; `prisma.hookEvent.create({ data })` → `db.orm.public.HookEvent.create({...})` ; `findUnique({ where })` → `.where({ id }).first()` ; `createMany` → `createAndCount` / `createAll` ; `$transaction(fn)` → `db.transaction(fn)` (`db.$transaction is not a function`) ; `$queryRaw` → `db.query(db.raw.sql\`…\`.returnsRow({ col: 'pg/int4@1' }).build())`, chaque colonne du résultat devant être déclarée avec son codec ; `$disconnect` → `db.close()`. L'erreur d'unicité n'est plus `PrismaClientKnownRequestError` P2002 mais `SqlQueryError` avec `sqlState: '23505'`.
- pg-boss : **`fromPrisma(tx)` ne fonctionne plus** — tsc : `Property '$queryRawUnsafe' is missing in type 'PostgresTransactionContext<…>'` ; à l'exécution : `tx.$queryRawUnsafe is not a function`. Contournement écrit ici (`fromPrisma8` dans `src/orms/prisma8.ts`) : redécouper le texte `$1..$n` de pg-boss en gabarit pour `tx.raw.sql` et déclarer la colonne `id` lue par `send()`. Il passe le test (rollback 0/0, commit 1/1) mais ne couvre que `send()` : un autre appel pg-boss qui lirait d'autres colonnes les perdrait.
- Migrations : artefact `migration.ts` au lieu de SQL (voir (d)) ; `migration plan` sans `--from` sur un dossier existant échoue (`MIGRATION.PLAN_ORIGIN_UNKNOWN`).
- Positif : l'`upsert` à `update` vide ne lève plus d'erreur en concurrence (0 erreur contre 14 683 P2002 en 7) et le filtre JSON passe par `@>` indexé — mais seulement via le canal SQL brut.

## Verdict

**Drizzle 0.45 + pg-boss est confirmé**, avec Kysely comme alternative équivalente : idiome de dédup exact et sans erreur, adaptateur pg-boss officiel qui partage la transaction (rollback efface aussi le job), migrations SQL générées hors ligne, empreinte faible, pas de codegen. Limite : pas d'opérateur JSONB typé (gabarit `sql`` ` nécessaire, mais il utilise bien l'index GIN).
- Prisma 7 : l'API idiomatique (`upsert`) échoue en concurrence (P2002) et son filtre JSON n'utilise aucun index ; codegen et ~285 Mo d'outillage.
- MikroORM : correct mais pg-boss nécessite un détournement (contexte Kysely interne) ; valeurs JSON inlinées dans le SQL.
- Sequelize : filtre JSON non indexé par défaut ; historique.
- TypeORM 1.x : fonctionne (y compris `JsonContains` indexé) mais pas d'adaptateur pg-boss.

**Les RC ne changent pas le choix : on garde Drizzle 0.45.4 épinglé.**
- **Drizzle 1.0 RC** passe tous les tests avec le même code, garde `fromDrizzle` et allège l'outillage (drizzle-kit 13 Mo / 16 paquets au lieu de 54,7 Mo / 31). Aucun gain fonctionnel pour AREA (toujours pas d'opérateur JSONB typé), performances indiscernables dans ce run. La migration plus tard sera peu coûteuse : changer les imports et lancer une fois `drizzle-kit up` sur le dossier de migrations. À réévaluer quand la 1.0 sort du tag `rc`.
- **Prisma 8 RC** corrige deux défauts de Prisma 7 relevés ici (upsert concurrent sans erreur, JSON indexable via le SQL brut), mais réécrit toute l'API, casse l'adaptateur pg-boss `fromPrisma` (adaptateur maison nécessaire), produit des migrations en TypeScript plutôt qu'en SQL, garde une étape de codegen et pèse 90 paquets au runtime. Il ne rattrape pas Drizzle sur nos critères.

## Limites

- Bench mesuré sur une seule machine (profil `performance`, sur secteur) ; l'énergie au début et à la fin est notée dans `results/main.json` (`meta.powerAtStart` / `powerAtEnd`).
- Bench séquentiel mono-connexion : il mesure le surcoût par requête de l'ORM, pas le débit maximal du serveur.
- MikroORM : chaque requête du bench passe par `em.fork()` (contexte « par requête » réaliste, mais coût d'identity map inclus).
- Migrations TypeORM / MikroORM : le diff est obtenu par l'API programmatique utilisée par leurs CLI (`SchemaBuilder.log()`, `getUpdateSchemaSQL()`), pas par la CLI elle-même ; le paquet `@mikro-orm/migrations` n'est pas installé.
- RC testées à une date donnée (rc.6 pour Drizzle, rc.36 / rc.25 pour Prisma) : elles bougent vite (`prisma@8.0.0-rc.37` est sorti le jour même sous le tag `next`). L'empreinte de Prisma 8 mesure ce que `npm` installe, peers auto-installés compris ; sa répartition par paquet n'a pas été détaillée.
- Prisma 8 : on n'a pas cherché quel SQL émet l'`upsert` qui ne lève plus d'erreur ; seul le résultat (0 erreur, 100 lignes) est mesuré.
- `npm` 12 bloque les scripts `postinstall` par défaut (`esbuild`, `@prisma/engines`) : sans effet observé ici.

## Reproduction

```bash
./run.sh                         # ~ 4 à 5 min (machine au repos, profil performance) ; écrit results/results.json et results/RESULTS.md, puis supprime le conteneur
ORMS=drizzle,drizzle-rc ./run.sh   # sous-ensemble pour (a), (b), (c), (e) ; (d) et (f) couvrent toujours les 9 cas
```

Prérequis : Docker, Node ≥ 24 (type stripping), port 42010 libre.
Fichiers : `src/main.ts` (a, b, c, e), `src/migrations.ts` (d), `src/footprint.ts` + `src/cold.ts` (f), `src/report.ts`, `src/orms/*.ts`, `drizzle/` (schémas 0.45 et `schema-rc.ts`), `drizzle-rc/` (drizzle-kit 1.0 RC), `prisma/` (Prisma 7), `prisma8/` (Prisma 8 : `prisma.config.ts`, `src/prisma/contract.prisma`, `src/db.ts`, `mig/`).
