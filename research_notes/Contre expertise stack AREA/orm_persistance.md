# ORM / persistence layer over PostgreSQL for a NestJS AREA server (state at 2026-11-23)

Method note: release data comes from the GitHub API (`gh api repos/<repo>/releases`) and npm `dist-tags`, both queried on 2026-11-23. Docs pages were fetched with curl on the same day. dev.mysql.com returned a "Technical Difficulties" page all session, so the MySQL 8.4 claims below are **not re-verified this session** and are marked [unverified]. The Kysely and NestJS doc sites are client-rendered and could not be extracted, so those claims are marked [unverified] too.

## 1. State of each library in Nov 2026 (maintenance, release cadence)

### Takeaway
All five libraries are actively maintained, but two of them are mid-transition. **Prisma 8 is a ground-up TypeScript rewrite, still a release candidate**, and `npm install prisma` now pulls that RC. **Drizzle 1.0 is still RC** (stable line is 0.45.x). **TypeORM shipped a real 1.0 in May 2026** and has had monthly releases since, which ends the "TypeORM is abandoned" argument. Kysely (0.29.x) and MikroORM 7 are stable and release often. For a student project starting now, the safe choices are **Prisma 7.10.x pinned**, **TypeORM 1.1.x**, **Drizzle 0.45.x**, **Kysely 0.29**, or **MikroORM 7.2**. Prisma 8 RC and Drizzle 1.0 RC should not be the default.

### Cited Findings
**Prisma**
- Prisma 7.0.0 stable came out on 2025-11-19. It made the "Rust-free/ESM Prisma Client" (generator `prisma-client`) the default, with claims of "~90% smaller bundle sizes" and "up to 3x faster queries". It has been available since 6.16.0 — [Prisma 7.0.0 release](https://github.com/prisma/prisma/releases/tag/7.0.0)
- In v7 you must pass a driver adapter (e.g. `new PrismaPg({ connectionString })` from `@prisma/adapter-pg`) or `accelerateUrl`. `new PrismaClient()` with no arguments and the `datasources`/`datasourceUrl` options were removed. The generated client now needs an explicit `output` path outside `node_modules` — [Prisma 7.0.0 release](https://github.com/prisma/prisma/releases/tag/7.0.0)
- Stable 7.x cadence: 7.1.0 (2025-12-03), 7.2.0, 7.3.0 (2026-01-21), 7.4.0 to 7.4.2 (Feb 2026), 7.5.0, 7.6.0 (Mar), 7.7.0, 7.8.0 (Apr), 7.9.0/7.9.1 (Jul), 7.10.0 (2026-08-25), **7.10.1 (2026-10-19, latest stable)**. The 6.x line got 6.19.3 on 2026-04-01 — [GitHub releases API, prisma/prisma](https://github.com/prisma/prisma/releases)
- The repo now redirects to `prisma/orm` (47.7k stars, 2,602 open issues on 2026-11-23) — [GitHub prisma/orm](https://github.com/prisma/orm)
- **Prisma 8**: v8.0.0-rc.19 through rc.25 were published between 2026-10-21 and 2026-11-23. Prisma's own docs index calls it "Prisma ORM 8 (release candidate) … A ground-up TypeScript rewrite that keeps the schema-first workflow". The docs site now defaults to v8, and v7 docs live under `/orm/v7` — [Prisma docs llms.txt](https://www.prisma.io/docs/llms.txt); [v8.0.0-rc.25 release](https://github.com/prisma/orm/releases/tag/v8.0.0-rc.25)
- Prisma 8 changes the API completely: a "contract" (`prisma contract emit`), access through `db.orm.public.<Model>` on PostgreSQL, **no `$transaction`** (replaced by `db.transaction(async (tx) => …)`), and new CLI commands (`migration plan`, `db update`). RCs keep shipping breaking changes; rc.25 alone made `pg` a peer dependency, renamed config types, and changed rename planning — [v8.0.0-rc.25 release](https://github.com/prisma/orm/releases/tag/v8.0.0-rc.25); [Prisma 8 transactions docs](https://www.prisma.io/docs/orm/prisma-client/queries/transactions)
- **npm pitfall**: on 2026-11-23 the `prisma` package's `latest` dist-tag pointed to **8.0.0-rc.35** (published that day), while `@prisma/client`'s `latest` was **7.10.1**. A plain `npm i prisma` therefore installs an RC CLI next to a v7 client — `npm view prisma dist-tags`, `npm view @prisma/client dist-tags.latest` (queried 2026-11-23)

**Drizzle ORM**
- The latest stable is **0.45.4 (2026-10-08)**, and npm `latest` is 0.45.4. The 1.0 line is in RC: v1.0.0-rc.1 (2026-04-30), rc.3 (May), rc.4 (Jun), rc.5 (2026-10-21), **rc.6 (2026-11-20)**. **No 1.0 stable as of 2026-11-23** — [GitHub releases API, drizzle-team/drizzle-orm](https://github.com/drizzle-team/drizzle-orm/releases); npm dist-tags `rc: 1.0.0-rc.6`, `latest: 0.45.4`
- The RCs still break things: rc.1 changed the `casing` API, removed RQB v1 `._query` for Postgres, and added a "codecs" system and JIT mappers ("25%-30% reduction in latency"). rc.6 removed driver-level output-decoding configuration — [v1.0.0-rc.1](https://github.com/drizzle-team/drizzle-orm/releases/tag/v1.0.0-rc.1); [v1.0.0-rc.6](https://github.com/drizzle-team/drizzle-orm/releases/tag/v1.0.0-rc.6)
- Repo: 36.4k stars, 1,398 open issues (2026-11-23) — [GitHub drizzle-team/drizzle-orm](https://github.com/drizzle-team/drizzle-orm)

**TypeORM**
- **TypeORM 1.0.0 was released on 2026-05-19**, followed by 1.1.0 (2026-07-13), 1.1.1 (Sep), 1.1.2 (Oct) and **1.1.3 (2026-11-12)**. The 0.3.x line still gets fixes (0.3.31 on 2026-07-13, npm tag `legacy`) — [GitHub releases API, typeorm/typeorm](https://github.com/typeorm/typeorm/releases)
- 1.0 "removes long-deprecated APIs, modernizes platform requirements". It requires Node.js 20+, supports only `mysql2` (the `mysql` package is gone), removes `Connection`/`ConnectionOptions` (use `DataSource`), and drops global helpers such as `getRepository`/`createConnection`, `@EntityRepository`, and string-based `select`/`relations`. An automated codemod ships as `npx @typeorm/codemod v1 src/` — [TypeORM 1.0 release notes](https://typeorm.io/docs/releases/1.0/release-notes)
- 1.0 also fixed a security issue: `QueryBuilder.useIndex()` used to interpolate raw SQL, "which allowed identifier injection" — [TypeORM 1.0 release notes](https://typeorm.io/docs/releases/1.0/release-notes)
- Repo: 36.7k stars, 490 open issues of which 215 are labelled `bug` (2026-11-23) — GitHub search API `repo:typeorm/typeorm is:issue is:open`

**Kysely**
- Two maintained lines released together: v0.29.9 and v0.28.20 (both 2026-11-12), v0.29.8 (2026-11-01), v0.29.7 (2026-10-17). v0.30.0-beta.2 came out on 2026-09-14. npm `latest` is 0.29.9. Still pre-1.0 — [GitHub releases API, kysely-org/kysely](https://github.com/kysely-org/kysely/releases)
- Repo: 14.4k stars, 223 open issues and PRs combined — [GitHub kysely-org/kysely](https://github.com/kysely-org/kysely)

**MikroORM**
- **MikroORM 7.0.0 was released on 2026-03-11**. It adds polymorphic relations, Table-Per-Type inheritance, view entities, streaming, `onConflictWhere` for upsert, and Kysely type-inference integration — [v7.0.0 release](https://github.com/mikro-orm/mikro-orm/releases/tag/v7.0.0)
- Very high cadence: v7.2.6 to v7.2.11 between 2026-10-31 and 2026-11-20, with v6.6.19 still patched (2026-11-20). Only 28 open issues and PRs — [GitHub releases API, mikro-orm/mikro-orm](https://github.com/mikro-orm/mikro-orm/releases)

**NestJS context**
- `@nestjs/core` latest is 12.6.0. `@nestjs/typeorm` 12.0.3 has the peer range `typeorm: ^0.3.0 || ^1.0.0-dev`, so it accepts TypeORM 1.x. `@mikro-orm/nestjs` is at 7.1.0 — npm registry (queried 2026-11-23)

### Inferences
- The document's "Prisma or TypeORM" framing is outdated in two ways. "Prisma" now means two very different products (v7 stable, v8 RC rewrite), and TypeORM is no longer stagnant (it reached 1.0 with steady monthly releases).
- If Prisma is chosen, pin `prisma@7.10.1` and `@prisma/client@7.10.1` explicitly, and follow the v7 docs at `/docs/orm/v7/...`. Otherwise the team risks moving to v8 halfway through the project, given how often its RCs break things.
- Drizzle 0.45 is usable, but upgrading to 1.0 will mean code changes later. Kysely is a query builder, not an ORM (no migrations generated from a schema).

### Gaps
- No Prisma 8 GA date found. No Drizzle 1.0 GA date found.
- Download numbers (npm trends) were not collected.

## 2. Feature matrix for this use case (ON CONFLICT, JSONB, raw SQL, transactions, migrations, NestJS)

### Takeaway
All five can do the core patterns: idempotent insert, atomic "mark processed + create execution" transaction, and JSONB storage. SQL-first tools (Drizzle, Kysely) express `ON CONFLICT DO NOTHING RETURNING` and JSONB operators directly. Prisma 7 hides them behind `createMany({ skipDuplicates })` and its own JSON filter API, so anything beyond that needs `$queryRaw`/TypedSQL. TypeORM covers it through `orIgnore()`/`upsert()` and the QueryBuilder.

### Cited Findings
**Prisma 7**
- `createMany({ data, skipDuplicates: true })` is "Only supported by databases that support ON CONFLICT DO NOTHING". It returns only `BatchPayload { count }`. `createManyAndReturn` also accepts `skipDuplicates`, but "the order of elements returned … is not guaranteed" and `relationLoadStrategy: join` is not supported — [Prisma Client API reference](https://www.prisma.io/docs/orm/reference/prisma-client-reference)
- `upsert` becomes a native `INSERT ... ON CONFLICT` only when strict criteria are met: no nested queries, one model, a single unique field in `where` whose value matches `create`, and no nested read selection. Otherwise Prisma does a read-then-write itself and "one or more of the operations might throw a unique key constraint error"; the documented fix is to catch P2002 and retry — [Prisma Client API reference, "Database upserts"](https://www.prisma.io/docs/orm/reference/prisma-client-reference)
- JSONB indexes: `@@index([value(ops: JsonbPathOps)], type: Gin)` is supported on PostgreSQL (Hash, Gist, Gin, SpGist, Brin). Expression indexes (e.g. `to_tsvector`) "are not yet supported by Prisma ORM" — [Prisma v7 indexes docs](https://www.prisma.io/docs/orm/v7/prisma-schema/data-model/indexes)
- Interactive transactions: `prisma.$transaction(async (tx) => …)` in v7, with isolation level and timeout options. v8 renames this to `db.transaction(cb, { isolationLevel, timeout })` and defaults to READ COMMITTED — [Prisma transactions docs (v8 page with v7 migration section)](https://www.prisma.io/docs/orm/prisma-client/queries/transactions)
- Migrations: `prisma migrate dev` generates SQL files that can be reviewed and edited, and `migrate deploy` applies them in production — [Prisma docs llms.txt → "Create and apply migrations" / "Deploy migrations safely"](https://www.prisma.io/docs/llms.txt)

**Drizzle**
- `db.insert(t).values(...).onConflictDoNothing({ target: t.id })`, `.onConflictDoUpdate({ target, set })` and `.returning()` (full or partial) are first-class on PostgreSQL — [Drizzle insert docs](https://orm.drizzle.team/docs/insert)
- `drizzle-kit generate` writes SQL migration files from the TS schema, `drizzle-kit migrate` applies them, and `push` syncs directly for prototyping. Docs also cover custom migrations and "Migrations for teams" — [Drizzle Kit overview](https://orm.drizzle.team/docs/kit-overview)
- The `sql` template ("Magic sql operator") is the raw-SQL escape hatch, and transactions are built in — [Drizzle docs nav](https://orm.drizzle.team/docs/insert)

**TypeORM 1.x**
- `upsert()`/`update()` now accept a `returning` option on databases with RETURNING. The deprecated `onConflict()` raw-string API was removed in favour of `orIgnore()`/`orUpdate()`. Partial indexes on PostgreSQL are supported, and `JsonContains([...])` now emits `@>` correctly (#12420) — [TypeORM 1.0 release notes](https://typeorm.io/docs/releases/1.0/release-notes)
- The 1.0 release PR list adds tests for `ON CONFLICT ON CONSTRAINT` on PostgreSQL (#11908) — [TypeORM 1.0.0 GitHub release](https://github.com/typeorm/typeorm/releases/tag/1.0.0)
- Migrations: TypeORM generates TS migration classes containing SQL strings (`migration:generate`) [unverified this session — standard TypeORM CLI behaviour, see https://typeorm.io/docs/migrations/generating]. The 1.0 notes also add `ifExists` on every drop method in the migration API — [TypeORM 1.0 release notes](https://typeorm.io/docs/releases/1.0/release-notes)

**Kysely / MikroORM**
- Kysely: `insertInto(...).values(...).onConflict((oc) => oc.column('x').doNothing()).returningAll()`. It has built-in `Migrator`/`FileMigrationProvider`, but migrations are hand-written and never generated from a schema [unverified this session — https://kysely-org.github.io/kysely-apidoc/classes/InsertQueryBuilder.html]. The docs repo has insert examples for single/multiple rows, returning data, complex values and insert-subquery — [kysely site/docs/examples/insert](https://github.com/kysely-org/kysely/tree/master/site/docs/examples/insert)
- MikroORM 7: upsert with `onConflictWhere`, child-transaction events, reusable raw fragments — [v7.0.0 release](https://github.com/mikro-orm/mikro-orm/releases/tag/v7.0.0). It has an official NestJS module, `@mikro-orm/nestjs` 7.1.0 (npm)

**NestJS integration**
- TypeORM: official `@nestjs/typeorm` 12.0.3 (npm, peer range includes TypeORM 1.x). MikroORM: `@mikro-orm/nestjs`. Prisma/Drizzle/Kysely: no official Nest package; the usual pattern is a hand-written `PrismaService extends PrismaClient implements OnModuleInit` provider (the NestJS "Prisma" recipe at https://docs.nestjs.com/recipes/prisma) [unverified this session: the page is client-rendered and the source path in nestjs/docs.nestjs.com returned 404]

### Inferences
- For hook deduplication (`INSERT ... ON CONFLICT DO NOTHING` + "did I insert it?"), Prisma 7 `createMany({skipDuplicates})` gives back only a `count`. That works for a single row (count 0 or 1) but cannot return the row or its id in one statement unless you use `createManyAndReturn` (order not guaranteed) or `$queryRaw`. Drizzle/Kysely/TypeORM QueryBuilder do it in one call with `RETURNING`.
- The atomic "mark event processed + create execution" step works with an interactive transaction in all five, or as a single SQL statement (CTE) in Drizzle/Kysely/raw SQL.

### Gaps
- Not verified: whether Prisma 7 JSON path filters can use a `jsonb_path_ops` GIN index. GIN with `jsonb_path_ops` only serves `@>`-style containment, while Prisma's PostgreSQL path filters use "the custom JSON functions and operators" (see §3). No issue or doc found that confirms either way. Teams should check with `EXPLAIN`.
- Kysely, NestJS recipe and TypeORM migration-generation details could not be fetched this session.

## 3. Known pitfalls

### Takeaway
Prisma's main traps here are a non-atomic upsert fallback (including an open bug where an empty `update: {}` silently drops `ON CONFLICT`), a limited JSON filter API, and the v7 to v8 churn. TypeORM's main traps are `upsert()` edge cases (open bugs) and the 0.3 to 1.0 breaking changes. Drizzle's main trap is RC churn on the 1.0 line.

### Cited Findings
- **Prisma open issue #29789 (opened 2026-07-25, still open)**: `upsert()` with an empty `update: {}` "falls back to a non-atomic check-then-act sequence … (`BEGIN` / `SELECT` / `INSERT` with **no** `ON CONFLICT` clause / `COMMIT`)". Concurrent callers then get P2002, which is exactly the "insert if absent" dedup pattern. Reproduced on 7.8.0/7.9.0 with PG 15.18 and 18.4 — [prisma/orm#29789](https://github.com/prisma/orm/issues/29789)
- Other open Prisma issues: #25967 "Unique constraint failed on field when using native DB upsert", #20496 "Write is not persisted with an interactive transaction even if it's committed", #30487 "Memory grows without limit when $transaction([...]) batches vary in shape" — [prisma/orm issues](https://github.com/prisma/orm/issues)
- Prisma JSON filtering (v7 docs): advanced filtering is "supported by PostgreSQL and MySQL only with different syntaxes for the path option" (PG: `path: ["a","b"]`). Available filters: `equals`, `string_contains`/`string_starts_with`/`string_ends_with` (with `mode: "insensitive"`), `array_contains`, etc. Limitation stated verbatim: "**PostgreSQL does not support filtering on object key values in arrays.**" The PG connector "uses the custom JSON functions and operators supported in version 12 and earlier", i.e. not SQL/JSON path — [Prisma v7 "Working with Json fields"](https://www.prisma.io/docs/orm/prisma-client/special-fields-and-types/working-with-json-fields)
- Prisma `skipDuplicates` is not supported on MongoDB, SQL Server or SQLite. `createMany` cannot nest relation creates — [Prisma Client API reference](https://www.prisma.io/docs/orm/reference/prisma-client-reference)
- **TypeORM open upsert bugs** (18 open issues match "upsert"), for example #12957 "upsert() silently changes the primary key of an existing row on PostgreSQL when the entity contains its generated id", #12923 "@VersionColumn is not auto-incremented during Repository.upsert() in PostgreSQL", #13023 multi-row upsert returns wrong ids on drivers without RETURNING — GitHub search API `repo:typeorm/typeorm is:issue is:open upsert` (2026-11-23)
- TypeORM 1.0 behaviour changes that can bite: non-nullable relations now use INNER JOIN, and `null`/`undefined` in `where` now **throws** by default (`invalidWhereValuesBehavior`; use `IsNull()`). It also fixed long-standing bugs (skip/take with joins, upsert SQL with aliases, `select: false` columns being returned) — [TypeORM 1.0 release notes](https://typeorm.io/docs/releases/1.0/release-notes)
- Drizzle rc.6: raw `db.execute(sql…)` results now honor the driver configuration, and custom `pg` type parsers need custom codecs. Breaking changes are still landing in RCs — [v1.0.0-rc.6](https://github.com/drizzle-team/drizzle-orm/releases/tag/v1.0.0-rc.6)

### Inferences
- With Prisma 7, the dedup insert should be written as `createMany({ data: [row], skipDuplicates: true })` (count 0/1) or as `$queryRaw\`INSERT … ON CONFLICT DO NOTHING RETURNING id\``, **never** as `upsert({ update: {} })`.
- Avoid `synchronize: true` in TypeORM outside of throwaway dev setups. Generate and review migrations instead (general practice, no specific source fetched).

### Gaps
- Could not get the number of Prisma issues labelled "bug/json" specifically. Prisma's issue-search results were sparse for JSON+GIN queries.

## 4. PostgreSQL vs MySQL 8.4 / MariaDB 11 / MongoDB: are the document's arguments the right ones?

### Takeaway
"Less rich JSON support" is partly right: JSONB with GIN containment indexes and a rich operator set beats MySQL's JSON type plus multi-valued/functional indexes for ad-hoc queries on per-node configuration. The **row-level security** argument is weak: an AREA app does tenant scoping in the application, and RLS is rarely used with ORMs. The stronger, more relevant differentiators the document does not mention are **transactional DDL** (failed migrations roll back cleanly), **partial unique indexes**, `ON CONFLICT … DO NOTHING/UPDATE … RETURNING` with an explicit conflict target (plus **PG 19's new `ON CONFLICT DO SELECT`**), and LISTEN/NOTIFY. MySQL 8 matches PostgreSQL on `FOR UPDATE SKIP LOCKED`, ACID InnoDB transactions, `ON DELETE CASCADE`, and basic upserts.

### Cited Findings
- Transactional DDL: in PostgreSQL, `CREATE/ALTER/DROP` inside `BEGIN … ROLLBACK` is fully reverted. "If you're using MySQL instead, DDL and some similar changes cannot be reversed in such a fashion" — [PostgreSQL wiki: Transactional DDL competitive analysis](https://wiki.postgresql.org/wiki/Transactional_DDL_in_PostgreSQL:_A_Competitive_Analysis)
- MySQL 8.x has "atomic DDL" (each single DDL statement is atomic), but DDL statements cause an implicit commit, so a multi-statement migration cannot be rolled back as a unit [unverified this session — dev.mysql.com was down; see https://dev.mysql.com/doc/refman/8.4/en/atomic-ddl.html and https://dev.mysql.com/doc/refman/8.4/en/implicit-commit.html]
- PostgreSQL 19 (released 2026-11-19) adds "`INSERT ... ON CONFLICT DO SELECT`, which lets the RETURNING clause return existing rows that conflict with an insert, simplifying the common 'get or create' pattern". It also adds SQL/JSON path string methods (`lower()`, `upper()`, `replace()`, `split_part()`, `btrim()`) and `COPY … JSON` output — [PostgreSQL 19 release announcement](https://www.postgresql.org/about/news/postgresql-19-released-3449/)
- Prisma JSONB GIN index support with `JsonbPathOps` (shows the ORM can declare it) — [Prisma v7 indexes](https://www.prisma.io/docs/orm/v7/prisma-schema/data-model/indexes)
- TypeORM 1.0 added PostgreSQL partial index support (#11318), which makes partial unique indexes (e.g. `UNIQUE (service, external_id) WHERE deleted_at IS NULL`) expressible from the ORM — [TypeORM 1.0 release notes](https://typeorm.io/docs/releases/1.0/release-notes)
- MySQL equivalents [unverified this session; from the MySQL 8.4 reference manual]: `INSERT IGNORE` (also downgrades other errors, such as data-conversion errors, to warnings, so it is broader than "skip duplicates") and `INSERT … ON DUPLICATE KEY UPDATE` (no conflict target: it fires on *any* unique key; no `RETURNING`). MySQL 8.0+ supports `SELECT … FOR UPDATE SKIP LOCKED / NOWAIT`. JSON indexing works through generated columns, functional key parts, and multi-valued indexes on JSON arrays. There are no partial (filtered) indexes and no LISTEN/NOTIFY — https://dev.mysql.com/doc/refman/8.4/en/insert-on-duplicate.html, https://dev.mysql.com/doc/refman/8.4/en/innodb-locking-reads.html, https://dev.mysql.com/doc/refman/8.4/en/create-index.html
- MariaDB [unverified this session]: its `JSON` type is an alias for `LONGTEXT` with a validity check (no binary JSON storage). MariaDB supports `INSERT … RETURNING` (10.5+), and MariaDB 11 has transactional-DDL limitations similar to MySQL's — https://mariadb.com/kb/en/json-data-type/
- Prisma 8 rc.25 says MySQL "gains the ORM's aggregates" and MariaDB "gets a client of its own", and that on PostgreSQL/SQLite (not MySQL) renames are planned as renames. Feature parity in ORMs still leans toward PostgreSQL — [v8.0.0-rc.25](https://github.com/prisma/orm/releases/tag/v8.0.0-rc.25)
- Prisma `upsert` native database upserts are listed for "CockroachDB, PostgreSQL, or SQLite", **not MySQL**, so Prisma on MySQL always uses the client-side read-then-write upsert — [Prisma Client API reference](https://www.prisma.io/docs/orm/reference/prisma-client-reference)

### Inferences
- Better arguments for PostgreSQL over MySQL, ranked for this use case: (1) transactional DDL, which makes migrations safe for a student team; (2) `ON CONFLICT (target) DO NOTHING RETURNING`, which is precise idempotent dedup, plus ORM support for it (Prisma native upsert works on PG and not MySQL); (3) JSONB + GIN + partial unique indexes; (4) LISTEN/NOTIFY as a lightweight wake-up signal for workers (optional). Drop or downplay RLS.
- Be fair: on MySQL 8.4 the team could still do dedup (unique key + `INSERT IGNORE`/`ON DUPLICATE KEY`), ACID "mark processed + create execution", `SKIP LOCKED` job claiming, `ON DELETE CASCADE`, and `mysqldump` backups. The choice is about comfort and precision, not feasibility.
- MongoDB: the SSPL licence argument is weaker than the data-model argument for a self-hosted student project (SSPL only constrains offering MongoDB as a service). The relational/FK/cascade argument is the right one. (No source fetched on SSPL this session.)

### Gaps
- No MySQL 8.4 or MariaDB 11 manual page could be fetched this session. Every MySQL/MariaDB claim above needs re-checking against dev.mysql.com / mariadb.com before it is quoted in the final report.
- LISTEN/NOTIFY and SKIP LOCKED pages in the PostgreSQL docs were not fetched (well-known features, but no in-session citation).

## 5. Encrypting OAuth tokens at rest: application-level AES-256-GCM vs pgcrypto

### Takeaway
Use application-level authenticated encryption (AES-256-GCM via `node:crypto`, random 12-byte IV per value, store `iv‖ciphertext‖authTag` plus a key version), with the key held outside the database (env/secret manager, ideally envelope encryption with a KEK). This follows OWASP's "separation of keys and data". With pgcrypto, the key travels to the database server in every SQL statement and can end up in logs or `pg_stat_activity`, and a DB-only compromise (SQL injection, stolen dump) gets keys and data together.

### Cited Findings
- OWASP lists encryption levels as "application level", "database level (e.g, SQL Server TDE)", filesystem, and hardware — [OWASP Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
- "Where available, authenticated modes should always be used … The most commonly used authenticated modes are GCM and CCM, which should be used as a first preference." ECB should not be used — [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
- "**Where possible, encryption keys should be stored in a separate location from encrypted data.** For example, if the data is stored in a database, the keys should be stored in the filesystem. This means that if an attacker only has access to one of these (for example through directory traversal or SQL injection), they cannot access both" — [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
- Envelope encryption: a Data Encryption Key (DEK) encrypts data and a Key Encryption Key (KEK) encrypts the DEK. "The KEK must be stored separately from the DEK." Recommended key stores include "Amazon KMS or Azure Key Vault", "HashiCorp Vault" — [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
- Rotation: rotate on suspected compromise and "before reaching the usage limits of the selected encryption mode … IV uniqueness across all instances sharing the key" (AES-GCM per NIST SP 800-38D). Keep rotation code ready before it is needed, and keep old keys for decrypting backups — [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)

### Inferences
- pgcrypto's `pgp_sym_encrypt(data, key)` means the key is a SQL parameter or literal, so it reaches the DB server process. With `log_statement`/`auto_explain` or errors it can be logged, and anyone holding a DB superuser role while the key is in use can capture it. That breaks OWASP's key/data separation. pgcrypto also does not provide AES-GCM (its PGP functions use CFB plus an SHA-1 MDC) [the pgcrypto docs were not fetched this session — verify at https://www.postgresql.org/docs/current/pgcrypto.html].
- Practical design for AREA: `encrypt(token) → base64(v1:iv:ct:tag)` in a NestJS `CryptoService`, with the key from `TOKEN_ENC_KEY` (32 random bytes) loaded from env/secret store, never committed. Store a `key_version` column to allow rotation. Pass the row/user id as GCM AAD so ciphertexts cannot be swapped between rows. Since `pg_dump` backups then contain only ciphertext, the backup story in the document gets stronger.

### Gaps
- The pgcrypto docs and Node `crypto` docs were not fetched in-session, so the pgcrypto cipher-mode claim needs verifying.

## 6. Current PostgreSQL major version and support policy (Nov 2026)

### Takeaway
**PostgreSQL 19 is the current major version (19.0, released 2026-11-19, supported to 2031-11-19)**. It is not 17 or 18. PG 18 (18.7) and PG 17 (17.12) remain fully supported. Policy: one major version per year, 5 years of support, a minor release at least every 3 months. For a project starting now, **PG 18** is the conservative choice (a year of patches, ORMs tested against it). PG 19 is fine if the Docker image and ORM driver are verified. The 17-vs-18 question in the brief is out of date.

### Cited Findings
- "The PostgreSQL Global Development Group releases a new major version containing new features about once a year … bug fixes and, if need be, security fixes … at least once every three months … supports a major version for 5 years after its initial release" — [PostgreSQL Versioning Policy](https://www.postgresql.org/support/versioning/)
- Version table (2026-11-23): **19 → 19.0, first release November 19, 2026, final November 19, 2031**; 18 → 18.7 (first Sep 25, 2025, EOL Nov 14, 2030); 17 → 17.12 (Sep 26, 2024 → Nov 8, 2029); 16 → 16.16 (EOL Nov 9, 2028); 15 → 15.20 (EOL Nov 11, 2027); **14 is EOL since Nov 12, 2026** — [PostgreSQL Versioning Policy](https://www.postgresql.org/support/versioning/)
- PG 19 highlights: `REPACK (CONCURRENTLY)` (replaces VACUUM FULL/CLUSTER without blocking), the `pg_plan_advice`/`pg_stash_advice` extensions, parallel index vacuuming in autovacuum, `WAIT FOR LSN` (read-your-writes on standbys), `INSERT … ON CONFLICT DO SELECT`, and `COPY` to JSON — [PostgreSQL 19 release announcement](https://www.postgresql.org/about/news/postgresql-19-released-3449/)
- Major upgrades need `pg_dump`/restore or `pg_upgrade`. Minor upgrades only need a binary swap, and "We recommend that users always run the current minor release" — [PostgreSQL Versioning Policy](https://www.postgresql.org/support/versioning/)
- Prisma issue #29789 shows Prisma 7.9 being tested against "Postgres 15.18 and 18.4" ("the latest stable 18.4" in July 2026) — [prisma/orm#29789](https://github.com/prisma/orm/issues/29789)

### Inferences
- PG 19 only appeared 4 days ago, so no ORM release notes mention testing against it yet (none of the fetched notes did). Pick PG 18 (`postgres:18` image) for safety, or PG 19 with a smoke test. Either way the project will be covered well past the end of the school year.
- PG 19's `ON CONFLICT DO SELECT` is directly useful for "get or create" (OAuth account linking), but none of the ORMs expose it yet, so it would need raw SQL.

### Gaps
- No information found on ORM or driver (`pg`, `postgres.js`) compatibility statements for PG 19.
