# Application-server framework, runtime and API-contract tooling for AREA (state as of 2 Dec 2026)

Method note. Versions and dates come from live queries run on 2026-12-01/02 against the npm registry (`registry.npmjs.org/<pkg>`), the npm downloads API (`api.npmjs.org/downloads/point/last-week/<pkg>`, week 2026-11-24 → 2026-11-30), PyPI JSON, pypistats.org and the GitHub API (`repos/<r>/releases/latest`, `repos/<r>`). Benchmark ranks were computed by me from the official TechEmpower Round 23 raw results file. The method is given in Q1. Material marked "(prior note)" comes from the team's earlier research (`research_notes/Contre expertise stack AREA/serveur_jobs.md` and `contrat_api_auth.md`, 23 Nov 2026), which cites its own primary sources. Firecrawl's keyless quota ran out mid-session; everything else used WebSearch/WebFetch.

## Q1. Frameworks: incumbent NestJS 12 vs competitors (performance, OpenAPI quality, DI, auth, jobs, LLM SDKs, popularity, cadence, LTS)

### Takeaway
None of the 16 candidates is clearly better than NestJS 12 for this project's mix of requirements: a TypeScript team, DI and modular connectors, OAuth/OIDC, pg-boss jobs, and an OpenAPI contract test. Its weak points are raw throughput and the fact that error responses are not documented automatically. Raw throughput is irrelevant for an I/O-bound workload. The error-response gap is shared by every TS option and also by FastAPI for non-422 codes. The serious competitors are Fastify (same language, about 4x faster on JSON, but no DI), Hono with @hono/zod-openapi (contract-first, multi-runtime), ASP.NET Core 10 LTS (fastest mainstream framework with first-party OpenAPI, but C#), FastAPI (automatic 422 docs, but Python, which breaks TS sharing with the clients) and Spring Boot 4 (mature, Java). TechEmpower itself was **sunset and archived on 24 Mar 2026**, so Round 23 (run Jan–Feb 2025) is the final official round.

### Cited Findings

**TechEmpower status**
- TFB issue #10932 "Sunsetting the TechEmpower Framework Benchmarks", opened 2026-03-24 by maintainer NateBrady23: "Today, with a full heart, we're announcing that we're sunsetting the project." The repository is archived and read-only, and the "repository, history, and past results remain as a snapshot". The project "shipped more than 20 rounds of results". — [GitHub issue #10932](https://github.com/TechEmpower/FrameworkBenchmarks/issues/10932), [HN discussion](https://news.ycombinator.com/item?id=47497763)
- Round 23 raw file: `name: "Continuous Benchmarking Run 2025-01-30 18:47:41"`, environment "Citrine". The run started 2025-01-30 and completed 2025-02-06. It covers 841 framework entries, 15 s per test, concurrency 16–512, query counts 1/5/10/15/20. — [TFB Round 23 raw results (ph.json)](https://www.techempower.com/benchmarks/results/round23/ph.json)
- The R23 composite score normalizes each test type and applies subjective weights. It exists only for frameworks with full test coverage. — [TechEmpower FrameworkBenchmarks releases](https://github.com/TechEmpower/FrameworkBenchmarks/releases)

**TFB Round 23 per-test results, computed from the raw file.** Method: best requests/s across concurrency levels for json/db/fortune/plaintext, and the 20-query level for query/update. Rank is among entries with a non-zero result. Entries with results: json 540, db 554, query 534, fortune 518, update 483. I did not reproduce the official *composite* score, which uses weights I did not retrieve. As a sanity check, my aspnetcore plaintext figure of 27,530,836 rps matches the figure quoted by a third party for R23 ([DEV post](https://dev.to/insight105/on-web-framework-performance-a-net-10-reality-check-4ep5)). All rows below come from [TFB R23 raw results](https://www.techempower.com/benchmarks/results/round23/ph.json):

| Entry (ORM class) | JSON rps (rank) | 1-query rps (rank) | 20-query rps (rank) | Fortunes rps (rank) | 20-updates rps (rank) |
|---|---|---|---|---|---|
| nestjs (full, Express) | 192,742 (#397) | 84,218 (#385) | 11,070 (#398) | 82,444 (#323) | 5,384 (#267) |
| nestjs-fastify (full) | 768,799 (#242) | 164,571 (#297) | 12,047 (#388) | 160,502 (#231) | 5,482 (#266) |
| fastify / fastify-postgres (raw) | 844,960 (#229) | 437,129 (#152) | 76,157 (#39) | 265,826 (#164) | 53,222 (#21) |
| express / express-postgresjs | 224,163 (#384) | 200,791 (#262) | 62,036 (#51) | 172,523 (#219) | 47,642 (#23) |
| hono / hono-postgres (raw, Node) | 740,290 (#246) | 357,962 (#183) | 72,501 (#41) | 236,107 (#183) | 55,713 (#13) |
| elysia-compiled (Bun, raw) | 1,815,583 (#119) | 609,417 (#90) | 68,857 (#43) | 284,973 (#150) | 42,772 (#36) |
| aspnetcore (raw) / aspnetcore-mvc (full) | 2,546,481 (#55) / 1,195,073 (#183) | 844,156 (#49) / 409,255 (#164) | 85,516 (#22) / 46,497 (#124) | 741,878 (#34) / 322,802 (#123) | 13,854 (#169) / – |
| axum / axum-pg (raw) | 2,709,794 (#34) | 1,190,766 (#15) | 87,231 (#12) | 1,114,265 (#7) | 55,708 (#14) |
| gin (raw) | 498,192 (#311) | 222,674 (#244) | 17,305 (#337) | 110,596 (#286) | 4,887 (#277) |
| echo (raw) | 855,437 (#228) | 432,423 (#154) | 16,230 (#353) | 189,512 (#210) | 8,338 (#235) |
| chi (raw) | 352,271 (#343) | 208,056 (#258) | 16,282 (#352) | 113,623 (#282) | 4,608 (#294) |
| spring (micro) / spring-webflux | 326,579 (#349) / 1,286,695 (#175) | 205,876 (#260) / 322,865 (#194) | 31,592 (#238) / 20,928 (#304) | 243,639 (#177) / 245,588 (#175) | 29,320 (#74) / 14,679 (#162) |
| fastapi (raw, gunicorn+uvicorn) | 354,899 (#340) | 163,894 (#298) | 37,254 (#173) | 109,166 (#288) | 12,466 (#187) |
| django (full) | 164,869 (#405) | 41,193 (#453) | 3,603 (#467) | 31,792 (#430) | 1,160 (#426) |
| laravel (full) / laravel-octane-frankenphp | 26,901 (#499) / 56,624 (#476) | 17,837 (#515) / 42,871 (#450) | 6,515 (#442) / 9,109 (#424) | 16,492 (#480) / 33,824 (#424) | 3,192 (#371) / 3,484 (#359) |
| rails (full) | 203,337 (#391) | 63,046 (#413) | 9,567 (#418) | 40,160 (#404) | 8,537 (#233) |
| just (JS, top JS entry) | 2,868,204 (#15) | 1,289,246 (#9) | 89,470 (#1) | 982,024 (#16) | 58,885 (#4) |

- No TFB entries exist for AdonisJS, Encore.ts, tRPC, oRPC, Huma or Django Ninja. The "bun" and "deno" entries are JSON/plaintext only: bun JSON 2,097,129 (#96), deno JSON 1,693,556 (#131) — [TFB R23 raw results](https://www.techempower.com/benchmarks/results/round23/ph.json)

**Versions, cadence and popularity, live snapshot 2026-12-01/02**
- @nestjs/core 12.6.3 (2026-11-26), 23,357,511 weekly downloads. 12.0.0 shipped 2026-08-27, followed by minors roughly every 1–3 weeks. The repo has 77.2k stars. — [npm @nestjs/core](https://www.npmjs.com/package/@nestjs/core), [nestjs/nest releases](https://github.com/nestjs/nest/releases); (prior note) [v12.0.0 release](https://github.com/nestjs/nest/releases/tag/v12.0.0): ESM packages, Standard Schema (Zod/Valibot/ArkType) via `schema` option on `@Body/@Query/@Param`, Vitest default for new projects, requires Node 20.19+/22.12+.
- fastify 5.12.8 (2026-11-02), 22.6M/week, 37.5k stars; @fastify/swagger 9.9.5 (2026-11-16), 4.70M/week — [npm fastify](https://www.npmjs.com/package/fastify), [npm @fastify/swagger](https://www.npmjs.com/package/@fastify/swagger), [fastify/fastify](https://github.com/fastify/fastify)
- hono 4.13.23 (2026-11-26), 108.1M/week, 33.2k stars; @hono/zod-openapi 1.6.3 (2026-09-04), 4.80M/week — [npm hono](https://www.npmjs.com/package/hono), [npm @hono/zod-openapi](https://www.npmjs.com/package/@hono/zod-openapi)
- express 5.3.0 (2026-10-09), 195.6M/week. Express's support page lists v5.x (support started Sept 2024) and v4.x both as "ongoing", and says "Only the latest version of any given major release line is supported". The page has no dated LTS schedule. — [npm express](https://www.npmjs.com/package/express), [Express support](https://expressjs.com/en/support/)
- @adonisjs/core 7.7.2 (2026-11-30), 336k/week — [npm @adonisjs/core](https://www.npmjs.com/package/@adonisjs/core)
- elysia 1.4.32 (2026-11-11), 2.08M/week, 19.4k stars — [npm elysia](https://www.npmjs.com/package/elysia), [elysiajs/elysia](https://github.com/elysiajs/elysia)
- encore.dev 1.58.10 (2026-11-23), only 37,824/week, 12.8k stars — [npm encore.dev](https://www.npmjs.com/package/encore.dev), [encoredev/encore](https://github.com/encoredev/encore)
- @trpc/server 11.35.2 (2026-12-01), 7.74M/week; @orpc/server 1.17.3 (2026-12-01), 3.09M/week; @ts-rest/core 3.52.1, last published **2025-03-04** (21 months ago), 834k/week; tsoa 7.0.0-rc.0 (2026-11-15), 570k/week — [npm @trpc/server](https://www.npmjs.com/package/@trpc/server), [npm @orpc/server](https://www.npmjs.com/package/@orpc/server), [npm @ts-rest/core](https://www.npmjs.com/package/@ts-rest/core), [npm tsoa](https://www.npmjs.com/package/tsoa)
- Python: fastapi 0.165.0 (2026-11-18, still 0.x), 125.1M/week; django 6.1.3 (2026-11-03), 11.7M/week; djangorestframework 3.18.3 (2026-10-06); django-ninja 1.8.0 (2026-11-08); litestar 2.25.0 (2026-10-18); authlib 1.9.10 (2026-11-20) — [PyPI fastapi](https://pypi.org/project/fastapi/), [pypistats fastapi](https://pypistats.org/packages/fastapi), [PyPI django](https://pypi.org/project/Django/), [pypistats django](https://pypistats.org/packages/django), [PyPI djangorestframework](https://pypi.org/project/djangorestframework/), [PyPI django-ninja](https://pypi.org/project/django-ninja/), [PyPI authlib](https://pypi.org/project/Authlib/)
- JVM/.NET/Go/Rust/PHP/Ruby latest GitHub releases: spring-boot v4.2.0 (2026-11-19, 81.9k stars); dotnet/aspnetcore v10.0.15 (2026-11-10); gin v1.12.0 (2026-02-28, 89.7k stars); echo v5.4.7 (2026-11-20); huma v2.41.0 (2026-11-17, 4.6k stars); chi v5.5.0 (2026-10-14); axum 0.8.9 (2026-04-14, still 0.x); laravel/framework v13.45.0 (2026-12-01); rails v8.1.4.1 (2026-11-04) — [spring-boot](https://github.com/spring-projects/spring-boot/releases), [aspnetcore](https://github.com/dotnet/aspnetcore/releases), [gin](https://github.com/gin-gonic/gin/releases), [echo](https://github.com/labstack/echo/releases), [huma](https://github.com/danielgtaylor/huma/releases), [chi](https://github.com/go-chi/chi/releases), [axum](https://github.com/tokio-rs/axum/releases), [laravel](https://github.com/laravel/framework/releases), [rails](https://github.com/rails/rails/releases)
- .NET lifecycle: **.NET 10 LTS** released 2025-11-11, latest patch 10.0.15 (2026-11-10), supported until 2028-11-14. **.NET 11 STS** released 2026-11-10, supported until 2028-11-14. .NET 8 and .NET 9 went out of support on 2026-11-10. LTS = 3 years, STS = 2 years. — [.NET support policy](https://dotnet.microsoft.com/en-us/platform/support/policy/dotnet-core)

**Stack Overflow Developer Survey 2025 (usage, all respondents / professionals)**
- Node.js 48.7/49.1 %, Express 19.9/20.3, ASP.NET Core 19.7/21.3, FastAPI 14.8/15.1, Spring Boot 14.7/15.6, Flask 14.4/13.2, Django 12.6/11.7, Laravel 8.9/9.3, NestJS 6.7/7.4, Ruby on Rails 5.9/6.2, Deno 4.0/3.9, Fastify 2.9/3.1, Axum 2.8/2.7, Phoenix 2.4/2.5. Hono and Bun are not listed. — [SO Survey 2025, Technology](https://survey.stackoverflow.co/2025/technology)
- Languages used (all respondents): Python 57.9 %, TypeScript 43.6, Java 29.4, C# 27.8, Go 16.4, Rust 14.8 — [SO Survey 2025, Technology](https://survey.stackoverflow.co/2025/technology)
- Admired: Phoenix is the most admired web framework (79 %, top since 2023); Rust is the most admired language (72 %), followed by Gleam 70 %, Elixir 66 % and Zig 64 % — [SO Survey 2025](https://survey.stackoverflow.co/2025/technology/), [1000software summary](https://1000software.substack.com/p/highlights-from-the-stack-overflow)

**OpenAPI generation quality: are error responses documented automatically?**
- @nestjs/swagger CLI plugin "adds a response decorator to every endpoint with a proper status and `type`". That covers the success response only. 4xx/5xx need `@ApiResponse`/`@Api*Response` or `@throws {400}` JSDoc. `classValidatorShim` is documentation only. — (prior note) [NestJS CLI plugin docs](https://docs.nestjs.com/openapi/cli-plugin)
- nestjs-zod 5.6.0 (2026-11-08, 1.66M/week) documents request bodies, response bodies and query params automatically. Error responses are not listed as automatic. `@ZodResponse` sets a single "happy-path" `status`. `cleanupOpenApiDoc` targets `'3.1' | '3.0' | 'auto'`, with no 3.2. The README says nothing about NestJS 12 native Standard Schema. — [nestjs-zod README](https://github.com/BenLorantfy/nestjs-zod), [npm nestjs-zod](https://www.npmjs.com/package/nestjs-zod)
- FastAPI: the generated OpenAPI includes `"422": {"description": "Validation Error", ... "$ref": "#/components/schemas/HTTPValidationError"}` automatically. Other codes (e.g. 404) must be declared via `responses={404: {"model": Message}}`. — [FastAPI Additional Responses](https://fastapi.tiangolo.com/advanced/additional-responses/)
- Huma: runtime errors use RFC 9457 Problem Details: 400 unparseable, 422 validation, 413 body too large, 408 slow read, 500 panic. The page fetched does not state whether these are auto-added to the OpenAPI document. — [Huma response errors](https://huma.rocks/features/response-errors/)
- ASP.NET Core 10/11: first-party `Microsoft.AspNetCore.OpenApi` (`AddOpenApi()`/`MapOpenApi()`). Build-time generation is available via `Microsoft.Extensions.ApiDescription.Server` (`OpenApiGenerateDocumentsOnBuild`). The template maps the document endpoint only in Development. The overview page does not say whether a UI is bundled. — [Microsoft Learn, OpenAPI overview](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/openapi/overview?view=aspnetcore-10.0)
- @hono/zod-openapi builds on `@asteasolutions/zod-to-openapi`, can emit 3.1, and validates request bodies only for JSON and form media types. Response validation is not documented. — (prior note) [honojs/middleware zod-openapi](https://github.com/honojs/middleware/tree/main/packages/zod-openapi)

**OAuth2/OIDC library maturity (OpenID Foundation certified RP list)**
- Certified RP libraries include **panva openid-client ≥ 6.1.3** (Basic RP, FAPI Adv. RP, FAPI2 MS/SP variants) and **≥ 6.6.2** (FAPI2 SP RP, OpenID Connect, MTLS/DPoP, JAR/JARM). panva **oauth4webapi** ≥ 3.1.3 / ≥ 3.5.5 has the same profiles. — [OpenID certified implementations](https://openid.net/developers/certified-openid-connect-implementations/)
- Other certified RPs by language: Python `pyoidc`/`OidcRP` (Roland Hedberg), `py-identity-model 3.1.0`; Go `zitadel/oidc` ("OIDC v0.15.7", CAOS, Basic/Config RP); .NET `IdentityModel.OidcClient 2.0`; Rust `Huskarl 0.11.3`; Java only vendor-specific entries (Hitachi FAPI for Spring Boot, Intuit PartnerAuth); PHP `phpOIDC` (2016); Ruby `openid_connect 1.0.3` — [OpenID certified implementations](https://openid.net/developers/certified-openid-connect-implementations/)
- Not found on the certified list in the portions read: Authlib, Spring Security, Microsoft.Identity.Web, coreos go-oidc, Rust `openidconnect` — [OpenID certified implementations](https://openid.net/developers/certified-openid-connect-implementations/)
- openid-client latest 6.9.1 (2026-11-20). It ships a Passport strategy (`openid-client/passport`). — [npm openid-client](https://www.npmjs.com/package/openid-client); (prior note) [panva/openid-client](https://github.com/panva/openid-client)

**Scheduling / queues**
- pg-boss 12.40.1 (2026-12-01): "Multi-master compatible (for example, in a Kubernetes ReplicaSet)", SKIP LOCKED, cron schedules sent once across instances, DLQ, transactional `send(..., {db})`. It requires Node 22.12+ "or Bun". — [npm pg-boss](https://www.npmjs.com/package/pg-boss); (prior note) [timgit/pg-boss](https://github.com/timgit/pg-boss)
- @nestjs/schedule runs every job in every replica. The docs recommend `@OnOneInstance()` from `@nestjs/locks` (0.0.x). — (prior note) [NestJS Task scheduling](https://docs.nestjs.com/techniques/task-scheduling)

**LLM SDK availability (official SDKs, live versions)**
- Anthropic official SDKs: TypeScript `@anthropic-ai/sdk` 1.16.0 (2026-12-01, 69.8M/week), Python `anthropic` 2.16.0 (2026-12-01), Go v2.17.0, Java v3.16.0, C# 13.16.0, Ruby v2.16.0, PHP v1.16.0 (all released 2026-12-01) — [npm @anthropic-ai/sdk](https://www.npmjs.com/package/@anthropic-ai/sdk), [PyPI anthropic](https://pypi.org/project/anthropic/), [anthropic-sdk-go](https://github.com/anthropics/anthropic-sdk-go/releases), [anthropic-sdk-java](https://github.com/anthropics/anthropic-sdk-java/releases), [anthropic-sdk-csharp](https://github.com/anthropics/anthropic-sdk-csharp/releases), [anthropic-sdk-ruby](https://github.com/anthropics/anthropic-sdk-ruby/releases), [anthropic-sdk-php](https://github.com/anthropics/anthropic-sdk-php/releases)
- OpenAI official SDKs: `openai` npm 7.67.0 (58.5M/week), PyPI 3.62.0, openai-go, openai-java v4.116.0, openai-dotnet 2.15.0 (2026-11-05), openai-ruby v1.4.0 — [npm openai](https://www.npmjs.com/package/openai), [PyPI openai](https://pypi.org/project/openai/), [openai-java](https://github.com/openai/openai-java/releases), [openai-dotnet](https://github.com/openai/openai-dotnet/releases), [openai-ruby](https://github.com/openai/openai-ruby/releases)
- Provider-abstraction layer for TS: Vercel AI SDK `ai` 7.0.187 (2026-12-01) — [npm ai](https://www.npmjs.com/package/ai)

### Inferences
- **Performance is not a discriminator here.** In the DB-bound tests (20 queries, 20 updates), throughput is set mainly by the DB driver and ORM, not by the framework. express-postgresjs (47.6k updates/s) is about 9x faster than nestjs-fastify with a full ORM (5.5k). hono-postgres (55.7k) is level with axum-pg (55.7k). An AREA server polling third-party APIs every N seconds for a few hundred demo users needs maybe tens of requests/s. Even NestJS-on-Express's worst figure (5,384 updates/s) has two to three orders of magnitude of headroom. TFB argues for "pick a lean DB layer" more than "leave NestJS". It also shows NestJS should run on the Fastify adapter if throughput ever matters: about 4x JSON and 2x single-query over its Express adapter.
- **Rejection rationale per competitor** (for the final stack doc):
  - *Fastify*: same runtime and much faster, but no DI or module system, so the "registry of node types at startup" and the connector modularity would have to be hand-built. It is still reachable *through* NestJS (`@nestjs/platform-fastify`).
  - *Hono*: excellent contract-first story (@hono/zod-openapi, 4.8M/week) and multi-runtime. But it has no DI, response validation is undocumented, and the team would rebuild Passport/guards/schedule integrations.
  - *Express 5*: the baseline NestJS already wraps. Weakest JSON numbers in Node (#384), and no schema or OpenAPI story.
  - *AdonisJS 7*: full-stack batteries (auth, Lucid ORM), but 336k/week (70x smaller than NestJS), no TFB entry, and its OpenAPI generation is third-party.
  - *Elysia*: fast (#119 JSON) with good types, but tied to Bun (see Q2) and single-maintainer-driven. 2.1M/week.
  - *Encore.ts*: 37.8k/week and a platform-coupled toolchain. Too niche to defend.
  - *tRPC/oRPC*: tRPC does not produce a REST OpenAPI contract as its primary artifact, and the subject requires one. oRPC does (1.17.3, active) but is young (first published Nov 2024).
  - *ts-rest*: no release since 2025-03-04. Reject.
  - *FastAPI*: the best "free 422 docs" behaviour, but it is Python (no shared TS types with the TS clients) and still 0.x after 7+ years. Its TFB DB results are below Node raw drivers.
  - *Django/DRF/Ninja*: mature admin and auth, but the lowest throughput tier, Python again, and drf-spectacular/Ninja are needed for OpenAPI.
  - *Spring Boot 4.2*: very mature (springdoc emits 3.1 by default per API Evangelist), but Java, heavier memory footprint, and a team context switch.
  - *ASP.NET Core 10 LTS*: the strongest non-TS option (first-party OpenAPI, LTS to Nov 2028, TFB #55 JSON raw). Rejected only on language and team-skill grounds.
  - *Go (Gin/Echo/Huma/Chi)*: Huma gives RFC 9457 errors and OpenAPI 3.1. But Go has no certified mainstream OIDC RP except zitadel/oidc, and the language differs from the clients.
  - *Rust/Axum*: top performance, but 0.x, the steepest learning curve, and Rust is not the team's language.
  - *Laravel/Rails*: lowest TFB tiers, and their OpenAPI tooling is third-party.
- **OIDC maturity strongly favours Node/TS.** panva's openid-client and oauth4webapi are among the few *general-purpose* libraries certified for Basic RP and FAPI2 profiles. Spring Security, Authlib and Microsoft.Identity.Web are absent from the certified list (as read), which is a citable advantage for the incumbent.
- **LLM SDKs are not a discriminator.** Anthropic and OpenAI both ship official SDKs in TS, Python, Go, Java, C# and Ruby, released the same day.

### Gaps
- The official R23 **composite** scores and ranks were not retrieved. The TFB site renders them client-side, and the weights were not obtained. The per-test ranks above are my own computation from the official raw file. The writer should label them "computed from TFB R23 raw data".
- TFB's "nestjs" entries are classified ORM "full", but I did not check which ORM or driver they use.
- SO 2025 admired/desired percentages for NestJS, Express, FastAPI, Spring Boot, ASP.NET Core and TypeScript could not be extracted (page section truncated).
- Spring Boot's OSS support window (dates for 4.x) and Laravel/Rails support policies were not fetched.
- Whether ASP.NET Core's built-in generator and Huma automatically add error responses to the document was not confirmed from a fetched page.
- npm download counts for @nestjs/swagger: 11.5M/week ([npm](https://www.npmjs.com/package/@nestjs/swagger)). AdonisJS and Elysia OpenAPI plugins were not assessed.

## Q2. Runtimes: Node.js 22/24/26, Bun 1.x, Deno 2.x

### Takeaway
Node 24 (Maintenance LTS until 2028-04-30) or Node 26 (Active LTS since 2026-10-28, until 2029-04-30) are the defensible pins. Node 22 reaches EOL on 2027-04-30. Bun 1.4.5 claims compatibility with Node v26 APIs and runs pg and pg-boss, but NestJS does not officially support it, and `node:test`, `async_hooks` hooks, `worker_threads` limits and `tls` are partial. Deno 2.x passes "over 75 %" of Node's test suite. Neither alternative runtime is worth the risk for a NestJS + pg-boss server.

### Cited Findings
- Node schedule: v22 maintenance since 2025-10-21, **EOL 2027-04-30**; v24 LTS 2025-10-28, maintenance since 2026-10-20, **EOL 2028-04-30**; v26 **Active LTS since 2026-10-28**, maintenance 2027-10-20, **EOL 2029-04-30** — (prior note) [nodejs/Release schedule.json](https://github.com/nodejs/Release/blob/main/schedule.json)
- NestJS 12: "requires Node.js v20.19+ or v22.12+ ... The latest active LTS is recommended" — (prior note) [v12.0.0 release](https://github.com/nestjs/nest/releases/tag/v12.0.0)
- Bun latest bun-v1.4.5 (2026-11-19), 97.1k stars — [oven-sh/bun releases](https://github.com/oven-sh/bun/releases)
- Bun compat page (v1.4.5): "Every day, Bun gets closer to 100% Node.js API compatibility" and "If a package works in Node.js but doesn't work in Bun, we consider it a bug in Bun". The page reflects compatibility with **Node.js v26**. node:http is fully implemented, but "`http.Server` does not extend `net.Server`". node:async_hooks is partial: "`AsyncLocalStorage` and `AsyncResource` are implemented", and "`createHook`, `executionAsyncId` ... are stubs". node:worker_threads is partial ("ignores the `resourceLimits`"). node:tls is partial (no PSK or OCSP stapling). node:test is partial ("works when test files run under `bun test`"). node:http2 passes 94 % of Node's suite. — [Bun Node.js compatibility](https://bun.com/docs/runtime/nodejs-compat)
- Bun 1.4 added "+1,517 tests from the Node.js test suite to run on every commit". Node Weekly headline: "Bun now passes 80.5% of Node's test suite" — [Bun 1.4 blog](https://bun.com/blog/bun-v1.4), [Node Weekly #639](https://nodeweekly.com/issues/639)
- A secondary source says NestJS, Fastify, Datadog, New Relic and OpenTelemetry do not officially support Bun. Third-party blogs report `pg` working unchanged. — [Strapi blog](https://strapi.io/blog/bun-vs-nodejs-performance-comparison-guide), [DEV: Bun compatibility in 2026](https://dev.to/alexcloudstar/bun-compatibility-in-2026-what-actually-works-what-does-not-and-when-to-switch-23eb)
- pg-boss README: requires "Node 22.12 or higher, or Bun" — (prior note) [timgit/pg-boss](https://github.com/timgit/pg-boss)
- Deno latest v2.9.8 (2026-10-21), 109.1k stars — [denoland/deno releases](https://github.com/denoland/deno/releases)
- Deno docs: "As of Deno 2.8, over 75% of Node's own test suite passes". "Most pure-JavaScript npm packages work without changes", but "some APIs are partial". Native addons need a local `node_modules`, and install scripts are not run by default. NestJS and Fastify are not mentioned. — [Deno Node compatibility](https://docs.deno.com/runtime/fundamentals/node/)
- TFB R23 JSON: bun 2,097,129 rps (#96), deno 1,693,556 (#131), raw nodejs 1,147,305 (#197). Plaintext: bun 7.05M, deno 2.10M, nodejs 1.46M. These are platform entries, not frameworks. — [TFB R23 raw](https://www.techempower.com/benchmarks/results/round23/ph.json)

### Inferences
- NestJS relies on `reflect-metadata`/decorators and, for request context, often `AsyncLocalStorage`, which Bun implements. But Bun's stubbed `async_hooks.createHook` breaks some APM and OpenTelemetry instrumentation. Without an official NestJS support statement, Bun would make the team a beta tester. The 1.8x JSON gain over Node is irrelevant for an I/O-bound workload.
- Recommendation: `node:24-*` or `node:26-*` images. Node 26 matches NestJS's "latest active LTS" advice and has the longest support window. Node 24 is the conservative choice. Avoid Node 22, which would be EOL in April 2027.

### Gaps
- No primary NestJS statement on Bun or Deno support was found. No published NestJS-on-Bun or NestJS-on-Deno benchmark with stated methodology was found.
- Deno's per-module compatibility for `pg` and `pg-boss` was not verified.

## Q3. API contract and validation: schema libraries, OpenAPI generators, contract-testing tools, OpenAPI 3.1 vs 3.2

### Takeaway
Zod v4 (4.6.7, 432M/week) is the de facto validator. NestJS 12 accepts it natively via Standard Schema, and nestjs-zod 5.6.0 adds OpenAPI generation and response serialization. Valibot, ArkType and TypeBox are viable but have smaller NestJS OpenAPI integration. class-validator is in slow maintenance. **Schemathesis 4.34.4** (2026-11-27) is the right contract-test tool: its default checks include `status_code_conformance`, which fails on any undocumented status code, so it enforces "every endpoint *including error responses*". It also ranks at or near the top of academic black-box fuzzer comparisons. Dredd is archived, Step CI has been dormant since 2024, Prism is a mock or proxy, and Pact covers consumer-driven contracts rather than spec conformance. **Stay on OpenAPI 3.1**: a year after 3.2 (Sept 2025), many tools still reject or silently drop 3.2 content.

### Cited Findings

**Validation libraries (npm, 2026-12-01)**
- zod 4.6.7 (2026-10-12), 432,132,118/week; valibot 1.5.0 (2026-09-09), 32.9M/week; arktype 2.2.10 (2026-11-18), 3.0M/week; typebox 1.4.7 (2026-11-12, new package name), 16.8M/week; legacy @sinclair/typebox 0.34.52 (2026-07-11), 157.7M/week (mostly transitive); class-validator 0.15.1 (2026-02-26), 17.0M/week — [npm zod](https://www.npmjs.com/package/zod), [npm valibot](https://www.npmjs.com/package/valibot), [npm arktype](https://www.npmjs.com/package/arktype), [npm typebox](https://www.npmjs.com/package/typebox), [npm @sinclair/typebox](https://www.npmjs.com/package/@sinclair/typebox), [npm class-validator](https://www.npmjs.com/package/class-validator)
- Zod v4 `z.toJSONSchema()` targets Draft 2020-12 (default), draft-07, draft-04 and openapi-3.0, with `io: "input"`/output modes. It throws on unrepresentable types (`z.date()`, transforms) by default — (prior note) [zod.dev JSON Schema](https://zod.dev/json-schema)
- NestJS 12: `@Body()/@Query()/@Param()` accept a `schema` option (Zod/Valibot/ArkType) with `StandardSchemaValidationPipe`, and "The decorator-based class-validator workflow remains fully supported" — (prior note) [v12.0.0 release](https://github.com/nestjs/nest/releases/tag/v12.0.0)

**OpenAPI generators / contract-first frameworks**
- @nestjs/swagger 12.1.3 (2026-11-26), 11.5M/week; nestjs-zod 5.6.0, 1.66M/week; @fastify/swagger 9.9.5, 4.70M/week; @hono/zod-openapi 1.6.3, 4.80M/week; tsoa 7.0.0-rc.0; @orpc/server 1.17.3; @ts-rest/core 3.52.1 (last published 2025-03-04) — npm pages linked in Q1
- UI: @scalar/api-reference 1.86.1 (2026-12-01) — [npm @scalar/api-reference](https://www.npmjs.com/package/@scalar/api-reference)

**OpenAPI 3.1 vs 3.2**
- OAI/OpenAPI-Specification latest release 3.2.1 (2026-09-10). 3.2.0 was announced 2025-09-23. — [OAI releases](https://github.com/OAI/OpenAPI-Specification/releases), [OpenAPI 3.2 announcement](https://openapis.org/blog/2025/09/23/announcing-openapi-v3-2/)
- API Evangelist (Kin Lane, 2026-10-09) reviewed 137 tools and ran 50 against a real 3.2 document (`QUERY`, `additionalOperations`, `itemSchema`). Swagger UI, Scalar, Kiota and **fastify-swagger** self-declare 3.2 support (fastify-swagger "defaults to writing 2.0"). Redoc renders but drops 3.2 operations. openapi-typescript and hey-api generate clients with no `QUERY` method. **Spectral** "checks a 3.2 document against the 3.0 schema and fails it". **orval** and **OpenAPI Generator** reject 3.2, because "Swagger Parser only supports versions 3.1.0, 3.1.1, 3.1.2, 3.0.0 … 3.0.4". springdoc defaults to writing 3.1. **NestJS (@nestjs/swagger) defaults to writing 3.0.** Only 15 of 33 "supporting" tools state it themselves. — [API Evangelist, "A Year After OpenAPI 3.2, Most API Tooling Cannot Read It"](https://apievangelist.com/2026/10/09/a-year-after-openapi-3-2-most-api-tooling-cannot-read-it/)
- Schemathesis validates SSE events against OpenAPI 3.2 `itemSchema`, which is its only 3.2 mention on the checks page — [Schemathesis checks reference](https://schemathesis.readthedocs.io/en/stable/reference/checks/)

**Contract / conformance testing tools**
- Schemathesis 4.34.4 (2026-11-27), 1.40M PyPI downloads/week, 3.8k stars, active (pushed 2026-12-01) — [PyPI schemathesis](https://pypi.org/project/schemathesis/), [pypistats](https://pypistats.org/packages/schemathesis), [schemathesis/schemathesis](https://github.com/schemathesis/schemathesis)
- Schemathesis built-in checks, all enabled by default except `max_response_time`:
  - `not_a_server_error`: 5xx responses.
  - `status_code_conformance`: "Status codes not documented in the schema for the operation".
  - `content_type_conformance`.
  - `response_headers_conformance`: missing required headers or headers whose values violate their schema.
  - `response_schema_conformance`: response bodies that violate their JSON Schema.
  - `negative_data_rejection`: invalid requests the API accepts.
  - `positive_data_acceptance`: schema-valid requests the API rejects.
  - `missing_required_header`.
  - `unsupported_method`: undeclared HTTP methods that do not return 405.
  - `allow_header_conformance`.
  - `use_after_free` and `ensure_resource_availability`: both need stateful multi-step runs.
  - `ignored_auth`: operations that accept requests without valid credentials.
  - `object_level_authorization`: needs two configured peers.

  — [Schemathesis checks reference](https://schemathesis.readthedocs.io/en/stable/reference/checks/)
- Official Docker image `ghcr.io/schemathesis/schemathesis:stable`, GitHub Action `schemathesis/action` — (prior note) [Schemathesis CI/CD guide](https://schemathesis.readthedocs.io/en/stable/guides/cicd/)
- Academic evidence: Zhang & Arcuri, "Open Problems in Fuzzing RESTful APIs: A Comparison of Tools" (ACM TOSEM, 2023), compared 7 tools. "EvoMaster seems to be the one giving the best results, closely followed by Schemathesis". Only EvoMaster and Schemathesis exceeded 50 % average line coverage, and no tool exceeded 60 %. — [arXiv 2205.05325](https://arxiv.org/pdf/2205.05325), [ACM DOI 10.1145/3597205](https://dl.acm.org/doi/10.1145/3597205)
- A 2025 MongoDB fuzzing paper calls Schemathesis "arguably the best black-box fuzzer for REST APIs" and notes there is no standardized fault reporting across tools — [arXiv 2507.20848](https://arxiv.org/pdf/2507.20848)
- A 2024 healthcare-IoT industrial study (EvoMaster, Schemathesis, RESTler, RestTestGen, RESTest) found all tools reached 82–84 % coverage, with EvoMaster black-box producing the most failures — [arXiv 2410.12547](https://arxiv.org/html/2410.12547v1)
- EvoMaster v6.2.0 (2026-09-15), 814 stars. White-box mode needs JVM/bytecode instrumentation; black-box works on any API. — [EMResearch/EvoMaster](https://github.com/EMResearch/EvoMaster/releases); white-box > black-box per [arXiv 2309.08360](https://arxiv.org/pdf/2309.08360)
- RESTler (Microsoft): no GitHub "latest release" object, last push 2026-06-10, 3.0k stars — [microsoft/restler-fuzzer](https://github.com/microsoft/restler-fuzzer)
- Step CI: last release 2.8.2 (2024-06-10), repo last pushed 2024-08-03, so it is dormant — [stepci/stepci](https://github.com/stepci/stepci)
- Prism (Stoplight): v5.16.0 (2026-07-17), 302k/week npm, a mock server and validation proxy — [stoplightio/prism](https://github.com/stoplightio/prism/releases), [npm @stoplight/prism-cli](https://www.npmjs.com/package/@stoplight/prism-cli)
- Pact JS `@pact-foundation/pact` 17.1.4 (2026-09-07), 893k/week. It tests consumer-driven contracts, not OpenAPI conformance — [npm @pact-foundation/pact](https://www.npmjs.com/package/@pact-foundation/pact)
- Dredd archived 2024-11-08 — (prior note) [apiaryio GitHub org](https://github.com/apiaryio)

### Inferences
- **What each tool detects (for the stack doc):**
  - *Schemathesis*: spec ↔ implementation drift in status codes, bodies, headers and content types; validation bypass; 5xx; auth bypass; BOLA; stateful resource bugs.
  - *EvoMaster*: the same class of faults with higher coverage in white-box mode, but white-box is JVM-only, so a Node server only gets black-box.
  - *RESTler*: stateful sequence fuzzing focused on 5xx and resource leaks, with low activity.
  - *Prism*: mock, plus a proxy that flags non-conformant traffic during manual or e2e runs.
  - *Pact*: consumer expectations vs provider, needs a broker, and duplicates OpenAPI for a team that owns both sides.
  - *Step CI*: scripted API tests, dormant.
  - *Dredd*: dead.
- **`status_code_conformance` is exactly the subject's "test fails when they disagree, including errors" requirement.** Because neither @nestjs/swagger nor nestjs-zod auto-documents 4xx, the team must add a shared `ErrorResponse` schema and a composite decorator applying 400/401/403/404/429 (and 422 if used). Otherwise Schemathesis fails immediately, which is the desired behaviour.
- **OpenAPI version:** set nestjs-zod `cleanupOpenApiDoc({ version: '3.1' })` and emit 3.1 explicitly, since @nestjs/swagger defaults to 3.0. Do not emit 3.2: Spectral, orval and OpenAPI Generator would reject it, and the TS client generators drop 3.2-only features.
- Zod over the alternatives: it has the largest ecosystem and native NestJS 12 Standard Schema support. The same schema exports JSON Schema for about.json and for save-time node-parameter validation. Valibot gives smaller bundles (client-side benefit only). ArkType and TypeBox have weaker NestJS OpenAPI bridges. class-validator splits runtime and docs into two sources of truth.

### Gaps
- No primary-source confirmation that nestjs-zod or @nestjs/swagger 12.x can be configured to emit 3.1 by default (API Evangelist reports the NestJS default is 3.0).
- No 2026 academic comparison including Schemathesis 4.x was found. The academic results use older versions.
- Valibot/ArkType OpenAPI converters (@valibot/to-json-schema, ArkType `toJsonSchema`) were not assessed.

## Q4. Server testing framework: Vitest vs Jest vs node:test with NestJS

### Takeaway
Vitest is now the NestJS default for new projects, and its docs show Vitest + Supertest. Vitest 5.1.2 has 178M weekly downloads vs Jest 30.5.2's 57.5M. node:test has no NestJS documentation. Choose Vitest (with an SWC transform so decorator metadata is emitted).

### Cited Findings
- NestJS testing docs: "Newly generated projects use Vitest by default." Nest "provides integration with Vitest and Supertest ... while remaining agnostic to testing tools" — [NestJS Testing](https://docs.nestjs.com/fundamentals/testing)
- NestJS 12 release: new defaults for generated projects are ESM, Vitest and oxlint. `nest upgrade` handles Jest bumps for existing projects. — (prior note) [v12.0.0 release](https://github.com/nestjs/nest/releases/tag/v12.0.0)
- vitest 5.1.2 (2026-11-25), 177,992,283/week; jest 30.5.2 (2026-09-18), 57,544,702/week — [npm vitest](https://www.npmjs.com/package/vitest), [npm jest](https://www.npmjs.com/package/jest)
- Bun's `node:test` support is partial. Bun recommends `bun:test` instead. — [Bun Node.js compatibility](https://bun.com/docs/runtime/nodejs-compat)

### Inferences
- Vitest's esbuild transform does not emit `emitDecoratorMetadata`, which NestJS DI relies on. The usual fix is `unplugin-swc`. The NestJS generator presumably configures this, but I did not verify it. Jest stays viable (`nest upgrade` supports it) but is no longer the default. node:test lacks the NestJS ecosystem examples.
- The test pyramid for the contract requirement: Vitest unit tests for the engine (save-time key validation, template resolver), Vitest + Supertest e2e against Testcontainers Postgres, and Schemathesis in CI against `docker compose up`.

### Gaps
- The NestJS testing page fetched does not mention the SWC/decorator-metadata caveat or the Jest status. The exact Vitest configuration generated by `nest new` in v12 was not inspected.
