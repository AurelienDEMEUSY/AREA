# Authentication, security tooling and DevOps/observability for the AREA platform (state as of 2 December 2026)

How the evidence was gathered: Firecrawl's keyless quota was used up on the first call. The evidence therefore comes from the npm registry (`npm view <pkg> version time deprecated license`, queried 2026-12-02), the npm downloads API (`api.npmjs.org/downloads/point/last-week`, which was rate-limited, so only some counts came back), the GitHub REST API (`/releases/latest` and repo metadata, queried 2026-12-02), raw GitHub READMEs and sources, the OWASP cheat sheets, openid.net, and WebSearch for incidents. "Release date" means the npm `time[<version>]` field or the GitHub `published_at` field. Star counts are GitHub API values on 2026-12-02. The incumbents come from the earlier counter-review (`reports/Contre expertise stack AREA.md`): NestJS, PostgreSQL, Passport + openid-client, and `@nestjs/throttler`.

## Q1. Auth libraries/servers: openid-client v6 + Passport (incumbent) vs better-auth, Auth.js, Lucia, Arctic, oslo, Grant; self-hosted IdPs (Keycloak, Zitadel, Authentik, Ory, Logto, SuperTokens, Authelia); password hashing

### Takeaway
The incumbent holds, and it is the only one of these Node libraries with OpenID certification. openid-client 6.9.1 (released 2026-11-20) is OpenID Certified (RP and FAPI2 profiles) and actively maintained. Passport 0.7.0 is frozen, but it is only a thin glue layer. Three of the challengers are dead: Lucia (deprecated March 2025), oslo (deprecated) and Arctic (deprecated July 2026). Auth.js is now in maintenance under Better Auth. better-auth is the only living all-in-one alternative, but it is not OIDF-certified, its 429 responses send `X-Retry-After`, and rate limiting is off in dev by default. A self-hosted IdP (Keycloak, Zitadel, authentik, etc.) adds a whole extra service and does not remove the need to store third-party refresh tokens yourself, so it is overkill for AREA. Hash passwords with argon2id (m=19456 KiB, t=2, p=1) per OWASP.

### Cited Findings
**Incumbent**
- openid-client latest is 6.9.1, released 2026-11-20, MIT. — [npm openid-client](https://www.npmjs.com/package/openid-client)
- openid-client is listed on openid.net as certified by Filip Skokan: "openid-client >= 6.6.2" for FAPI2 Message Signing profiles, and "openid-client >=6.1.3" for FAPI2SP RP (MTLS/DPoP/private-key variants), FAPI2SP OpenID Connect, FAPI2MS RP JAR/JARM. Target is "JavaScript with a common set of Web Platform APIs (Browsers, Node.js, Deno, Bun, Cloudflare Workers…)". His lower-level library oauth4webapi >= 3.1.3 is also certified (including Basic RP). — [OpenID Foundation, Certified OpenID Connect Implementations](https://openid.net/developers/certified-openid-connect-implementations/)
- panva/openid-client: 2,456 stars, last push 2026-11-30, 0 open issues. — [GitHub panva/openid-client](https://github.com/panva/openid-client)
- openid-client v6 ships a Passport strategy (`openid-client/passport`) and added PKCE support (`supportsPKCE()`), DPoP and Express 5 support during 2025. — [panva/openid-client](https://github.com/panva/openid-client), [Discussion #702](https://github.com/panva/openid-client/discussions/702) (taken from the earlier counter-review, not re-fetched)
- passport latest is 0.7.0. Its npm metadata was last modified 2025-01-10. The repo was last pushed 2024-08-16 and has 400 open issues (23,514 stars). — [npm passport](https://www.npmjs.com/package/passport), [GitHub jaredhanson/passport](https://github.com/jaredhanson/passport)

**Library competitors**
- better-auth latest is 1.7.29, released 2026-11-28, MIT. The repo has 30,954 stars, was last pushed 2026-12-01, and has 1,008 open issues. — [npm better-auth](https://www.npmjs.com/package/better-auth), [GitHub better-auth/better-auth](https://github.com/better-auth/better-auth)
- better-auth rate limit defaults: in production, a 10-second window with max 100 requests. Storage is in-memory by default, with `storage: "database"`, `"secondary-storage"` or `customStorage` as options. "Rate limiting is disabled in development mode by default." The 429 header is `X-Retry-After`, and no standard `Retry-After` is mentioned. — [better-auth docs, Rate limit](https://better-auth.com/docs/concepts/rate-limit)
- better-auth's NestJS integration is community-maintained and requires `bodyParser: false`. — [better-auth NestJS integration](https://better-auth.com/docs/integrations/nestjs) (from the earlier counter-review)
- Better Auth's founder and core team joined Vercel on 2026-07-07. The library remains open source, MIT and maintained. — [WorkOS blog](https://workos.com/blog/vercel-acquires-better-auth-migrate-to-workos), [Better Auth blog](https://better-auth.com/blog/better-auth-joins-vercel). Caveat: the first is a competitor's article, and the date was not checked against the Better Auth post itself.
- Auth.js (formerly NextAuth.js) "is now being maintained and overseen by Better Auth team" (Better Auth blog, 2025-09-22). Auth.js says the move ensures it "continues to receive security and critical fixes", and the Open Collective post tells new projects to consider Better Auth. — [Better Auth blog](https://better-auth.com/blog/authjs-joins-better-auth), [nextauthjs discussion #13252](https://github.com/nextauthjs/next-auth/discussions/13252)
- @auth/core latest is 0.41.3 and next-auth latest is 4.24.15, both released 2026-07-20 (ISC). @auth/core gets about 6.53M downloads/week. — [npm @auth/core](https://www.npmjs.com/package/@auth/core), [npm next-auth](https://www.npmjs.com/package/next-auth)
- Lucia: "Lucia was deprecated in March 2025. This website was updated in July 2026". The site offers `code/auth_session.ts` as "a complete, single-file replacement for the NPM package". On npm, lucia 3.2.2 carries the flag "This package has been deprecated". — [lucia-auth.com](https://lucia-auth.com/), [npm lucia](https://www.npmjs.com/package/lucia)
- Arctic: "Arctic was deprecated in July 2026". Replacement example code lives under `/code` in the repo. On npm, arctic 3.7.0 (released 2025-05-21) and 3.6.1 are flagged "Package no longer supported." The GitHub repo is not archived (1,717 stars). — [arcticjs.dev](https://arcticjs.dev/), [npm arctic](https://www.npmjs.com/package/arctic)
- oslo 1.2.1 is deprecated: "Please see https://oslojs.dev for the successor project". @oslojs/crypto 1.0.1 (2024-09-21) is now also flagged "Package no longer supported" but still gets about 2.76M downloads/week (it is used as a transitive dependency). — [npm oslo](https://www.npmjs.com/package/oslo), [npm @oslojs/crypto](https://www.npmjs.com/package/@oslojs/crypto)
- grant latest is 5.4.24. Its npm metadata was last modified 2025-02-04 (MIT). — [npm grant](https://www.npmjs.com/package/grant)
- supertokens-node latest is 24.1.0 (Apache-2.0, modified 2026-10-29). @logto/node is 4.0.2 (MIT). — [npm supertokens-node](https://www.npmjs.com/package/supertokens-node), [npm @logto/node](https://www.npmjs.com/package/@logto/node)

**Self-hosted IdPs (latest GitHub release, licence from the GitHub API, stars)**
- Keycloak 26.8.2 (2026-11-05), Apache-2.0, 38,171 stars. — [GitHub keycloak/keycloak releases](https://github.com/keycloak/keycloak/releases)
- ZITADEL v4.21.0 (2026-12-01), AGPL-3.0, 15,690 stars. — [GitHub zitadel/zitadel](https://github.com/zitadel/zitadel/releases)
- authentik 2026.8.7 (2026-11-25), GitHub licence "NOASSERTION" (mixed licence: open core plus enterprise directory, not verified in detail), 26,532 stars. — [GitHub goauthentik/authentik](https://github.com/goauthentik/authentik/releases)
- Ory Kratos v26.2.0 and Ory Hydra v26.2.0 (both 2026-03-20), Apache-2.0, Kratos 14,015 stars. No newer open-source release in the 8 months since. — [GitHub ory/kratos](https://github.com/ory/kratos/releases), [GitHub ory/hydra](https://github.com/ory/hydra/releases)
- Logto v1.46.0 (2026-11-05), MPL-2.0, 15,010 stars. — [GitHub logto-io/logto](https://github.com/logto-io/logto/releases)
- SuperTokens core v12.5.1 (2026-11-27), licence "NOASSERTION" (mixed), 15,342 stars. — [GitHub supertokens/supertokens-core](https://github.com/supertokens/supertokens-core/releases)
- Authelia v4.39.28 (2026-09-17), Apache-2.0, 29,793 stars. — [GitHub authelia/authelia](https://github.com/authelia/authelia/releases)
- OpenID certification status: **authentik 2026.8.0** is certified for Basic, Config, Hybrid, Implicit, Form Post, Back-Channel, Front-Channel and RP-Initiated OP. **Keycloak 18.0.0** is certified (Red Hat) for the logout profiles (RP-Initiated, Session, Front-Channel and Back-Channel OP), and Keycloak 15.0.2 for FAPI and FAPI-CIBA. **node oidc-provider >= 8.5.0** (panva) is certified. For **ZITADEL**, only the Go library `zitadel/oidc` v0.15.7 is listed (Basic RP and Config RP), not the server. **Ory Hydra/Kratos, Logto, SuperTokens, Authelia, better-auth and Auth.js** do not appear on the page. — [openid.net certified implementations](https://openid.net/developers/certified-openid-connect-implementations/) (page scraped and grepped on 2026-12-02)

**Password hashing**
- OWASP: use Argon2id with "a minimum configuration of 19 MiB of memory, an iteration count of 2, and 1 degree of parallelism" (m=19456, t=2, p=1). Fall back to scrypt (N=2^17, r=8, p=1) if Argon2id is unavailable. bcrypt is for "legacy systems" only, with "a work factor of 10 or more" and a maximum password length of 72 bytes. PBKDF2-HMAC-SHA256 needs 600,000 iterations when FIPS is required. A pepper is defence in depth and "should not be stored along with the generated hash", but rather in vaults or HSMs. — [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- npm packages: argon2 0.45.2 (2026-11-03, MIT), @node-rs/argon2 2.2.2 (2026-10-06, MIT), bcrypt 6.0.0 (2025-05-11). — [npm argon2](https://www.npmjs.com/package/argon2), [npm @node-rs/argon2](https://www.npmjs.com/package/@node-rs/argon2), [npm bcrypt](https://www.npmjs.com/package/bcrypt)

### Inferences
- Recommended choice: openid-client 6.9.x (with `openid-client/passport`, or called directly from a NestJS guard) for both OIDC login and third-party OAuth2 with PKCE. Hash local passwords with `argon2` (argon2id, OWASP parameters). It is the only certified option, it has no open issues, and it handles every provider through the same discovery code.
- Rejection arguments for the final document:
  - **Lucia, Arctic, oslo:** officially deprecated, not an option.
  - **Auth.js:** maintenance only, and built around Next.js/SvelteKit.
  - **Grant:** no release since early 2025.
  - **better-auth:** viable and very active, but not OIDF-certified. Its NestJS adapter is community-run. It sends a non-standard `X-Retry-After` on 429 (the constraint asks for `Retry-After`). Its rate limiter is disabled in dev by default. Ownership changed in 2026 (Vercel).
  - **Self-hosted IdPs:** they federate *login*, but AREA still has to store and refresh per-user third-party tokens (Google, GitHub, Spotify…) itself, so an IdP adds a JVM/Go service plus its own DB without removing the token vault. Keycloak and authentik are the only certified OPs if the team ever wanted one. ZITADEL's AGPL-3.0 and Ory's 8-month release gap are extra drawbacks.
- Passport's staleness (last push August 2024, 400 open issues) is a weakness to mention honestly. Calling openid-client directly from a Nest guard removes the dependency entirely.

### Gaps
- Memory and CPU footprint of Keycloak, ZITADEL, authentik, Logto, Ory and Authelia: no primary benchmark was fetched this session.
- Whether openid-client 6.9.x itself appears on the certified list (the listed ranges are open-ended, ">= 6.1.3" and ">= 6.6.2", so it is covered by implication).
- Account-linking support was not compared across libraries this session. better-auth documents account linking, but its doc page was not re-read.
- The second half of the openid.net page was grepped by keyword only. Ory Hydra held an older certification historically, but no entry was found on the current page.
- Download counts for openid-client, passport and better-auth: the npm downloads API rate-limited those calls.

## Q2. Rate limiting: @nestjs/throttler vs rate-limiter-flexible vs express-rate-limit vs edge (Envoy/Traefik/nginx); storage across replicas

### Takeaway
Keep `@nestjs/throttler` 6.8.0 for the decorator ergonomics. Name the throttler `default`, otherwise the header becomes `Retry-After-<name>`. Plug in a shared store for multiple replicas. rate-limiter-flexible 11.6.2 natively supports **PostgreSQL** (and Valkey/Redis), so a Postgres-backed `ThrottlerStorage` adapter can be written in a few dozen lines without adding Redis. Edge limiting (Traefik/nginx/Envoy) is per proxy instance unless it uses an external service, and it does not know the user identity.

### Cited Findings
- @nestjs/throttler latest is 6.8.0 (2026-11-16). The repo was last pushed 2026-12-01 and has 21 open issues. — [npm @nestjs/throttler](https://www.npmjs.com/package/@nestjs/throttler), [GitHub nestjs/throttler](https://github.com/nestjs/throttler)
- throttler.guard.ts sets the header `` `Retry-After${getThrottlerSuffix(throttler.name)}` `` (line 213), so a throttler with any name other than `default` gets a suffixed, non-standard header. — [throttler.guard.ts](https://raw.githubusercontent.com/nestjs/throttler/master/src/throttler.guard.ts)
- NestJS docs: behind a proxy, set `trust proxy`. **Warning:** "In Fastify v5.12.1 and later, which `@nestjs/platform-fastify` v12 installs, a number passed as `trustProxy` (a hop count such as `1`) makes Fastify trust no proxy at all … the throttler counts every client behind the proxy as one." Pass the proxy's address or range instead. — [NestJS docs source, rate-limiting.md](https://raw.githubusercontent.com/nestjs/docs.nestjs.com/master/content/security/rate-limiting.md)
- The default throttler storage is in-memory, and shared storage requires community Redis packages. — [NestJS rate limiting](https://docs.nestjs.com/security/rate-limiting) (from the earlier counter-review)
- rate-limiter-flexible 11.6.2 (2026-11-29, ISC), 3,605 stars, last pushed 2026-11-29. "It works with Valkey, Redis, Prisma, DynamoDB, process Memory, Cluster or PM2, Memcached, MongoDB, MySQL, SQLite, and PostgreSQL." It has "Atomic increments", plus a Drizzle wiki page with atomic counters. It claims "Average request takes 0.7ms in Cluster and 2.5ms in Distributed application" (author benchmark). It also offers an in-memory block strategy to cut store round-trips. — [rate-limiter-flexible README](https://github.com/animir/node-rate-limiter-flexible), [npm](https://www.npmjs.com/package/rate-limiter-flexible)
- express-rate-limit 8.7.5 (2026-11-18, MIT): `standardHeaders: 'draft-6' | 'draft-7' | 'draft-8'` (draft-7/8 use a combined `RateLimit` header), a built-in memory store plus external stores "to share hit counts across multiple nodes", and `passOnStoreError` (fails closed by default). It is Express middleware, not Nest-native. — [express-rate-limit README](https://github.com/express-rate-limit/express-rate-limit), [npm](https://www.npmjs.com/package/express-rate-limit)

### Inferences
- Best fit for "429 + Retry-After across replicas" without a new service: `@nestjs/throttler` (named `default`) with a custom `ThrottlerStorage` that delegates to rate-limiter-flexible's `RateLimiterPostgres`, or to `RateLimiterRedis` if Valkey is already present for other reasons. The earlier counter-review said "no maintained package" offers a Postgres ThrottlerStorage. That is true for Nest-specific packages, but rate-limiter-flexible fills the gap with a thin adapter.
- Alternative: drop `@nestjs/throttler` and use rate-limiter-flexible directly in a Nest guard. This is one less dependency, but you must set `Retry-After` yourself (`msBeforeNext`).
- Edge limiting (Traefik `RateLimit` middleware, nginx `limit_req`, Envoy local rate limit) is a useful first DDoS layer. It is not a substitute: counters are per proxy replica unless you add an external rate-limit service, and keys are IP-based, so per-user or per-login limits are impossible.

### Gaps
- Traefik/nginx/Envoy docs were not fetched this session (their per-instance counter behaviour and the Envoy global rate-limit service are prior knowledge, so cite them before using).
- No independent benchmark of a Postgres-backed limiter under load was found.

## Q3. SSRF protection for user-controlled outbound HTTP in Node

### Takeaway
OWASP's Case 2 ("send requests to ANY external IP/domain", exactly AREA's webhook/HTTP action) says: resolve A/AAAA, check every address, **connect only to the validated IP** while keeping Host/SNI, disable redirect following (or re-validate each hop), normalise IPv6 (mapped/NAT64), and add network egress controls. `request-filtering-agent` 3.3.1 (updated 2026-11-21) implements the post-DNS check correctly for `http.Agent` clients but **does not work with Node's built-in fetch/undici**. `ssrf-req-filter` is stale (last release May 2024). The most robust option for a fetch/undici stack is a small custom undici `Agent` whose `connect.lookup` validates with ipaddr.js, plus manual redirects, a body size cap and timeouts.

### Cited Findings
- OWASP SSRF Cheat Sheet, Case 2: "Allow lists cannot be used here…". Block localhost, link-local and private ranges. Resolve A and AAAA, check every returned address, and connect only to a validated address. Checking DNS answers separately "does not prevent DNS rebinding". Keep the original hostname for the Host header, SNI and certificate verification. Apply the same checks to retries and fallbacks. **Disable redirect following.** Use firewall egress rules and network segregation. Block `169.254.169.254` and `metadata.google.internal`. Normalise IPv6 (mapped/NAT64). "Deny-lists are bypass-prone. Prefer allow-lists." — [OWASP SSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)
- request-filtering-agent 3.3.1 (2026-11-21, MIT; repo pushed 2026-11-21): "It checks the IP address that the request actually connects to, after DNS lookup." IPv4 is allowed only if ipaddr.js classifies it `unicast`, and IPv6 only if `unicast` **and** inside `2000::/3`. IPv4-mapped, IPv4-compatible and NAT64 addresses are blocked "even if the embedded IPv4 address is public". The README warns: ":warning: Node.js's built-in `fetch` does not support `http.Agent`" (tracked in issue #23). Supported clients are node `http`/`https`, node-fetch and node-http-proxy. It references CVE-2023-28155 (cross-protocol redirect bypass in `request`). — [request-filtering-agent README](https://github.com/azu/request-filtering-agent), [issue #23](https://github.com/azu/request-filtering-agent/issues/23)
- ssrf-req-filter 1.1.1, last published 2024-05-11 (repo pushed 2026-08-04, 7 open issues). The README says to set both `httpAgent` and `httpsAgent` (`ssrfFilter.agents()`) or cross-protocol redirects bypass the filter (Doyensec research). "SSRF protection does not apply when a custom `lookup` option is supplied … (e.g. cacheable-lookup)". — [ssrf-req-filter README](https://github.com/y-mehta/ssrf-req-filter), [Doyensec 2023](https://blog.doyensec.com/2023/03/16/ssrf-remediation-bypass.html)
- ipaddr.js 2.5.0 (modified 2026-08-04, MIT). undici 8.14.0 (modified 2026-11-27, MIT). — [npm ipaddr.js](https://www.npmjs.com/package/ipaddr.js), [npm undici](https://www.npmjs.com/package/undici)

### Inferences
- If the server uses `fetch`/undici: build a custom `undici.Agent({ connect: { lookup } })`. The `lookup` resolves (`all: true`), rejects any address that ipaddr.js does not classify `unicast` (and, for IPv6, anything outside `2000::/3`, copying request-filtering-agent's rule), and returns only validated addresses, so the socket connects to exactly what was checked (this defeats DNS rebinding). Set `redirect: 'manual'` and re-run validation per hop (max about 5). Add `AbortSignal.timeout()` and a streamed body cap. This is roughly 40 lines plus unit tests on the cases from the request-filtering-agent table. The mechanism (undici passing `lookup` through to `net.connect`) was not checked against undici's docs this session, so verify it.
- If the server uses axios or node `http`: use request-filtering-agent for both agents, with no custom `lookup` and no cacheable-lookup.
- In Docker Compose/K8s, also put the worker on a network with no route to internal services, or a K8s NetworkPolicy blocking RFC1918 and 169.254/16 egress (OWASP's network layer).

### Gaps
- No maintained, popular undici-native SSRF package was confirmed this session. A WebSearch for one was not done because the tool-call budget ran out.
- Weekly download counts for the SSRF packages: the API was rate-limited.

## Q4. Encryption of stored refresh tokens and key management

### Takeaway
OWASP calls for AES (ideally 256-bit) in an authenticated mode (GCM first), with keys stored separately from data and envelope encryption (DEK/KEK) to make rotation possible. `node:crypto` AES-256-GCM, with a key-version prefix and the row id as AAD (tamper and swap detection), meets every constraint with zero dependencies. libsodium (`libsodium-wrappers` 0.8.4) is the main alternative. Tink's JS port is abandoned (last release 2023), the AWS Encryption SDK presumes AWS KMS, and pgcrypto puts keys in SQL statements next to the data. For a student project, keys come from Docker/K8s secrets (file-mounted). SOPS 3.13.3 can hold encrypted values in git. OpenBao 2.7.3 (MPL-2.0, a Vault fork) is the open-source option if a transit service is wanted.

### Cited Findings
- OWASP Cryptographic Storage: "AES with a key that's at least 128 bits (ideally 256 bits)". "Where available, authenticated modes should always be used", with GCM/CCM first. IVs "should be handled automatically by the library", and IV uniqueness is required "across all instances sharing the key" (NIST SP 800-38D). "encryption keys should be stored in a separate location from encrypted data". DEK/KEK envelope with "the KEK must be stored separately from the DEK". Rotate keys on compromise, end of cryptoperiod or usage limits, preferably by re-encrypting old data. The page mentions neither libsodium nor Tink. — [OWASP Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
- libsodium-wrappers 0.8.4 (2026-04-19, ISC), about 6.95M downloads/week. — [npm libsodium-wrappers](https://www.npmjs.com/package/libsodium-wrappers)
- tink-crypto (npm) 0.1.1, last modified 2023-05-02. The GitHub `tink-crypto/tink-crypto` releases endpoint returns 404. — [npm tink-crypto](https://www.npmjs.com/package/tink-crypto)
- @aws-crypto/client-node 5.0.2 (modified 2026-07-23, Apache-2.0). — [npm @aws-crypto/client-node](https://www.npmjs.com/package/@aws-crypto/client-node)
- Key stores: SOPS v3.13.3 (2026-07-23); OpenBao v2.7.3 (2026-11-19, MPL-2.0, 9,368 stars); HashiCorp Vault v2.2.2 (2026-11-12); Infisical v0.167.18 (2026-12-01, mixed licence "NOASSERTION", 30,936 stars). — [getsops/sops](https://github.com/getsops/sops/releases), [openbao/openbao](https://github.com/openbao/openbao/releases), [hashicorp/vault](https://github.com/hashicorp/vault/releases), [Infisical/infisical](https://github.com/Infisical/infisical/releases)

### Inferences
- Design that satisfies "encrypted at rest, key outside DB, rotation, tamper detection":
  - Store `v{n}:` + base64(iv‖ciphertext‖tag), using AES-256-GCM and a random 96-bit IV per encryption.
  - Use AAD = `${userId}:${provider}:${column}`, so a ciphertext copied to another row fails authentication.
  - Load the keyring `{n: key}` from a file-mounted Docker/K8s secret.
  - Rotation: add `v{n+1}`, encrypt new writes with it, and have a background job re-encrypt old rows.
- Under one key, random 96-bit GCM IVs are safe up to about 2^32 encryptions (NIST SP 800-38D, cited by OWASP but not fetched here). Refresh-token volume in AREA is orders of magnitude below that.
- XChaCha20-Poly1305 (libsodium) removes the nonce-limit concern but adds a WASM/native dependency for no practical gain at this scale.
- Rejections: pgcrypto (keys pass through SQL and can appear in logs and `pg_stat_statements`, which contradicts "key outside DB"; this is an inference, not sourced this session), Tink JS (unmaintained), AWS Encryption SDK (KMS lock-in), Vault (BUSL licence since 2023, prior knowledge not re-fetched; OpenBao is the MPL fork if needed).

### Gaps
- The OWASP Secrets Management Cheat Sheet was not fetched (budget).
- The Vault BUSL licence and the pgcrypto key-logging risk come from prior knowledge, not re-verified this session.

## Q5. Security scanning: dependencies and secrets

### Takeaway
For dependencies: `npm audit`/`pnpm audit --audit-level=high` plus OSV-Scanner v2.7.1 (free, Google, lockfile and container) or Trivy v0.77.0 (images, filesystem, IaC). Renovate 45.11.1 or Dependabot handle updates. Snyk needs an account, and its free tier is limited. Trivy's GitHub Actions were **compromised in March 2026** (CVE-2026-33634), so whichever scanner is used, pin actions by full commit SHA. For secrets: gitleaks' creator forked it into **Betterleaks** in March 2026 because he lost control of the gitleaks name. gitleaks' last release is v8.30.1 (2026-03-21). TruffleHog v3.100.1 (2026-11-23) verifies live secrets. GitHub push protection is free for public repos.

### Cited Findings
- Latest releases: Trivy v0.77.0 (2026-12-01); Grype v0.122.1 (2026-11-18); OSV-Scanner v2.7.1 (2026-11-09); Snyk CLI v1.1309.0 (2026-11-19); Renovate 45.11.1 (2026-12-01); gitleaks v8.30.1 (2026-03-21); TruffleHog v3.100.1 (2026-11-23). — GitHub releases: [aquasecurity/trivy](https://github.com/aquasecurity/trivy/releases), [anchore/grype](https://github.com/anchore/grype/releases), [google/osv-scanner](https://github.com/google/osv-scanner/releases), [snyk/cli](https://github.com/snyk/cli/releases), [renovatebot/renovate](https://github.com/renovatebot/renovate/releases), [gitleaks/gitleaks](https://github.com/gitleaks/gitleaks/releases), [trufflesecurity/trufflehog](https://github.com/trufflesecurity/trufflehog/releases)
- **Trivy incident:** on 2026-03-19, compromised credentials were used to publish malicious Trivy v0.69.4, trivy-action and setup-trivy (attributed to "TeamPCP"). Sources disagree on scale: Aqua says 76 of 77 trivy-action tags were force-pushed, Snyk says 75 of 76. The exposure lasted about 3 h (binary), about 12 h (trivy-action) and about 4 h (setup-trivy). Malicious Docker Hub images v0.69.5 and v0.69.6 followed on 2026-03-22. The root cause was a GitHub Actions misconfiguration exploited in late February. Pinning to full commit SHAs "would have blocked the tag-hijacking vector". Tracked as CVE-2026-33634 / GHSA-69fq-xp46-6x23. — [GitHub advisory GHSA-69fq-xp46-6x23](https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23), [Aqua blog](https://www.aquasec.com/blog/trivy-supply-chain-attack-what-you-need-to-know/), [Snyk](https://snyk.io/articles/trivy-github-actions-supply-chain-compromise/), [InfoQ](https://www.infoq.com/news/2026/04/trivy-supply-chain-attack)
- **Betterleaks:** Zach Rice, the original gitleaks author, launched Betterleaks (MIT) in March 2026, saying he no longer has full control of the gitleaks repo and name. It is a drop-in replacement for gitleaks CLI and configs and uses BPE "token efficiency" detection instead of entropy. Its 98.6% recall on CredData is the author's own claim. Dates conflict: the v1.1.0 tag is 2026-03-05 and the announcement is 2026-03-19. Rice says gitleaks "will remain stable". — [Help Net Security](https://www.helpnetsecurity.com/2026/03/19/betterleaks-open-source-secrets-scanner/), [The New Stack](https://thenewstack.io/betterleaks-open-source-secret-scanner/), [BleepingComputer](https://www.bleepingcomputer.com/news/security/betterleaks-a-new-open-source-secrets-scanner-to-replace-gitleaks/amp/)

### Inferences
- Blocking-threshold pipeline:
  - `pnpm audit --audit-level=high` (zero setup), or OSV-Scanner with a config that fails on HIGH/CRITICAL (covers the lockfile across ecosystems, including the Android Gradle deps).
  - Trivy `image --severity HIGH,CRITICAL --exit-code 1` on built images, run as a SHA-pinned binary or action.
  - Renovate for grouped update PRs (works on GitHub and GitLab). Dependabot is the zero-config GitHub-only fallback.
  - Secrets: gitleaks (or Betterleaks) as a pre-commit hook and in CI, plus GitHub push protection on the GitHub mirror. TruffleHog for periodic full-history scans with verification.
- Snyk is rejected for a student project (account and quota), and Grype duplicates Trivy/OSV.
- The Trivy incident is a strong argument to cite: pin every third-party action by commit SHA (Renovate can keep SHAs updated).

### Gaps
- GitHub push protection terms for 2026 (free for public repos, part of GitHub Secret Protection for private repos) were not re-verified.
- No independent gitleaks vs TruffleHog vs Betterleaks recall benchmark was fetched.

## Q6. CI/CD, registry and release automation

### Takeaway
GitHub Actions + GHCR is the natural choice given Epitech's GitHub mirroring. GitLab CI is equivalent if the team works on GitLab. Woodpecker v3.21.0 and Jenkins 2.593 are active but must be self-hosted. For releases, release-please 17.11.2 (PR-based, generates CHANGELOG and a GitHub Release where the APK can be attached) is simplest. semantic-release 26.0.1 is fully automatic, changesets 3.1.0 suits per-package monorepo versioning, and git-cliff 2.14.2 only generates changelogs.

### Cited Findings
- Woodpecker v3.21.0 (2026-11-25); Jenkins 2.593 (2026-12-01, weekly line). — [woodpecker-ci/woodpecker](https://github.com/woodpecker-ci/woodpecker/releases), [jenkinsci/jenkins](https://github.com/jenkinsci/jenkins/releases)
- release-please 17.11.2 (2026-08-24, Apache-2.0); semantic-release 26.0.1 (2026-11-16, MIT, about 4.08M downloads/week); @changesets/cli 3.1.0 (2026-11-27, MIT, about 8.29M/week); git-cliff 2.14.2 (2026-09-18, MIT OR Apache-2.0, about 188k/week). — [npm release-please](https://www.npmjs.com/package/release-please), [npm semantic-release](https://www.npmjs.com/package/semantic-release), [npm @changesets/cli](https://www.npmjs.com/package/@changesets/cli), [npm git-cliff](https://www.npmjs.com/package/git-cliff)

### Inferences
- release-please fits "release with APK and changelog". It keeps a release PR open, and merging it tags the release and creates the GitHub Release. A follow-up job then builds the APK and uploads it as a release asset. semantic-release needs strict conventional commits on every merge and publishes without human review. changesets is built for publishing npm packages, which AREA does not do.
- Tag images `ghcr.io/<org>/area-server:${GITHUB_SHA}` (plus semver on release). GHCR auth uses the built-in `GITHUB_TOKEN`. Docker Hub has pull rate limits and needs a separate account (prior knowledge, not re-fetched).
- Auto-rollback: on K8s, use `kubectl rollout status --timeout` and `kubectl rollout undo` on failure, with readiness probes on `/health/ready`. On Compose there is no native rollback, so a deploy script must redeploy the previous SHA tag when the healthcheck fails.

### Gaps
- GitHub Actions free-minute quotas and GHCR storage limits for 2026, and Docker Hub 2026 pull limits: not fetched.
- Stack Overflow Survey 2025 and CNCF survey CI usage shares: not fetched (budget).

## Q7. Orchestration: Compose, local Kubernetes, Swarm, Nomad

### Takeaway
Docker Compose remains the required baseline. For the optional Kubernetes target, k3d v5.9.0 (k3s in Docker) or kind v0.33.0 are the lightest local options. k3s v1.37.2 tracks Kubernetes 1.37. Nomad v2.1.1 is under a non-OSI licence (GitHub reports "Other"; BUSL since 2023 is prior knowledge). Swarm has no ecosystem momentum. Neither Nomad nor Swarm earns credit toward a "Kubernetes" bonus.

### Cited Findings
- kind v0.33.0 (2026-08-26); k3d v5.9.0 (2026-06-02); minikube v1.39.0 (2026-09-02); k3s v1.37.2+k3s1 (2026-11-03); Nomad v2.1.1 (2026-10-29), GitHub licence field "Other / NOASSERTION". — [kubernetes-sigs/kind](https://github.com/kubernetes-sigs/kind/releases), [k3d-io/k3d](https://github.com/k3d-io/k3d/releases), [kubernetes/minikube](https://github.com/kubernetes/minikube/releases), [k3s-io/k3s](https://github.com/k3s-io/k3s/releases), [hashicorp/nomad](https://github.com/hashicorp/nomad)

### Inferences
- kind is used by Kubernetes itself for CI, so it is ideal for running manifests in GitHub Actions. k3d gives a built-in load balancer and local registry for demos. Both start in seconds in Docker. minikube is heavier (VM drivers). Not benchmarked here.
- k3d's last release (June 2026) is six months old. That is fine, but it is less active than kind.

### Gaps
- Docker Swarm release cadence and Nomad licence text were not fetched. No startup or memory benchmarks of kind/k3d/minikube were found this session.

## Q8. Observability: metrics, dashboards, logs

### Takeaway
Prometheus v3.16.0 + Grafana v13.3.2 with a file-provisioned dashboard is the direct match for "Prometheus-format metrics + provisioned Grafana dashboard". **Important finding:** `prom-client` is deprecated on npm ("replaced by @prometheus-io/client"). The project moved to the official Prometheus org as `prometheus/client_js`, published as `@prometheus-io/client` 0.16.1 (2026-08-27). `@willsoto/nestjs-prometheus` 7.0.0 still exists, but check which client it depends on. Use pino 10.4.0 via nestjs-pino 5.3.2 for JSON logs. VictoriaMetrics, the OTel Collector/LGTM stack and SigNoz are heavier or unnecessary at this scale. Uptime Kuma 2.5.13 is a complementary uptime checker, not a metrics stack.

### Cited Findings
- prom-client 15.1.3 (2024-06-27) npm deprecation: "prom-client has been replaced by @prometheus-io/client". The `prometheus/client_js` README says "This package was previously published as `prom-client`. See the CHANGELOG for the breaking changes involved in upgrading." Install with `npm install @prometheus-io/client`. The library does not bundle a web framework, so expose `await registry.metrics()`. Latest is v0.16.1 (GitHub release 2026-08-27). The old `siimon/prom-client` repo URL now returns "Moved Permanently". — [npm prom-client](https://www.npmjs.com/package/prom-client), [GitHub prometheus/client_js](https://github.com/prometheus/client_js), [npm @prometheus-io/client](https://www.npmjs.com/package/@prometheus-io/client). Note: a WebSearch found no third-party announcement of the move. The evidence is the npm deprecation plus the official README.
- @willsoto/nestjs-prometheus 7.0.0 (2026-10-08, Apache-2.0). — [npm](https://www.npmjs.com/package/@willsoto/nestjs-prometheus)
- Latest releases: Prometheus v3.16.0 (2026-11-05); Grafana v13.3.2 (2026-11-24); VictoriaMetrics v1.157.0 (2026-11-23, Apache-2.0, 18,272 stars); OTel Collector releases v0.166.0 (2026-11-24); grafana/docker-otel-lgtm v0.41.2 (2026-11-27); SigNoz v0.152.0 (2026-11-26, licence "NOASSERTION", 32,775 stars); Uptime Kuma 2.5.13 (2026-12-01); @opentelemetry/sdk-node 0.301.2 (still 0.x). — [prometheus](https://github.com/prometheus/prometheus/releases), [grafana](https://github.com/grafana/grafana/releases), [VictoriaMetrics](https://github.com/VictoriaMetrics/VictoriaMetrics/releases), [otel-collector-releases](https://github.com/open-telemetry/opentelemetry-collector-releases/releases), [docker-otel-lgtm](https://github.com/grafana/docker-otel-lgtm/releases), [SigNoz](https://github.com/SigNoz/signoz/releases), [uptime-kuma](https://github.com/louislam/uptime-kuma/releases), [npm @opentelemetry/sdk-node](https://www.npmjs.com/package/@opentelemetry/sdk-node)
- pino 10.4.0 (2026-10-02, about 76.1M downloads/week); nestjs-pino 5.3.2 (2026-11-19); winston 3.19.0 (2025-12-07, no release in about 12 months). — [npm pino](https://www.npmjs.com/package/pino), [npm nestjs-pino](https://www.npmjs.com/package/nestjs-pino), [npm winston](https://www.npmjs.com/package/winston)

### Inferences
- Use `@prometheus-io/client` directly with a tiny Nest `MetricsController` (about 15 lines), rather than the older `prom-client`, which is deprecated and has had no release since June 2024. Before adopting `@willsoto/nestjs-prometheus`, check whether 7.0.0 moved to `@prometheus-io/client`. If not, it would pull in a deprecated package. That check was not done.
- Grafana provisioning (datasource YAML plus dashboard JSON under `/etc/grafana/provisioning`) is what satisfies "provisioned dashboard".
- VictoriaMetrics is a drop-in Prometheus replacement with lower RAM, but it adds nothing at AREA's scale. SigNoz requires ClickHouse. The LGTM stack (Loki/Tempo/Mimir) is a good *optional* add-on for logs and traces but is not required.
- Health endpoints: `@nestjs/terminus` for `/health/live` and `/health/ready` (DB ping). Version not fetched.

### Gaps
- The `@willsoto/nestjs-prometheus` 7.0.0 dependency (prom-client vs @prometheus-io/client) is unverified.
- The breaking changes between prom-client 15 and @prometheus-io/client 0.16 were not read (CHANGELOG not fetched).
- `@nestjs/terminus` version, Grafana provisioning docs and pino vs winston throughput benchmarks were not fetched.
- Backups (pg_dump cron, WAL-G, pgBackRest) were not researched (budget).

## Q9. Monorepo tooling and linters

### Takeaway
pnpm 12.25.1 workspaces is the evidence-backed default. On pnpm's own benchmark (2026-11-29), a clean install takes 4.49 s vs 44.9 s for npm, and a lockfile+cache install takes 861 ms vs 5.42 s. Turborepo 2.11.13 is the light task runner. Nx 24.1.0 is heavier but more capable. "None" (pnpm `-r`/`--filter`) is viable for 3–4 packages. For linting: Biome 2.6.9 (844 rules, about 35× faster than Prettier for formatting, 97% Prettier compatibility) vs ESLint 10.16.0 + Prettier 3.10.1 (largest plugin ecosystem) vs oxlint 1.96.0 (886 rules, "50 to 100 times faster than ESLint", type-aware linting available, JS plugins still alpha).

### Cited Findings
- pnpm benchmark, data dated 2026-11-29, comparing npm 12.2.3, pnpm 11.29.0 and pnpm 12.25.0 over an emulated 50 ms / 200 Mbps link (fastest of 3 runs):
  - alotta-files, clean install: 44.9 s / 7.48 s / 4.49 s
  - alotta-files, lockfile+cache: 5.42 s / 2.16 s / 861 ms
  - alotta-packages, clean install: 1 m 40 s / 25.7 s / 14.0 s
  - alotta-packages, lockfile+cache: 14.7 s / 4.89 s / 2.17 s
  - Yarn and Bun are not on the page.
  — [pnpm.io/benchmarks](https://pnpm.io/benchmarks) (vendor-run benchmark)
- pnpm 12.25.1 (2026-11-29); Yarn Berry `@yarnpkg/cli` 4.19.0 (2026-11-21, about 103k downloads/week; the `yarn` 1.22.22 classic package is frozen); turbo 2.11.13 (2026-11-18, MIT); nx 24.1.0 (2026-11-27, MIT, about 14.7M/week). — [npm pnpm](https://www.npmjs.com/package/pnpm), [npm @yarnpkg/cli](https://www.npmjs.com/package/@yarnpkg/cli), [npm turbo](https://www.npmjs.com/package/turbo), [npm nx](https://www.npmjs.com/package/nx)
- Biome 2.6.9 (2026-11-24, MIT OR Apache-2.0): "~35x" faster than Prettier formatting 171,127 lines in 2,104 files on an Intel i7-1270P; "844 rules from ESLint, TypeScript ESLint, and other sources"; 97% Prettier compatibility. No ESLint speed comparison is given. — [biomejs.dev](https://biomejs.dev/), [npm @biomejs/biome](https://www.npmjs.com/package/@biomejs/biome)
- oxlint 1.96.0 (2026-11-30): "Oxlint is 50 to 100 times faster than ESLint" (own benchmark). Rule count is "more than 885" in one place and "886 built-in rules" in another. Type-aware linting is available with two backends. "JS plugins (alpha) for compatibility with existing ESLint plugins". — [oxc.rs linter docs](https://oxc.rs/docs/guide/usage/linter.html), [npm oxlint](https://www.npmjs.com/package/oxlint)
- ESLint 10.16.0 (2026-11-27); Prettier 3.10.1 (2026-11-12). — [npm eslint](https://www.npmjs.com/package/eslint), [npm prettier](https://www.npmjs.com/package/prettier)

### Inferences
- pnpm workspaces (strict `node_modules`, which catches phantom dependencies; the fastest install per its own benchmark; content-addressed store that speeds up Docker layer caching via `pnpm fetch`) plus Turborepo for cached `lint/test/build` (remote cache optional) is the smallest sufficient setup. Nx is justified only with many apps or code generators.
- Linters: Biome as a single tool (lint+format) gives the simplest config and the fastest CI. Its gap vs ESLint is plugin-ecosystem rules (e.g. some React Native/Expo plugin rules), so check that the needed rules exist. ESLint 10 + typescript-eslint stays the safe choice if type-aware rules such as `no-floating-promises` are deemed critical: Biome's coverage of these was not verified. oxlint is the fastest, but its JS-plugin layer is still alpha.
- All speed figures are vendor benchmarks. Flag them as such.

### Gaps
- Bun workspaces and Yarn 4 install benchmarks are not in pnpm's page, and no independent benchmark was fetched.
- No independent Biome-vs-ESLint lint-speed benchmark was fetched. The Stack Overflow Survey 2025 shares for pnpm/Biome were not fetched.
- npm 12.2.3 appears in the pnpm benchmark. The current npm CLI version was not checked separately.
- GDPR export/deletion tooling was not researched (it is application code, not a library choice).
