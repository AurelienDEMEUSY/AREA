# Résultats PoC 04 — ORM TypeScript sur PostgreSQL

Généré le 2026-12-02T00:21:33.259Z — Node v24.22.3, PostgreSQL 18.7 (Debian 18.7-1.pgdg13+5). Paramètres : {"KEYS":10,"PAR":50,"RUNS":1,"N_INSERT":10000,"BATCH":100,"N_SELECT":10000,"N_JSON":1000}.

## (a) Insert de dédoublonnage (50 appels parallèles × 100 clés, 3 runs)

| ORM | Variante | Correct | Sait qui a gagné | Gagnants par run | Erreurs (total) | Exemple d'erreur |
|---|---|---|---|---|---|---|
| prisma | `upsert` | non | non | ? (10 lignes) | 490 | P2002 Invalid `prisma.hookEvent.upsert()` invocation: / Unique constraint failed on the constraint: `hook_even |
| prisma | `upsert_nonEmptyUpdate` | oui | non | ? (10 lignes) | 0 |  |
| prisma | `create_catch_P2002` | oui | oui | 10 | 0 |  |
| prisma | `createManyAndReturn_skipDuplicates` | oui | oui | 10 | 0 |  |
| prisma | `queryRaw_on_conflict` | oui | oui | 10 | 0 |  |
| drizzle | — | non | — | — | — | non mesuré, interrompu |
| typeorm | — | non | — | — | — | non mesuré, interrompu |
| mikroorm | — | non | — | — | — | non mesuré, interrompu |
| kysely | — | non | — | — | — | non mesuré, interrompu |
| sequelize | — | non | — | — | — | non mesuré, interrompu |
| raw | — | non | — | — | — | non mesuré, interrompu |

## (b) Transaction ORM + `pg-boss.send()` puis rollback forcé

| ORM | Adaptateur pg-boss | Rollback : événement / job | Commit : événement / job | Correct |
|---|---|---|---|---|
| prisma | fromPrisma(tx) | 0 / 0 | 1 / 1 | oui |
| drizzle | fromDrizzle(tx, sql) | — | — | — |
| typeorm | maison : queryRunner.query | — | — | — |
| mikroorm | fromKysely(em.getTransactionContext()) | — | — | — |
| kysely | fromKysely(trx) | — | — | — |
| sequelize | maison : sequelize.query(bind, transaction) | — | — | — |
| raw | executeSql sur le PoolClient | — | — | — |

## (c) Filtre JSONB sur clé imbriquée (index GIN `jsonb_path_ops` + index B-tree d'expression `config->'trigger'->>'repo'`)

| ORM | API utilisée | SQL émis (extrait) | Index utilisé | Lignes |
|---|---|---|---|---|
| prisma | `findMany({ where: { config: { path: ['trigger','repo'], equals } } })` | `WHERE ("public"."nodes"."config"#>ARRAY[$1, $2]::text[])::jsonb::jsonb = $3 OFFSET $4` | non | 10/10 |
| drizzle | `` | `—` | — | —/— |
| typeorm | `` | `—` | — | —/— |
| mikroorm | `` | `—` | — | —/— |
| kysely | `` | `—` | — | —/— |
| sequelize | `` | `—` | — | —/— |
| raw | `` | `—` | — | —/— |

## (d) Migrations générées (v1 → v2 : + `hook_events.processed_at`, + index `nodes.workflow_id`)

| ORM | Génère du SQL relisible | Outil | Base nécessaire | Fichier |
|---|---|---|---|---|
| prisma | oui | prisma migrate diff --from-schema --to-schema --script | non | results/migrations/prisma.sql |
| drizzle | oui | drizzle-kit generate | non | results/migrations/drizzle.sql |
| typeorm | oui | typeorm migration:generate (SchemaBuilder.log) | oui | results/migrations/typeorm.sql |
| mikroorm | oui | SchemaGenerator.getUpdateSchemaSQL (= migration:create) | oui | results/migrations/mikroorm.sql |
| kysely | non | Migrator : migrations écrites à la main (up/down en TS) | non | — |
| sequelize | non | sequelize-cli : squelettes vides à remplir ; sync({ alter }) non relisible | non | — |
| raw | non | aucun | non | — |

## (e) Bench (séquentiel, médiane de 3 runs après échauffement)

| ORM | Insert 10k (lots de 100), lignes/s | Select par PK, req/s | Filtre JSONB, req/s |
|---|---|---|---|
| prisma | 1934 | 2071 | 183 |
| drizzle | — | — | — |
| typeorm | — | — | — |
| mikroorm | — | — | — |
| kysely | — | — | — |
| sequelize | — | — | — |
| raw | — | — | — |

## (f) Empreinte

| ORM | Runtime : Mo / paquets | + outillage CLI : Mo / paquets | Import (ms) | Init + 1re requête (ms) | Process → 1re requête (ms) | Codegen |
|---|---|---|---|---|---|---|
| prisma | 78 / 23 | 285.5 / 156 | 190 | 95 | 356 | oui (prisma generate) (1544 ms, client 136 Kio) |
| drizzle | 11 / 15 | 54.7 / 31 | 1167 | 58 | 1305 | non |
| typeorm | 24.2 / 42 | — | 133 | 33 | 206 | non |
| mikroorm | 5.2 / 22 | — | 196 | 46 | 271 | non |
| kysely | 2.2 / 15 | — | 192 | 20 | 273 | non |
| sequelize | 17.4 / 36 | — | 82 | 39 | 161 | non |
| raw | 0.5 / 14 | — | 18 | 12 | 64 | non |

## (g) `tsc --noEmit`

```
tsc 7.0.2
OK : 0 erreur
```
