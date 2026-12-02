# Résultats PoC 11 — OIDC + PKCE et limitation de débit

Généré le 2026-12-02T04:54:07.496Z — Node v24.22.3 — Keycloak 26.8.2

Tests node:test : **19 réussis, 0 échoués**

## Scénarios sur le callback (attendu : S1 accepté, les autres rejetés)

| Scénario | openid-client (direct) × panva | openid-client (direct) × keycloak | openid-client/passport × panva | openid-client/passport × keycloak | better-auth (genericOAuth) × panva | better-auth (genericOAuth) × keycloak | Auth.js (@auth/core) × panva | Auth.js (@auth/core) × keycloak | Arctic (OAuth2Client) × panva | Arctic (OAuth2Client) × keycloak |
|---|---|---|---|---|---|---|---|---|---|---|
| S1 login code + PKCE S256 | accepté | accepté | accepté | accepté | accepté | accepté | accepté | accepté | accepté | accepté |
| S2 rejeu du callback (même code, même state, même session) | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté |
| S3 callback non sollicité (code valide livré à une session sans flux) | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté |
| S4 state modifié | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté |
| S5 code_verifier erroné (verifier d'un autre flux) | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté |
| S6 code_verifier absent | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté |
| S7 nonce attendu différent (nonce d'un autre flux) | rejeté | rejeté | N/A | N/A | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté |
| S8 injection d'un code volé (code de la victime + state de l'attaquant) | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté |

Paramètres envoyés à l'IdP (S1) et LOC d'intégration :

| Client | code_challenge_method | state | nonce | LOC d'intégration (hors tests) |
|---|---|---|---|---|
| openid-client (direct) | S256 | oui | oui | 25 |
| openid-client/passport | S256 | non | non | 14 |
| better-auth (genericOAuth) | S256 | oui | oui | 12 |
| Auth.js (@auth/core) | S256 | oui | oui | 11 |
| Arctic (OAuth2Client) | S256 | oui | oui | 25 |

Motif du rejet (IdP keycloak) :

| Client | Scénario | Détail |
|---|---|---|
| openid-client (direct) | S2 | app: aucun flux en attente dans cette session |
| openid-client (direct) | S3 | app: aucun flux en attente dans cette session |
| openid-client (direct) | S4 | OAUTH_INVALID_RESPONSE:  invalid response encountered |
| openid-client (direct) | S5 | OAUTH_RESPONSE_BODY_ERROR: invalid_grant server responded with an error in the response body |
| openid-client (direct) | S6 | OAUTH_RESPONSE_BODY_ERROR: invalid_grant server responded with an error in the response body |
| openid-client (direct) | S7 | OAUTH_JWT_CLAIM_COMPARISON_FAILED:  unexpected JWT claim value encountered |
| openid-client (direct) | S8 | OAUTH_RESPONSE_BODY_ERROR: invalid_grant server responded with an error in the response body |
| openid-client/passport | S2 | Unable to verify authorization request state |
| openid-client/passport | S3 | Unable to verify authorization request state |
| openid-client/passport | S4 | invalid response encountered |
| openid-client/passport | S5 | server responded with an error in the response body |
| openid-client/passport | S6 | Unable to verify authorization request state |
| openid-client/passport | S7 | le client n'envoie pas de nonce dans ce flux |
| openid-client/passport | S8 | server responded with an error in the response body |
| better-auth (genericOAuth) | S2 | HTTP 302 -> http://127.0.0.1:46022/api/auth/error?error=state_mismatch error: Failed to parse state |
| better-auth (genericOAuth) | S3 | HTTP 302 -> /error?error=state_mismatch error: Failed to parse state |
| better-auth (genericOAuth) | S4 | HTTP 302 -> http://127.0.0.1:46022/api/auth/error?error=state_mismatch error: Failed to parse state |
| better-auth (genericOAuth) | S5 | HTTP 302 -> /error?error=invalid_code error: Failed to validate authorization code |
| better-auth (genericOAuth) | S6 | HTTP 302 -> /error?error=invalid_code error: Failed to validate authorization code |
| better-auth (genericOAuth) | S7 | HTTP 302 -> /error?error=unable_to_get_user_info error: Provider "keycloak": id_token failed verification against the discovery JWKS or expe |
| better-auth (genericOAuth) | S8 | HTTP 302 -> /error?error=invalid_code error: Failed to validate authorization code |
| Auth.js (@auth/core) | S2 | HTTP 302 -> /auth/error?error=Configuration InvalidCheck: state value could not be parsed. Read more at https://errors.authjs.dev#invalidche |
| Auth.js (@auth/core) | S3 | HTTP 302 -> /auth/error?error=Configuration InvalidCheck: state value could not be parsed. Read more at https://errors.authjs.dev#invalidche |
| Auth.js (@auth/core) | S4 | HTTP 302 -> /auth/error?error=Configuration CallbackRouteError: Read more at https://errors.authjs.dev#callbackrouteerror unexpected "state" |
| Auth.js (@auth/core) | S5 | HTTP 302 -> /auth/error?error=Configuration CallbackRouteError: Read more at https://errors.authjs.dev#callbackrouteerror server responded w |
| Auth.js (@auth/core) | S6 | HTTP 302 -> /auth/error?error=Configuration InvalidCheck: pkceCodeVerifier value could not be parsed. Read more at https://errors.authjs.dev |
| Auth.js (@auth/core) | S7 | HTTP 302 -> /auth/error?error=Configuration CallbackRouteError: Read more at https://errors.authjs.dev#callbackrouteerror unexpected ID Toke |
| Auth.js (@auth/core) | S8 | HTTP 302 -> /auth/error?error=Configuration CallbackRouteError: Read more at https://errors.authjs.dev#callbackrouteerror server responded w |
| Arctic (OAuth2Client) | S2 | app: aucun flux en attente dans cette session |
| Arctic (OAuth2Client) | S3 | app: aucun flux en attente dans cette session |
| Arctic (OAuth2Client) | S4 | app: state différent |
| Arctic (OAuth2Client) | S5 | OAuth2RequestError: invalid_grant OAuth request error: invalid_grant |
| Arctic (OAuth2Client) | S6 | OAuth2RequestError: invalid_grant OAuth request error: invalid_grant |
| Arctic (OAuth2Client) | S7 | app: nonce différent |
| Arctic (OAuth2Client) | S8 | OAuth2RequestError: invalid_grant OAuth request error: invalid_grant |

## Liste d'autorisation des redirect_uri (IdP)

URI enregistrée : `https://app.example.com/auth/callback` (+ URI locales du PoC). Client `area-web-wildcard` = Keycloak configuré avec `https://app.example.com/*`.

| Variante | URI | oidc-provider (panva) / area-web | Keycloak / area-web | Keycloak / area-web-wildcard |
|---|---|---|---|---|
| exacte (contrôle) | `https://app.example.com/auth/callback` | accepté | accepté | accepté |
| suffixe de domaine | `https://app.example.com.evil.com/auth/callback` | rejeté | rejeté | rejeté |
| chemin en plus | `https://app.example.com/auth/callback/extra` | rejeté | rejeté | ❌ accepté |
| traversée ../ | `https://app.example.com/auth/callback/../../evil` | rejeté | rejeté | rejeté |
| paramètre de requête ajouté | `https://app.example.com/auth/callback?next=https://evil.com` | rejeté | rejeté | ❌ accepté |
| http au lieu de https | `http://app.example.com/auth/callback` | rejeté | rejeté | rejeté |
| userinfo @ | `https://app.example.com@evil.com/auth/callback` | rejeté | rejeté | rejeté |
| sous-domaine | `https://evil.app.example.com/auth/callback` | rejeté | rejeté | rejeté |
| port explicite :443 | `https://app.example.com:443/auth/callback` | rejeté | rejeté | rejeté |
| casse du domaine | `https://APP.example.com/auth/callback` | rejeté | rejeté | rejeté |
| slash final | `https://app.example.com/auth/callback/` | rejeté | rejeté | ❌ accepté |

## Mobile : client public, schéma privé `com.example.area:/oauth2redirect`, code intercepté

| Scénario | oidc-provider (panva) | Keycloak |
|---|---|---|
| M1 app malveillante intercepte le code, échange SANS verifier | rejeté (HTTP 400 invalid_grant: grant request is invalid) | rejeté (HTTP 400 invalid_grant: PKCE code verifier not specified) |
| M2 app malveillante échange avec SON propre verifier | rejeté (HTTP 400 invalid_grant: grant request is invalid) | rejeté (HTTP 400 invalid_grant: Code not valid) |
| M3 app légitime échange ensuite avec le bon verifier (observation) | accepté (sub=jeton émis) | rejeté (HTTP 400 invalid_grant: Code not valid) |
| M4 app légitime, flux neuf, bon verifier | accepté (sub=jeton émis) | accepté (sub=jeton émis) |
| M5 rejeu du même code avec le bon verifier | rejeté (HTTP 400 invalid_grant: grant request is invalid) | rejeté (HTTP 400 invalid_grant: Code not valid) |

## Limitation de débit

### @nestjs/throttler : en-têtes observés (7 requêtes POST /auth/login, limite 5 / 4 s)

| Requête | Non nommé : statut | Non nommé : en-têtes | Nommé (burst + sustained) : statut | Nommé : en-têtes |
|---|---|---|---|---|
| 1 | 200 | x-ratelimit-limit: 5, x-ratelimit-remaining: 4, x-ratelimit-reset: 4 | 200 | x-ratelimit-limit-burst: 5, x-ratelimit-limit-sustained: 50, x-ratelimit-remaining-burst: 4, x-ratelimit-remaining-sustained: 49, x-ratelimit-reset-burst: 4, x-ratelimit-reset-sustained: 60 |
| 2 | 200 | x-ratelimit-limit: 5, x-ratelimit-remaining: 3, x-ratelimit-reset: 4 | 200 | x-ratelimit-limit-burst: 5, x-ratelimit-limit-sustained: 50, x-ratelimit-remaining-burst: 3, x-ratelimit-remaining-sustained: 48, x-ratelimit-reset-burst: 4, x-ratelimit-reset-sustained: 60 |
| 3 | 200 | x-ratelimit-limit: 5, x-ratelimit-remaining: 2, x-ratelimit-reset: 4 | 200 | x-ratelimit-limit-burst: 5, x-ratelimit-limit-sustained: 50, x-ratelimit-remaining-burst: 2, x-ratelimit-remaining-sustained: 47, x-ratelimit-reset-burst: 4, x-ratelimit-reset-sustained: 60 |
| 4 | 200 | x-ratelimit-limit: 5, x-ratelimit-remaining: 1, x-ratelimit-reset: 4 | 200 | x-ratelimit-limit-burst: 5, x-ratelimit-limit-sustained: 50, x-ratelimit-remaining-burst: 1, x-ratelimit-remaining-sustained: 46, x-ratelimit-reset-burst: 4, x-ratelimit-reset-sustained: 60 |
| 5 | 200 | x-ratelimit-limit: 5, x-ratelimit-remaining: 0, x-ratelimit-reset: 4 | 200 | x-ratelimit-limit-burst: 5, x-ratelimit-limit-sustained: 50, x-ratelimit-remaining-burst: 0, x-ratelimit-remaining-sustained: 45, x-ratelimit-reset-burst: 4, x-ratelimit-reset-sustained: 60 |
| 6 | 429 | retry-after: 4 | 429 | retry-after-burst: 4 |
| 7 | 429 | retry-after: 4 | 429 | retry-after-burst: 4 |
| après 4 s | 200 | | 200 | |

Corps du 429 : `{"statusCode":429,"message":"ThrottlerException: Too Many Requests"}`

### Deux instances, 12 tentatives alternées (limite 5)

| Stockage | Statuts (port:statut) | Tentatives non bloquées |
|---|---|---|
| @nestjs/throttler (mémoire) | 46036:200 46037:200 46036:200 46037:200 46036:200 46037:200 46036:200 46037:200 46036:200 46037:200 46036:429 46037:429 | 10 |
| rate-limiter-flexible (PostgreSQL) | 46033:401 46034:401 46033:401 46034:401 46033:401 46034:429(Retry-After 10) 46033:429(Retry-After 10) 46034:429(Retry-After 10) 46033:429(Retry-After 10) 46034:429(Retry-After 10) 46033:429(Retry-After 10) 46034:429(Retry-After 10) | 5 |

rate-limiter-flexible : après 10 s, login légitime → **200**. Lignes de journal `login_rate_limited` : 7 ; mots de passe retrouvés dans les journaux : **0**. Exemple :

```
{"t":"2026-12-02T04:53:41.669Z","instance":46033,"event":"login_rate_limited","ip":"203.0.113.7","route":"/auth/login","retryAfterS":10}
```

## Versions et signaux de maintenance (registre npm, API GitHub, 2026-12-02)

| Paquet | Installé | Publié le | Dernière | Versions stables sur 12 mois | Téléchargements / semaine | Dépôt archivé | Dernier push |
|---|---|---|---|---|---|---|---|
| openid-client | 6.9.1 | 2026-11-20 | 6.9.1 | 10 | 24 340 256 | false | 2026-11-30 |
| passport | 0.7.0 | 2023-11-27 | 0.7.0 | 0 | 9 986 904 | false | 2024-08-16 |
| oidc-provider | 9.16.0 | 2026-12-01 | 9.16.0 | 31 | 1 721 010 | false | 2026-12-01 |
| better-auth | 1.7.29 | 2026-11-28 | 1.7.29 | 91 | 18 873 330 | false | 2026-12-01 |
| @auth/core | 0.41.3 | 2026-07-20 | 0.41.3 | 2 | 6 529 102 | false | 2026-07-22 |
| arctic | 3.7.0 | 2025-05-21 | 3.7.0 | 0 | 1 533 907 | false | 2026-11-10 |
| @nestjs/core | 12.6.3 | 2026-11-26 | 12.6.3 | 58 | 23 357 511 | false | 2026-12-02 |
| @nestjs/throttler | 6.8.0 | 2026-11-16 | 6.8.0 | 5 | 6 426 635 | false | 2026-12-01 |
| rate-limiter-flexible | 11.6.2 | 2026-11-29 | 11.6.2 | 21 | 4 651 668 | false | 2026-11-29 |
| express-session | 1.19.0 | 2026-01-22 | 1.19.0 | 1 | 5 799 275 | false | 2026-11-28 |
