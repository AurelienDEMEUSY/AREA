# Server runtime and background-job layer (Node.js / NestJS / Postgres): state as of 23 Nov 2026

Method note: version numbers and dates come from live queries to the npm registry (`registry.npmjs.org/<pkg>`), the GitHub API and raw repository docs on 2026-11-23, unless a different source is cited. npm "latest" versions are snapshots and will move.

## 1. Node.js release status in November 2026, and Node 22 vs 24 vs 26

### Takeaway
On 23 Nov 2026, **Node 26 ("Lithium") is the only Active LTS** (since 2026-10-28). **Node 24 has been Maintenance LTS since 2026-10-20** and **Node 22 has been Maintenance LTS since 2025-10-21, reaching EOL on 2027-04-30**. Pinning Node 22 for a project starting now means building on a line with about 5 months of security support left. Node 24 (EOL April 2028) is the safe conservative choice; Node 26 is the "current Active LTS" choice.

### Cited Findings
- Official schedule (`schedule.json`): v22 "Jod": start 2024-04-24, LTS 2024-10-29, maintenance 2025-10-21, **end 2027-04-30** ([nodejs/Release schedule.json](https://github.com/nodejs/Release/blob/main/schedule.json))
- v24 "Krypton": start 2025-05-06, LTS 2025-10-28, **maintenance 2026-10-20**, end 2028-04-30 ([nodejs/Release schedule.json](https://github.com/nodejs/Release/blob/main/schedule.json))
- v26 "Lithium": start 2026-05-05, **LTS 2026-10-28**, maintenance 2027-10-20, end 2029-04-30 ([nodejs/Release schedule.json](https://github.com/nodejs/Release/blob/main/schedule.json))
- v20 "Iron" ended 2026-04-30; v25 (odd/non-LTS) ended 2026-06-01; v27 has an alpha from 2026-10-28, a planned start of 2027-04-22 and an EOL of 2030-04-30 ([nodejs/Release schedule.json](https://github.com/nodejs/Release/blob/main/schedule.json); see also the [nodejs/Release README](https://github.com/nodejs/Release))
- Library floors relevant to this stack: pg-boss 12.39.0 requires `node >=22.12.0`; graphile-worker 0.18.0 requires `>=22.18.0`; @nestjs/schedule 12.0.4 requires `>=20.19.0`; @nestjs/core 12.6.0 requires `>= 20`; Hatchet TS SDK requires `>=22` ([npm registry: pg-boss](https://www.npmjs.com/package/pg-boss), [graphile-worker](https://www.npmjs.com/package/graphile-worker), [@nestjs/schedule](https://www.npmjs.com/package/@nestjs/schedule), [@nestjs/core](https://www.npmjs.com/package/@nestjs/core))
- NestJS 12 release notes: "v12 requires Node.js v20.19+ or v22.12+ ... The latest active LTS is recommended." ([nestjs/nest v12.0.0 release](https://github.com/nestjs/nest/releases/tag/v12.0.0))

### Inferences
- Node 22 still works with everything in this stack (every engines floor is at or below 22.18), so it is *functional* but *late in its life*: Maintenance LTS means critical fixes only, ending April 2027. If the project or its defence runs into 2027, the team would be on an EOL runtime, or close to one.
- Recommendation for the counter-assessment: **Node 24 LTS** (Maintenance until April 2028, and two years of ecosystem testing behind it) is the lowest-risk pin. **Node 26** follows NestJS's "latest active LTS is recommended" literally and gives the longest support window. Its ecosystem has been LTS for less than a month, so native add-ons and Docker base images are less proven. Either choice is better justified than 22.
- Graphile Worker's policy ("Once a version of PostgreSQL or Node.js reaches end of life ... may drop support in a minor update") means Node 22 could be dropped by Graphile Worker from May 2027 ([graphile/worker requirements](https://github.com/graphile/worker/blob/main/website/docs/requirements.md)).

### Gaps
- I did not verify that each library is tested on Node 26 in CI. The engines fields only give lower bounds.

## 2. NestJS current major and release status (late 2026)

### Takeaway
**NestJS 12 is current** (12.0.0 released 2026-08-27; latest is 12.6.0, released 2026-11-20). Its main changes are ESM packages, Standard Schema validation, a rebuilt CLI with `nest upgrade`, and a new `@nestjs/observe`. It requires Node 20.19+ or 22.12+. A new project should start on v12, not v11.

### Cited Findings
- @nestjs/core latest 12.6.0, published 2026-11-20. 11.0.0 was published 2025-01-16 and 12.0.0 on 2026-08-27 ([npm @nestjs/core](https://www.npmjs.com/package/@nestjs/core))
- GitHub releases: v12.0.0 (2026-08-27), v12.1.0 (09-23), v12.2.0 (10-19), v12.3.0 (10-28), v12.4.0 (11-06), v12.5.0 (11-12), v12.6.0 (11-20), so the project ships a release roughly every week ([nestjs/nest releases](https://github.com/nestjs/nest/releases))
- "NestJS 12 is centered around ESM-ready packages, first-class Standard Schema support for validation and serialization, a rebuilt CLI, and native observability through the new `@nestjs/observe` SDK. Existing CommonJS applications keep working" ([v12.0.0 release](https://github.com/nestjs/nest/releases/tag/v12.0.0))
- "All core Nest packages now ship as ESM. Thanks to `require(esm)` in modern Node.js, most existing CommonJS applications continue to work"; `nest new` asks whether to scaffold CommonJS or ESM; the new defaults for generated projects are ESM, Vitest and oxlint ([v12.0.0 release](https://github.com/nestjs/nest/releases/tag/v12.0.0))
- `@Body()/@Query()/@Param()` accept a `schema` option (Zod/Valibot/ArkType) together with `StandardSchemaValidationPipe`. "The decorator-based class-validator workflow remains fully supported" ([v12.0.0 release](https://github.com/nestjs/nest/releases/tag/v12.0.0))
- `nest upgrade` migrates every `@nestjs/*` package and the mechanical changes (GraphQL playground→graphiql, NATS package, config validation, Jest/Joi bumps) ([v12.0.0 release](https://github.com/nestjs/nest/releases/tag/v12.0.0))
- Ecosystem already on v12: @nestjs/schedule 12.0.4 (2026-11-13, peer `@nestjs/core ^11 || ^12`) and @nestjs/bullmq 12.0.2 (2026-11-13, peer `bullmq ^3..^6`, `@nestjs/core ^10||^11||^12`) ([npm @nestjs/schedule](https://www.npmjs.com/package/@nestjs/schedule), [npm @nestjs/bullmq](https://www.npmjs.com/package/@nestjs/bullmq))

### Inferences
- Tutorials and AI-generated snippets will mostly target v10/v11 (CommonJS + class-validator). They still work on v12, but the team should decide early between CJS and ESM and between class-validator and Zod (Standard Schema), so the code does not end up mixing both.
- The NestJS floor of "Node 20.19+" is stale, because Node 20 has been EOL since April 2026. Do not read it as an endorsement of old Node versions.

### Gaps
- I did not read the full migration guide (docs.nestjs.com/migration-guide). Breaking changes beyond the release-note highlights have not been listed.
- I did not check whether community integrations (nestjs-graphile-worker, @wavezync/nestjs-pgboss) declare peers compatible with NestJS 12.

## 3. @nestjs/schedule with multiple replicas

### Takeaway
**Yes, every replica fires every cron job.** The official docs now say so explicitly. They recommend `@OnOneInstance()` from the new `@nestjs/locks` package, which uses a lock store backed by Postgres or Redis. The alternative is to let a Postgres queue's scheduler (pg-boss, Graphile Worker, BullMQ Job Schedulers) produce one job per occurrence. `@nestjs/locks` is very young (v0.0.6).

### Cited Findings
- "The scheduler runs every job in every process of your application." / "With three instances behind a load balancer, a job scheduled with `@Cron('0 2 * * *')` runs three times a night" ([NestJS docs, Task scheduling](https://docs.nestjs.com/techniques/task-scheduling))
- The docs recommend `@OnOneInstance()` from `@nestjs/locks`: "The instances coordinate through a lock store they share, such as your PostgreSQL database or Redis." `@WithoutOverlapping()` "skips a tick while the previous run is still going." ([NestJS docs, Task scheduling](https://docs.nestjs.com/techniques/task-scheduling))
- Also from that page: "Call `forRoot()` in one module only. Each additional import registers every `@Cron()`, `@Interval()` and `@Timeout()` handler in your app again" ([NestJS docs](https://docs.nestjs.com/techniques/task-scheduling))
- @nestjs/schedule is built on the `cron` npm package; `@Interval`/`@Timeout` use `setInterval`/`setTimeout`; `SchedulerRegistry` allows creating and deleting jobs dynamically at runtime ([NestJS docs](https://docs.nestjs.com/techniques/task-scheduling))
- `@nestjs/locks`: "Distributed locks for NestJS: run a scheduled job on one instance, keep runs from overlapping, and elect a leader, with leases and fencing tokens." Latest 0.0.6 (2026-11-06), first published 2026-09-25 ([npm @nestjs/locks](https://www.npmjs.com/package/@nestjs/locks))
- Queue-native alternatives that run each occurrence once across instances:
  - pg-boss: "Each schedule records the latest occurrence it has sent, and the statement that sends a job moves that record in the same step. Two instances therefore cannot send the same occurrence." ([pg-boss scheduling docs](https://github.com/timgit/pg-boss/blob/master/docs/api/scheduling.md))
  - Graphile Worker: "when running identical crontabs on multiple workers no special action is necessary ... the first worker that attempts to queue a particular cron job will succeed and the other workers will take no action ... thanks to SQL ACID-compliant transactions and our `known_crontabs` lock table" ([Graphile Worker cron docs](https://github.com/graphile/worker/blob/main/website/docs/cron.md))

### Inferences
- For AREA, the per-hook polling interval is *user data*, not a fixed decorator. Static `@Cron` decorators do not fit well. Two patterns are better: (a) one `@Cron`/`@Interval` "tick" guarded by `@OnOneInstance()` that selects due hooks (`next_poll_at <= now()` … `FOR UPDATE SKIP LOCKED`) and enqueues them; or (b) per-hook schedules or delayed jobs in pg-boss or BullMQ. With Kubernetes replicas, a bare @nestjs/schedule without a lock would poll every third-party API N times. The UNIQUE/ON CONFLICT dedup would hide the duplicate events, but it would not hide the extra API calls or the rate-limit cost.
- `@nestjs/locks` at 0.0.x is first-party but pre-1.0. A hand-written `pg_try_advisory_lock` or a `SKIP LOCKED` claim on the hooks table takes about 10 lines and needs no extra dependency.

### Gaps
- I did not read the "Distributed locks" chapter of the NestJS docs (store configuration, lease semantics).

## 4. Postgres-backed queues (pg-boss, Graphile Worker) vs BullMQ

### Takeaway
**pg-boss (12.39.0, released 2026-11-21) matches the optional features most directly without a broker.** It offers transactional enqueue through a `db` option (with Knex, Kysely, Drizzle and Prisma adapters), retries with exponential backoff, dead-letter queues "with redrive", deferral (`startAfter`), cron/RRULE schedules sent once across instances, SKIP LOCKED, singleton/dedup policies and a dashboard. **Graphile Worker (0.18.0)** is production-ready and also transactional: `add_job` is a SQL function, so it can be called in the same transaction or even from triggers. It has exponential backoff and distributed cron, but **no dead-letter queue** (permanently failed jobs simply stay in the table), and its crashed-worker recovery is slow in the OSS version. **Major update: BullMQ 6 (2026-07-30) ships an official PostgreSQL backend**, so "BullMQ + Postgres only" is now technically possible. That backend is about 4 months old, the docs describe Redis as "the most battle-tested", and they do not document enqueueing inside the application's own transaction.

### Cited Findings

**pg-boss**
- Latest 12.39.0 (2026-11-21); v11.0.0 2025-09-26, v12.0.0 2025-11-09; repo last pushed 2026-11-23, ~4.2k stars; requires "Node 22.12 or higher, or Bun" and "PostgreSQL 13 or higher" ([npm pg-boss](https://www.npmjs.com/package/pg-boss), [timgit/pg-boss](https://github.com/timgit/pg-boss))
- README features: "automatic retries with exponential backoff", "dead letter queues with redrive", "job deferral", "Cron and RRULE scheduling", "Multi-master compatible (for example, in a Kubernetes ReplicaSet)", "pg-boss relies on Postgres's SKIP LOCKED", "Create jobs in an existing db transaction", dashboard `@pg-boss/dashboard` ([timgit/pg-boss README](https://github.com/timgit/pg-boss))
- Transactional enqueue: "`send()`, `insert()`, `fetch()`, and `complete()` accept a `db` option that lets you run them inside an existing database transaction ... If the transaction rolls back, so does the job." Adapters `fromKnex`, `fromKysely`, `fromDrizzle`, Prisma. There is also a "transactional worker" that commits the worker's writes together with job completion ([pg-boss adapters docs](https://github.com/timgit/pg-boss/blob/master/docs/api/adapters.md))
- Queue options example: `retryLimit: 5, retryDelay: 60, retryBackoff: true, deadLetter: 'order-processing-dlq'`; policies `standard`, `short`, `singleton`, `stately`, `exclusive`, `key_strict_fifo` backed by unique indexes on (queue, singletonKey) ([pg-boss queues docs](https://github.com/timgit/pg-boss/blob/master/docs/api/queues.md))
- Scheduling: schedules are checked every 30 s and send at most one job per minute (second precision is opt-in), the clock skew of each instance is measured against the DB clock, and "Two instances therefore cannot send the same occurrence." Caveat: "A rolling upgrade can send an occurrence twice" for second-precision schedules across releases ([pg-boss scheduling docs](https://github.com/timgit/pg-boss/blob/master/docs/api/scheduling.md))
- NestJS integration (community): `@wavezync/nestjs-pgboss` 7.0.2 (2026-09-07) ([npm](https://www.npmjs.com/package/@wavezync/nestjs-pgboss))

**Graphile Worker**
- Latest 0.18.0 (2026-09-08); repo pushed 2026-11-05, ~2.5k stars; "Production ready (and used in production)". The 0.x numbering means minor bumps may need small code changes ([npm graphile-worker](https://www.npmjs.com/package/graphile-worker), [project status](https://github.com/graphile/worker/blob/main/website/docs/project-status.md))
- Requires "PostgreSQL 12+ and Node 22.18+" ([requirements](https://github.com/graphile/worker/blob/main/website/docs/requirements.md))
- "You can schedule jobs directly in the database, e.g. from a trigger or function" (`graphile_worker.add_job`), so enqueueing is naturally transactional with other writes ([SQL add_job docs](https://github.com/graphile/worker/blob/main/website/docs/sql-add-job.md))
- Retries: "the job is failed and scheduled for retries with exponential back-off". The formula `exp(least(10, attempt))` seconds gives "after ~4 hours attempts will be made every ~6 hours until the maximum number of attempts" ([error handling](https://github.com/graphile/worker/blob/main/website/docs/error-handling.md), [exponential backoff](https://github.com/graphile/worker/blob/main/website/docs/exponential-backoff.md))
- No DLQ concept: "permanently fail" means "setting their `attempts` equal to their `max_attempts`" ([admin functions](https://github.com/graphile/worker/blob/main/website/docs/admin-functions.md))
- Graceful SIGTERM: "stops accepting new jobs, waits for the existing jobs to complete". On SIGKILL or a crash, "jobs ... remain locked for at least 4 hours", then get swept. Faster "Crashed worker recovery" is part of the proprietary **Worker Pro** (sponsorship $25+/mo during early access) ([error handling](https://github.com/graphile/worker/blob/main/website/docs/error-handling.md), [Worker Pro](https://github.com/graphile/worker/blob/main/website/docs/pro/index.md))
- Distributed crontab with `known_crontabs` lock table and optional backfill (`fill=`) ([cron docs](https://github.com/graphile/worker/blob/main/website/docs/cron.md))
- NestJS integration (community): `nestjs-graphile-worker` 0.9.2 (2026-06-16) ([npm](https://www.npmjs.com/package/nestjs-graphile-worker))

**BullMQ**
- Latest 6.7.8 (2026-11-19), MIT, repo pushed 2026-11-23, ~9.6k stars. v6.0.0 released 2026-07-30 ([npm bullmq](https://www.npmjs.com/package/bullmq), [taskforcesh/bullmq](https://github.com/taskforcesh/bullmq))
- v6.0.0: "Introduce the IQueueBackend abstraction, Redis and PostgreSQL backends". Breaking changes: "Legacy repeatable jobs and their APIs are removed ... Migrate recurring jobs to Job Schedulers"; "ioredis is no longer installed as a direct dependency and is now an optional peer dependency"; `Worker#resume()` is now async; the `debounce` option was removed in favour of deduplication ([BullMQ v6.0.0 release](https://github.com/taskforcesh/bullmq/releases/tag/v6.0.0))
- PG backend: "runs the exact same `Queue` / `Worker` / `QueueEvents` / `FlowProducer` API on PostgreSQL instead of Redis". "The Redis backend remains the default and the most battle-tested option. Choose PostgreSQL when you would rather not operate a separate Redis instance". Requires PostgreSQL 13+ (14+ recommended) and the `pg` package ([BullMQ PostgreSQL guide](https://github.com/taskforcesh/bullmq/blob/master/docs/gitbook/guide/postgresql.md))
- PG backend internals: state transitions as SQL functions in transactions, wake-up through `LISTEN`/`NOTIFY` with one dedicated long-lived `LISTEN` connection per backend; processing throughput "usually lower than Redis (often around ~1.5–2× fewer jobs/s)"; claims full parity: "queues, workers, flows, job schedulers, rate limiting, prioritization, delayed jobs, deduplication, metrics and events"; "Schema downgrades are not supported" ([BullMQ PostgreSQL guide](https://github.com/taskforcesh/bullmq/blob/master/docs/gitbook/guide/postgresql.md))
- The PG guide documents passing a connection string, a pool config or your own `pg.Pool`. It does **not** document adding a job through the caller's transaction or client (a grep of the guide for "transaction" finds only internal uses) ([BullMQ PostgreSQL guide](https://github.com/taskforcesh/bullmq/blob/master/docs/gitbook/guide/postgresql.md))
- `@nestjs/bullmq` 12.0.2 declares a peer on `bullmq ^6.0.0` ([npm @nestjs/bullmq](https://www.npmjs.com/package/@nestjs/bullmq))

### Inferences
- **Contradiction in the student plan, partly outdated.** "@nestjs/schedule and BullMQ" with a Postgres-only persistence document was incoherent before July 2026 (BullMQ required Redis). Since BullMQ 6 it can run on Postgres, so the plan *can* be made consistent. The team must then state explicitly that it uses `createPostgresBackend`, and accept a backend that is about 4 months old. Otherwise they have to add Redis or Valkey to the persistence document (and to docker-compose and the K8s manifests).
- **Dual-write problem.** With BullMQ on Redis, "insert event (ON CONFLICT DO NOTHING) + enqueue run" spans two stores. A crash between the two loses or duplicates work, unless the team writes an outbox table and a relay. With pg-boss (`db` option) or Graphile Worker (`add_job` in SQL), the dedup insert and the enqueue commit atomically, in one transaction: `INSERT ... ON CONFLICT DO NOTHING RETURNING id` → if a row comes back, `send(..., {db: trx})`. This is the strongest technical argument for a Postgres queue in this project. The BullMQ PG backend shares the database but, as far as its docs show, does not join the caller's transaction (unverified in the source code).
- **Optional-feature fit (pg-boss):** separate stoppable worker = a second NestJS process that calls `boss.work()` while jobs persist in Postgres; retries with growing delay = `retryBackoff`; dead-letter + replay = `deadLetter` queue + "redrive", or re-`send` from the DLQ, with no broker; human-review timeout = a run-state row in the team's own table plus a deferred job (`startAfter` = expiry) that marks the run expired if it is still pending; K8s replicas = "Multi-master compatible". Graphile Worker covers the same ground except the DLQ, which would need a hand-written `failed_runs` table. Its 4-hour lock on hard crashes also hurts the "restart without losing work" demo if the worker is killed with SIGKILL.
- For a student project with Postgres already required, **pg-boss is the recommended default**: one store, a transactional outbox for free, a built-in DLQ, and it is mature and very actively maintained. BullMQ+Redis is defensible only if Redis is added deliberately, with the outbox problem handled.

### Gaps
- I did not inspect BullMQ's PG backend source to confirm whether a caller-provided `pg` client or transaction can be used for `add()`.
- I did not verify how pg-boss expires active jobs or detects crashed workers (it has an `expireInSeconds`-style option in older versions; current semantics not checked).
- I did not check whether `@nestjs/bullmq` exposes the v6 `BackendFactory` parameter, i.e. whether the Postgres backend can be selected through `BullModule.forRoot`.
- I found no independent 2026 engineering-blog benchmark comparing pg-boss, Graphile Worker and BullMQ-PG.

## 5. Durable-execution alternatives (Temporal, DBOS, Inngest, Restate, Hatchet)

### Takeaway
All five are actively maintained in Nov 2026. Only **DBOS Transact** is "just a library + Postgres". The others add a server (Temporal: server + Postgres + Elasticsearch; Hatchet: engine + Postgres + RabbitMQ, or "Lite"; Restate: a single server binary under BSL; Inngest: a dev server, licensed SSPL with a delayed Apache-2.0 grant). For an AREA project, where the workflow engine *is* the graded business logic, they are overkill: they would replace the part the students are supposed to design. DBOS is the only one light enough to be worth a mention, and even it hides the run/step persistence model the students should write themselves.

### Cited Findings
- DBOS Transact: "There's no separate orchestration server and no infrastructure required besides Postgres"; checkpoints each step; workflows are recovered "from the last completed step", automatically on a single node, while distributed recovery "requires Conductor or manual intervention"; suspending during long waits is listed as a Transact Enterprise (commercial) feature ([DBOS architecture](https://docs.dbos.dev/architecture)). TS SDK `@dbos-inc/dbos-sdk` 5.6.0 (2026-11-17); repo licence MIT ([npm](https://www.npmjs.com/package/@dbos-inc/dbos-sdk), [dbos-transact-ts](https://github.com/dbos-inc/dbos-transact-ts))
- Temporal: server v1.32.2 (2026-11-02), MIT, ~24.6k stars; the official Compose setup starts PostgreSQL, Elasticsearch, the gRPC frontend (7233) and the Web UI (8080) ([temporalio/temporal](https://github.com/temporalio/temporal), [Temporal self-hosted setup](https://docs.temporal.io/self-hosted-guide/setup)). TS worker 1.26.0 (2026-11-17) ([npm @temporalio/worker](https://www.npmjs.com/package/@temporalio/worker))
- Hatchet: MIT, v0.120.24 (2026-11-23). Self-hosting options are Hatchet Lite (single image), Docker Compose with PostgreSQL + RabbitMQ, and a Helm chart ([Hatchet self-hosting](https://docs.hatchet.run/self-hosting), [Docker Compose](https://docs.hatchet.run/self-hosting/docker-compose)). A Railway template suggests at least 2 vCPU / 2 GB ([railway.com Hatchet](https://railway.com/deploy/hatchet); third-party, indicative only)
- Restate: server v1.8.1-hotfix.3 (2026-11-20); licence is **Business Source License 1.1** with a grant that excludes running a "Public Restate Platform Service" ([restatedev/restate LICENSE](https://github.com/restatedev/restate/blob/main/LICENSE)). TS SDK 1.18.4 ([npm](https://www.npmjs.com/package/@restatedev/restate-sdk))
- Inngest: licence "Server Side Public License, Version 1.0" with an "Apache 2.0 Future License" ([inngest LICENSE.md](https://github.com/inngest/inngest/blob/main/LICENSE.md)). SDK `inngest` 4.27.0 (2026-11-23) ([npm](https://www.npmjs.com/package/inngest))

### Inferences
- The AREA optional features (suspend-on-human-review that survives restart, expiry, retries, replay) are exactly what these engines sell. Adopting one would turn a design deliverable into configuration, and would add 1–3 containers to the team's infrastructure. A Postgres `runs` / `run_steps` table, with pg-boss jobs driving transitions, is an explainable, defensible design at student scale.
- If the team wants to cite a "we considered it" option, **DBOS** is the honest comparison point (same Postgres, library-only). Temporal is the industry reference but the heaviest to run.

### Gaps
- I found no official Restate self-hosting or Docker Compose requirements page during this pass. I did not check Inngest's self-hosting requirements or production status.

## 6. Redis licensing and Valkey (if Redis is added)

### Takeaway
Redis ≤7.2 was BSD-3. Redis 7.4–7.8 was RSALv2/SSPLv1 only (not OSI open source; changed March 2024). **From Redis 8.0 (GA May 2025) users can also choose AGPLv3.** The current release is Redis 8.12.0 (2026-11-22). **Valkey** (Linux Foundation fork, BSD-3, latest 9.2.0 on 2026-11-19) is the permissive drop-in. BullMQ supports Valkey (it has a Valkey Glide adapter). For a self-hosted student project, any of these licences is acceptable. Valkey avoids the debate entirely.

### Cited Findings
- Licence table: "Redis 7.2 and earlier: BSD-3-Clause; Redis Community Edition 7.4.x to 7.8.x: RSALv2 or SSPLv1; Redis Open Source 8.0 and later: RSALv2, SSPLv1, or AGPLv3" and "our March 2024 license change to the dual-license RSALv2 and SSPLv1, neither of which are OSI-approved licenses" ([redis.io licenses](https://redis.io/legal/licenses/))
- "users can now choose the free and OSI-approved open-source AGPLv3 license. This update is effective starting with the general availability release of Redis 8" ([redis.io licenses](https://redis.io/legal/licenses/)). The Redis 8.0.0 GitHub release was published 2025-05-02 ([redis 8.0.0 release](https://github.com/redis/redis/releases/tag/8.0.0)). The latest is 8.12.0 (2026-11-22) ([redis/redis releases](https://github.com/redis/redis/releases))
- Valkey repo created 2024-03-22, licence BSD-3-Clause, ~27.8k stars, latest release 9.2.0 (2026-11-19) ([valkey-io/valkey](https://github.com/valkey-io/valkey))
- The BullMQ README mentions installing `@valkey/valkey-glide` for the Valkey Glide adapter (`createValkeyGlideClient`) and lists Dragonfly as a compatible drop-in ([BullMQ README](https://github.com/taskforcesh/bullmq))

### Inferences
- AGPLv3 matters only if a modified Redis is offered as a network service. A student project using an unmodified Redis image has no practical licensing issue. If the team does add a broker, `valkey/valkey` in docker-compose is the neutral choice.
- Adding Redis or Valkey means one more stateful service to persist, secure and replicate in Kubernetes. That weighs against it when pg-boss covers the same features on the Postgres they already run.

### Gaps
- I did not verify a precise Valkey 1.0 / first-GA date (the 7.2.4 tag was not found as a GitHub release), and I did not check Valkey 9.x's compatibility claims against BullMQ's Lua scripts.
