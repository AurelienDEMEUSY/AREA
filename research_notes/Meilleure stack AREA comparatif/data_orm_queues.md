# Persistence, data access and background jobs for AREA: PostgreSQL 18 + Drizzle + pg-boss against the alternatives (state at 2026-12-02)

Method note. Package versions, licences and dates come from live queries to the npm registry (`registry.npmjs.org/<pkg>`, `dist-tags.latest` and `time[latest]`) on 2026-12-02. Download counts come from the npm downloads API (`api.npmjs.org/downloads/point/<range>/<pkg>`) on the same day. Other facts come from pages fetched on 2026-12-02, or are carried over from the 2026-11-23 counter-assessment notes (`research_notes/Contre expertise stack AREA/orm_persistance.md` and `serveur_jobs.md`), with their original sources. Carried-over items are marked "(2026-11-23 notes)". Three sources could not be reached this session: db-engines.com (TLS certificate error from the fetch tool; a curl fallback was refused by the sandbox), the Firecrawl scraper (daily quota exhausted), and the "admired/desired" part of the Stack Overflow survey (page truncated). Claims that depend on them are listed under Gaps.

## Q1. Databases: PostgreSQL 18/19 vs MySQL 8.4/9.7, MariaDB 11.8, MongoDB 8, SQLite/libSQL/Turso, CockroachDB, SurrealDB

### Takeaway
PostgreSQL is the only candidate that offers, in one open-source (PostgreSQL licence) engine, every feature AREA relies on. Those features are transactional DDL, `ON CONFLICT (target) DO NOTHING ... RETURNING`, partial unique indexes, JSONB with GIN, `SKIP LOCKED`, LISTEN/NOTIFY, advisory locks and unlogged tables. It also leads usage among professional developers in the Stack Overflow 2025 survey (58.2%) and showed the largest DB-Engines score gain in H1 2026 (+21.97). MySQL 9.7 LTS and MariaDB 11.8 LTS could run the project, but without transactional DDL, partial indexes, a conflict target or LISTEN/NOTIFY. MongoDB conflicts with the strongly relational model. SQLite/Turso conflicts with multiple writer replicas. CockroachDB and SurrealDB are under source-available or proprietary licences.

### Cited Findings
**PostgreSQL (incumbent)**
- Versions: **19.0 released 2026-11-19** (supported to 2031-11-19); **18.x at 18.7** (first released 2025-09-25, EOL 2030-11-14). PostgreSQL ships one major version a year, supports each for 5 years and releases minors at least quarterly. PG 14 reached EOL on 2026-11-12. — [PostgreSQL versioning policy](https://www.postgresql.org/support/versioning/) (2026-11-23 notes)
- PG 19 adds `INSERT ... ON CONFLICT DO SELECT`, described as "simplifying the common 'get or create' pattern", plus `REPACK (CONCURRENTLY)`, `WAIT FOR LSN` and `COPY ... JSON`. — [PostgreSQL 19 release](https://www.postgresql.org/about/news/postgresql-19-released-3449/) (2026-11-23 notes)
- Transactional DDL: `CREATE/ALTER/DROP` inside `BEGIN ... ROLLBACK` is fully reverted. "If you're using MySQL instead, DDL and some similar changes cannot be reversed in such a fashion". — [PostgreSQL wiki: Transactional DDL](https://wiki.postgresql.org/wiki/Transactional_DDL_in_PostgreSQL:_A_Competitive_Analysis) (2026-11-23 notes)
- Unlogged tables: "Data written to unlogged tables is not written to the write-ahead log ... which makes them considerably faster than ordinary tables. However, they are not crash-safe: an unlogged table is automatically truncated after a crash or unclean shutdown. The contents ... are also not replicated to standby servers." — [PostgreSQL 18 CREATE TABLE](https://www.postgresql.org/docs/18/sql-createtable.html)
- Advisory locks exist "at session level or at transaction level". Transaction-level locks "are automatically released at the end of the transaction". Session-level locks "do not honor transaction semantics" (they survive a rollback). — [PostgreSQL 18 explicit locking](https://www.postgresql.org/docs/18/explicit-locking.html)
- `SKIP LOCKED` and LISTEN/NOTIFY are used in production by the queue libraries. pg-boss "relies on Postgres's SKIP LOCKED" — [timgit/pg-boss README](https://github.com/timgit/pg-boss). BullMQ's PG backend wakes workers through `LISTEN`/`NOTIFY` with one dedicated connection — [BullMQ PostgreSQL guide](https://github.com/taskforcesh/bullmq/blob/master/docs/gitbook/guide/postgresql.md) (2026-11-23 notes)
- ORM support skews toward PostgreSQL. Prisma's native `ON CONFLICT` upsert exists for "CockroachDB, PostgreSQL, or SQLite", not MySQL. — [Prisma Client reference](https://www.prisma.io/docs/orm/reference/prisma-client-reference) (2026-11-23 notes)

**Popularity**
- Stack Overflow Developer Survey 2025, "extensive development work" in the past year (26,083 respondents; 21,126 professionals). All respondents: PostgreSQL **55.6%**, MySQL 40.5%, SQLite 37.5%, SQL Server 30.1%, Redis 28%, MongoDB 24%, MariaDB 22.5%, Supabase 6%, Valkey 2.4%, CockroachDB 1%. Professional developers: PostgreSQL **58.2%**, MySQL 39.6%, SQLite 36.9%, SQL Server 30.9%, Redis 30.7%, MongoDB 24.3%, MariaDB 21.7%, Supabase 6.1%, Valkey 2.5%, CockroachDB 0.9%. — [Stack Overflow Survey 2025, Technology](https://survey.stackoverflow.co/2025/technology)
- DB-Engines, H1 2026 (January to June): PostgreSQL had the largest score gain of all systems, **+21.97**. MongoDB gained +11.24 and Redis +5.86. The press release gives no absolute scores or ranks. — [Redgate press release on DB-Engines H1 2026](https://www.red-gate.com/de/our-company/newsroom/press-releases/db-engines-postgresql-leads-h1-2026-database-growth-as-data-platforms-gain-momentum/)

**MySQL**
- **MySQL 9.7.0 LTS went GA on 2026-04-21**. It is the last release to use sequential version numbers. Later releases use calendar versioning (Innovation **26.7.0** in July 2026, 26.10 planned for October 2026), and LTS lines get quarterly maintenance releases. Amazon RDS offers 9.7.4. — [Oracle MySQL blog: 9.7 LTS](https://blogs.oracle.com/mysql/mysql-9-7-lts-is-here-upgrade-and-modernize-on-a-stronger-community-edition); [AWS RDS MySQL 9.7 GA](https://aws.amazon.com/blogs/database/amazon-rds-for-mysql-lts-version-9-7-is-now-generally-available/); [InfoQ, May 2026](https://infoq.com/news/2026/05/mysql-97-lts/)
- Known incident: an update to `mysql-community.repo` silently disabled the 8.4 LTS repository and enabled 9.7 LTS instead. — [InfoQ](https://infoq.com/news/2026/05/mysql-97-lts/)
- **No transactional DDL in MySQL 9.7.** DDL statements "implicitly end any transaction active in the current session, as if you had done a COMMIT". The list includes `CREATE/ALTER/DROP TABLE`, `CREATE/DROP INDEX`, `RENAME TABLE` and `TRUNCATE TABLE`. "In InnoDB, CREATE TABLE is processed as a single transaction, so a user ROLLBACK does not undo CREATE TABLE statements". — [MySQL 9.7 manual: implicit commit](https://dev.mysql.com/doc/refman/9.7/en/implicit-commit.html)
- MySQL upserts: `INSERT IGNORE` (it also downgrades other errors to warnings) and `ON DUPLICATE KEY UPDATE` (no conflict target, no `RETURNING`). MySQL supports `FOR UPDATE SKIP LOCKED`. It has no partial indexes and no LISTEN/NOTIFY; JSON is indexed through generated columns or multi-valued indexes. [**Unverified this session**: carried from the 2026-11-23 notes, where dev.mysql.com was down. See https://dev.mysql.com/doc/refman/8.4/en/insert-on-duplicate.html]

**MariaDB**
- **MariaDB 11.8 is the current LTS, maintained until June 2028**. Its highlights include JSON Path expressions and JSON Schema validation. Point releases ran to at least 11.8.10. — [MariaDB 11.8 LTS released](https://mariadb.org/11-8-lts-released/); [MariaDB 11.8.10 notes](https://mariadb.com/docs/release-notes/community-server/11.8/11.8.10)
- MariaDB's `JSON` type is an alias for `LONGTEXT` with a validity check (no binary JSON). `INSERT ... RETURNING` exists since 10.5. [**Unverified this session**: https://mariadb.com/kb/en/json-data-type/]

**MongoDB**
- The 8.2 line had reached at least **8.2.12 (2026-07-22)**. 8.2 is "the first minor release to be made available for MongoDB Community Edition and MongoDB Enterprise Server in addition to MongoDB Atlas". The release notes warn of a crash on Linux kernels 6.19 to 7.0.13. — [MongoDB 8.2 release notes](https://www.mongodb.com/docs/manual/release-notes/8.2/); [MongoDB 8.2 availability](https://www.mongodb.com/products/updates/mongodb-8-2-is-now-available/)
- Translated MongoDB docs mention an 8.3 minor release; no English primary source was found. — [MongoDB 8.2 changelog (ja)](https://www.mongodb.com/ja-jp/docs/manual/release-notes/8.2-changelog)
- Driver activity: mongoose 9.13.1 (2026-11-24, MIT). — npm registry

**SQLite / libSQL / Turso**
- Turso's Rust rewrite of SQLite ("Turso Database") offers MVCC concurrent writes (`BEGIN CONCURRENT`, with conflicts detected at commit). In 0.5 the feature moved to **beta**, and the release notes warn: "use caution with production data and ensure you have backups". libSQL (the C fork) keeps SQLite's single-writer model. — [Turso 0.5.0 blog](https://turso.tech/blog/turso-0.5.0); [Turso concurrent-writes docs](https://docs.turso.tech/tursodb/concurrent-writes.md); [Turso Cloud docs](https://docs.turso.tech/turso-cloud/)
- A third-party guide says concurrent writes reached Turso Cloud on 2026-08-03. Turso's own blog banners still mention an early-access waitlist, so the sources conflict. The turso.tech site also shows a banner "Turso is joining Supabase", which was not verified further. — [Better Stack guide](https://betterstack.com/community/guides/databases/turso-explained/); [turso.tech/what-is-turso](https://turso.tech/what-is-turso)
- Client versions: `@libsql/client` 0.18.0 (2026-09-02), `better-sqlite3` 13.2.0 (2026-11-14). — npm registry

**CockroachDB**
- On **2024-11-18** CockroachDB dropped its free Core edition and moved to a single CockroachDB Enterprise licence. "Enterprise Free" covers individuals, students and companies under **$10M annual revenue**, renews annually, and has mandatory telemetry for free self-hosted use. It was already under BSL since 2019. — [Cockroach Labs enterprise licence update](https://www.cockroachlabs.com/enterprise-license-update/); [Cockroach Labs announcement](https://www.cockroachlabs.com/blog/enterprise-license-announcement/); [It's FOSS](https://itsfoss.com/news/cockcroachdb-no-open-source/)

**SurrealDB**
- The core is under **Business Source License 1.1**. The additional use grant allows any use except offering SurrealDB commercially as a DBaaS, and each release converts to Apache 2.0 four years later (3.0 converts on 2030-01-01, according to a secondary source). — [SurrealDB licence](https://surrealdb.com/license); [The New Stack](https://thenewstack.io/forks-clouds-and-the-new-economics-of-open-source-licensing/)

### Inferences
- **Feature matrix for AREA** (✓ = native, ~ = workaround, ✗ = absent). Rows marked † rest partly on sources not re-verified this session.

| Need | PostgreSQL 18/19 | MySQL 9.7 † | MariaDB 11.8 † | MongoDB 8.2 † | SQLite/Turso | CockroachDB † | SurrealDB † |
|---|---|---|---|---|---|---|---|
| Transactional DDL (safe migrations) | ✓ | ✗ (implicit commit) | ✗ | n/a | ✓ (SQLite) | partial | n/a |
| Dedup `ON CONFLICT (target) DO NOTHING RETURNING` | ✓ (+ `DO SELECT` in 19) | ~ `INSERT IGNORE` / `ODKU`, no target, no RETURNING | ~ (RETURNING yes, no target) | ~ unique index + upsert | ✓ (SQLite ON CONFLICT) | ✓ (PG wire) | ~ |
| Partial unique index | ✓ | ✗ | ✗ | ✓ partial indexes | ✓ | ✓ | ? |
| Indexed JSON config | ✓ JSONB + GIN | ~ generated cols / multi-valued | ~ LONGTEXT | ✓ native | ~ | ✓ JSONB | ✓ |
| `SKIP LOCKED` job claim | ✓ | ✓ | ✓ (10.6+) | n/a | ✗ (single writer) | ✓ | ? |
| LISTEN/NOTIFY | ✓ | ✗ | ✗ | change streams | ✗ | ✗ (changefeeds) | live queries |
| Multi-replica writers on K8s | ✓ | ✓ | ✓ | ✓ | ✗ (beta MVCC) | ✓ | ✓ |
| OSI licence | ✓ PostgreSQL | ✓ GPLv2 | ✓ GPLv2 | ✗ SSPL | ✓ (public domain/MIT) | ✗ proprietary | ✗ BSL |

- Choose **PostgreSQL 18** (a year of minor releases, ORMs tested against it) over 19.0 (two weeks old). Keep 19 as an upgrade path for `ON CONFLICT DO SELECT`.
- The strongest arguments for rejecting MySQL/MariaDB are, in order: transactional DDL, then conflict target plus `RETURNING` for dedup, then partial unique indexes. RLS is not one of them, because AREA scopes by user in application code.
- MongoDB fails AREA's relational model (users → subscriptions → workflows → nodes → executions, with GDPR cascade deletes) and its licence (SSPL). Note that Agenda requires it as well.

### Gaps
- **DB-Engines absolute scores and ranks for December 2026** could not be retrieved: the fetch tool hit a TLS error on db-engines.com and the curl fallback was refused. The only DB-Engines data point is the H1 2026 score changes.
- Stack Overflow 2025 "admired/desired" percentages: the page was truncated.
- No neutral, published 2026 benchmark comparing PostgreSQL, MySQL and MongoDB under an OLTP/queue workload with stated methodology was found. Do not cite vendor numbers as neutral.
- The MySQL `ON DUPLICATE KEY`/`SKIP LOCKED`, MariaDB JSON, MongoDB SSPL and transactions, and CockroachDB/SurrealDB feature rows were not re-verified on primary pages this session.
- Backup tooling (pg_dump/pg_basebackup/pgBackRest vs mysqldump/XtraBackup vs mongodump) and managed availability (RDS, Cloud SQL, Neon, Supabase, Atlas, etc.) were not researched this session.

## Q2. TypeScript ORMs and query builders

### Takeaway
Drizzle 0.45.4 (stable; 1.0 still at rc.6) remains the best fit. It expresses `onConflictDoNothing().returning()` natively, generates reviewable SQL migrations, and has a pg-boss `fromDrizzle` adapter for transactional enqueue. It is also the most-downloaded ORM on npm in November 2026. Kysely is the closest rival (query builder only, no schema-generated migrations). Prisma is split between 7.10.1 stable and an 8.0 RC that `npm i prisma` installs by default, and it has an open non-atomic `upsert` bug. TypeORM 1.1.3 is revived but still carries 18 open upsert issues. No neutral 2026 ORM benchmark exists. Both published suites (Drizzle's and Prisma's) are vendor-run and contradict each other.

### Cited Findings
**Versions and maintenance (npm registry, 2026-12-02)**
- drizzle-orm **0.45.4** (2026-10-08, Apache-2.0); `rc` tag **1.0.0-rc.6**. No 1.0 GA. — npm registry; [drizzle releases](https://github.com/drizzle-team/drizzle-orm/releases)
- `prisma` `latest` = **8.0.0-rc.36 (2026-11-26)** while `@prisma/client` `latest` = **7.10.1** (dated 2026-10-15 on npm). So `npm i prisma` still installs an RC CLI. — npm registry. Prisma 8 is "a ground-up TypeScript rewrite", with `db.orm.public.<Model>` and no `$transaction`. — [Prisma docs llms.txt](https://www.prisma.io/docs/llms.txt), [v8.0.0-rc.25](https://github.com/prisma/orm/releases/tag/v8.0.0-rc.25) (2026-11-23 notes)
- typeorm **1.1.3** (2026-11-12, MIT); 1.0.0 shipped on 2026-05-19; 0.3.31 is tagged `legacy`. — npm registry; [TypeORM 1.0 release notes](https://typeorm.io/docs/releases/1.0/release-notes)
- kysely **0.29.9** (2026-11-12, MIT); `next` = 0.30.0-beta.2; the 0.28 line is maintained (0.28.20). — npm registry
- @mikro-orm/core **7.2.13** (2026-11-27, MIT); 7.0.0 shipped on 2026-03-11 (upsert `onConflictWhere`, Kysely integration). — npm registry; [MikroORM v7.0.0](https://github.com/mikro-orm/mikro-orm/releases/tag/v7.0.0)
- sequelize **6.37.8** (2026-03-07); v7 still `alpha` (7.0.0-alpha.9). — npm registry
- objection **4.4.6** (2026-11-29); knex **3.3.0** (2026-06-26); slonik **49.15.0** (2026-11-21, BSD-3); postgres (postgres.js) **4.2.0** (2026-11-29, Unlicense); pg **8.23.1** (2026-09-30). — npm registry
- Repository health (2026-11-23): Prisma 47.7k stars / 2,602 open issues; Drizzle 36.4k / 1,398; TypeORM 36.7k / 490 (215 bugs); Kysely 14.4k / 223 issues+PRs; MikroORM 28 issues+PRs. — GitHub (2026-11-23 notes)

**npm downloads (Nov 2026 = 2026-11-01..30; Nov 2025 = same range a year earlier)**

| Package | Nov 2026 | Nov 2025 | ×
|---|---|---|---|
| pg | 424.9 M | 48.9 M | 8.7 |
| drizzle-orm | 206.0 M | 10.5 M | 19.6 |
| postgres (postgres.js) | 161.8 M | 8.3 M | 19.5 |
| kysely | 129.7 M | 5.5 M | 23.5 |
| prisma (CLI) | 108.8 M | 27.4 M | 4.0 |
| @prisma/client | 102.2 M | 20.5 M | 5.0 |
| typeorm | 29.6 M | 12.0 M | 2.5 |
| knex | 29.0 M | 11.4 M | 2.5 |
| sequelize | 17.5 M | 9.1 M | 1.9 |
| @mikro-orm/core | 6.5 M | 1.4 M | 4.7 |
| slonik | 1.5 M | 0.38 M | 4.0 |
| objection | 1.4 M | 0.83 M | 1.7 |
— [npm downloads API](https://api.npmjs.org/downloads/point/last-month/drizzle-orm) (queried 2026-12-02)

**Feature fit (from the 2026-11-23 notes)**
- Drizzle: `.onConflictDoNothing({ target })`, `.onConflictDoUpdate`, `.returning()`; `drizzle-kit generate` emits SQL migration files. — [Drizzle insert](https://orm.drizzle.team/docs/insert), [Drizzle Kit](https://orm.drizzle.team/docs/kit-overview)
- Drizzle 1.0 RCs still break APIs: rc.1 reworked `casing` and removed RQB v1 for PG; rc.6 removed driver-level output decoding config. — [v1.0.0-rc.1](https://github.com/drizzle-team/drizzle-orm/releases/tag/v1.0.0-rc.1), [v1.0.0-rc.6](https://github.com/drizzle-team/drizzle-orm/releases/tag/v1.0.0-rc.6)
- Prisma 7: `createMany({ skipDuplicates })` returns only `{ count }`. A native `ON CONFLICT` upsert happens only under strict conditions; otherwise Prisma reads then writes, and concurrent calls can throw P2002. **Open issue #29789**: `upsert` with `update: {}` emits `INSERT` without `ON CONFLICT`. — [Prisma Client reference](https://www.prisma.io/docs/orm/reference/prisma-client-reference), [prisma/orm#29789](https://github.com/prisma/orm/issues/29789)
- TypeORM 1.x adds `returning` on `upsert()`, partial indexes and `orIgnore()`. 18 upsert issues are open, including #12957 ("upsert() silently changes the primary key ... on PostgreSQL"). — [TypeORM 1.0 notes](https://typeorm.io/docs/releases/1.0/release-notes), GitHub search
- pg-boss transactional enqueue adapters: `fromKnex`, `fromKysely`, `fromDrizzle` and Prisma; TypeORM is not listed. — [pg-boss adapters](https://github.com/timgit/pg-boss/blob/master/docs/api/adapters.md)

**Benchmarks (all vendor-run)**
- **Drizzle "biased benchmarks"** (the vendor's own label: "Take them with a grain of salt"). Server: Lenovo M720q, i3-9100T, 32 GB. Load generator: a separate Beelink box over 1 GbE. Data: PostgreSQL, 42 MB e-commerce dataset (~370k rows), production-like request mix. Versions: Drizzle 1.0.0-rc.6, Prisma 8.0.0-rc.33 and 7.10.1, Node 26.13.0 / 24.22.2, Bun 1.4.4. Headline: Drizzle on Bun 1.4.4 peaks at **23.8k req/s at 4,800 concurrent users, p95 ≈ 55 ms, 0 failures**. The comparative Prisma figures did not render in the captured page. The run date is not stated. — [orm.drizzle.team/benchmarks](https://orm.drizzle.team/benchmarks); [drizzle-team/drizzle-benchmarks](https://github.com/drizzle-team/drizzle-benchmarks)
- **Prisma benchmarks** (also vendor-run, open-source suite, comparing Prisma/TypeORM/Drizzle on RDS, Supabase and Neon). One reported RDS median for a simple query: Prisma ~6.6 ms, Drizzle ~19.2 ms, TypeORM ~4.2 ms. Drizzle is far slower on a nested find (948 ms vs ~56–62 ms). This summary comes from the search tool's digest of the article and was not fetched in full. Prisma also runs a newer suite (Prisma 7 vs "Prisma Next" vs raw `pg`), built on a fork of Drizzle's harness. — [Prisma blog: ORM latency benchmarks](https://www.prisma.io/blog/performance-benchmarks-comparing-query-latency-across-typescript-orms-and-databases); [prisma/orm-benchmarks](https://github.com/prisma/orm-benchmarks); [benchmarks.prisma.io](https://benchmarks.prisma.io/)
- Third-party dev.to posts benchmark outdated versions (Drizzle 0.30, Prisma 5/6) without rigorous methodology. — [dev.to example](https://dev.to/johalputt/benchmark-prisma-6-vs-drizzle-orm-030-vs-typeorm-03-for-2026-typescript-database-queries-3lkj)

### Inferences
- The ORM choice should rest on features (dedup with `RETURNING`, SQL migrations, a pg-boss adapter, one-statement CTEs) and maintenance, not on throughput. At AREA's scale (hundreds of events per minute), both vendor suites show every ORM far below PostgreSQL's own limits, and the two suites contradict each other.
- Ranking for AREA: **Drizzle 0.45.4 pinned** > Kysely 0.29 (same SQL-first ergonomics and a pg-boss adapter, but hand-written migrations) > Prisma 7.10.1 pinned (pin both packages; write dedup with `$queryRaw` or `createMany`) > MikroORM 7.2 (unit-of-work model, heavier to explain) > TypeORM 1.1 (upsert bugs, no pg-boss adapter) > Sequelize 6 (v7 still alpha) / Objection / Knex (lower level, older typing) > Slonik / postgres.js raw (no schema, no migrations).
- The npm growth figures look anomalous: download counts for every package rose 2× to 35× in a year, even `pg` (8.7×) and `pg-boss` (35×), and `inngest` shows 0 for Nov 2025. That suggests ecosystem-wide inflation, likely automated or CI and agent installs, or an API artefact. **Use the figures only to compare packages within the same month, never as absolute adoption.** Within Nov 2026, drizzle-orm (206 M) > kysely (130 M) > prisma (109 M) > typeorm (30 M).

### Gaps
- No independent, methodology-documented 2026 benchmark covering Drizzle, Prisma 7, Kysely and TypeORM on PostgreSQL. No Kysely latency figures at all.
- Install and bundle sizes (packagephobia/bundlephobia) were not measured this session.
- Drizzle 1.0 GA and Prisma 8 GA dates: none announced.
- The Prisma benchmark numbers above come from a search digest, not a full read. Re-check them before quoting.

## Q3. Job queues and durable execution

### Takeaway
pg-boss (**12.40.1, 2026-12-01**, MIT) is still the only option that covers all the optional AREA features with no extra container. It provides transactional enqueue inside the dedup transaction (Drizzle adapter), retries with exponential backoff and a cap, a dead-letter queue with redrive, delayed jobs, priority, cron sent once across replicas, and crash recovery via `expireInSeconds` (default 15 min) or `heartbeatSeconds`. Graphile Worker 0.18.0 is faster in published numbers and also transactional, but has no DLQ and locks jobs for about 4 hours after a hard crash (OSS). BullMQ 6.7.10 is the most featureful, but needs Redis/Valkey, or its PG backend (since 2026-07-30), which is ~1.5–2× slower and does not document joining the caller's transaction. Brokers (RabbitMQ, Kafka, NATS) and durable-execution engines (Temporal, Hatchet, Inngest, Trigger.dev, Restate) add services and would replace the workflow engine the students must design. DBOS is the only library-only durable option on PostgreSQL. No published head-to-head throughput benchmark of pg-boss exists.

### Cited Findings
**Versions (npm registry, 2026-12-02)**
- pg-boss **12.40.1** (2026-12-01, MIT; requires Node ≥22.12 and PG ≥13); graphile-worker **0.18.0** (2026-09-08, MIT; PG 12+, Node 22.18+); bullmq **6.7.10** (2026-11-24, MIT; maintained lines 5.81.6, 4.18.3, 3.16.2); bee-queue **2.0.0** (2025-12-08); agenda **6.2.8** (2026-11-13, MongoDB-backed); @temporalio/client **1.27.0** (2026-11-25); @dbos-inc/dbos-sdk **5.7.0** (2026-11-24); @hatchet-dev/typescript-sdk **1.49.2** (2026-12-01); @trigger.dev/sdk **4.9.0** (2026-12-01); @restatedev/restate-sdk **1.18.4** (2026-11-17); inngest **4.27.0** (2026-11-23). Broker clients: amqplib 2.4.3 (2026-11-29); kafkajs 2.2.4 (**last release 2023-02-27**); @confluentinc/kafka-javascript 1.11.0 (2026-10-07); `nats` 2.29.3 (2025-03-19); ioredis 6.1.0 (2026-11-23); @valkey/valkey-glide 2.6.0 (2026-11-10). — npm registry

**npm downloads, Nov 2026 (same anomaly caveat as Q2)**
- bullmq 57.8 M (Nov 2025: 8.3 M); @temporalio/client 29.0 M (3.1 M); pg-boss 21.0 M (0.59 M); inngest 8.8 M; graphile-worker 5.5 M (0.29 M); agenda 0.91 M (0.56 M); bee-queue 0.19 M (0.16 M); @trigger.dev/sdk 6.8 M (0.43 M); @dbos-inc/dbos-sdk 3.6 M (0.06 M); @restatedev/restate-sdk 1.98 M (0.07 M); @hatchet-dev/typescript-sdk 1.94 M (0.10 M); kafkajs 21.4 M (7.5 M); amqplib 18.2 M (7.6 M); nats 6.9 M (1.6 M); @confluentinc/kafka-javascript 6.1 M (0.56 M); ioredis 184.1 M (38.8 M). DB drivers: mysql2 103.5 M (18.9 M); mongoose 38.1 M (14.9 M); @libsql/client 24.6 M (1.7 M). — [npm downloads API](https://api.npmjs.org/downloads/point/last-month/pg-boss)

**pg-boss semantics (queues doc fetched 2026-12-02)**
- Crash recovery: `expireInSeconds` (**default 15 minutes**): "How many seconds a job may be in active state before being retried or failed". `heartbeatSeconds` (disabled by default, minimum 10): "If no heartbeat is received within this interval, the monitor will fail/retry the job". Detection takes up to `monitorIntervalSeconds` (default 60 s) longer. A job can therefore run twice, handlers must be idempotent, and "Once the job has been retried, the original worker's result is discarded". — [pg-boss queues.md](https://github.com/timgit/pg-boss/blob/master/docs/api/queues.md)
- Retry defaults: `retryLimit` 2, `retryDelay` 0, `retryBackoff` false (exponential when enabled), `retryDelayMax` uncapped by default. — [pg-boss queues.md](https://github.com/timgit/pg-boss/blob/master/docs/api/queues.md)
- Dead letter: after the final failure, the payload is copied to the `deadLetter` queue, which "runs under *that* queue's configuration". The copy keeps `sourceName`, `sourceId`, `sourceRetryCount`, `sourceOutput` and `sourceRootId` ("survives any number of redrives"). — [pg-boss queues.md](https://github.com/timgit/pg-boss/blob/master/docs/api/queues.md)
- Priority is supported. Policies are `standard`, `short`, `singleton`, `stately`, `exclusive` and `key_strict_fifo`. Throttling via `singletonSeconds`; there is no token-bucket rate limiter. — [pg-boss queues.md](https://github.com/timgit/pg-boss/blob/master/docs/api/queues.md)
- Transactional enqueue: "`send()`, `insert()`, `fetch()`, and `complete()` accept a `db` option ... If the transaction rolls back, so does the job", via the `fromDrizzle` and other adapters. There is also a "transactional worker" that commits the handler's writes together with job completion. — [pg-boss adapters](https://github.com/timgit/pg-boss/blob/master/docs/api/adapters.md) (2026-11-23 notes)
- Cron: "Two instances therefore cannot send the same occurrence". Schedules are checked every 30 s; a rolling upgrade can double-send second-precision schedules. Multi-master is supported "for example, in a Kubernetes ReplicaSet". — [pg-boss scheduling](https://github.com/timgit/pg-boss/blob/master/docs/api/scheduling.md), [README](https://github.com/timgit/pg-boss) (2026-11-23 notes)

**Graphile Worker**
- Vendor benchmark: i9-14900K (E-cores disabled), workers and DB on the same desktop machine, 4 processes × `concurrentJobs: 24`, 200,000 trivial jobs. **~184k jobs/s executed with batching** (localQueue 500); **~15.6k jobs/s without**; add→start latency 3.2 / 4.3 / 18.2 ms (min/avg/max). The page's own figures are inconsistent (queue rate ~172k vs ~202k/s), the PG version is not stated, and the benchmark is not tied to a release. — [Graphile Worker performance](https://worker.graphile.org/docs/performance)
- `add_job` is a SQL function, so enqueueing is transactional. Distributed cron works via the `known_crontabs` table. There is **no DLQ** ("permanently fail" = attempts = max_attempts). On SIGKILL, jobs "remain locked for at least 4 hours"; fast recovery is part of the paid Worker Pro. — [error handling](https://github.com/graphile/worker/blob/main/website/docs/error-handling.md), [cron](https://github.com/graphile/worker/blob/main/website/docs/cron.md), [Worker Pro](https://github.com/graphile/worker/blob/main/website/docs/pro/index.md) (2026-11-23 notes)

**BullMQ**
- v6.0.0 (2026-07-30) added a PostgreSQL backend exposing the same Queue/Worker/FlowProducer API. Quotes: "The Redis backend remains the default and the most battle-tested option"; throughput "usually lower than Redis ... often around ~1.5–2× fewer jobs/s", based on an indicative table from one Apple Silicon laptop; "Schema downgrades are not supported". — [BullMQ PostgreSQL guide](https://github.com/taskforcesh/bullmq/blob/master/docs/gitbook/guide/postgresql.md), [v6.0.0](https://github.com/taskforcesh/bullmq/releases/tag/v6.0.0)
- The PG guide documents passing your own `pg.Pool` ("BullMQ uses it as-is and does NOT close it") but **not** adding a job inside the caller's transaction. Transactions and outboxes are not mentioned. — [BullMQ PostgreSQL guide](https://raw.githubusercontent.com/taskforcesh/bullmq/master/docs/gitbook/guide/postgresql.md)
- Vendor benchmarks on Redis exist (for example BullMQ Python 3,400 vs RQ 335 no-op jobs/s, Feb 2026; Elixir vs Oban, Feb 2026), but none compare it with PG queues. — [bullmq.io BullMQ Python vs RQ](https://bullmq.io/articles/benchmarks/bullmq-python-vs-rq/), [BullMQ Elixir vs Oban](https://bullmq.io/articles/benchmarks/bullmq-elixir-vs-oban/)

**PostgreSQL queue benchmark in progress**
- Postgres.ai planned a 3-hour throughput run of PgQue, PgQ 3.5.1, PGMQ 1.11.0, River 0.34.0, Que 2.4.0 and **pg-boss 12.15.0** on Hetzner CAX31 (8 vCPU ARM64, 16 GB, NVMe, PG 18). **No results are published.** The figures in the issue are smoke-test *expectations* (pg-boss producer ~2,900 TPS), not measurements. — [postgres-ai GitLab issue #77](https://gitlab.com/postgres-ai/postgresql-consulting/tests-and-benchmarks/-/issues/77)

**Durable execution (from the 2026-11-23 notes)**
- DBOS Transact: "no separate orchestration server and no infrastructure required besides Postgres". Distributed recovery "requires Conductor or manual intervention". MIT. — [DBOS architecture](https://docs.dbos.dev/architecture)
- Temporal: server v1.32.2, MIT. The self-hosted Compose stack runs PostgreSQL, Elasticsearch, a frontend (7233) and the UI (8080). — [Temporal self-hosted](https://docs.temporal.io/self-hosted-guide/setup)
- Hatchet: MIT; Lite single image, or Postgres + RabbitMQ. — [Hatchet self-hosting](https://docs.hatchet.run/self-hosting)
- Restate: server licensed **BSL 1.1**. — [restate LICENSE](https://github.com/restatedev/restate/blob/main/LICENSE). Inngest: **SSPL** with an Apache-2.0 future licence. — [inngest LICENSE.md](https://github.com/inngest/inngest/blob/main/LICENSE.md)

**Transactional outbox reference**
- Problem: "How to atomically update the database and send messages to a message broker?" Solution: "store the message in the database as part of the transaction", with a relay that forwards messages later. Drawbacks: it is error-prone, the relay can publish duplicates, and "a message consumer must be idempotent". — [microservices.io: Transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html)

### Inferences
- **Capability matrix for AREA's optional features** (✓ native, ~ partial or DIY, ✗ none). Broker rows rely on general knowledge not re-verified this session; see Gaps.

| Need | pg-boss 12.40 | Graphile Worker 0.18 | BullMQ 6 (Redis) | BullMQ 6 (PG) | RabbitMQ/Kafka/NATS | Temporal | DBOS 5.7 |
|---|---|---|---|---|---|---|---|
| Extra container | none | none | Redis/Valkey | none | broker (+ZK/KRaft for Kafka) | server + ES + UI | none |
| Enqueue in the dedup transaction | ✓ `db` option + `fromDrizzle` | ✓ SQL `add_job` | ✗ (needs outbox) | ✗ not documented | ✗ (needs outbox) | ✗ (needs outbox) | ✓ |
| Retries + backoff | ✓ | ✓ (exp, fixed formula) | ✓ | ✓ | ~ | ✓ | ✓ |
| DLQ + replay | ✓ deadLetter + redrive | ✗ | ~ failed set + retry | ~ | ✓ RabbitMQ DLX | ~ | ~ |
| Cron once across replicas | ✓ | ✓ | ✓ Job Schedulers | ✓ | ✗ | ✓ | ✓ |
| Delayed job (human-review expiry) | ✓ `startAfter` | ✓ `run_at` | ✓ | ✓ | ~ | ✓ timers | ✓ |
| Crash recovery | ✓ expire 15 min / heartbeat ≥10 s | ~ 4 h lock (OSS) | ✓ stalled-job check | ✓ | ✓ ack | ✓ | ✓ single node |
| Licence | MIT | MIT | MIT | MIT | MPL/Apache | MIT | MIT |

- Set `heartbeatSeconds` (for example 30) and a short `expireInSeconds` on AREA's queues, so a `kill -9` demo recovers in under 2 minutes rather than 15. Make handlers idempotent; executions already have unique IDs.
- Recommended atomic step: `BEGIN; INSERT INTO hook_events ... ON CONFLICT DO NOTHING RETURNING id; INSERT INTO executions ...; boss.send('run', {...}, { db: fromDrizzle(tx) }); COMMIT`. This makes the outbox pattern unnecessary because the queue *is* the outbox.
- Throughput is not a deciding factor at AREA's scale. Even Graphile Worker's unbatched 15.6k jobs/s, or the expected ~2.9k TPS for pg-boss, is orders of magnitude above the load of a student project. That expected figure is a projection, not a measurement.

### Gaps
- No published, measured throughput number for pg-boss 12.x and no neutral head-to-head of pg-boss vs Graphile Worker vs BullMQ-PG. The postgres.ai benchmark is unpublished.
- RabbitMQ (MPL 2.0, DLX), Kafka (Apache-2.0, KRaft), NATS JetStream (Apache-2.0) and Redis Streams: licences, footprints and versions were **not verified this session**. The licences given in the matrix are background knowledge.
- Whether BullMQ's PG backend can actually join a caller's transaction (source code not inspected).
- Trigger.dev self-hosting footprint and licence, and Hatchet/Inngest RAM requirements, were not verified.
- pg-boss `redrive()` exact API (documented in jobs.md, not fetched).

## Q4. Cache, session and rate-limit storage: is Redis/Valkey needed?

### Takeaway
No, not for AREA. Sessions, OAuth `state`/PKCE verifiers, rate-limit counters and single-runner locks fit in PostgreSQL. Use ordinary or unlogged tables with TTL columns, and transaction-level advisory locks (`pg_try_advisory_xact_lock`). pg-boss's cron and singleton policies already remove the need for a Redis lock. Informal benchmarks show Redis is faster as a cache, roughly 3× in one test. But unlogged PostgreSQL still serves thousands of requests per second, which is ample here. The one caveat is that unlogged tables are truncated after a crash and not replicated, so they are acceptable for cache or rate-limit data but not for sessions that must survive a failover.

### Cited Findings
- Unlogged tables are "considerably faster", are "automatically truncated after a crash or unclean shutdown", and are "not replicated to standby servers". — [PostgreSQL 18 CREATE TABLE](https://www.postgresql.org/docs/18/sql-createtable.html)
- Transaction-level advisory locks "are automatically released at the end of the transaction". Advisory locks "are faster, avoid table bloat, and are automatically cleaned up by the server at the end of the session". — [PostgreSQL 18 explicit locking](https://www.postgresql.org/docs/18/explicit-locking.html)
- Cache benchmarks (informal, differing hardware): one engineer's test reports Redis at ~1,900 RPS vs ~600 RPS for an unlogged PG table, with p95 ~140 ms vs >3,000 ms, and logged tables "10x worse during writes" — [LavX summary](https://news.lavx.hu/article/postgres-vs-redis-the-surprising-pragmatism-of-caching-in-sql). Another test on 2-CPU/8 GB Kubernetes pods with 30 M preloaded keys reports unlogged PG up to **7,400 rps**, with Redis faster — [tproger](https://tproger.ru/news/redis-protiv-postgres-v-roli-kewa--neozhidannye-itogi-benchmarka). A freeCodeCamp key-lookup test reports unlogged vs logged p95 of 5.24 vs 6.00 ms at ~1,760 req/s — [freeCodeCamp](https://www.freecodecamp.org/news/how-to-use-postgresql-as-a-cache-queue-and-search-engine/). Benchmark repo: [raphaeldelio/redis-postgres-cache-benchmark](https://github.com/raphaeldelio/redis-postgres-cache-benchmark)
- `@nestjs/throttler` stores counters in memory by default (wrong with several replicas), and shared storage goes through community Redis packages. No maintained PG `ThrottlerStorage` package was found. — [NestJS rate limiting](https://docs.nestjs.com/security/rate-limiting) (2026-11-23 notes)
- `@nestjs/schedule` "runs every job in every process". The docs recommend `@OnOneInstance()` from `@nestjs/locks` (0.0.6, first published 2026-09-25), whose lock store can be PostgreSQL. — [NestJS task scheduling](https://docs.nestjs.com/techniques/task-scheduling), [npm @nestjs/locks](https://www.npmjs.com/package/@nestjs/locks) (2026-11-23 notes)
- If a Redis-compatible store is added anyway: Redis 8.x is licensed RSALv2/SSPLv1/AGPLv3; **Valkey 9.2.0** (2026-11-19) is BSD-3. — [redis.io licences](https://redis.io/legal/licenses/), [valkey-io/valkey](https://github.com/valkey-io/valkey) (2026-11-23 notes)

### Inferences
- A rate limiter on PG: `INSERT INTO rate_limits(key, window_start, hits) VALUES (...) ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_limits.hits + 1 RETURNING hits`. That is one round-trip per request, written as a small custom `ThrottlerStorage` (~30 lines), with pg-boss cron purging old windows. An unlogged table is acceptable here, since losing counters on a crash is harmless.
- Keep sessions in a logged table (or use stateless JWT + refresh rows) so that they survive restarts, which the "restart without losing work" requirement implies.
- Removing Redis/Valkey leaves PostgreSQL as the only stateful service. That means one backup (pg_dump/pgBackRest), one Kubernetes StatefulSet and one secret, and one complete GDPR deletion path (`ON DELETE CASCADE` reaches jobs only if job payloads reference user IDs; pg-boss archives need purging, see below).

### Gaps
- No primary benchmark of advisory locks or PG-based rate limiting at scale was found. The cache benchmarks are informal blog posts with inconsistent setups.
- GDPR: whether pg-boss's archived or completed jobs (which may contain user payloads) are covered by account deletion needs a retention or `deleteAfter` setting check. This was not researched this session.
