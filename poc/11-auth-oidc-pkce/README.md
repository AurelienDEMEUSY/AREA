# PoC 11 — Login OIDC + PKCE et limitation de débit (SEC-AUTH)

## Question

Quel client OIDC retenir pour le login (code d'autorisation + PKCE S256), et résiste-t-il réellement à ces attaques : rejeu du callback, callback non sollicité, state modifié, `code_verifier` faux ou absent, nonce différent, injection d'un code volé, `redirect_uri` « proche mais invalide », interception du code sur mobile ? Pour la limitation de débit : quels statut et en-tête renvoie `@nestjs/throttler` (non nommé ou nommé), et la limite est-elle partagée entre deux instances ?

## Candidats et versions exactes (installées le 2026-12-02)

| Rôle | Paquet | Version | Publiée le | Signaux (npm/GitHub, 2026-12-02) |
|---|---|---|---|---|
| IdP local | oidc-provider (panva) | 9.16.0 | 2026-12-01 | 31 versions stables en 12 mois |
| IdP local | Keycloak (Docker `quay.io/keycloak/keycloak:latest`) | 26.8.2 | — | — |
| Client | openid-client (direct) | 6.9.1 | 2026-11-20 | 10 versions en 12 mois, 0 issue ouverte |
| Client | openid-client/passport + passport | 6.9.1 + 0.7.0 | passport : 2023-11-27 | passport : 0 version en 12 mois, 400 issues ouvertes |
| Client | better-auth (genericOAuth) | 1.7.29 | 2026-11-28 | 91 versions en 12 mois, 1 008 issues ouvertes |
| Client | Auth.js `@auth/core` | 0.41.3 | 2026-07-20 | 2 versions en 12 mois, dernier push 2026-07-22 |
| Client | arctic | 3.7.0 | 2025-05-21 | **0 version en 12 mois** (dépôt actif, dernier push 2026-11-10) |
| Débit | @nestjs/core / platform-express | 12.6.3 | 2026-11-26 | |
| Débit | @nestjs/throttler | 6.8.0 | 2026-11-16 | |
| Débit | rate-limiter-flexible (+ pg 8.23.1, PostgreSQL 18) | 11.6.2 | 2026-11-29 | |

Tableau complet : `results/RESULTS.md`, section « Versions et signaux de maintenance ».

## Méthode

- **Deux IdP** : oidc-provider en processus (PKCE obligatoire pour tous les clients, login automatique d'`alice`) et Keycloak 26.8.2 en conteneur (`poc-11-keycloak`, port 46080, realm importé `keycloak/realm-area.json`, PKCE S256 imposé par client).
- **Navigateur sans interface** (`src/browser.mjs`) : il suit les redirections avec un pot à cookies, remplit le formulaire Keycloak et s'arrête dès que l'IdP redirige hors de son origine, c'est-à-dire vers le callback du client.
- **5 intégrations client** (`src/clients/*.mjs`). Le code entre `// --- intégration ---` et `// --- fin intégration ---` est celui qu'il faudrait écrire dans AREA, et c'est lui que mesure la colonne LOC. Le reste sert à manipuler l'état pour les attaques.
- **8 scénarios par client et par IdP** (`src/oidc-scenarios.mjs`) : S1 login ; S2 rejeu du même callback ; S3 callback livré à une session neuve ; S4 state modifié ; S5 verifier d'un autre flux ; S6 verifier supprimé ; S7 nonce d'un autre flux ; S8 code de la victime injecté dans la session de l'attaquant.
- **Scénarios côté IdP** : 11 variantes de `redirect_uri` autour de `https://app.example.com/auth/callback`, testées sur la liste exacte et sur un client Keycloak volontairement mal configuré (`https://app.example.com/*`) ; **mobile** (client public `area-mobile`, schéma privé `com.example.area:/oauth2redirect`) avec un code intercepté par une app malveillante.
- **Débit** : app NestJS 12 minimale (`POST /auth/login`, `src/ratelimit/nest-app.mjs`), throttler non nommé (5 / 4 s) puis throttlers nommés `burst` (5 / 4 s) et `sustained` (50 / 60 s). Ensuite, 12 tentatives alternées sur 2 instances : throttler en mémoire contre `rate-limiter-flexible` avec store PostgreSQL (5 / 10 s par IP, `src/ratelimit/rlf-app.mjs`). Les journaux sont fouillés pour vérifier qu'aucun mot de passe n'y figure.

## Résultats (exécution réelle du 2026-12-02, `results/RESULTS.md`)

Tests `node:test` : **19 réussis, 0 échoué**. `run.sh` complet : environ 2 minutes.

### Callback : 5 clients × 2 IdP

| Scénario | openid-client direct | openid-client/passport | better-auth | Auth.js | Arctic |
|---|---|---|---|---|---|
| S1 login PKCE S256 | accepté ×2 | accepté ×2 | accepté ×2 | accepté ×2 | accepté ×2 |
| S2 rejeu | rejeté (session applicative) | rejeté (état de session consommé) | rejeté `state_mismatch` | rejeté `InvalidCheck` state | rejeté (session applicative) |
| S3 callback non sollicité | rejeté | rejeté | rejeté | rejeté | rejeté |
| S4 state modifié | rejeté (bibliothèque) | rejeté | rejeté | rejeté | rejeté (code applicatif) |
| S5 verifier erroné | rejeté `invalid_grant` (IdP) | rejeté (IdP) | rejeté `invalid_code` | rejeté (IdP) | rejeté `invalid_grant` |
| S6 verifier absent | rejeté (IdP) | rejeté (stratégie) | rejeté | rejeté `InvalidCheck` | rejeté (IdP) |
| S7 nonce différent | rejeté (bibliothèque) | **N/A : ni nonce ni state envoyés** | rejeté (vérification de l'ID token) | rejeté | rejeté (code applicatif, ID token **non vérifié**) |
| S8 code volé injecté | rejeté (PKCE) | rejeté | rejeté | rejeté | rejeté |
| LOC d'intégration | 25 | 14 | 12 | 11 | 25 |

Les résultats sont identiques sur oidc-provider et sur Keycloak (40 scénarios rejetés sur 40 attendus, plus 2 N/A pour Passport).

### Liste d'autorisation `redirect_uri`

| IdP / client | Exacte | `.evil.com` | `/extra` | `?next=` | `http:` | `@evil.com` | sous-domaine | `:443` | casse | `/` final | `../` |
|---|---|---|---|---|---|---|---|---|---|---|---|
| oidc-provider (liste exacte) | accepté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté |
| Keycloak (liste exacte) | accepté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté | rejeté |
| Keycloak (joker `/*`) | accepté | rejeté | **accepté** | **accepté** | rejeté | rejeté | rejeté | rejeté | rejeté | **accepté** | rejeté |

### Mobile (client public, code intercepté)

| Scénario | oidc-provider | Keycloak |
|---|---|---|
| App malveillante, échange sans verifier | rejeté `invalid_grant` | rejeté `PKCE code verifier not specified` |
| App malveillante, échange avec son propre verifier | rejeté | rejeté `Code not valid` |
| App légitime, bon verifier **après** la tentative malveillante | accepté (code toujours valide) | rejeté (code invalidé) |
| Rejeu du même code avec le bon verifier | rejeté | rejeté |

### Limitation de débit

| Configuration | Statut au-delà de la limite | Signal de nouvel essai | Récupération |
|---|---|---|---|
| `@nestjs/throttler` non nommé | **429** `ThrottlerException: Too Many Requests` | **`Retry-After: 4`** (standard) + `X-RateLimit-Limit/Remaining/Reset` | 200 après 4 s |
| `@nestjs/throttler` nommé (`burst`, `sustained`) | 429 | **`Retry-After-burst: 4` uniquement, pas de `Retry-After` standard** ; `X-RateLimit-*-burst` / `-sustained` | 200 après 4 s |
| 2 instances, throttler en mémoire (limite 5) | 10 tentatives sur 12 passent | — | limite **non partagée** (×2) |
| 2 instances, rate-limiter-flexible + PostgreSQL (limite 5) | **exactement 5 passent**, puis 7 × 429 | `Retry-After: 10` | login légitime 200 après 10 s |

Journal des tentatives limitées (rate-limiter-flexible) : 7 lignes `{"event":"login_rate_limited","ip":"203.0.113.7","route":"/auth/login","retryAfterS":…}` horodatées, **0 mot de passe** retrouvé dans les journaux.

## Verdict

- **Client : openid-client 6.9.1 en direct**, avec 25 lignes d'intégration (session applicative à usage unique pour state, verifier et nonce). Il réussit tous les scénarios sur les deux IdP, il est maintenu par l'auteur d'oidc-provider (0 issue ouverte, 10 versions en 12 mois) et il vérifie lui-même l'ID token et le nonce. Sa stratégie Passport est plus courte, mais elle **n'envoie ni state ni nonce** en flux code lorsque l'IdP annonce PKCE (la protection CSRF repose sur PKCE et sur la session) et elle dépend de `passport`, sans version depuis 2023. better-auth (12 LOC) est une bonne alternative si l'on veut aussi le login local et les sessions clé en main, au prix d'une très grande surface (1 008 issues, 91 versions par an). Auth.js passe tous les tests mais montre peu d'activité (2 versions en 12 mois). Arctic est exclu : aucune version depuis mai 2025, et il ne vérifie pas l'ID token, si bien que nonce et state restent à écrire.
- **PKCE est la protection décisive contre l'interception** : un code volé (S8, mobile) est inutilisable sans le verifier, ce qu'ont confirmé les deux IdP. Limite : PKCE ne protège pas si l'attaquant contrôle le navigateur ou l'app légitime elle-même, ni si `redirect_uri` est permissif (joker Keycloak observé).
- **redirect_uri** : comparaison exacte de chaînes chez les deux IdP. Ne jamais utiliser de joker dans Keycloak : `/*` accepte un chemin, un paramètre de requête et un slash final.
- **Débit : `rate-limiter-flexible` + PostgreSQL** pour le login et l'inscription. C'est le seul candidat qui partage la limite entre instances, et le `Retry-After` est maîtrisé par le code. Si `@nestjs/throttler` est utilisé, il faut un throttler **non nommé** (ou poser soi-même `Retry-After`) : un throttler nommé n'émet que `Retry-After-<nom>`, que les clients HTTP standard ne connaissent pas. Il faut aussi un store partagé dès qu'il y a 2 instances.

## Limites

- Les IdP sont locaux et en HTTP (`allowInsecureRequests`). Google, GitHub et les autres fournisseurs réels n'ont pas été testés : leur liste de `redirect_uri` est configurée dans leur console (qui la contrôle reste à documenter).
- L'altération du verifier et du nonce passe par l'état interne de chaque bibliothèque (session, base mémoire, cookie d'un autre flux). Les cookies chiffrés d'Auth.js n'ont pas été forgés, seulement échangés entre flux.
- Le mobile a été simulé par un client public et un échange HTTP brut. Aucune app native n'a été testée (App Links, détournement réel du schéma).
- La « liste d'autorisation » testée est celle de l'IdP. La redirection applicative après login (paramètre `callbackURL`/`next`) n'a pas été couverte.
- Débit : fenêtres très courtes (4 s / 10 s) pour la durée du test, clé par IP seulement (pas de clé par compte), une seule IP simulée par en-tête de test. Le comportement en cas de panne du store (fail-closed, 503) est codé mais n'est pas testé.
- Une relance réseau unique est faite dans le pilote de test (`browser.mjs`) quand une connexion keep-alive est périmée après le redémarrage d'un serveur de test sur le même port. Une exécution antérieure avait enregistré une erreur `fetch failed` sur better-auth × Keycloak (S1), absente des deux exécutions suivantes.

## Fiche de preuve (format area-security_evidence)

- **Revendication** : un callback rejoué, non sollicité ou falsifié est rejeté ; un code intercepté (web ou mobile) est inutilisable ; seule l'URI de redirection exacte est acceptée ; au-delà de la limite, le serveur répond 429 avec `Retry-After`, sans verrouillage permanent et sans journaliser de mot de passe.
- **Reproduction** : `./run.sh` (lance Keycloak et PostgreSQL, puis les supprime à la fin).
- **Preuve observée** : `results/RESULTS.md` et `results/results.json` (motifs de rejet exacts, en-têtes HTTP, journaux).
- **Protection** : PKCE S256 imposé côté IdP, state, nonce et verifier à usage unique en session, liste exacte des `redirect_uri` côté IdP, `rate-limiter-flexible` avec store PostgreSQL partagé.
- **Vérification** : chaque attaque a un contrôle positif (S1, URI exacte, M4) qui montre que le scénario a bien été exécuté ; le client joker et le throttler en mémoire servent de contre-exemples observés.

## Reproduction

```bash
cd poc/11-auth-oidc-pkce
./run.sh      # npm ci, conteneurs poc-11-keycloak (46080) et poc-11-pg (46040), tests, scénarios, rapport
cat results/RESULTS.md
```
