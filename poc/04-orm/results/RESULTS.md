# Résultats PoC 04 — ORM TypeScript sur PostgreSQL

Généré le 2026-12-03T07:14:35.375Z — Node v24.22.3, PostgreSQL 18.7 (Debian 18.7-1.pgdg13+5). Paramètres : {"KEYS":100,"PAR":50,"RUNS":3,"N_INSERT":10000,"BATCH":100,"N_SELECT":10000,"N_JSON":1000}. Énergie (profil / batterie) au début : performance / Full, à la fin : performance / Full.

## (a) Insert de dédoublonnage (50 appels parallèles × 100 clés, 3 runs)

| ORM | Variante | Correct | Sait qui a gagné | Gagnants par run | Erreurs (total) | Exemple d'erreur |
|---|---|---|---|---|---|---|
| raw | `on_conflict_do_nothing_returning` | oui | oui | 100 / 100 / 100 | 0 |  |
| drizzle | `onConflictDoNothing_returning` | oui | oui | 100 / 100 / 100 | 0 |  |
| drizzle-rc | `onConflictDoNothing_returning` | oui | oui | 100 / 100 / 100 | 0 |  |
| prisma | `upsert` | non | non | ? (100 lignes) / ? (100 lignes) / ? (100 lignes) | 14700 | P2002 Invalid `prisma.hookEvent.upsert()` invocation: / Unique constraint failed on the constraint: `hook_even |
| prisma | `upsert_nonEmptyUpdate` | oui | non | ? (100 lignes) / ? (100 lignes) / ? (100 lignes) | 0 |  |
| prisma | `create_catch_P2002` | oui | oui | 100 / 100 / 100 | 0 |  |
| prisma | `createManyAndReturn_skipDuplicates` | oui | oui | 100 / 100 / 100 | 0 |  |
| prisma | `queryRaw_on_conflict` | oui | oui | 100 / 100 / 100 | 0 |  |
| prisma8 | `upsert_emptyUpdate` | oui | non | ? (100 lignes) / ? (100 lignes) / ? (100 lignes) | 0 |  |
| prisma8 | `create_catch_23505` | oui | oui | 100 / 100 / 100 | 0 |  |
| prisma8 | `createAll_onConflictSkip` | oui | oui | 100 / 100 / 100 | 0 |  |
| prisma8 | `rawSql_on_conflict` | oui | oui | 100 / 100 / 100 | 0 |  |
| typeorm | `insert_catch_23505` | oui | oui | 100 / 100 / 100 | 0 |  |
| typeorm | `upsert_skipUpdateIfNoValuesChanged` | oui | oui | 100 / 100 / 100 | 0 |  |
| typeorm | `qb_orIgnore_returning` | oui | oui | 100 / 100 / 100 | 0 |  |
| kysely | `onConflict_doNothing_returning` | oui | oui | 100 / 100 / 100 | 0 |  |
| mikroorm | `persist_flush_catch_unique` | oui | oui | 100 / 100 / 100 | 0 |  |
| mikroorm | `em_upsert` | oui | non | ? (100 lignes) / ? (100 lignes) / ? (100 lignes) | 0 |  |
| mikroorm | `qb_insert_onConflict_ignore` | oui | oui | 100 / 100 / 100 | 0 |  |
| sequelize | `findOrCreate` | oui | oui | 100 / 100 / 100 | 0 |  |
| sequelize | `create_catch_unique` | oui | oui | 100 / 100 / 100 | 0 |  |
| sequelize | `bulkCreate_ignoreDuplicates` | oui | oui | 100 / 100 / 100 | 0 |  |

## (b) Transaction ORM + `pg-boss.send()` puis rollback forcé

| ORM | Adaptateur pg-boss | Rollback : événement / job | Commit : événement / job | Correct |
|---|---|---|---|---|
| raw | executeSql sur le PoolClient | 0 / 0 | 1 / 1 | oui |
| drizzle | fromDrizzle(tx, sql) | 0 / 0 | 1 / 1 | oui |
| drizzle-rc | fromDrizzle(tx, sql) (sql de drizzle-orm 1.0 RC) | 0 / 0 | 1 / 1 | oui |
| prisma | fromPrisma(tx) | 0 / 0 | 1 / 1 | oui |
| prisma8 | maison : tx.raw.sql + returnsRow (fromPrisma(tx) impossible : pas de $queryRawUnsafe) | 0 / 0 | 1 / 1 | oui |
| typeorm | maison : queryRunner.query | 0 / 0 | 1 / 1 | oui |
| kysely | fromKysely(trx) | 0 / 0 | 1 / 1 | oui |
| mikroorm | fromKysely(em.getTransactionContext()) | 0 / 0 | 1 / 1 | oui |
| sequelize | maison : sequelize.query(bind, transaction) | 0 / 0 | 1 / 1 | oui |

## (c) Filtre JSONB sur clé imbriquée (index GIN `jsonb_path_ops` + index B-tree d'expression `config->'trigger'->>'repo'`)

| ORM | API utilisée | SQL émis (extrait) | Index utilisé | Lignes |
|---|---|---|---|---|
| raw | `SQL brut : config @> $1::jsonb` | `WHERE config @> $1::jsonb` | oui | 10/10 |
| drizzle | `sql`${nodes.config} @> ${json}::jsonb` (pas d'opérateur JSON typé)` | `WHERE "nodes"."config" @> $1::jsonb` | oui | 10/10 |
| drizzle-rc | `sql`${nodes.config} @> ${json}::jsonb` (pas d'opérateur JSON typé)` | `WHERE "nodes"."config" @> $1::jsonb` | oui | 10/10 |
| prisma | `findMany({ where: { config: { path: ['trigger','repo'], equals } } })` | `WHERE ("public"."nodes"."config"#>ARRAY[$1, $2]::text[])::jsonb::jsonb = $3 OFFSET $4` | non | 10/10 |
| prisma8 | `db.raw.sql`… WHERE config @> ${json}::jsonb`.returnsRow({…}) (pas d'opérateur JSON dans l'ORM)` | `WHERE config @> $1::jsonb` | oui | 10/10 |
| typeorm | `find({ where: { config: JsonContains({ trigger: { repo } }) } })` | `WHERE (("Node"."config" ::jsonb @> $1))` | oui | 10/10 |
| kysely | `where(sql`config @> ${json}::jsonb`) (pas d'opérateur @> typé)` | `WHERE config @> $1::jsonb` | oui | 10/10 |
| mikroorm | `em.find(Node, { config: { trigger: { repo } } })` | `WHERE "n0"."config"->'trigger'->>'repo' = 'org/repo-42'` | oui | 10/10 |
| sequelize | `findAll({ where: { config: { trigger: { repo } } } })` | `WHERE ("Node"."config"#>>'{trigger,repo}') = 'org/repo-42';` | non | 10/10 |

## (d) Migrations générées (v1 → v2 : + `hook_events.processed_at`, + index `nodes.workflow_id`)

| ORM | Génère du SQL relisible | Outil | Base nécessaire | Fichier |
|---|---|---|---|---|
| raw | non | aucun | non | — |
| drizzle | oui | drizzle-kit generate | non | results/migrations/drizzle.sql |
| drizzle-rc | oui | drizzle-kit 1.0 RC generate | non | results/migrations/drizzle-rc.sql |
| prisma | oui | prisma migrate diff --from-schema --to-schema --script | non | results/migrations/prisma.sql |
| prisma8 | oui | prisma contract emit + migration plan (migration.ts ; SQL via migration show) | non | results/migrations/prisma8.sql |
| typeorm | oui | typeorm migration:generate (SchemaBuilder.log) | oui | results/migrations/typeorm.sql |
| kysely | non | Migrator : migrations écrites à la main (up/down en TS) | non | — |
| mikroorm | oui | SchemaGenerator.getUpdateSchemaSQL (= migration:create) | oui | results/migrations/mikroorm.sql |
| sequelize | non | sequelize-cli : squelettes vides à remplir ; sync({ alter }) non relisible | non | — |

## (e) Bench (séquentiel, médiane de 3 runs après échauffement)

| ORM | Insert 10k (lots de 100), lignes/s | Select par PK, req/s | Filtre JSONB, req/s |
|---|---|---|---|
| raw | 42700 | 25220 | 11699 |
| drizzle | 31694 | 13769 | 10153 |
| drizzle-rc | 23238 | 21485 | 9817 |
| prisma | 14952 | 8053 | 318 |
| prisma8 | 21809 | 8432 | 6202 |
| typeorm | 23711 | 12171 | 9088 |
| kysely | 25657 | 19983 | 9460 |
| mikroorm | 23380 | 8269 | 4187 |
| sequelize | 22706 | 12929 | 784 |

## (f) Empreinte

| ORM | Runtime : Mo / paquets | + outillage CLI : Mo / paquets | Import (ms) | Init + 1re requête (ms) | Process → 1re requête (ms) | Codegen |
|---|---|---|---|---|---|---|
| raw | 0.5 / 14 | — | 1 | 10 | 88 | non |
| drizzle | 11 / 15 | 54.7 / 31 | 208 | 12 | 297 | non |
| drizzle-rc | 5.5 / 15 | 13 / 16 | 44 | 11 | 136 | non |
| prisma | 78 / 23 | 285.5 / 156 | 17 | 56 | 153 | oui (prisma generate) (583 ms, client 136 Kio) |
| prisma8 | 58 / 90 | 186.3 / 206 | 314 | 21 | 415 | oui (prisma contract emit) (691 ms, client 29 Kio) |
| typeorm | 24.2 / 42 | — | 54 | 19 | 152 | non |
| kysely | 2.2 / 15 | — | 44 | 13 | 136 | non |
| mikroorm | 5.2 / 22 | — | 91 | 34 | 206 | non |
| sequelize | 17.4 / 36 | — | 50 | 38 | 165 | non |

## (g) `tsc --noEmit`

```
npm notice run npx
npm notice run 'tsc' --version
tsc Version 7.0.2
npm notice run npx
npm notice run 'tsc' --noEmit -p .
OK : 0 erreur
```
