# API contract and authentication tooling for a NestJS AREA server (state as of Nov 2026)

Research method note: Firecrawl's keyless quota ran out partway through, so most evidence comes from WebSearch/WebFetch on primary sources (docs.nestjs.com, GitHub repos, zod.dev, better-auth.com, the raw @nestjs/throttler source). Version numbers come from the pages that were fetched. Where a page carried no date, the version is labelled "latest seen" rather than "current". RFC content is cited from the RFCs themselves. Those are stable standards, but their pages were not re-fetched this session.

## Q1. Does @nestjs/swagger include error responses automatically and stay in sync with class-validator?

### Takeaway
It does neither fully. The CLI plugin adds only the success response (status + type) for each endpoint. 4xx/5xx responses must be declared by hand with `@ApiResponse`/`@Api*Response` decorators or `@throws {400}` JSDoc tags. Its class-validator shim is documentation-only: it copies a subset of constraints into the schema, but runtime validation stays in class-validator. So there really are two sources of truth, and only a runtime contract test (Q2) catches drift.

### Cited Findings
- The CLI plugin "annotates all DTO properties with `@ApiProperty()`" (files matching `.dto.ts` / `.entity.ts`). It infers `required` from `?`, type/enum/arrays from TS types, and defaults from initializers — [NestJS docs, CLI plugin](https://docs.nestjs.com/openapi/cli-plugin)
- The plugin "adds a response decorator to every endpoint with a proper status and `type` (response model)". This is the success response only. The page documents no automatic 4xx generation. Error responses are documented only manually, e.g. JSDoc `@throws {400} Bad Request.` when `introspectComments` is on — [NestJS docs, CLI plugin](https://docs.nestjs.com/openapi/cli-plugin)
- `classValidatorShim` (default `true`) "reuses class-validator validation decorators (e.g., `@Max(10)` adds `max: 10`)". But "Runtime validation, however, is still handled by the class-validator decorators". The docs give only that one example and no full list of mapped decorators — [NestJS docs, CLI plugin](https://docs.nestjs.com/openapi/cli-plugin)
- Release 11.4.7 of nestjs/swagger fixed a bug where the auto-inferred default (success) response was lost when only error `Api*Response` decorators were present (#3867). This shows that error and success response metadata interact, and that this area has had bugs — [nestjs/swagger releases](https://github.com/nestjs/swagger/releases)
- Known plugin quirk: with `introspectComments`, controller JSDoc gets copied into `ApiOperation` metadata (issue #2785). PR #2835 ("Enhanced comment parsing for error response") was opened in Feb 2024. Its merge status was not verified — [issue #2785](https://www.github.com/nestjs/swagger/issues/2785), [PR #2835](https://www.github.com/nestjs/swagger/pull/2835)
- Explicit `@ApiQuery()`/`@ApiParam()` always take precedence over plugin inference. Since v12, `@param` JSDoc tags can describe route and query parameters — [NestJS docs, CLI plugin](https://docs.nestjs.com/openapi/cli-plugin)

### Inferences
- Drift vectors: (a) class-validator decorators the shim does not map, plus custom validators and `@ValidateIf`, appear in runtime behaviour but not in the spec. (b) Error shapes: `ValidationPipe` returns `{statusCode, message[], error}`, while `HttpException`s and guards (401/403/429) return other shapes. None of them appear unless declared. (c) A response `type` comes from the TS return type, but nothing checks at runtime that the returned object matches it, unless a serializer is used.
- Mitigation if they stay on @nestjs/swagger: define one shared `ErrorResponseDto` and apply a small composite decorator (`applyDecorators(ApiBadRequestResponse({type: ErrorDto}), ApiUnauthorizedResponse(...), ApiTooManyRequestsResponse(...))`) on every controller. Make one global exception filter emit exactly that shape. Then a contract test enforces it.

### Gaps
- No authoritative list of the class-validator decorators that `classValidatorShim` maps (the docs only give `@Max`). Reading the plugin source would settle it.
- Not verified whether a current @nestjs/swagger version (v11.x/v12) adds any automatic error-response inference.

## Q2. Contract-testing tools that fail when spec and implementation disagree

### Takeaway
Schemathesis is the clear 2026 recommendation. It is actively released (v4.x, with 4.20.0 the latest seen on PyPI), has an official Docker image and GitHub Action, and checks response-schema conformance, negative/validation bypass, 5xx errors and stateful link-based flows. Dredd is dead (archived Nov 2024). jest-openapi is unmaintained (last release Jan 2022, no OpenAPI 3.1 support). A cheap in-process complement is an Ajv/OpenAPI-validator assertion inside existing Jest/Vitest e2e tests.

### Cited Findings
- Schemathesis 4.0.0 was a major rewrite of the core engine, Python API and pytest integration, with many CLI options renamed or moved to a config file. The v4.0.0a1 changelog entry is dated 2025-01-15. PyPI lists 4.17.0, 4.18.0 and 4.20.0 — [newreleases 4.0.0](https://newreleases.io/project/pypi/schemathesis/release/4.0.0), [safety changelog](https://data.safetycli.com/packages/pypi/schemathesis/changelog), [PyPI 4.20.0](https://pypi.org/project/schemathesis/4.20.0/)
- What Schemathesis finds: "Schema violations where your API returns different data than documented", "Validation bypasses where invalid data gets accepted", "500 errors", stateful testing using "operation links inferred from your schema", plus custom checks. It supports OpenAPI, GraphQL and gRPC — [schemathesis/schemathesis README](https://github.com/schemathesis/schemathesis)
- Docker: the official image is `ghcr.io/schemathesis/schemathesis:stable`. You mount the schema and point it at the running API, and JUnit XML reports can be written to a mounted directory — [Schemathesis Docker guide](https://schemathesis.readthedocs.io/en/stable/guides/docker/)
- CI: the GitHub Action is the "simplest integration path". The README example uses `schemathesis/action@v3` with `schema: ".../openapi.json"`. It has a `wait-for-schema` input, and the docs show a pattern of starting services with docker compose first — [Schemathesis CI/CD guide](https://schemathesis.readthedocs.io/en/stable/guides/cicd/), [README](https://github.com/schemathesis/schemathesis)
- Dredd: the repo "was archived by the owner on Nov 8, 2024. It is now read-only". The apiaryio org was archived the same day, and Snyk rates it "Inactive, archived" — [apiaryio GitHub org](https://github.com/apiaryio), [Snyk dredd](https://snyk.io/advisor/npm-package/dredd), [Bump.sh "Farewell Apiary"](https://bump.sh/blog/farewell-apiary/)
- jest-openapi (OpenAPIValidators): Snyk rates it Inactive. A secondary source reports the last npm release as 0.14.2 (Jan 2022), the last commit in Mar 2022, and no OpenAPI 3.1 support. `vitest-openapi` (1.0.3, single maintainer, about 1.9K weekly downloads) is a port — [Snyk jest-openapi](https://dev.snyk.io/advisor/npm-package/jest-openapi), [issoh.co.jp article](https://www.issoh.co.jp/md/tech/2273), [vitest-openapi npm](https://npmjs.org/package/vitest-openapi)

### Inferences
- Recommended setup: (1) export `openapi.json` at build time from Nest (`SwaggerModule.createDocument` written to disk in a script) and commit it. (2) In CI, run `docker compose up` for the API plus Postgres, then run Schemathesis against the committed spec. A failure on any check fails the job, which meets the "test fails when implementation and description disagree" requirement literally. (3) Add a CI diff step that regenerates the spec and fails if it differs from the committed one, so the generated client and the spec cannot silently drift.
- To my knowledge (not re-verified this session), Schemathesis v4 includes a `status_code_conformance` check. That check fails when the API returns a status code not documented for the operation. If so, it directly enforces the "INCLUDING error responses" requirement: an undocumented 400/401/429 becomes a test failure. Confirm on the Schemathesis "checks" reference page.
- Prism (Stoplight) is mainly a mock server and validation proxy. It fits contract-first frontend work better than CI conformance tests. Its 2026 maintenance status was not researched (see Gaps).
- Auth-protected endpoints: Schemathesis needs a token. Pass one via `-H "Authorization: Bearer ..."`, or use a config/auth hook that logs in first.

### Gaps
- Prism's maintenance status in 2026 was not checked.
- The exact current Schemathesis version and release date for Nov 2026 were not verified. 4.20.0 is the latest seen, and it is undated.
- The full Schemathesis check list (status_code_conformance, content_type_conformance, response_headers_conformance, etc.) is not confirmed from a fetched page.

## Q3. Zod-based single source of truth (nestjs-zod, z.toJSONSchema, ts-rest, Hono) and reuse for about.json, save-time validation and forms

### Takeaway
Zod v4's native `z.toJSONSchema()` is stable. It targets Draft 2020-12, draft-07, draft-04 or OpenAPI 3.0, and it distinguishes input from output. nestjs-zod now builds its OpenAPI output on it and can also validate and serialize responses, which removes the decorator-vs-runtime duplication from Q1. For the per-node parameter schemas (Services/Actions/REActions), defining one Zod schema per node type and exporting JSON Schema is a sound single source. That one schema can feed about.json, the save-time validation and react-jsonschema-form. ts-rest looks slow-moving. @hono/zod-openapi would mean leaving NestJS.

### Cited Findings
- `z.toJSONSchema()`: the default target is Draft 2020-12, and `target` can be `"draft-07"`, `"draft-04"` or `"openapi-3.0"`. "By default, the result represents the output type", and `io: "input"` gives the input type. Unrepresentable types (`z.date()`, `z.bigint()`, transforms) throw by default, or can map to `{}` via `unrepresentable: "any"`. `.meta()` fields (title, description) are copied into the output. Registries with `id` produce linked `$defs` — [zod.dev JSON Schema](https://zod.dev/json-schema)
- `z.fromJSONSchema()` "is experimental and is not considered part of Zod's stable API" — [zod.dev JSON Schema](https://zod.dev/json-schema)
- nestjs-zod: it supports zod `^3.25.0 || ^4.0.0`. It "uses `z.toJSONSchema` for zod v4 schemas" (the v3 path `zodV3ToOpenAPI` is deprecated). `cleanupOpenApiDoc` "is required when using @nestjs/swagger to get the correct OpenAPI output" (version 3.0/3.1/auto). `ZodSerializerDto` plus `ZodSerializerInterceptor` validate response bodies and "prevent accidental data leaks". `@ZodResponse` ties runtime, compile-time and docs together and gives a TS error if the method returns a non-matching type. Serialization failures produce a 500. The repo has about 1.1k stars, 20 open issues and 10 open PRs, maintained by BenLorantfy — [BenLorantfy/nestjs-zod](https://github.com/BenLorantfy/nestjs-zod)
- Known nestjs-zod edge case: Swagger generation failed for `z.date()` because of JSON Schema conversion. The workaround is overriding the JSON schema per type — [nestjs-zod issue #184](https://github.com/BenLorantfy/nestjs-zod/issues/184)
- ts-rest: the latest seen release is 3.52.1. Snyk reported no commits in 6 months, the last release about 11 months before capture, 105 open issues and 31 open PRs. openapps.pro gives it a "Fair" 53/100 health score. None of these sources is dated to 2026 — [Snyk @ts-rest/core](https://security.snyk.io/package/npm/%40ts-rest%2Fcore), [openapps.pro](https://openapps.pro/packages/ts-rest-core)
- @hono/zod-openapi "is based on Zod to OpenAPI" (`@asteasolutions/zod-to-openapi`) and can emit OpenAPI 3.1. "Request bodies are validated only for JSON and form media types with a Zod schema". Response validation is not documented — [honojs/middleware zod-openapi](https://github.com/honojs/middleware/tree/main/packages/zod-openapi)

### Inferences
- Zod via nestjs-zod is a better fit than class-validator for this project, because the catalogue (about.json) and the node parameter schemas are dynamic data, not HTTP DTO classes. A pattern (design inference, not sourced):
  ```ts
  // one file per node type = single source
  export const gdriveUpload = defineNode({
    id: 'gdrive.upload', kind: 'reaction',
    params: z.object({ folderId: z.string().meta({ title: 'Folder' }) }),
    outputs: z.object({ file_id: z.string(), url: z.string().url() }),
  });
  ```
  - about.json gets `z.toJSONSchema(params)` per node, plus `Object.keys(outputs.shape)` for the published keys.
  - Saving a workflow runs `params.safeParse(...)` on each node and checks every `{{ node_x.key }}` reference against the upstream node's `outputs` keys (and that the referenced node is upstream in the DAG).
  - The web builder renders forms with `@rjsf/core` plus `@rjsf/validator-ajv8` from the same JSON Schema. Use `target: "draft-07"` if the RJSF/Ajv setup in use expects draft-07. This is an assumption to check against the RJSF version.
  - Mobile (React Native) cannot use RJSF directly, since it is DOM-based. It needs a small JSON-Schema-to-RN-form renderer for the handful of field types used (string, number, boolean, enum).
- `toJSONSchema` throws on `z.date()` and transforms. Keep the node param schemas to JSON-representable types (ISO strings, not Date), or the export breaks at boot. That is actually a useful guard.
- Do not adopt ts-rest (activity signals are weak) or switch the framework to Hono just for this. nestjs-zod gives the single-source benefit while keeping NestJS.

### Gaps
- No release date or version number seen for nestjs-zod in Nov 2026 (the Releases section was empty in the fetched snapshot).
- Did not verify which JSON Schema draft the current @rjsf/validator-ajv8 defaults to.
- Did not verify @hono/zod-openapi Zod v4 compatibility.

## Q4. OpenAPI client generators in 2026

### Takeaway
All three main TS generators are viable. @hey-api/openapi-ts with its TanStack Query plugin is the most recommended in recent 2026 write-ups. Orval is the most feature-complete, with React Query hooks, Zod, and MSW+Faker mocks. openapi-typescript + openapi-fetch is the smallest: types only plus a tiny fetch wrapper, and it needs the separate `openapi-react-query` package for hooks. All of them generate fetch-based code, which is compatible with React Native.

### Cited Findings
- Versions tested in a 2026 comparison: openapi-typescript v7.13.0 (types only), @hey-api/openapi-ts v0.96.1 (types + SDK + fetch client), Orval v8.8.1. Feature matrix: TanStack Query is "No" for openapi-typescript, a "plugin" for hey-api and "Good" for Orval. Zod is a plugin in hey-api and "Good" in Orval. MSW/Faker mocks are "Good" only in Orval and Kubb — [dev.to comparison (nyaomaru)](https://dev.to/nyaomaru/which-openapi-codegen-should-you-choose-openapi-typescript-vs-hey-api-vs-orval-vs-kubb-100p)
- hey-api generates `queryOptions`/`mutationOptions`/`infiniteQueryOptions`, query-key functions and optional Zod/Valibot schemas. It is configured with `plugins: ["@hey-api/typescript", "@hey-api/sdk", "@tanstack/react-query"]`. The author's "recommendation for 2026: Use @hey-api/openapi-ts with the TanStack Query plugin" — [Sascha Becker, Typesafe API Code Generation for React in 2026](https://www.saschb2b.com/blog/typesafe-api-codegen-2026), [Hey API TanStack Query plugin](https://heyapi.dev/openapi-ts/plugins/tanstack-query)
- Orval config `client: "react-query"`, `mock: true` generates MSW handlers with Faker — [Sascha Becker 2026](https://www.saschb2b.com/blog/typesafe-api-codegen-2026)
- Kubb v5 publishes its own comparison against orval, HeyAPI and openapi-typescript, including OpenAPI 3.2 support. This is a vendor page — [Kubb comparison](https://kubb.dev/docs/5.x/introduction/comparison)

### Inferences
- @hey-api/openapi-ts is still 0.x (0.96.1), so breaking changes between minors are possible. Pin an exact version. Orval (v8) and openapi-typescript (v7) are semver-stable.
- For a student team with a shared web (React) and mobile (React Native/Expo) client: generate once into a shared workspace package (`packages/api-client`) and use it from both. Any of the three works. Choose hey-api if they want generated TanStack Query options. Choose openapi-typescript + openapi-fetch if they want the least generated code. The contract quality depends on the spec (Q1), not on the generator. Undeclared error responses produce `unknown` error types in every generator.
- OpenAPI Generator (Java-based) is heavier: it needs a JVM in CI and produces more verbose output. The TS-native tools above are the better fit here (not re-researched this session).

### Gaps
- React Native-specific issues with each generator (e.g. use of `URL`/`Blob`/`FormData` polyfills) were not verified.
- The state of OpenAPI Generator's TypeScript generators in 2026 was not researched.

## Q5. Auth libraries: openid-client v6, Passport, better-auth, @nestjs/throttler with shared storage

### Takeaway
openid-client v6 (panva) is a full rewrite and still ships a Passport strategy (`openid-client/passport`), which was actively improved through 2025. Passport core itself is dormant (0.7.0, no release for years) but stable and still wrapped by `@nestjs/passport`. better-auth covers local login, generic OIDC/OAuth, account linking and rate limiting. Its NestJS adapter is community-maintained, and its 429 uses the non-standard `X-Retry-After` header. @nestjs/throttler sets the standard `Retry-After` header and supports pluggable storage. Redis storage for multi-instance setups comes from community packages.

### Cited Findings
- openid-client README lists a "Passport Strategy" among its features — [panva/openid-client](https://github.com/panva/openid-client)
- "openid-client v6.x is a complete rewrite of the openid-client module" — [Discussion #702](https://github.com/panva/openid-client/discussions/702)
- Passport strategy changes in v6: 6.1.5 (2024-11-27) fixed currentUrl with express.Router. 6.3.1 (2025-02-20) uses the `supportsPKCE()` metadata helper and DPoP binding. 6.6.0 (2025-06-21) auto form_post for hybrid flows. 6.6.3 (2025-08-05) added the overridable `shouldInitiateAuthRequest`. 6.7.1 (2025-08-29) express@5 `req.host` handling — [openid-client changelog (yarn mirror)](https://classic.yarnpkg.com/en/package/openid-client), [DevUpdate](https://devupdate.io/explore/panva/openid-client)
- The Passport packages page for openid-client says the author also recommends `panva/oauth4webapi` — [passportjs.org openid-client](https://www.passportjs.org/packages/openid-client/)
- Passport core: Snyk rates maintenance "Inactive", with no new npm versions in the past year. The latest version is 0.7.0. A vendor blog claims the author has not merged a PR since 2024 and that a security fix has sat unmerged for 16 months. That claim is unverified — [Snyk passport](https://snyk.io/advisor/npm-package/passport), [dev.to (mycelnet)](https://dev.to/mycelnet/the-most-popular-nodejs-auth-library-has-a-16-month-unmerged-security-fix-2j39)
- better-auth NestJS: "The NestJS integration is **community maintained**" (`@thallesp/nestjs-better-auth`). It requires `bodyParser: false` in `NestFactory.create`, `AuthModule.forRoot({ auth })`, and a global `AuthGuard` ("All routes are protected unless you explicitly allow access"), with `@Session()`, `@AllowAnonymous()` and `@OptionalAuth()`. Fastify support is beta — [better-auth NestJS integration](https://better-auth.com/docs/integrations/nestjs)
- better-auth Generic OAuth plugin: "lets you add any OAuth 2.0 or OpenID Connect (OIDC) provider", with optional `discoveryUrl`. Linking goes through `POST /oauth2/link` (needs a session cookie), and a `validateUserInfo` hook runs before creation or linking — [better-auth Generic OAuth](https://better-auth.com/docs/plugins/generic-oauth)
- better-auth docs show v1.6 as "not the current stable release" and v1.8 as Beta, so the stable line in late 2026 is around 1.7 (inference from the version banners) — [better-auth docs v1.6](https://better-auth.com/docs/1.6/plugins/generic-oauth), [v1.8 beta](https://better-auth.com/docs/beta/plugins/generic-oauth)
- better-auth rate limit: in-memory by default ("may not be suitable for many use cases"). It can use a database, `storage: "secondary-storage"` (e.g. Redis via `@better-auth/redis-storage`) or custom storage. When limited it returns the **`X-Retry-After`** header — [better-auth Rate Limit](https://better-auth.com/docs/concepts/rate-limit), [@better-auth/redis-storage](https://cdn.jsdelivr.net/npm/@better-auth/redis-storage@1.6.11/README.md)
- @nestjs/throttler: "The built-in storage is an in-memory cache". Custom storage must implement `ThrottlerStorage`, and the docs point to a community Redis provider for distributed servers ("single source of truth"). Behind a proxy you must set `trust proxy`. Warning: with Fastify ≥ v5.12.1 a numeric hop count makes Fastify "trust no proxy at all", so every client counts as one. Overriding `getTracker` keys limits by user or account instead of IP. IPv6 is grouped by `/64` by default — [NestJS docs, Rate limiting](https://docs.nestjs.com/security/rate-limiting)
- The throttler guard sets `` `Retry-After${getThrottlerSuffix(throttler.name)}` `` to `timeToBlockExpire` when blocked (if `setHeaders`), plus `X-RateLimit-Limit/Remaining/Reset`. The suffix is `''` only for the throttler named `'default'`, otherwise `-<name>` — [nestjs/throttler throttler.guard.ts](https://raw.githubusercontent.com/nestjs/throttler/master/src/throttler.guard.ts)
- Redis storage packages: `@nest-lab/throttler-storage-redis` (uses a Lua script for atomic hit/TTL/block), `@nestjs-redis/throttler-storage`, and the deprecated `nestjs-throttler-storage-redis` — [@nest-lab/throttler-storage-redis](https://npmjs.com/package/@nest-lab/throttler-storage-redis), [@nestjs-redis/throttler-storage](https://www.npmjs.com/package/@nestjs-redis/throttler-storage), [OneUptime 2026 guide](https://oneuptime.com/blog/post/2026-03-31-redis-nestjs-rate-limiting/view)

### Inferences
- The planned Passport + openid-client v6 combination is valid and current. Use `openid-client/passport` `Strategy` for OIDC login (it handles state, nonce and PKCE via `supportsPKCE()`), `passport-local` for username and password, and openid-client's non-Passport API (`buildAuthorizationUrl`, `authorizationCodeGrant`, `refreshTokenGrant`) for delegated third-party access tokens. Not everything has to go through Passport. Passport's dormancy is a low risk because it is a tiny, stable glue layer.
- better-auth would cover more of the hardening work out of the box (sessions, account linking, rate limiting, storage), but: (a) its NestJS adapter is community-maintained and requires disabling Nest's body parser globally; (b) its 429 header is `X-Retry-After`, not the `Retry-After` the subject demands, so it needs a custom response hook or the throttler in front; (c) it owns the user and session schema, which overlaps with the existing data model. For a graded project where the team must explain every security control, Passport + openid-client is more transparent. Keep better-auth as an alternative, not a required switch.
- For "429 + Retry-After across instances": `@nestjs/throttler` with `@nest-lab/throttler-storage-redis` (or `@nestjs-redis/throttler-storage`) on a shared Redis. Name the main throttler `'default'` (or override the header-setting step), otherwise the header becomes `Retry-After-short`, which a strict check or test would reject. Postgres-backed storage would need a small custom `ThrottlerStorage`. No maintained Postgres package was found.
- Declare 429 with a `Retry-After` header in the OpenAPI spec for throttled routes so Schemathesis header conformance (if enabled) and the generated clients agree.

### Gaps
- The exact openid-client version for Nov 2026 was not verified (6.7.1, Aug 2025, is the latest seen in the fetched changelog).
- Whether better-auth lets you rename the rate-limit header to `Retry-After` was not verified.
- better-auth's storage and refresh of third-party access tokens for delegated API calls (e.g. a `getAccessToken` endpoint) is not verified from a fetched page.

## Q6. Mobile OAuth best practice (RFC 8252, PKCE, expo-auth-session / react-native-app-auth / AppAuth-Android, app links vs custom schemes)

### Takeaway
RFC 8252 and RFC 9700 together require: an external user agent (system browser or Custom Tabs, never a WebView), authorization code + PKCE (S256) for native and also web clients, and exact redirect-URI matching. On Android, a claimed HTTPS redirect (App Links verified with `assetlinks.json`) is the strongest option. A reverse-DNS private-use scheme is acceptable with PKCE. react-native-app-auth wraps AppAuth-Android/iOS and is the closest to the RFC. expo-auth-session is pure JS and works in Expo, but you must make sure PKCE/code flow is selected.

### Cited Findings
- RFC 8252 (BCP 212), "OAuth 2.0 for Native Apps": native apps MUST use external user agents, not embedded WebViews (§8.12). It describes three redirect options: private-use URI scheme using reverse-domain names (§7.1), claimed "https" scheme URI (§7.2) and loopback (§7.3). Public native clients MUST use PKCE (§8.1) — [RFC 8252](https://www.rfc-editor.org/rfc/rfc8252)
- RFC 9700 (OAuth 2.0 Security BCP, Jan 2025): redirect URIs must be compared with exact string matching. PKCE is required for public clients and recommended for confidential ones. The implicit grant should not be used. One-time `state`/PKCE values protect against CSRF and code injection. Refresh tokens for public clients must be sender-constrained or rotated — [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700)
- react-native-app-auth bridges the native AppAuth SDKs, supports only the authorization code flow with PKCE, and deliberately avoids WebViews. Custom schemes are configured via the `appAuthRedirectScheme` manifest placeholder, and HTTPS (App Link) redirects need an extra receiver activity. That last point comes from a secondary 2026 tutorial — [react-native-app-auth docs index](https://context7.com/formidablelabs/react-native-app-auth), [OneUptime RN OAuth 2026](https://oneuptime.com/blog/post/2026-01-15-react-native-oauth2/view)
- expo-auth-session is a JS rewrite (May 2020) of the old, now deprecated `expo-app-auth`. It uses expo-crypto for PKCE and expo-linking for the redirect, and still supports the implicit flow "for legacy code purposes" — [expo/fyi expo-app-auth-deprecated](https://github.com/expo/fyi/blob/main/expo-app-auth-deprecated.md), [Expo authentication guide](https://docs.expo.dev/guides/authentication/)
- A secondary report says Expo's Google guide now points to `@react-native-google-signin/google-signin` rather than expo-auth-session for Google — [Clerk, Native vs Browser OAuth in Expo](https://clerk.com/articles/native-vs-browser-oauth-in-expo-a-decision-guide-for-social-login)

### Inferences
- Recommended architecture for AREA mobile login: the app opens the system browser or Custom Tab at the backend's `/auth/oidc/start?client=mobile`. The backend acts as the confidential OIDC client: it generates state, nonce and code_verifier, stores them server-side with a TTL and deletes them on first use (replay rejection), then redirects to the IdP. The IdP redirects back to the backend callback (exact match). The backend then redirects to the app via a verified App Link, for example `https://area.example/app/callback?code=<one-time app code>`. The app exchanges that one-time code plus its own PKCE verifier for the AREA session token. This puts PKCE on both legs: app↔backend and backend↔IdP.
- If the app talks to the IdP directly (react-native-app-auth or expo-auth-session with `usePKCE: true`, `responseType: Code`), register the exact redirect, preferably an App Link and otherwise a reverse-DNS scheme such as `com.epitech.area:/oauth2redirect`. Never use a generic `area://` scheme, because other apps can claim it.
- Custom schemes can be hijacked by any app that registers the same scheme. PKCE limits the damage (an intercepted code is useless without the verifier). App Links remove the interception by binding the URL to the signed app via `assetlinks.json`.
- Expo Go cannot use App Links or a custom native scheme. Use a dev build (`expo-dev-client`) for realistic OAuth testing.

### Gaps
- Did not re-fetch the RFC text this session. Section numbers are given from the standard as published (RFC 8252: Oct 2017; RFC 9700: Jan 2025).
- Did not verify the current react-native-app-auth release or maintenance status, or its compatibility with React Native's New Architecture, in Nov 2026.
- OWASP cheat sheets (OAuth2, Mobile) were not fetched.

## Q7. Safe key-path template substitution (`{{ node_2.file_id }}`)

### Takeaway
Do not use general-purpose template engines (lodash.template, Handlebars, EJS, `new Function`/`eval`) on user-authored workflow strings. lodash.template compiles templates into JavaScript (CVE-2021-23337, command injection, with no fixed version of the standalone `lodash.template` package). Handlebars has a history of prototype-pollution and RCE issues when compiling untrusted templates. Write a small, purely lexical resolver instead: a strict regex for `{{ id.key }}`, an own-property lookup against declared outputs, the value inserted as data, and no re-evaluation.

### Cited Findings
- CVE-2021-23337: lodash before 4.17.21 is vulnerable to command injection via `template` (CWE-77/CWE-94, CVSS 7.2 High). For the standalone `lodash.template` package, Snyk reports **no fixed version** — [NVD CVE-2021-23337](https://nvd.nist.gov/vuln/detail/cve-2021-23337), [Snyk SNYK-JS-LODASHTEMPLATE-1088054](https://snyk.io/vuln/SNYK-JS-LODASHTEMPLATE-1088054), [GitLab advisory](https://advisories.gitlab.com/npm/lodash-template/CVE-2021-23337/)
- Handlebars: prototype pollution leading to RCE when compiling attacker-controlled templates (CVE-2019-19919, fixed in 4.3.0) and RCE when compiling untrusted templates (CVE-2021-23369, fixed in 4.7.7). These identifiers come from prior knowledge and were **not re-fetched this session** — [NVD CVE-2019-19919](https://nvd.nist.gov/vuln/detail/CVE-2019-19919), [NVD CVE-2021-23369](https://nvd.nist.gov/vuln/detail/CVE-2021-23369)

### Inferences
- The recommended approach is a design recommendation, so it is listed here rather than as a cited finding:
  1. Grammar: `/\{\{\s*([a-z][a-z0-9_]*)\.([a-z][a-z0-9_]*)\s*\}\}/g`. Only `nodeId.key`, with optional dotted depth if needed. No filters, expressions or helpers.
  2. Save time: for each match, check that `nodeId` exists, is upstream of the current node in the DAG, and that `key` is in that node type's declared `outputs` (the Zod schema from Q3). Otherwise return 400 with the exact offending reference, using the same error DTO as Q1.
  3. Run time: look up with `Object.hasOwn(outputs, key)` on a null-prototype object (`Object.create(null)`). Also reject `__proto__`, `constructor` and `prototype` as defence in depth (the regex already excludes `__proto__`). Insert `String(value)` once. Never rescan the substituted output (no recursive templating, so a value containing `{{...}}` stays literal).
  4. Sink-specific encoding: when the substituted string goes into a URL, use `encodeURIComponent`. In an HTML email body, escape it. In a JSON body, build the object and serialize it, never concatenate strings. In a shell or SQL sink there should be none; use parameterized APIs.
- This is roughly 30 lines plus a unit test of the malicious cases (`{{ __proto__.x }}`, `{{ a.constructor }}`, a value containing `{{ b.c }}`, an undeclared key). It also gives the save-time "undeclared key rejected" check required by the subject.
- A logic-less engine (Mustache) is safer than Handlebars but still adds sections and partials the project does not need, so the custom resolver is the smaller and safer option.

### Gaps
- Handlebars CVE details (versions, conditions) were not verified from a fetched page this session.
- OWASP guidance on server-side template injection was not fetched.
