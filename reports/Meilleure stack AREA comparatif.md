# Miser sur TypeScript partout et PostgreSQL seul

Au 2 décembre 2026, la stack la mieux étayée pour AREA est **TypeScript de bout en bout avec PostgreSQL comme unique service à état**. Concrètement : **React 19.3.1 + Vite 8.4.0** pour le web, **Expo SDK 58 (React Native 0.88.1)** pour Android, **NestJS 12.6.3 sur Node.js 26 LTS** pour le serveur, **Zod 4.6.7 + nestjs-zod 5.6.0** pour un contrat **OpenAPI 3.1** vérifié par **Schemathesis 4.34.4**, puis **PostgreSQL 18.7 + Drizzle 0.45.4 + pg-boss 12.40.1**, et **ni Redis ni Valkey**. Aucune de ces briques n'est la plus rapide de sa catégorie, et ce n'est pas ce qui les départage. Elles ont été retenues parce qu'elles couvrent ensemble les exigences du sujet avec le moins de services et de code. Ces exigences sont un APK produit par Docker Compose, la déduplication transactionnelle des hooks, les relances avec dead-letter, l'OIDC certifié, le WCAG AA sur deux clients et deux langues, et un contrat qui échoue dès qu'une erreur n'est pas documentée. Les benchmarks disponibles confirment que la performance ne tranche rien à l'échelle d'un projet étudiant. Le dernier round TechEmpower date de début 2025 et le projet a été archivé en mars 2026. Les benchmarks d'ORM, de files et d'outillage sont presque tous publiés par les éditeurs eux-mêmes, et se contredisent. Les arguments décisifs sont donc fonctionnels et vérifiables : le partage du client API, des schémas et des traductions entre web et mobile ; l'enfilement d'un job dans la transaction de déduplication ; une bibliothèque OIDC certifiée par l'OpenID Foundation ; un outil de contrat qui refuse les codes HTTP non déclarés. Trois éléments doivent figurer dans la section risques du dossier. **Google bloque depuis le 30 septembre 2026 l'installation d'APK de développeurs non vérifiés dans quatre pays, et étend la mesure au monde entier en 2027.** Les GitHub Actions de Trivy ont été compromises en mars 2026, ce qui impose d'épingler chaque action par SHA. Enfin, plusieurs briques retenues ont moins de deux mois (Node 26 LTS, React Flow 13) ou sont encore en 0.x (Drizzle).

## La stack retenue tient en une page

Le tableau suivant donne, pour chaque couche, le choix retenu, sa version exacte relevée le 2 décembre 2026 et les concurrents écartés. Les raisons de chaque rejet, avec leurs sources, sont détaillées dans les sections suivantes.

| Couche | Choix retenu (version, date) | Concurrents écartés |
|---|---|---|
| Framework web | React 19.3.1 (14/10/2026) | Vue 3.5.46, Svelte 5.59.2, SolidJS 2.0.4, Angular 22.3.2, Preact 11.2.0, Qwik 1.20.4, Lit 3.3.3 |
| Build web | Vite 8.4.0 (26/11/2026, Rolldown) | Rsbuild 2.3.7 / Rspack 2.3.5, Webpack 5.113.0, Parcel 2.16.4, Turbopack (Next 16.4.6) |
| Routage | React Router 8.5.3 en *data mode* (24/11/2026) | TanStack Router 1.170.46, wouter 3.13.0, mode SPA du *framework mode* |
| Données serveur | TanStack Query 5.108.4 (23/11/2026) | SWR 2.5.1, RTK Query 2.16.0, Apollo Client 4.3.8 |
| État client | Zustand 5.1.0 (06/11/2026) | Jotai 3.1.0, Redux Toolkit 2.16.0 |
| Client API généré | Orval 8.51.0 (30/11/2026) | @hey-api/openapi-ts 0.99.0, openapi-typescript 7.13.0, OpenAPI Generator, Kubb |
| Builder de workflows | Liste d'étapes sur React Aria Components 1.22.1 (09/10/2026) ; React Flow 13.0.3 en aperçu facultatif | Canvas React Flow comme éditeur principal, Rete.js 2.0.6, JointJS 4.3.4 / GoJS 4.0.6, Drawflow 0.0.60, Reaflow 5.4.1 |
| i18n | i18next 27.2.10 + react-i18next 18.0.3 | Paraglide JS 3.2.2, react-intl 12.2.3, Lingui 6.12.0, vue-i18n / svelte-i18n |
| Tests front | Vitest 5.1.2 + Playwright 1.65.2 + @axe-core/playwright 4.14.1 | Jest 30.5.2, Cypress 16.5.0, pa11y 10.0.0, Lighthouse 13.6.0 seul, IBM accessibility-checker 4.0.35 |
| Mobile | Expo SDK 58 (expo 58.1.0, react-native 0.88.1), expo-auth-session 58.0.20 | Flutter 3.50, Kotlin + Jetpack Compose, Compose Multiplatform 1.13.0, Capacitor 9.0.0, .NET MAUI 10/11, NativeScript 9.1.4, Lynx 4.2.0, Tauri 2.13.0, React Native CLI nu |
| Framework serveur | NestJS 12.6.3 (26/11/2026), adaptateur Express | Fastify 5.12.8, Hono 4.13.23, Express 5.3.0 seul, AdonisJS 7.7.2, Elysia 1.4.32, Encore.ts 1.58.10, tRPC/oRPC/ts-rest, FastAPI 0.165.0, Django 6.1.3, Spring Boot 4.2.0, ASP.NET Core 10, Go (Huma, Gin), Axum 0.8.9, Laravel 13 / Rails 8.1 |
| Runtime | Node.js 26 LTS | Node.js 22, Node.js 24, Bun 1.4.5, Deno 2.9.8 |
| Validation et contrat | Zod 4.6.7 + nestjs-zod 5.6.0 + @nestjs/swagger 12.1.3, OpenAPI 3.1 | class-validator 0.15.1, Valibot 1.5.0, ArkType 2.2.10, TypeBox 1.4.7, tsoa 7.0.0-rc.0, OpenAPI 3.2 |
| Tests de contrat | Schemathesis 4.34.4 (27/11/2026) ; Vitest 5.1.2 + Supertest côté serveur | EvoMaster 6.2.0, RESTler, Dredd, Step CI 2.8.2, Prism 5.16.0, Pact 17.1.4 |
| Base de données | PostgreSQL 18.7 | PostgreSQL 19.0, MySQL 9.7 LTS, MariaDB 11.8 LTS, MongoDB 8.2, SQLite / Turso, CockroachDB, SurrealDB |
| ORM | Drizzle ORM 0.45.4 (08/10/2026) | Kysely 0.29.9, Prisma 7.10.1 / 8.0 RC, TypeORM 1.1.3, MikroORM 7.2.13, Sequelize 6.37.8, Knex / Objection |
| File de jobs | pg-boss 12.40.1 (01/12/2026) | Graphile Worker 0.18.0, BullMQ 6.7.10, Temporal, DBOS 5.7.0, Hatchet / Inngest / Restate / Trigger.dev, Agenda 6.2.8, RabbitMQ / Kafka / NATS |
| Redis | Non : tables PostgreSQL et verrous consultatifs | Redis 8.x, Valkey 9.2.0, stockage en mémoire, tables *unlogged* pour les sessions |
| Authentification | openid-client 6.9.1 (20/11/2026) appelé depuis des guards Nest | Passport 0.7.0 comme couche obligatoire, better-auth 1.7.29, Auth.js, Lucia, Arctic, oslo, Grant 5.4.24, IdP auto-hébergés (Keycloak 26.8.2, ZITADEL 4.21.0, authentik 2026.8.7, Ory 26.2.0, Logto 1.46.0, SuperTokens, Authelia) |
| Hachage | argon2 0.45.2, Argon2id m=19456, t=2, p=1 | @node-rs/argon2 2.2.2, bcrypt 6.0.0, scrypt, PBKDF2 |
| Rate limiting | @nestjs/throttler 6.8.0 + rate-limiter-flexible 11.6.2 (stockage PostgreSQL) | Stockage en mémoire par défaut, express-rate-limit 8.7.5, limiteur de better-auth, limitation en périphérie (Traefik, nginx, Envoy) |
| SSRF | request-filtering-agent 3.3.1 sur un client `http.Agent`, redirections désactivées | ssrf-req-filter 1.1.1, contrôle DNS puis `fetch`, liste noire d'URL, filtrage réseau seul |
| Chiffrement | `node:crypto` AES-256-GCM, clé versionnée, AAD, secret monté en fichier | libsodium-wrappers 0.8.4, Tink JS 0.1.1, AWS Encryption SDK 5.0.2, pgcrypto, Vault 2.2.2 / OpenBao 2.7.3 |
| Scans | pnpm audit + OSV-Scanner 2.7.1 + Trivy 0.77.0 (épinglé par SHA) + gitleaks 8.30.1 + Renovate 45.11.1 | Snyk CLI 1.1309.0, Grype 0.122.1, Dependabot seul, TruffleHog 3.100.1 seul, Betterleaks |
| CI/CD et registre | GitHub Actions + GHCR | GitLab CI, Woodpecker 3.21.0, Jenkins 2.593, Docker Hub |
| Release | Workflow déclenché par tag + git-cliff 2.14.2 | release-please 17.11.2, semantic-release 26.0.1, changesets 3.1.0, release manuelle |
| Orchestration | Docker Compose + kind 0.33.0 | k3d 5.9.0, minikube 1.39.0, Nomad 2.1.1, Docker Swarm |
| Observabilité | Prometheus 3.16.0 + Grafana 13.3.2 + @prometheus-io/client 0.16.1 + pino 10.4.0 / nestjs-pino 5.3.2 | prom-client 15.1.3, @willsoto/nestjs-prometheus 7.0.0, VictoriaMetrics 1.157.0, SigNoz 0.152.0, pile OTel/LGTM, winston 3.19.0 |
| Monorepo | pnpm 12.25.1 workspaces + Turborepo 2.11.13 | npm workspaces, Yarn 4.19.0, Nx 24.1.0, pas d'orchestrateur de tâches |
| Lint et format | ESLint 10.16.0 + typescript-eslint + Prettier 3.10.1 | Biome 2.6.9, oxlint 1.96.0, formateur Biome seul, double configuration oxlint + ESLint |

Tous les numéros de version et dates viennent du registre npm, de PyPI ou de l'API GitHub, interrogés les 1er et 2 décembre 2026 par les notes de recherche. Une mise en garde s'impose sur les **téléchargements npm**. Entre novembre 2025 et novembre 2026, ils ont été multipliés par 2 à 35 pour presque tous les paquets, y compris `pg` (×8,7) et pg-boss (×35) ([npm downloads API](https://api.npmjs.org/downloads/point/last-month/drizzle-orm)). Une telle hausse généralisée signale une inflation de tout l'écosystème, probablement due aux installations automatisées de CI et d'agents. Les chiffres de ce rapport ne servent donc qu'à comparer des paquets **sur une même période**, jamais à mesurer une adoption absolue.

## Le client web : React gagne par l'écosystème, pas par la vitesse

### Framework web : React 19.3.1, le plus lent du peloton mais le seul à alimenter le mobile

**React 19.3.1 (14 octobre 2026) est retenu.** Sur la mesure brute, ce choix n'est pas le meilleur. D'après les résultats bruts du js-framework-benchmark (round Chrome 158, publié le 22 novembre 2026), React avec hooks met **1,79 fois** le temps du JavaScript pur, contre 1,11 pour Solid, 1,19 pour Svelte et 1,26 pour Vue. Il pèse aussi **51,4 ko compressés**, contre 4,5 à 23,3 ko pour ces trois frameworks ([results.ts](https://github.com/krausest/js-framework-benchmark/blob/master/webdriver-ts-results/src/results.ts), [release chrome158](https://github.com/krausest/js-framework-benchmark/releases/tag/chrome158)). React l'emporte pourtant pour une raison propre à AREA : il est le seul candidat qui réunit, en même temps, quatre atouts. Le premier est un écosystème dix fois plus gros que celui de son suivant (**252 millions de téléchargements hebdomadaires contre 25,7 millions pour Vue**). Le deuxième est une bibliothèque de primitives accessibles mûre (React Aria Components, 7,7 millions par semaine). Le troisième est la bibliothèque de graphes de référence (React Flow, 21 millions par semaine). Le quatrième est un frère natif, React Native avec Expo, capable de réutiliser tels quels les hooks TanStack Query, les stores Zustand, les catalogues i18next et le client OpenAPI généré ([npm react](https://www.npmjs.com/package/react), [npm vue](https://www.npmjs.com/package/vue), [npm react-aria-components](https://www.npmjs.com/package/react-aria-components), [npm @xyflow/react](https://www.npmjs.com/package/@xyflow/react)). Pour une SPA de formulaires et de listes, l'écart de rendu sur un tableau de 1 000 lignes n'est pas le goulot d'étranglement. Nolan Lawson rappelle d'ailleurs que ce benchmark mesure une charge très étroite ([Nolan Lawson](https://nolanlawson.com/2024/10/13/the-greatness-and-limitations-of-the-js-framework-benchmark/)).

| Concurrent écarté | Version (date), adoption | Raison du rejet pour AREA |
|---|---|---|
| Vue 3 | 3.5.46 (20/11/2026), 25,7 M/sem. | C'est le meilleur second : plus rapide (1,26×, Vapor 1,07× en RC), et Vue Flow vient de rejoindre xyflow. Mais sa voie mobile passe par NativeScript-Vue 3.1.3 (niche) ou Capacitor (WebView), et Headless UI pour Vue n'a publié aucune version depuis le 9 septembre 2024 ([npm @headlessui/vue](https://www.npmjs.com/package/@headlessui/vue), [npm nativescript-vue](https://www.npmjs.com/package/nativescript-vue)). |
| Svelte 5 | 5.59.2 (25/11/2026), 9,7 M/sem. | Il est performant (1,19×, 9,7 ko) et Bits UI est actif. Mais le code en runes n'est pas réutilisable par un client React Native, et Svelte Flow plafonne à 370 000 téléchargements par semaine contre 21 M pour React Flow ([npm @xyflow/svelte](https://www.npmjs.com/package/@xyflow/svelte)). |
| SolidJS | 2.0.4 (25/11/2026), 12,4 M/sem. | Il a la meilleure satisfaction du State of JS depuis cinq ans ([State of JS 2025](https://2025.stateofjs.com/en-US/libraries/front-end-frameworks/)), mais sa version 2.0 a quelques semaines et Kobalte 2.0.0 date du 28/11/2026 ([npm @kobalte/core](https://www.npmjs.com/package/@kobalte/core)). Il n'a ni portage de xyflow ni frère natif : le risque de rupture est trop élevé pour un projet de plusieurs mois. |
| Angular | 22.3.2 (01/12/2026), 8,2 M/sem. | Il a le bundle le plus lourd après React (44,7 ko, premier affichage en 159 ms) et aucun portage de xyflow. Son mobile passe par Ionic/Capacitor, c'est-à-dire une WebView, dont TalkBack annonce le conteneur et gère mal les labels ([Ionic workarounds](https://ionic.io/docs/accessibility/workarounds)). |
| Preact | 11.2.0 (06/11/2026) | Sa variante hooks mesure 1,75×, donc pas plus rapide que React en pratique. Les bibliothèques React passent par `preact/compat`, et React Native ne peut pas l'utiliser ([results.ts](https://github.com/krausest/js-framework-benchmark/blob/master/webdriver-ts-results/src/results.ts)). |
| Qwik | 1.20.4 (09/11/2026) ; v2 encore en 2.0.0-rc.5 | Il est conçu pour la résumabilité SSR, sans intérêt pour une SPA séparée. Il a le pire score du panel (3,01×), sa v2 est en RC depuis plus d'un an, et le State of JS 2025 dit qu'il « continue de perdre des places » ([npm @qwik.dev/core](https://www.npmjs.com/package/@qwik.dev/core), [State of JS 2025](https://2025.stateofjs.com/en-US/libraries/front-end-frameworks/)). |
| Lit | 3.3.3 (14/05/2026) | Il n'a publié aucune version depuis six mois et demi ([npm lit](https://www.npmjs.com/package/lit)) et ne dispose d'aucune bibliothèque de primitives accessibles comparable à React Aria. |

### Build : Vite 8.4.0, parce que Vitest et les plugins en dépendent

**Vite 8.4.0 (26 novembre 2026)** repose depuis mars 2026 sur Rolldown, un bundler écrit en Rust. L'équipe Vite annonce des builds de production 10 à 30 fois plus rapides qu'avec Rollup, et cite le cas de Linear, passé de 46 s à 6 s ([annonce Vite 8](https://vite.dev/blog/announcing-vite8.html)). Les mesures indépendantes sont plus modestes : environ 5 fois plus rapide sur une application Vue (34 s vers 7 s) ([certificates.dev](https://certificates.dev/blog/migrating-to-vite-8-rolldown)). Sur une SPA d'une cinquantaine de composants, la différence entre outils se compte en secondes. Ce qui tranche, c'est que **Vitest (178 M/sem.) partage la configuration et le pipeline de Vite**, et que l'outil totalise 270 M de téléchargements par semaine ([npm vite](https://www.npmjs.com/package/vite), [npm vitest](https://www.npmjs.com/package/vitest)).

| Concurrent écarté | Version (date), adoption | Raison du rejet pour AREA |
|---|---|---|
| Rsbuild / Rspack | 2.3.7 / 2.3.5 (01/12/2026), 2,6 M et 11,5 M/sem. | Il offre une vitesse Rust comparable, mais son intérêt principal est la compatibilité avec les configurations webpack, inutile sur un projet neuf. Il a environ 100 fois moins de téléchargements que Vite ([npm @rsbuild/core](https://www.npmjs.com/package/@rsbuild/core)). |
| Webpack | 5.113.0 (19/11/2026), 70 M/sem. | Le State of JS le décrit comme « impopulaire mais le plus utilisé » ([heise](https://heise.de/-11171168)) : c'est un outil d'héritage, plus lent et plus verbeux. |
| Parcel | 2.16.4 (02/02/2026), 387 000/sem. | Il n'a publié aucune version depuis dix mois ([npm parcel](https://www.npmjs.com/package/parcel)). |
| Turbopack | intégré à next 16.4.6 (09/11/2026) | Il n'existe aucun paquet autonome pour une SPA, et il impose Next.js, un framework full-stack ([npm next](https://www.npmjs.com/package/next)). |

### Routage, données et état : la couche partagée avec le mobile

**React Router 8.5.3 (24 novembre 2026) est retenu en *data mode*** (`createBrowserRouter`). Le « mode SPA » de React Router appartient au *framework mode* : il rend la route racine côté serveur au moment du build et exige `@react-router/node` ([React Router SPA](https://reactrouter.com/how-to/spa)), ce qu'un correcteur pourrait assimiler à un framework full-stack. **TanStack Query 5.108.4** (84 M/sem.) gère les données serveur et **Zustand 5.1.0** (88,5 M/sem.) l'état client. Dans le benchmark krausest, Zustand n'ajoute presque rien au coût CPU des hooks : 1,89× contre 1,79× ([results.ts](https://github.com/krausest/js-framework-benchmark/blob/master/webdriver-ts-results/src/results.ts)). Le client API est généré par **Orval 8.51.0 (30 novembre 2026)**, en semver stable. Dans un comparatif de 2026, c'est le seul générateur noté « bon » à la fois pour les hooks TanStack Query, les schémas Zod et les mocks MSW ([comparatif nyaomaru](https://dev.to/nyaomaru/which-openapi-codegen-should-you-choose-openapi-typescript-vs-hey-api-vs-orval-vs-kubb-100p)). Le code généré repose sur `fetch` : il tourne donc tel quel dans React Native, ce qui en fait le plus gros gain de partage du projet. Orval refuse les documents OpenAPI 3.2 ([API Evangelist](https://apievangelist.com/2026/10/09/a-year-after-openapi-3-2-most-api-tooling-cannot-read-it/)), mais c'est sans effet ici puisque le contrat est émis en 3.1.

| Concurrent écarté | Version (date), adoption | Raison du rejet pour AREA |
|---|---|---|
| TanStack Router | 1.170.46 (22/10/2026), 28,4 M/sem. | C'est un très bon routeur, avec des paramètres de recherche typés. Mais le routeur n'est pas partagé avec le mobile (React Native a sa propre navigation), et React Router a 2,7 fois plus d'utilisateurs ([npm @tanstack/react-router](https://www.npmjs.com/package/@tanstack/react-router)). Le choix entre les deux est serré. |
| wouter | 3.13.0 (30/09/2026), 2,6 M/sem. | Il est minimaliste et n'a pas de chargement de données intégré ([npm wouter](https://www.npmjs.com/package/wouter)). |
| SWR | 2.5.1 (12/08/2026), 24,3 M/sem. | Il couvre moins de besoins (mutations, devtools, mises à jour optimistes) et n'a publié aucune version depuis août ([npm swr](https://www.npmjs.com/package/swr)). |
| RTK Query | @reduxjs/toolkit 2.16.0 (29/11/2026) | Il impose Redux, une charge conceptuelle inutile pour quelques écrans ([npm @reduxjs/toolkit](https://www.npmjs.com/package/@reduxjs/toolkit)). |
| Apollo Client | 4.3.8 (09/11/2026) | Il ne sert que pour GraphQL, alors que le sujet impose une API décrite en OpenAPI ([npm @apollo/client](https://www.npmjs.com/package/@apollo/client)). |
| Jotai | 3.1.0 (01/12/2026), 10 M/sem. | Le modèle atomique est valable, mais Zustand est 9 fois plus utilisé pour un besoin identique ([npm jotai](https://www.npmjs.com/package/jotai)). |
| @hey-api/openapi-ts | 0.99.0 (22/06/2026), 7,3 M/sem. | Il est encore en 0.x, avec des ruptures possibles entre versions mineures, et n'a rien publié depuis cinq mois. Ses clients ignorent la méthode `QUERY` de la 3.2 ([npm](https://www.npmjs.com/package/@hey-api/openapi-ts), [API Evangelist](https://apievangelist.com/2026/10/09/a-year-after-openapi-3-2-most-api-tooling-cannot-read-it/)). |
| openapi-typescript | 7.13.0 (11/02/2026) | Il ne génère que des types et ne produit pas de hooks TanStack Query sans paquet supplémentaire ([comparatif nyaomaru](https://dev.to/nyaomaru/which-openapi-codegen-should-you-choose-openapi-typescript-vs-hey-api-vs-orval-vs-kubb-100p)). |

### Builder et accessibilité : une liste d'étapes, pas un canvas

C'est la couche où l'écart avec un choix « par défaut » est le plus net. **Le critère WCAG 2.2 SC 2.5.7 (niveau AA) exige que toute action réalisée par glisser-déposer soit aussi faisable avec un pointeur simple, sans glisser** ([W3C Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)). React Flow rend nœuds et arêtes focusables, déplace les nœuds avec les flèches, annonce les mouvements dans une région `aria-live` et permet de traduire ses libellés. Il propose aussi la connexion par deux tapotements (`connectOnClick`). En revanche, **sa documentation ne décrit aucun moyen de créer une connexion au clavier**, et l'éditeur se contente d'affirmer qu'il « peut aider » à respecter le WCAG 2.1 AA ([React Flow accessibility](https://reactflow.dev/learn/advanced-use/accessibility), [issue xyflow #1033](https://github.com/xyflow/xyflow/issues/1033)). Le cas de n8n illustre ce qu'il en coûte : sur son forum, un utilisateur aveugle décrit l'éditeur canvas comme impossible à utiliser au lecteur d'écran ([forum n8n](https://community.n8n.io/t/accessibility-compliance-issues-for-blind-people-using-screen-reader/248003)). Or le modèle d'AREA est une chaîne linéaire avec au plus une condition à deux branches. C'est donc une liste avec au plus une bifurcation, pas un graphe arbitraire. **Une liste ordonnée de cartes d'étapes construite avec React Aria Components 1.22.1** satisfait les critères 2.1.1 et 2.5.7 par construction. Elle s'appuie sur des boutons « Ajouter une étape » et « Monter / Descendre », une carte « Condition » qui se divise en deux sous-listes étiquetées, et un `ComboBox` pour insérer `{{ trigger.subject }}`. **React Flow 13.0.3** (23 novembre 2026, MIT) peut rester en aperçu visuel en lecture seule, ses libellés d'accessibilité traduits par `ariaLabelConfig`. Radix Primitives ou Base UI 1.9.0 seraient des primitives acceptables. React Aria est retenu parce qu'il documente le `ComboBox` dont le mapping de clés a besoin, et qu'une seule bibliothèque de primitives suffit.

| Concurrent écarté | Version (date), maintenance | Raison du rejet pour AREA |
|---|---|---|
| React Flow comme éditeur principal | @xyflow/react 13.0.3 (23/11/2026), 21 M/sem. | Il n'offre aucune création de connexion au clavier documentée, et la version 13 n'ajoute aucune fonction d'accessibilité ([CHANGELOG](https://github.com/xyflow/xyflow/blob/main/packages/react/CHANGELOG.md)). Il permet aussi de dessiner des cycles et des fusions que le serveur devrait rejeter. |
| Rete.js | 2.0.6 (30/06/2025), 118 000/sem. | Il n'a publié aucune version npm depuis 17 mois et ne documente pas d'accessibilité ([npm rete](https://www.npmjs.com/package/rete)). |
| JointJS / GoJS | 4.3.4 (27/10/2026) / 4.0.6 (27/11/2026) | Leurs fonctions avancées relèvent d'offres commerciales (JointJS+, licence GoJS), et ils sont orientés diagrammes SVG ou canvas ([npm @joint/core](https://www.npmjs.com/package/@joint/core), [npm gojs](https://www.npmjs.com/package/gojs)). Les licences n'ont pas été revérifiées. |
| Drawflow | 0.0.60 (03/09/2024) | Il est de fait abandonné : aucune version depuis plus de deux ans et 274 issues ouvertes ([GitHub Drawflow](https://github.com/jerosoler/Drawflow)). |
| Reaflow | 5.4.1 (08/04/2025) | Il n'a publié aucune version depuis 20 mois ([npm reaflow](https://www.npmjs.com/package/reaflow)). |

### Internationalisation : i18next, la seule à tourner telle quelle sur le mobile

**i18next 27.2.10 et react-i18next 18.0.3** (35,6 M et 26,3 M/sem.) sont retenus. La même API et les mêmes fichiers JSON servent sans changement dans React Native, ce qui donne un seul catalogue pour les deux clients, libellés d'accessibilité compris ([npm i18next](https://www.npmjs.com/package/i18next), [npm react-i18next](https://www.npmjs.com/package/react-i18next)).

| Concurrent écarté | Version (date), adoption | Raison du rejet pour AREA |
|---|---|---|
| Paraglide JS | 3.2.2 (10/11/2026), 1,3 M/sem. | Sa propre page de montée en charge indique qu'avec deux langues, il ne devient plus léger qu'i18next **au-delà d'environ 1 250 messages**. AREA en comptera quelques centaines ([inlang scaling](https://inlang.com/m/gerre34r/library-inlang-paraglideJs/scaling)). |
| react-intl (FormatJS) | 12.2.3 (01/12/2026), 4,5 M/sem. | Son atout, l'ICU complet, est déjà accessible à i18next via `i18next-icu`. Il compte 8 fois moins d'utilisateurs ([npm react-intl](https://www.npmjs.com/package/react-intl)). |
| Lingui | @lingui/core 6.12.0 (03/11/2026), 2,6 M/sem. | Il impose une étape de compilation des catalogues, et sa compatibilité avec React Native n'a pas été vérifiée ([npm @lingui/core](https://www.npmjs.com/package/@lingui/core)). |
| svelte-i18n / vue-i18n | 4.0.1 (21/10/2024) / 11.4.24 | Ils sont liés à des frameworks écartés, et svelte-i18n n'a rien publié depuis deux ans ([npm svelte-i18n](https://www.npmjs.com/package/svelte-i18n)). |

### Tests front et audit : Vitest, Playwright et axe, puis un audit manuel

**Vitest 5.1.2** est désormais trois fois plus téléchargé que Jest 30.5.2 (178 M contre 57,5 M par semaine). **Playwright 1.65.2** sert aussi de support à **@axe-core/playwright 4.14.1** (26 M/sem.) pour bloquer la CI sur les violations graves ([npm vitest](https://www.npmjs.com/package/vitest), [npm jest](https://www.npmjs.com/package/jest), [npm @axe-core/playwright](https://www.npmjs.com/package/@axe-core/playwright)). L'automatisation ne suffit pas pour l'audit exigé. Le chiffre le plus favorable, publié par l'éditeur d'axe lui-même, est que les tests automatiques détectent **57,38 % des problèmes en volume**, sur plus de 2 000 audits ([Deque](https://www.deque.com/blog/automated-testing-study-identifies-57-percent-of-digital-accessibility-issues)). L'audit commité doit donc ajouter un passage clavier, NVDA, TalkBack, un zoom à 200 et 400 % et un *reflow* à 320 px.

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| Jest | 30.5.2 (18/09/2026) | Il demande une configuration de transformation séparée pour une application Vite en ESM, et n'est plus le défaut de NestJS 12 ([NestJS Testing](https://docs.nestjs.com/fundamentals/testing)). |
| Cypress | 16.5.0 (01/12/2026), 7 M/sem. | Ce serait un second exécuteur de tests, et son intégration axe pèse bien moins que celle de Playwright (26 M/sem.) ([npm cypress](https://www.npmjs.com/package/cypress)). |
| pa11y | 10.0.0 (28/08/2026), 313 000/sem. | Il apporte un second avis utile, mais ne remplace pas axe dans les tests de bout en bout ([npm pa11y](https://www.npmjs.com/package/pa11y)). |
| Lighthouse seul | 13.6.0 (27/10/2026) | Il donne un score global et non des assertions par parcours ; on peut le garder comme indicateur ([npm lighthouse](https://www.npmjs.com/package/lighthouse)). |
| IBM accessibility-checker | 4.0.35 (13/11/2026) | C'est un moteur de règles alternatif, utile en complément mais redondant comme outil principal ([npm accessibility-checker](https://www.npmjs.com/package/accessibility-checker)). |

## Le mobile : Expo SDK 58 partage le code sans passer par une WebView

**Expo SDK 58 (publié le 15 octobre 2026, paquet expo 58.1.0) avec React Native 0.88.1 est retenu.** Le SDK active R8 par défaut en release, livre `expo-modules-core` précompilé pour Android et est compatible AGP 9 ([Expo SDK 58](https://expo.dev/changelog/sdk-58.md)). Trois faits le départagent. D'abord, React Native associe ses props d'accessibilité à de vraies vues Android : `aria-live` pour annoncer l'activation d'un workflow, `accessibilityState`, et les actions `expand`, `collapse` et `longpress` propres à Android ([React Native accessibility](https://reactnative.dev/docs/accessibility)). TalkBack voit donc des widgets natifs. Ensuite, **expo-auth-session 58.0.20** est maintenu par Expo et versionné avec le SDK. Il implémente le code d'autorisation avec PKCE et sait charger la découverte OIDC à l'exécution (`useAutoDiscovery(issuer)`). C'est indispensable puisque l'adresse du serveur se configure dans l'application ([Expo AuthSession v58](https://docs.expo.dev/versions/v58.0.0/sdk/auth-session.md)). Enfin, seules les stacks TypeScript partagent les couches sans interface avec le web : client Orval, schémas Zod, catalogues i18next et hooks TanStack Query. Or TypeScript est utilisé par 43,6 % des répondants du Stack Overflow Survey 2025, contre 10,8 % pour Kotlin et 5,9 % pour Dart ([SO Survey 2025](https://survey.stackoverflow.co/2025/technology/)). Le partage s'arrête à l'interface : les hooks React Aria dépendent du DOM. La performance ne départage pas les candidats. Le seul benchmark méthodique trouvé (SynergyBoat, voir plus bas) mesure 115 à 120 images par seconde pour les trois options principales.

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| Flutter | 3.50 (11/11/2026, Dart 3.14) | Il ne partage avec le web que le fichier OpenAPI, au prix d'une nouvelle langue (Dart). La 3.50 déprécie `material.dart` et les délégués `flutter_localizations` : un projet démarré en décembre 2026 bâtirait son i18n sur une API en migration ([Flutter 3.50](https://flutter.dev/blog/whats-new-in-flutter-3-50)). L'image Docker de référence est gelée depuis mai 2026 ([cirruslabs/docker-images-flutter](https://github.com/cirruslabs/docker-images-flutter)). |
| Kotlin + Jetpack Compose | Kotlin 2.4.21 (08/10/2026) | Il offre la meilleure fidélité native et l'image de build la plus légère. Mais aucune ligne n'est partagée et il faut une nouvelle langue ; dans le seul benchmark méthodique, son seul avantage chiffré est la taille du binaire (13,3 Mo contre 52,1 Mo) ([JetBrains/kotlin](https://github.com/JetBrains/kotlin/releases), [SynergyBoat](https://www.synergyboat.com/blog/flutter-vs-react-native-vs-native-performance-benchmark-2025)). |
| Compose Multiplatform | 1.13.0 (01/12/2026) | Il est stable sur iOS depuis la 1.8.0, mais il est en Kotlin : même rejet que Compose ([CMP 1.8.0](https://blog.jetbrains.com/kotlin/2025/05/compose-multiplatform-1-8-0-released-compose-multiplatform-for-ios-is-stable-and-production-ready/)). |
| Capacitor / Ionic | 9.0.0 (30/11/2026) | Il réutilise le plus de code, mais il a le pire bilan TalkBack : le conteneur WebView est annoncé et le focus se perd au changement de route ([Ionic workarounds](https://ionic.io/docs/accessibility/workarounds)). Son plugin OAuth communautaire en est à 7.1.0, deux versions majeures derrière le cœur ([generic-oauth2](https://github.com/capacitor-community/generic-oauth2)). |
| .NET MAUI | 10 (fin de support 11/05/2027), tag 11.0.10 | Il est écrit en C#, et chaque version majeure n'est supportée qu'environ 18 mois : MAUI 10 perdrait son support en mai 2027 ([politique MAUI](https://dotnet.microsoft.com/en-us/platform/support/policy/maui)). |
| NativeScript | 9.1.4 (13/11/2026) | Il est actif mais de niche, et ses plugins OAuth n'ont pas été évalués ([GitHub NativeScript](https://github.com/NativeScript/NativeScript)). |
| Lynx | 4.2.0 (27/10/2026) | Il n'est open source que depuis mars 2025, publie une version par mois et a sorti une v4 en 2026 : trop jeune ([Lynx roadmap 2026](https://lynxjs.org/blog/lynx-open-source-roadmap-2026)). |
| Tauri mobile | 2.13.0 (28/11/2026) | Il n'a pas de plugin OAuth mobile officiel, son cœur est en Rust, et ses 113 000 étoiles viennent surtout du desktop ([tauri-plugin-auth-session](https://docs.rs/crate/tauri-plugin-auth-session/0.2.2)). |
| React Native CLI nu | react-native-app-auth 9.1.0 | Il perd `expo-auth-session`, les config plugins et `prebuild`, précisément ce qui rend le build reproductible. react-native-app-auth dépend d'AppAuth-Android, dont le dernier commit date de mars 2026 ([AppAuth-Android](https://github.com/openid/AppAuth-Android)). |

**Le build reproductible sans compte en ligne** suit une procédure précise : `npx expo prebuild -p android --clean`, puis `./gradlew assembleRelease`, dans l'image `reactnativecommunity/react-native-android` v22.0 (8 octobre 2026), épinglée par digest. Cette image précharge le wrapper Gradle pour les conteneurs éphémères ([react-native-community/docker-android](https://github.com/react-native-community/docker-android)). La commande `eas build --local` est exclue : elle exige `eas login` ou un `EXPO_TOKEN`, contacte les serveurs d'Expo et ignore les versions d'outils fixées dans `eas.json` ([Expo local builds](https://docs.expo.dev/build-reference/local-builds/)). Android refuse d'installer un APK non signé ([Android app signing](https://developer.android.com/studio/publish/app-signing)). Le Compose doit donc monter un keystore de démonstration dédié, qui permet des mises à jour par-dessus une version installée. La redirection OAuth suit RFC 8252 : navigateur système et PKCE obligatoire pour un client public ([RFC 8252](https://www.rfc-editor.org/rfc/rfc8252)). Elle suit aussi RFC 9700 : comparaison exacte des URI de redirection ([RFC 9700](https://www.rfc-editor.org/rfc/rfc9700)). Cela couvre l'exigence de SEC-AUTH, qui veut les mêmes protections sur le login mobile.

## Le serveur : NestJS 12 tient, Schemathesis rend le contrat exécutoire

### Framework serveur : NestJS 12.6.3, pour l'injection de dépendances et l'écosystème

**NestJS 12.6.3 (26 novembre 2026, 23,4 M/sem.)** reste le meilleur compromis pour AREA. Le sujet impose des types de nœuds « enregistrés au démarrage, isolés de la logique d'exécution », et une commande qui n'ajoute qu'un fichier et son enregistrement (ENG-EXT). Le système de modules et l'injection de dépendances de NestJS fournissent exactement ce registre. La version 12, sortie le 27 août 2026, accepte nativement Zod, Valibot et ArkType via Standard Schema, et fait de Vitest le défaut ([NestJS v12.0.0](https://github.com/nestjs/nest/releases/tag/v12.0.0), [npm @nestjs/core](https://www.npmjs.com/package/@nestjs/core)). Sa faiblesse est le débit brut. Dans le dernier round TechEmpower (R23), NestJS sur Express sert 192 742 requêtes JSON par seconde (rang 397) contre 768 799 sur l'adaptateur Fastify ([TFB R23 raw](https://www.techempower.com/benchmarks/results/round23/ph.json)). Même son pire chiffre, 5 384 mises à jour par seconde, dépasse de deux à trois ordres de grandeur la charge d'un serveur qui interroge des API tierces pour quelques centaines d'utilisateurs. **L'adaptateur Express par défaut est conservé** pour une raison documentée. Avec Fastify 5.12.1 et plus, qu'installe `@nestjs/platform-fastify` v12, un `trustProxy` numérique ne fait confiance à aucun proxy, si bien que le throttler compte tous les clients derrière le proxy comme un seul ([docs NestJS rate limiting](https://raw.githubusercontent.com/nestjs/docs.nestjs.com/master/content/security/rate-limiting.md)).

| Concurrent écarté | Version (date), adoption | Raison du rejet pour AREA |
|---|---|---|
| Fastify | 5.12.8 (02/11/2026), 22,6 M/sem. | Il est 4 fois plus rapide en JSON, mais n'a ni injection de dépendances ni modules : le registre de connecteurs serait à écrire à la main. Il reste accessible *via* NestJS ([npm fastify](https://www.npmjs.com/package/fastify)). |
| Hono | 4.13.23 (26/11/2026) + @hono/zod-openapi 1.6.3 | Son approche « contrat d'abord » est excellente, mais il n'a pas d'injection de dépendances et la validation des réponses n'est pas documentée ([honojs zod-openapi](https://github.com/honojs/middleware/tree/main/packages/zod-openapi)). |
| Express 5 seul | 5.3.0 (09/10/2026) | C'est la base que NestJS enveloppe déjà, sans schéma ni OpenAPI, et le plus faible en JSON sous Node (rang 384) ([TFB R23](https://www.techempower.com/benchmarks/results/round23/ph.json)). |
| AdonisJS | 7.7.2 (30/11/2026), 336 000/sem. | Il est 70 fois moins utilisé que NestJS, absent de TFB, et son OpenAPI passe par des tiers ([npm @adonisjs/core](https://www.npmjs.com/package/@adonisjs/core)). |
| Elysia | 1.4.32 (11/11/2026) | Il est lié à Bun, que NestJS et OpenTelemetry ne supportent pas officiellement ([Strapi blog](https://strapi.io/blog/bun-vs-nodejs-performance-comparison-guide)). |
| Encore.ts | 1.58.10, 37 800/sem. | Sa chaîne d'outils est couplée à une plateforme, et il est trop marginal pour être défendu devant un jury ([npm encore.dev](https://www.npmjs.com/package/encore.dev)). |
| tRPC / oRPC / ts-rest | 11.35.2 / 1.17.3 / 3.52.1 (04/03/2025) | tRPC ne produit pas de contrat REST OpenAPI comme artefact principal, oRPC est jeune (novembre 2024) et ts-rest est inactif depuis 21 mois ([npm @ts-rest/core](https://www.npmjs.com/package/@ts-rest/core)). |
| FastAPI | 0.165.0 (18/11/2026) | Il documente automatiquement les erreurs 422, mais il est en Python : aucun type partagé avec les clients TypeScript. Il est toujours en 0.x ([PyPI fastapi](https://pypi.org/project/fastapi/), [FastAPI responses](https://fastapi.tiangolo.com/advanced/additional-responses/)). |
| Django / DRF / Ninja | 6.1.3 / 3.18.3 / 1.8.0 | Il est en Python et se trouve dans le dernier tiers de TFB (rang 453 sur une requête) ([TFB R23](https://www.techempower.com/benchmarks/results/round23/ph.json)). |
| Spring Boot | 4.2.0 (19/11/2026) | Il est très mûr, mais impose Java et une empreinte mémoire plus lourde, et Spring Security n'apparaît pas dans la liste des implémentations certifiées OpenID ([openid.net](https://openid.net/developers/certified-openid-connect-implementations/)). |
| ASP.NET Core | 10.0.15 LTS (support jusqu'au 14/11/2028) | C'est le meilleur candidat hors TypeScript (OpenAPI officiel, rang 55 en JSON), écarté uniquement pour la langue (C#) ([politique .NET](https://dotnet.microsoft.com/en-us/platform/support/policy/dotnet-core)). |
| Go (Huma, Gin, Echo, Chi) | Huma 2.41.0, Gin 1.12.0 | Huma produit des erreurs RFC 9457 et de l'OpenAPI 3.1, mais la seule bibliothèque OIDC Go certifiée est zitadel/oidc, et la langue diffère de celle des clients ([openid.net](https://openid.net/developers/certified-openid-connect-implementations/)). |
| Rust / Axum | 0.8.9 (14/04/2026) | Il est encore en 0.x, avec la courbe d'apprentissage la plus raide ([axum releases](https://github.com/tokio-rs/axum/releases)). |
| Laravel / Rails | 13.45.0 / 8.1.4.1 | Ils sont dans les derniers rangs de TFB (Laravel 499ᵉ en JSON) et leur OpenAPI passe par des outils tiers ([TFB R23](https://www.techempower.com/benchmarks/results/round23/ph.json)). |

### Runtime : Node.js 26 LTS, la fenêtre de support la plus longue

**Node.js 26 « Lithium » est en Active LTS depuis le 28 octobre 2026 et reste supporté jusqu'au 30 avril 2029.** NestJS 12 recommande « la dernière Active LTS », et Expo SDK 58 accepte Node 26 ([nodejs/Release schedule](https://github.com/nodejs/Release/blob/main/schedule.json), [NestJS v12.0.0](https://github.com/nestjs/nest/releases/tag/v12.0.0), [Expo SDK 58](https://expo.dev/changelog/sdk-58.md)). Un seul runtime sert donc au serveur, au build web et au build de l'APK. La version de correctif exacte doit être relevée au moment d'épingler l'image : la dernière vue dans les sources est 26.13.0, utilisée par le benchmark Drizzle ([drizzle benchmarks](https://orm.drizzle.team/benchmarks)).

| Concurrent écarté | Version, cycle | Raison du rejet pour AREA |
|---|---|---|
| Node.js 22 | Maintenance LTS, fin de vie le 30/04/2027 | Un projet soutenu au printemps 2027 tournerait sur un runtime en fin de vie ([schedule.json](https://github.com/nodejs/Release/blob/main/schedule.json)). |
| Node.js 24 | Maintenance depuis le 20/10/2026, fin de vie le 30/04/2028 | C'est un repli prudent et acceptable, mais il ne reçoit plus que des correctifs et sa fenêtre est plus courte d'un an ([schedule.json](https://github.com/nodejs/Release/blob/main/schedule.json)). |
| Bun | 1.4.5 (19/11/2026) | `async_hooks.createHook` n'est qu'un bouchon (cela casse une partie de l'instrumentation APM et OpenTelemetry), `node:test` est partiel, et NestJS ne le supporte pas officiellement. Son gain de 1,8× en JSON est sans objet pour une charge limitée par les entrées-sorties ([Bun Node compat](https://bun.com/docs/runtime/nodejs-compat)). |
| Deno | 2.9.8 (21/10/2026) | Il passe « plus de 75 % » de la suite de tests de Node, sans aucune mention de NestJS ni de pg-boss ([Deno Node compat](https://docs.deno.com/runtime/fundamentals/node/)). |

### Validation et contrat OpenAPI : Zod comme source unique, OpenAPI 3.1

**Zod 4.6.7 (432 M/sem.) avec nestjs-zod 5.6.0 et @nestjs/swagger 12.1.3** forme la source unique de vérité. Un même schéma valide les requêtes, sérialise les réponses, documente l'OpenAPI et exporte le JSON Schema qui alimente `about.json` et la validation des nœuds à la sauvegarde ([npm zod](https://www.npmjs.com/package/zod), [nestjs-zod](https://github.com/BenLorantfy/nestjs-zod)). Deux pièges sont documentés. **Ni @nestjs/swagger ni nestjs-zod ne documentent automatiquement les réponses 4xx** ([NestJS CLI plugin](https://docs.nestjs.com/openapi/cli-plugin)) : il faut un schéma `ErrorResponse` commun et un décorateur composite qui déclare 400, 401, 403, 404 et 429. Par ailleurs, **@nestjs/swagger écrit de l'OpenAPI 3.0 par défaut** : il faut donc demander explicitement la 3.1. La 3.2 est à éviter, car un an après sa sortie, Spectral, Orval et OpenAPI Generator la rejettent ([API Evangelist](https://apievangelist.com/2026/10/09/a-year-after-openapi-3-2-most-api-tooling-cannot-read-it/)). L'interface consultable exigée par le sujet peut être servie par @scalar/api-reference 1.86.1 ([npm](https://www.npmjs.com/package/@scalar/api-reference)).

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| class-validator | 0.15.1 (26/02/2026) | Il est en maintenance lente, et le shim de documentation crée deux sources de vérité, l'une à l'exécution et l'autre dans la documentation ([NestJS CLI plugin](https://docs.nestjs.com/openapi/cli-plugin), [npm](https://www.npmjs.com/package/class-validator)). |
| Valibot | 1.5.0 (09/09/2026) | Son avantage, des bundles plus légers, ne profite qu'au navigateur. Son pont vers l'OpenAPI de NestJS est moins mûr ([npm valibot](https://www.npmjs.com/package/valibot)). |
| ArkType | 2.2.10 (18/11/2026), 3 M/sem. | Même limite d'intégration OpenAPI dans NestJS ([npm arktype](https://www.npmjs.com/package/arktype)). |
| TypeBox | 1.4.7 (12/11/2026) | Le paquet vient d'être renommé (l'ancien @sinclair/typebox est en 0.34), et il n'a pas d'intégration NestJS documentée ([npm typebox](https://www.npmjs.com/package/typebox)). |
| tsoa | 7.0.0-rc.0 (15/11/2026) | Il est en release candidate et double le système de contrôleurs de NestJS ([npm tsoa](https://www.npmjs.com/package/tsoa)). |
| OpenAPI 3.2 | 3.2.1 (10/09/2026) | La moitié de l'outillage la rejette ou ignore ses ajouts, notamment Orval, Spectral et OpenAPI Generator ([API Evangelist](https://apievangelist.com/2026/10/09/a-year-after-openapi-3-2-most-api-tooling-cannot-read-it/)). |

### Tests de contrat : Schemathesis, parce qu'il refuse les codes non déclarés

**Schemathesis 4.34.4 (27 novembre 2026)** est retenu parce que son contrôle `status_code_conformance`, actif par défaut, échoue sur **tout code HTTP non documenté pour l'opération**. Cela traduit littéralement l'exigence « des tests prouvent que la description OpenAPI correspond à l'implémentation », erreurs comprises. Il vérifie aussi les corps de réponse, les en-têtes, l'acceptation de requêtes invalides, les 5xx et le contournement d'authentification (`ignored_auth`) ([Schemathesis checks](https://schemathesis.readthedocs.io/en/stable/reference/checks/), [PyPI schemathesis](https://pypi.org/project/schemathesis/)). Dans la comparaison académique de Zhang et Arcuri (ACM TOSEM 2023, sept outils), seuls EvoMaster et Schemathesis dépassent 50 % de couverture de lignes en moyenne ([arXiv 2205.05325](https://arxiv.org/pdf/2205.05325)). Les tests unitaires et d'intégration du serveur passent par Vitest 5.1.2 et Supertest, défaut de NestJS 12 ([NestJS Testing](https://docs.nestjs.com/fundamentals/testing)).

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| EvoMaster | 6.2.0 (15/09/2026) | Son mode boîte blanche, le plus efficace, exige une instrumentation JVM : un serveur Node n'a accès qu'à la boîte noire ([EvoMaster](https://github.com/EMResearch/EvoMaster/releases), [arXiv 2309.08360](https://arxiv.org/pdf/2309.08360)). |
| RESTler | aucune release GitHub, dernier push 10/06/2026 | Il cible surtout les 5xx et les fuites de ressources, et son activité est faible ([microsoft/restler-fuzzer](https://github.com/microsoft/restler-fuzzer)). |
| Dredd | archivé le 08/11/2024 | Le projet est mort ([apiaryio](https://github.com/apiaryio)). |
| Step CI | 2.8.2 (10/06/2024) | Il est en sommeil depuis août 2024 ([stepci](https://github.com/stepci/stepci)). |
| Prism | 5.16.0 (17/07/2026) | C'est un serveur de mock et un proxy de validation, pas un générateur de cas de test ([stoplightio/prism](https://github.com/stoplightio/prism/releases)). |
| Pact | 17.1.4 (07/09/2026) | Il teste des contrats pilotés par le consommateur, nécessite un broker et fait doublon avec l'OpenAPI quand l'équipe possède les deux côtés ([npm @pact-foundation/pact](https://www.npmjs.com/package/@pact-foundation/pact)). |

## Les données : un seul PostgreSQL remplace la file, le cache et les verrous

### Base de données : PostgreSQL 18.7, pour ses fonctions et non pour sa popularité

**PostgreSQL 18.7** (ligne 18 sortie le 25 septembre 2025, supportée jusqu'au 14 novembre 2030) est le seul moteur open source qui réunit tout ce qu'AREA utilise. On y trouve le DDL transactionnel (une migration ratée s'annule entièrement), `INSERT ... ON CONFLICT (cible) DO NOTHING RETURNING` pour la déduplication des hooks et les index uniques partiels. S'y ajoutent JSONB avec GIN, `SKIP LOCKED` pour réclamer les jobs, LISTEN/NOTIFY, les verrous consultatifs et les tables *unlogged* ([PostgreSQL versioning](https://www.postgresql.org/support/versioning/), [wiki Transactional DDL](https://wiki.postgresql.org/wiki/Transactional_DDL_in_PostgreSQL:_A_Competitive_Analysis), [PostgreSQL 18 locking](https://www.postgresql.org/docs/18/explicit-locking.html)). C'est aussi la base la plus utilisée par les développeurs professionnels (**58,2 %** au Stack Overflow Survey 2025), et celle qui a le plus progressé sur DB-Engines au premier semestre 2026 (+21,97 points) ([SO Survey 2025](https://survey.stackoverflow.co/2025/technology), [Redgate / DB-Engines](https://www.red-gate.com/de/our-company/newsroom/press-releases/db-engines-postgresql-leads-h1-2026-database-growth-as-data-platforms-gain-momentum/)).

| Concurrent écarté | Version (date), licence | Raison du rejet pour AREA |
|---|---|---|
| PostgreSQL 19 | 19.0 (19/11/2026) | Il n'a que deux semaines, et aucune note de version d'ORM consultée ne le mentionne. On le garde comme chemin de mise à jour pour `ON CONFLICT DO SELECT` ([PostgreSQL 19](https://www.postgresql.org/about/news/postgresql-19-released-3449/)). |
| MySQL | 9.7 LTS (GA 21/04/2026), GPLv2 | Les DDL « terminent implicitement toute transaction active », si bien qu'une migration ratée ne s'annule pas ([MySQL 9.7 implicit commit](https://dev.mysql.com/doc/refman/9.7/en/implicit-commit.html)). Il n'a pas de cible de conflit avec `RETURNING`, ni d'index partiels, ni de LISTEN/NOTIFY. |
| MariaDB | 11.8 LTS (jusqu'en juin 2028) | Mêmes lacunes que MySQL sur le DDL et les index partiels, et son JSON est un alias de `LONGTEXT` ([MariaDB 11.8](https://mariadb.org/11-8-lts-released/)). |
| MongoDB | 8.2.12 (22/07/2026), SSPL | Il ne colle pas au modèle relationnel (utilisateurs, abonnements, workflows, exécutions, suppressions RGPD en cascade), sa licence n'est pas reconnue par l'OSI, et ses notes de version signalent un crash sur les noyaux Linux 6.19 à 7.0.13 ([MongoDB 8.2](https://www.mongodb.com/docs/manual/release-notes/8.2/)). |
| SQLite / Turso | Turso 0.5, MVCC en bêta | Il n'accepte qu'un seul écrivain, ce qui est incompatible avec plusieurs réplicas (SYS-K8S). Les écritures concurrentes de Turso sont en bêta, avec l'avertissement « assurez-vous d'avoir des sauvegardes » ([Turso 0.5.0](https://turso.tech/blog/turso-0.5.0)). |
| CockroachDB | licence Enterprise unique depuis le 18/11/2024 | Il est propriétaire, avec une télémétrie obligatoire pour l'auto-hébergement gratuit ([Cockroach Labs](https://www.cockroachlabs.com/enterprise-license-update/)). |
| SurrealDB | BSL 1.1 | Sa licence n'est pas libre, et son modèle s'éloigne de l'outillage SQL et ORM attendu ([SurrealDB licence](https://surrealdb.com/license)). |

### ORM : Drizzle 0.45.4 épinglé, pour `onConflictDoNothing().returning()`

**Drizzle ORM 0.45.4 (8 octobre 2026, Apache-2.0)** exprime nativement `onConflictDoNothing({ target }).returning()` et génère des migrations SQL relisibles avec `drizzle-kit generate`. Surtout, **pg-boss fournit un adaptateur `fromDrizzle`** qui enfile un job dans la transaction de déduplication ([Drizzle insert](https://orm.drizzle.team/docs/insert), [pg-boss adapters](https://github.com/timgit/pg-boss/blob/master/docs/api/adapters.md)). En novembre 2026, c'est l'ORM le plus téléchargé (206 M sur le mois, contre 130 M pour Kysely et 109 M pour Prisma) ([npm downloads API](https://api.npmjs.org/downloads/point/last-month/drizzle-orm)). La version doit être épinglée exactement : la 1.0 en est à rc.6 et ses RC cassent encore l'API, par exemple en supprimant RQB v1 pour PostgreSQL ([v1.0.0-rc.1](https://github.com/drizzle-team/drizzle-orm/releases/tag/v1.0.0-rc.1), [v1.0.0-rc.6](https://github.com/drizzle-team/drizzle-orm/releases/tag/v1.0.0-rc.6)). Le pilote est `pg` 8.23.1, le même que celui de pg-boss.

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| Kysely | 0.29.9 (12/11/2026) | C'est le rival le plus proche : il est orienté SQL et dispose d'un adaptateur pg-boss. Mais c'est un query builder sans migrations générées depuis un schéma, donc les migrations s'écrivent à la main ([pg-boss adapters](https://github.com/timgit/pg-boss/blob/master/docs/api/adapters.md)). |
| Prisma | client 7.10.1 ; CLI `latest` = 8.0.0-rc.36 (26/11/2026) | `npm i prisma` installe une CLI en RC à côté d'un client v7. L'issue ouverte #29789 montre qu'un `upsert` avec `update: {}` émet un `INSERT` sans `ON CONFLICT`, d'où des erreurs P2002 en concurrence. `createMany` ne renvoie qu'un compteur ([prisma/orm#29789](https://github.com/prisma/orm/issues/29789), [Prisma reference](https://www.prisma.io/docs/orm/reference/prisma-client-reference)). |
| TypeORM | 1.1.3 (12/11/2026) | Il est relancé depuis la 1.0 de mai 2026, mais garde 18 issues ouvertes sur `upsert` (dont #12957, qui modifie silencieusement la clé primaire) et ne figure pas parmi les adaptateurs pg-boss ([TypeORM 1.0](https://typeorm.io/docs/releases/1.0/release-notes)). |
| MikroORM | 7.2.13 (27/11/2026) | Il est solide et actif, mais son modèle *unit of work* est plus lourd à expliquer, et il n'a pas d'adaptateur pg-boss documenté ([MikroORM v7.0.0](https://github.com/mikro-orm/mikro-orm/releases/tag/v7.0.0)). |
| Sequelize | 6.37.8 (07/03/2026) | Sa v7 est toujours en alpha (7.0.0-alpha.9) et son typage est plus ancien (registre npm). |
| Knex / Objection | 3.3.0 / 4.4.6 | Ils sont de plus bas niveau, avec un typage moins précis. Knex a un adaptateur pg-boss mais pas de schéma déclaratif (registre npm). |

### File de jobs : pg-boss 12.40.1, la file qui sert aussi d'outbox

**pg-boss 12.40.1 (1er décembre 2026, MIT)** est la seule option qui couvre toutes les features optionnelles concernées sans conteneur supplémentaire. Ses méthodes `send()`, `insert()`, `fetch()` et `complete()` acceptent une option `db` : « si la transaction est annulée, le job l'est aussi ». La séquence `INSERT ... ON CONFLICT DO NOTHING RETURNING id`, création de l'exécution, puis `send(..., { db })` devient atomique, **et la file tient lieu d'outbox** ([pg-boss adapters](https://github.com/timgit/pg-boss/blob/master/docs/api/adapters.md)). Il offre des relances avec backoff exponentiel (`retryLimit`, `retryBackoff`, `retryDelayMax`) et une file dead-letter qui garde `sourceId` et `sourceRetryCount` à travers les rejeux. Il permet de différer des jobs (`startAfter`) et de les prioriser. Ses plannings cron ne sont envoyés qu'une fois entre plusieurs instances. Le mode multi-maîtres est explicitement prévu « dans un ReplicaSet Kubernetes » ([pg-boss queues](https://github.com/timgit/pg-boss/blob/master/docs/api/queues.md), [pg-boss scheduling](https://github.com/timgit/pg-boss/blob/master/docs/api/scheduling.md)). Un réglage est indispensable : un job actif n'est relancé qu'après `expireInSeconds`, **15 minutes par défaut**. Pour la démonstration « je tue le worker et rien n'est perdu », il faut activer `heartbeatSeconds` (minimum 10 s) et rendre les handlers idempotents, puisqu'un job peut s'exécuter deux fois ([pg-boss queues](https://github.com/timgit/pg-boss/blob/master/docs/api/queues.md)).

| Concurrent écarté | Version (date), licence | Raison du rejet pour AREA |
|---|---|---|
| Graphile Worker | 0.18.0 (08/09/2026), MIT | `add_job` est transactionnel et l'outil est le plus rapide d'après son éditeur, mais il n'a **pas de file dead-letter**. Après un SIGKILL, les jobs restent verrouillés au moins 4 heures, et la récupération rapide est réservée à l'offre payante Worker Pro ([error handling](https://github.com/graphile/worker/blob/main/website/docs/error-handling.md), [Worker Pro](https://github.com/graphile/worker/blob/main/website/docs/pro/index.md)). |
| BullMQ | 6.7.10 (24/11/2026), MIT | Il exige Redis ou Valkey. Son backend PostgreSQL (depuis le 30/07/2026) est « environ 1,5 à 2 fois » moins rapide, ne supporte pas les retours de schéma en arrière, et ne documente pas l'ajout d'un job dans la transaction de l'appelant ([BullMQ PostgreSQL](https://github.com/taskforcesh/bullmq/blob/master/docs/gitbook/guide/postgresql.md)). |
| Temporal | client 1.27.0, serveur 1.32.2 | Il ajoute un serveur, Elasticsearch et une interface au Compose, et remplacerait le moteur de workflow que l'équipe doit concevoir et défendre ([Temporal self-hosted](https://docs.temporal.io/self-hosted-guide/setup)). |
| DBOS Transact | 5.7.0 (24/11/2026), MIT | C'est une simple bibliothèque sur PostgreSQL, mais sa récupération distribuée « nécessite Conductor ou une intervention manuelle », ce qui pose problème avec plusieurs réplicas ([DBOS architecture](https://docs.dbos.dev/architecture)). |
| Hatchet / Inngest / Restate / Trigger.dev | 1.49.2 / 4.27.0 / 1.18.4 / 4.9.0 | Ils ajoutent des services, et deux d'entre eux ont des licences non libres : Inngest est sous SSPL et le serveur Restate sous BSL 1.1 ([inngest LICENSE](https://github.com/inngest/inngest/blob/main/LICENSE.md), [restate LICENSE](https://github.com/restatedev/restate/blob/main/LICENSE)). |
| Agenda | 6.2.8 (13/11/2026) | Il repose sur MongoDB, une base écartée (registre npm). |
| RabbitMQ / Kafka / NATS | amqplib 2.4.3 ; kafkajs 2.2.4 (27/02/2023) | Chacun est un broker de plus, et rien ne s'y écrit dans la transaction de déduplication sans outbox ni relais ([microservices.io outbox](https://microservices.io/patterns/data/transactional-outbox.html)). Le client kafkajs n'a rien publié depuis 2023. ENG-RETRY précise d'ailleurs que les relances « ne nécessitent pas de broker ». |

### Redis : inutile, et c'est un service de moins à défendre

**AREA n'a pas besoin de Redis.** Les sessions, le `state` OAuth et les vérificateurs PKCE, les compteurs de rate limiting et les verrous tiennent dans PostgreSQL. Les verrous consultatifs au niveau transaction « sont libérés automatiquement à la fin de la transaction » ([PostgreSQL 18 locking](https://www.postgresql.org/docs/18/explicit-locking.html)). Les tests informels donnent Redis environ trois fois plus rapide comme cache, mais une table *unlogged* sert encore jusqu'à 7 400 requêtes par seconde sur des pods de 2 vCPU ([LavX](https://news.lavx.hu/article/postgres-vs-redis-the-surprising-pragmatism-of-caching-in-sql), [tproger](https://tproger.ru/news/redis-protiv-postgres-v-roli-kewa--neozhidannye-itogi-benchmarka)), ce qui suffit largement ici. Sans Redis, PostgreSQL reste le seul service à état : une seule sauvegarde, un seul StatefulSet et un seul chemin de suppression RGPD.

| Option écartée | Version, licence | Raison du rejet pour AREA |
|---|---|---|
| Redis 8.x | RSALv2 / SSPLv1 / AGPLv3 | C'est un service et une licence de plus pour des besoins que PostgreSQL couvre déjà ([redis.io licences](https://redis.io/legal/licenses/)). |
| Valkey | 9.2.0 (19/11/2026), BSD-3 | Ce serait le bon choix *si* BullMQ était retenu ; sans BullMQ, il n'a aucun usage ([valkey-io/valkey](https://github.com/valkey-io/valkey)). |
| Stockage en mémoire du processus | défaut de @nestjs/throttler | Il donne un résultat faux dès qu'il y a deux réplicas, ce qu'exige SYS-K8S ([NestJS rate limiting](https://docs.nestjs.com/security/rate-limiting)). |
| Tables *unlogged* pour les sessions | PostgreSQL 18 | Elles sont « automatiquement tronquées après un crash » et ne sont pas répliquées : elles conviennent aux compteurs, pas aux sessions qui doivent survivre à un redémarrage ([PostgreSQL 18 CREATE TABLE](https://www.postgresql.org/docs/18/sql-createtable.html)). |

## La sécurité : bibliothèques certifiées et code minimal plutôt que cadres tout-en-un

### Authentification : openid-client 6.9.1, seule bibliothèque Node certifiée

**openid-client 6.9.1 (20 novembre 2026, MIT)** couvre à la fois le login OIDC et l'OAuth2 avec PKCE des services tiers, avec un seul code de découverte. C'est **la seule bibliothèque Node de ce comparatif certifiée par l'OpenID Foundation**, pour les profils RP et FAPI2 à partir de la 6.1.3 et de la 6.6.2. Son dépôt n'avait aucune issue ouverte au 2 décembre ([openid.net certified](https://openid.net/developers/certified-openid-connect-implementations/), [panva/openid-client](https://github.com/panva/openid-client)). Elle s'appelle directement depuis un guard NestJS, ce qui supprime la dépendance à Passport. Aucun IdP auto-hébergé n'est retenu : il fédère le *login*, mais AREA doit de toute façon stocker et rafraîchir lui-même les jetons Google, GitHub ou Spotify de chaque utilisateur.

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| Passport comme couche obligatoire | 0.7.0, dernier push 16/08/2024, 400 issues ouvertes | Il est figé ; c'est une couche de liaison qu'on peut supprimer ([GitHub passport](https://github.com/jaredhanson/passport)). |
| better-auth | 1.7.29 (28/11/2026) | Il n'est pas certifié OIDF. Son adaptateur NestJS est communautaire et impose `bodyParser: false`. Ses réponses 429 portent `X-Retry-After` au lieu de `Retry-After`, et son limiteur est désactivé en développement. Son équipe a rejoint Vercel en juillet 2026 ([better-auth rate limit](https://better-auth.com/docs/concepts/rate-limit), [better-auth NestJS](https://better-auth.com/docs/integrations/nestjs), [Better Auth blog](https://better-auth.com/blog/better-auth-joins-vercel)). |
| Auth.js | @auth/core 0.41.3 (20/07/2026) | Il est en maintenance sous l'équipe Better Auth, qui oriente les nouveaux projets vers Better Auth, et il est centré sur Next.js et SvelteKit ([Better Auth blog](https://better-auth.com/blog/authjs-joins-better-auth)). |
| Lucia / Arctic / oslo | 3.2.2 / 3.7.0 / 1.2.1 | Ils sont officiellement dépréciés : Lucia en mars 2025, Arctic en juillet 2026 ([lucia-auth.com](https://lucia-auth.com/), [arcticjs.dev](https://arcticjs.dev/), [npm oslo](https://www.npmjs.com/package/oslo)). |
| Grant | 5.4.24 | Il n'a rien publié depuis début 2025 ([npm grant](https://www.npmjs.com/package/grant)). |
| Keycloak / authentik | 26.8.2 / 2026.8.7 | Ce sont des fournisseurs certifiés, mais ils ajoutent un service (JVM ou Python) et sa base sans supprimer le coffre de jetons tiers ([openid.net](https://openid.net/developers/certified-openid-connect-implementations/)). |
| ZITADEL / Ory / Logto / SuperTokens / Authelia | 4.21.0 / 26.2.0 / 1.46.0 / 12.5.1 / 4.39.28 | Ils ne figurent pas parmi les OP certifiés. S'y ajoutent l'AGPL-3.0 pour ZITADEL, huit mois sans version open source pour Ory et une licence mixte pour SuperTokens ([GitHub zitadel](https://github.com/zitadel/zitadel/releases), [GitHub ory/kratos](https://github.com/ory/kratos/releases)). |

### Hachage : Argon2id aux paramètres OWASP

**argon2 0.45.2 (3 novembre 2026, MIT)** est configuré en Argon2id avec 19 MiB de mémoire, 2 itérations et 1 degré de parallélisme, soit le minimum recommandé par OWASP ([OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [npm argon2](https://www.npmjs.com/package/argon2)).

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| @node-rs/argon2 | 2.2.2 (06/10/2026) | Il est équivalent sur le fond. Une seule implémentation suffit, et la retenue a la version la plus récente ([npm](https://www.npmjs.com/package/@node-rs/argon2)). |
| bcrypt | 6.0.0 (11/05/2025) | OWASP le réserve aux « systèmes hérités », et il tronque les mots de passe à 72 octets ([OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)). |
| scrypt | `node:crypto` | OWASP ne le recommande qu'en repli si Argon2id est indisponible ([OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)). |
| PBKDF2-HMAC-SHA256 | `node:crypto` | OWASP ne le recommande que lorsque FIPS est exigé, avec 600 000 itérations ([OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)). |

### Rate limiting : throttler nommé `default`, compteurs dans PostgreSQL

**@nestjs/throttler 6.8.0 (16 novembre 2026)** est conservé pour ses décorateurs, avec une contrainte. Le throttler doit s'appeler `default`, sinon l'en-tête devient `Retry-After-<nom>`, ce qui n'est pas le « signal de nouvel essai » attendu par SEC-AUTH ([throttler.guard.ts](https://raw.githubusercontent.com/nestjs/throttler/master/src/throttler.guard.ts)). Le stockage partagé entre réplicas passe par un petit `ThrottlerStorage` qui délègue à **rate-limiter-flexible 11.6.2** (29 novembre 2026, ISC). Celui-ci gère nativement PostgreSQL avec des incréments atomiques ([rate-limiter-flexible](https://github.com/animir/node-rate-limiter-flexible)). Derrière un proxy, `trust proxy` doit recevoir l'adresse du proxy et non un nombre de sauts.

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| Stockage en mémoire par défaut | @nestjs/throttler | Chaque réplica compte de son côté, et le stockage partagé officiel passe par Redis ([NestJS rate limiting](https://docs.nestjs.com/security/rate-limiting)). |
| express-rate-limit | 8.7.5 (18/11/2026) | C'est un middleware Express, sans décorateurs ni contexte NestJS ; ses en-têtes « draft-7/8 » utilisent un en-tête `RateLimit` combiné ([express-rate-limit](https://github.com/express-rate-limit/express-rate-limit)). |
| Limiteur de better-auth | 1.7.29 | Il envoie `X-Retry-After` et est désactivé en développement par défaut ([better-auth rate limit](https://better-auth.com/docs/concepts/rate-limit)). |
| Limitation en périphérie (Traefik, nginx, Envoy) | non vérifié | Les compteurs sont propres à chaque proxy et basés sur l'IP : la limite par compte ou par login devient impossible. Utile en première couche, pas en remplacement (inférence non sourcée, voir les points non vérifiés). |

### SSRF : vérifier l'adresse réellement connectée, pas l'URL

Le cas 2 de la fiche OWASP correspond exactement aux nœuds HTTP d'AREA. Il demande de résoudre A et AAAA, de vérifier chaque adresse et de **se connecter uniquement à l'adresse validée**, puis de désactiver les redirections ou de revalider chaque saut. Il demande aussi de normaliser l'IPv6 (adresses mappées et NAT64) et d'ajouter un filtrage réseau en sortie. Il rappelle que contrôler la réponse DNS à part « n'empêche pas le DNS rebinding » ([OWASP SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)). **request-filtering-agent 3.3.1 (21 novembre 2026)** vérifie l'adresse à laquelle la requête se connecte réellement, après la résolution DNS. Il n'accepte l'IPv6 qu'en `unicast` dans `2000::/3`, et bloque les adresses mappées même quand l'IPv4 embarquée est publique. Il **ne fonctionne pas avec le `fetch` natif** de Node ([request-filtering-agent](https://github.com/azu/request-filtering-agent)). Le client HTTP des nœuds doit donc reposer sur `http.Agent`, avec une liste blanche de schémas (`http`, `https`), un délai d'attente, une taille de réponse plafonnée et une trace de chaque appel bloqué, comme l'exige SEC-SSRF. Si l'équipe tient à `fetch` et undici, l'alternative est un `undici.Agent` dont le `connect.lookup` valide les adresses avec ipaddr.js 2.5.0. Ce mécanisme n'a pas été vérifié dans la documentation d'undici.

| Option écartée | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| ssrf-req-filter | 1.1.1 (11/05/2024) | Il n'a rien publié depuis 2024, et sa protection « ne s'applique pas quand une option `lookup` personnalisée est fournie » ([ssrf-req-filter](https://github.com/y-mehta/ssrf-req-filter)). |
| Contrôle DNS puis `fetch` | — | L'adresse vérifiée n'est pas forcément celle à laquelle on se connecte : le DNS rebinding passe ([OWASP SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)). |
| Liste noire d'URL ou d'hôtes | — | OWASP : « les listes noires sont faciles à contourner » ([OWASP SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)). |
| Suivi automatique des redirections | — | Une redirection inter-protocole contourne les filtres posés sur un seul agent ([Doyensec](https://blog.doyensec.com/2023/03/16/ssrf-remediation-bypass.html), CVE-2023-28155 citée par [request-filtering-agent](https://github.com/azu/request-filtering-agent)). |
| Filtrage réseau seul (NetworkPolicy) | — | Il est nécessaire en défense en profondeur, mais ne journalise pas l'appel bloqué au niveau applicatif comme l'exige SEC-SSRF ([OWASP SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)). |

### Chiffrement : AES-256-GCM dans l'application, sans dépendance

**`node:crypto` en AES-256-GCM** remplit toutes les conditions de SEC-CRYPTO sans aucune dépendance. Chaque valeur reçoit un IV aléatoire de 96 bits et un préfixe de version de clé (`v{n}:`). Les données associées (AAD) valent `userId:provider:colonne`, si bien qu'un chiffré copié dans une autre ligne échoue à l'authentification. Le trousseau de clés est lu dans un secret Docker ou Kubernetes monté en fichier. OWASP demande un mode authentifié, GCM en premier choix, et des clés « stockées séparément des données chiffrées » ([OWASP Cryptographic Storage](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)). Le mode GCM détecte aussi l'octet altéré par l'évaluateur. La rotation consiste à chiffrer les nouvelles écritures avec `v{n+1}` pendant qu'un job pg-boss rechiffre les anciennes lignes.

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| libsodium-wrappers | 0.8.4 (19/04/2026) | XChaCha20-Poly1305 supprime la limite de nonces, mais ajoute une dépendance WASM sans gain à ce volume ([npm](https://www.npmjs.com/package/libsodium-wrappers)). |
| Tink (JS) | 0.1.1 (02/05/2023) | Il est abandonné ([npm tink-crypto](https://www.npmjs.com/package/tink-crypto)). |
| AWS Encryption SDK | @aws-crypto/client-node 5.0.2 | Il suppose AWS KMS, un service cloud absent du Compose ([npm](https://www.npmjs.com/package/@aws-crypto/client-node)). |
| pgcrypto | extension PostgreSQL | La clé transiterait dans chaque requête SQL, donc dans la base et potentiellement dans les logs, ce qui contredit « la clé vit hors de la base » (inférence, voir les points non vérifiés). |
| Vault / OpenBao | 2.2.2 (12/11/2026) / 2.7.3 (19/11/2026, MPL-2.0) | Ils ajoutent un service de transit inutile pour un trousseau de quelques clés ; OpenBao serait l'option libre si un tel service était voulu ([openbao](https://github.com/openbao/openbao/releases)). |

### Scans : outils gratuits, actions épinglées par SHA

Le dispositif retenu combine plusieurs outils gratuits. `pnpm audit --audit-level=high` et **OSV-Scanner 2.7.1** (9 novembre 2026) couvrent les fichiers de verrouillage, y compris les dépendances Gradle d'Android. **Trivy 0.77.0** (1er décembre 2026) scanne les images construites. **gitleaks 8.30.1** tourne en pré-commit et en CI, et **Renovate 45.11.1** propose les mises à jour ([osv-scanner](https://github.com/google/osv-scanner/releases), [trivy](https://github.com/aquasecurity/trivy/releases), [gitleaks](https://github.com/gitleaks/gitleaks/releases), [renovate](https://github.com/renovatebot/renovate/releases)). Une condition est non négociable. **Le 19 mars 2026, des identifiants compromis ont servi à publier un Trivy v0.69.4 malveillant et à forcer 75 à 76 tags de trivy-action** (CVE-2026-33634). L'épinglage par SHA de commit « aurait bloqué » ce vecteur ([GHSA-69fq-xp46-6x23](https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23), [Aqua](https://www.aquasec.com/blog/trivy-supply-chain-attack-what-you-need-to-know/)). Chaque action tierce est donc épinglée par SHA, et Renovate tient ces SHA à jour.

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| Snyk CLI | 1.1309.0 (19/11/2026) | Il exige un compte, et son offre gratuite est limitée en quota ([snyk/cli](https://github.com/snyk/cli/releases)). |
| Grype | 0.122.1 (18/11/2026) | Il fait doublon avec Trivy et OSV-Scanner ([anchore/grype](https://github.com/anchore/grype/releases)). |
| Dependabot seul | GitHub | Il est limité à GitHub, alors que Renovate fonctionne aussi sur GitLab et sait mettre à jour les SHA d'actions ([renovate](https://github.com/renovatebot/renovate/releases)). |
| TruffleHog seul | 3.100.1 (23/11/2026) | La vérification de secrets actifs est utile en balayage périodique de l'historique, mais il est plus lourd qu'un hook de pré-commit ([trufflehog](https://github.com/trufflesecurity/trufflehog/releases)). |
| Betterleaks | v1.1.0 (mars 2026) | C'est le fork du créateur de gitleaks, compatible avec ses configurations. Son rappel de 98,6 % est une affirmation de l'auteur, et il reste trop jeune ; il garde l'avantage d'une migration triviale ([Help Net Security](https://www.helpnetsecurity.com/2026/03/19/betterleaks-open-source-secrets-scanner/)). |

## L'exploitation : publier sur tag, déployer par SHA, mesurer depuis la base

### CI/CD et registre : GitHub Actions et GHCR

**GitHub Actions avec GHCR** s'authentifie par le `GITHUB_TOKEN` intégré et tague chaque image avec le SHA du commit, comme l'exige SYS-RELEASE. Le dépôt GitHub de l'équipe rend ce choix naturel. Les quotas de minutes et de stockage pour 2026 n'ont pas été vérifiés.

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| GitLab CI | — | Il est équivalent sur le fond, et seulement pertinent si l'équipe travaille sur GitLab. |
| Woodpecker | 3.21.0 (25/11/2026) | Il doit être auto-hébergé ([woodpecker](https://github.com/woodpecker-ci/woodpecker/releases)). |
| Jenkins | 2.593 (01/12/2026) | Il doit être auto-hébergé et maintenu, plugins compris ([jenkins](https://github.com/jenkinsci/jenkins/releases)). |
| Docker Hub | — | Il demande un compte séparé, et ses limites de pull n'ont pas été revérifiées pour 2026. |

### Release : un tag déclenche tout, git-cliff écrit le changelog

SYS-RELEASE demande que **« pousser un tag de version produise une release automatiquement »**, avec les images publiées, l'APK installable et un changelog généré depuis la release précédente. Le choix le plus direct est donc un workflow déclenché par `push: tags: v*`. Ce workflow lance **git-cliff 2.14.2** (18 septembre 2026, MIT ou Apache-2.0) pour produire le changelog, construit l'APK dans la même image que le Compose, puis crée la release GitHub ([npm git-cliff](https://www.npmjs.com/package/git-cliff)).

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| release-please | 17.11.2 (24/08/2026) | Il inverse le flux : c'est la fusion d'une PR de release qui crée le tag, alors que le sujet part d'un tag poussé ([npm release-please](https://www.npmjs.com/package/release-please)). |
| semantic-release | 26.0.1 (16/11/2026) | Il crée lui-même tags et releases à chaque fusion, sans relecture humaine, et exige des commits conventionnels stricts ([npm semantic-release](https://www.npmjs.com/package/semantic-release)). |
| changesets | 3.1.0 (27/11/2026) | Il est conçu pour publier des paquets npm, ce qu'AREA ne fait pas ([npm @changesets/cli](https://www.npmjs.com/package/@changesets/cli)). |
| Release manuelle | — | Elle n'est pas automatisée, donc non conforme à SYS-RELEASE. |

### Orchestration : Compose d'abord, kind pour Kubernetes

**Docker Compose** est imposé par le sujet. Pour SYS-K8S, **kind 0.33.0** (26 août 2026) démarre un cluster dans Docker, en CI comme en soutenance ([kind](https://github.com/kubernetes-sigs/kind/releases)). Le retour arrière automatique s'appuie sur `kubectl rollout status --timeout` suivi de `kubectl rollout undo`. Sur Compose, un script redéploie le tag précédent si la vérification post-déploiement échoue.

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| k3d | 5.9.0 (02/06/2026) | Il est valable (répartiteur de charge et registre intégrés), mais n'a rien publié depuis six mois, contre trois pour kind ([k3d](https://github.com/k3d-io/k3d/releases)). |
| minikube | 1.39.0 (02/09/2026) | Il est plus lourd, avec des pilotes de VM (inférence, non mesurée) ([minikube](https://github.com/kubernetes/minikube/releases)). |
| Nomad | 2.1.1 (29/10/2026) | Sa licence n'est pas reconnue par l'OSI (« Other » sur GitHub), et il ne compte pas pour une feature « Kubernetes » ([hashicorp/nomad](https://github.com/hashicorp/nomad)). |
| Docker Swarm | — | Il n'a pas de dynamique d'écosystème et ne satisfait pas SYS-K8S, qui exige des manifestes Kubernetes. |

### Observabilité : Prometheus et Grafana, métriques calculées depuis les exécutions

**Prometheus 3.16.0 et Grafana 13.3.2**, avec une source de données et un tableau de bord fournis par fichiers de provisioning, répondent à l'exigence d'un « format qu'un outil du marché lit sans adaptation » et d'un tableau de bord « sans configuration manuelle » ([prometheus](https://github.com/prometheus/prometheus/releases), [grafana](https://github.com/grafana/grafana/releases)). Côté Node, une découverte change la donne. **prom-client est déprécié sur npm, « remplacé par @prometheus-io/client »**, publié par l'organisation Prometheus en version 0.16.1 (27 août 2026) ([npm prom-client](https://www.npmjs.com/package/prom-client), [prometheus/client_js](https://github.com/prometheus/client_js)). SYS-OBS exige aussi que l'historique, les métriques et les vues web lisent **une seule source d'enregistrements d'exécution**. La conception qui en découle est de calculer les métriques au moment du scrape, depuis la table des exécutions dans PostgreSQL, plutôt que d'entretenir des compteurs en mémoire. C'est une inférence de conception. Les logs sont produits en JSON par **pino 10.4.0 via nestjs-pino 5.3.2** ([npm pino](https://www.npmjs.com/package/pino), [npm nestjs-pino](https://www.npmjs.com/package/nestjs-pino)).

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| prom-client | 15.1.3 (27/06/2024) | Il est déprécié et n'a rien publié depuis 2024 ([npm prom-client](https://www.npmjs.com/package/prom-client)). |
| @willsoto/nestjs-prometheus | 7.0.0 (08/10/2026) | Rien ne garantit qu'il ne tire pas encore le paquet déprécié, alors qu'un contrôleur d'une quinzaine de lignes suffit ([npm](https://www.npmjs.com/package/@willsoto/nestjs-prometheus)). |
| VictoriaMetrics | 1.157.0 (23/11/2026) | Il remplace Prometheus en consommant moins de RAM, ce qui n'apporte rien à cette échelle ([VictoriaMetrics](https://github.com/VictoriaMetrics/VictoriaMetrics/releases)). |
| SigNoz | 0.152.0 (26/11/2026) | Il exige ClickHouse et sa licence est mixte ([SigNoz](https://github.com/SigNoz/signoz/releases)). |
| Pile OTel / LGTM | Collector 0.166.0 ; @opentelemetry/sdk-node 0.301.2 | C'est un bon ajout facultatif pour les traces, mais il n'est pas requis, et le SDK Node est toujours en 0.x ([npm](https://www.npmjs.com/package/@opentelemetry/sdk-node)). |
| winston | 3.19.0 (07/12/2025) | Il n'a rien publié depuis environ un an ([npm winston](https://www.npmjs.com/package/winston)). |

### Monorepo : pnpm et Turborepo

**pnpm 12.25.1 en workspaces** produit un `node_modules` strict, qui révèle les dépendances fantômes. Son benchmark le donne aussi comme le plus rapide : 4,49 s pour une installation propre contre 44,9 s pour npm 12.2.3, et 861 ms contre 5,42 s avec fichier de verrouillage et cache ([pnpm benchmarks](https://pnpm.io/benchmarks), benchmark de l'éditeur). **Turborepo 2.11.13** met en cache `lint`, `test` et `build` sur les paquets `apps/web`, `apps/mobile`, `apps/server` et `packages/*` ([npm turbo](https://www.npmjs.com/package/turbo)).

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| npm workspaces | npm 12.2.3 | Il est 10 fois plus lent en installation propre sur le benchmark de pnpm, et son `node_modules` n'est pas strict ([pnpm benchmarks](https://pnpm.io/benchmarks)). |
| Yarn Berry | 4.19.0 (21/11/2026), 103 000/sem. | Il est absent de tout benchmark récupéré et a une adoption bien plus faible ; Yarn 1 est figé ([npm @yarnpkg/cli](https://www.npmjs.com/package/@yarnpkg/cli)). |
| Nx | 24.1.0 (27/11/2026) | Il est plus lourd, et ne se justifie qu'avec beaucoup d'applications ou de générateurs ([npm nx](https://www.npmjs.com/package/nx)). |
| Pas d'orchestrateur | `pnpm -r --filter` | C'est viable, mais sans cache de tâches en CI. |

### Lint et format : ESLint pour couvrir les trois cibles

**ESLint 10.16.0 avec typescript-eslint et Prettier 3.10.1** est retenu parce que c'est le seul outil dont l'écosystème de plugins couvre sans doute possible le web, le mobile et le serveur ([npm eslint](https://www.npmjs.com/package/eslint), [npm prettier](https://www.npmjs.com/package/prettier)). Il apporte en particulier les règles d'accessibilité JSX et les règles typées comme `no-floating-promises`, critiques pour les handlers asynchrones de pg-boss. NestJS 12 génère désormais des projets avec oxlint par défaut ([NestJS v12.0.0](https://github.com/nestjs/nest/releases/tag/v12.0.0)) : il faut donc remplacer ce défaut pour garder une seule configuration dans le monorepo.

| Concurrent écarté | Version (date) | Raison du rejet pour AREA |
|---|---|---|
| Biome (lint et format) | 2.6.9 (24/11/2026) | Il est environ 35 fois plus rapide que Prettier et a 844 règles, mais sa couverture des règles React Native, d'accessibilité et typées n'a pas été vérifiée ([biomejs.dev](https://biomejs.dev/)). |
| oxlint | 1.96.0 (30/11/2026) | Il est 50 à 100 fois plus rapide selon son éditeur, mais ses plugins JS, nécessaires pour les règles non portées, sont encore en alpha ([oxc.rs](https://oxc.rs/docs/guide/usage/linter.html)). |
| Formateur Biome seul | 2.6.9 | Il est compatible à 97 % avec Prettier : la différence de 3 % produit des diffs parasites entre outils ([biomejs.dev](https://biomejs.dev/)). |
| oxlint en pré-passe + ESLint | — | Deux configurations à garder alignées pour un gain de quelques secondes en CI. |

## Les features optionnelles tombent presque toutes sur PostgreSQL

Le tableau suivant relie chaque feature optionnelle citée aux briques retenues. Les critères viennent du document des features additionnelles du sujet. La correspondance avec les briques est une inférence de ce rapport.

| Feature | Exigence clé du sujet | Brique qui la porte |
|---|---|---|
| ENG-ASYNC | La requête répond avant la fin du travail ; un worker séparé est arrêté puis relancé sans perte ; la capacité est configurable | pg-boss : second processus NestJS qui appelle `work()`, concurrence en variable d'environnement, `heartbeatSeconds` |
| ENG-RETRY | Relances bornées avec délais croissants, sans broker ; dead-letter inspectable et rejouable | `retryLimit`, `retryBackoff`, `retryDelayMax`, file `deadLetter` avec redrive ; idempotence par identifiant d'exécution |
| AI-REVIEW | Le run suspendu survit au redémarrage ; expiration après un délai réglé à une minute ; **aucun appel de modèle** | État persisté dans PostgreSQL et job différé `startAfter` qui force l'état terminal. Aucun SDK de LLM n'est nécessaire. |
| SYS-K8S | Plusieurs réplicas, suppression d'un pod sans interruption | kind ; pg-boss multi-maîtres ; rate limiting partagé dans PostgreSQL ; sessions en table journalisée |
| SEC-AUTH | Liste blanche exacte des redirections ; callback rejoué refusé ; interception du code mitigée ; 429 avec signal de nouvel essai ; mobile inclus | openid-client 6.9.1 (`state`, PKCE), expo-auth-session, throttler `default` + rate-limiter-flexible |
| SEC-CRYPTO | Chiffrement authentifié ; clé hors du dépôt et de la base ; rotation ; altération détectée | `node:crypto` AES-256-GCM, AAD par ligne, trousseau versionné monté en secret |
| SEC-SSRF | Plages privées refusées ; rebinding bloqué ; redirections revalidées ; délai et taille bornés ; trace des blocages | request-filtering-agent 3.3.1, `redirect` désactivé, délai d'attente et plafond de taille, log pino |
| SYS-OBS | Enregistrement persistant de chaque run ; runs terminés jamais réécrits ; une seule source pour l'historique, les métriques et les vues | Table des exécutions dans PostgreSQL ; métriques calculées au scrape avec @prometheus-io/client ; Grafana provisionné |
| SYS-RELEASE | Images taguées par SHA ; release sur tag avec APK et changelog ; retour arrière automatique | GitHub Actions + GHCR, git-cliff, `kubectl rollout undo` |

## Les benchmarks départagent peu, et presque tous sont biaisés

Aucun benchmark de ce dossier ne renverse un choix. Le tableau suivant les donne avec leur méthode et leurs biais, pour que le dossier de l'équipe puisse les citer honnêtement.

| Benchmark | Méthode | Résultat utile | Biais et limites |
|---|---|---|---|
| js-framework-benchmark (krausest), Chrome 158 | Publié le 22/11/2026, 213 implémentations *keyed*. Ratios calculés par les notes depuis `results.ts` : moyenne géométrique **non pondérée** des 9 tests CPU, rapportée à vanillajs ([results.ts](https://github.com/krausest/js-framework-benchmark/blob/master/webdriver-ts-results/src/results.ts)) | Solid 1,11×, Svelte 1,19×, Vue 1,26×, Angular 1,50×, React 1,79×, Qwik 3,01× ; React 51,4 ko et 229 ms au premier affichage | Le site officiel utilise une moyenne **pondérée**, que nous n'avons pas pu lire. Le fichier mélange des versions plus anciennes (react-compiler 19.0.0, lit 3.2.0). La charge, un tableau de lignes, n'est pas représentative d'une application ([Nolan Lawson](https://nolanlawson.com/2024/10/13/the-greatness-and-limitations-of-the-js-framework-benchmark/)). |
| TechEmpower Round 23 | Run du 30/01 au 06/02/2025, 841 entrées, 15 s par test, concurrence de 16 à 512. Rangs par test recalculés depuis le fichier brut, sans le score composite ([ph.json](https://www.techempower.com/benchmarks/results/round23/ph.json)) | NestJS-Express 192 742 rps JSON (rang 397) ; NestJS-Fastify 768 799 (242) ; Fastify brut 844 960 (229) ; ASP.NET Core 2,55 M (55) ; sur 20 mises à jour, express-postgresjs 47 642 contre NestJS 5 384 | **Le projet a été archivé le 24/03/2026** : il n'y aura plus de round ([issue #10932](https://github.com/TechEmpower/FrameworkBenchmarks/issues/10932)). Les entrées « brutes » ne sont pas comparables aux entrées « full ORM », et les tests liés à la base mesurent surtout le pilote. Aucune entrée pour AdonisJS, Encore, tRPC ou Huma. |
| SynergyBoat, mobile | Même application en Flutter, React Native (Expo) et natif. Galaxy Z Fold 6 à 120 Hz, 3 runs, `Choreographer`, mémoire PSS ([SynergyBoat](https://www.synergyboat.com/blog/flutter-vs-react-native-vs-native-performance-benchmark-2025)) | 117,75 / 115 / 119,84 images par seconde ; binaire de 41,6 / 52,1 / 13,3 Mo ; delta mémoire de 14 / 33 / 6,3 Mo | Publié par un cabinet de conseil (août 2025), sans versions ni mode de build précisés, avec un pont React Native « classique » et une couche SQLite différente selon les apps. Il ne départage que la taille du binaire. |
| Drizzle « biased benchmarks » | i3-9100T, PostgreSQL avec 370 000 lignes, injecteur de charge séparé, Drizzle 1.0.0-rc.6 et Prisma 7.10.1 / 8 RC ([drizzle benchmarks](https://orm.drizzle.team/benchmarks)) | Drizzle sur Bun : 23 800 req/s pour 4 800 utilisateurs, p95 ≈ 55 ms | Il est publié par l'éditeur, qui l'intitule lui-même « biaisé ». La date n'est pas indiquée et les chiffres de Prisma ne s'affichaient pas. |
| Prisma ORM benchmarks | Suite open source, sur RDS, Supabase et Neon ([Prisma blog](https://www.prisma.io/blog/performance-benchmarks-comparing-query-latency-across-typescript-orms-and-databases)) | Il donne Drizzle bien plus lent sur une recherche imbriquée | Il est publié par l'éditeur, contredit le précédent, et les chiffres viennent d'un résumé non relu en entier. |
| Graphile Worker | i9-14900K, workers et base sur la même machine, 200 000 jobs triviaux ([Graphile performance](https://worker.graphile.org/docs/performance)) | 184 000 jobs/s avec batching, 15 600 sans | Il est publié par l'éditeur, avec des chiffres internes incohérents (172 000 contre 202 000 par seconde) et sans version de PostgreSQL. Aucun chiffre mesuré n'existe pour pg-boss : le benchmark postgres.ai est annoncé mais non publié ([issue #77](https://gitlab.com/postgres-ai/postgresql-consulting/tests-and-benchmarks/-/issues/77)). |
| BullMQ PostgreSQL contre Redis | Tableau indicatif mesuré sur un seul portable Apple Silicon ([guide BullMQ PG](https://github.com/taskforcesh/bullmq/blob/master/docs/gitbook/guide/postgresql.md)) | Backend PostgreSQL environ 1,5 à 2 fois moins rapide | Il est publié par l'éditeur, sur un seul poste. |
| Redis contre PostgreSQL comme cache | Billets informels, matériels hétérogènes ([LavX](https://news.lavx.hu/article/postgres-vs-redis-the-surprising-pragmatism-of-caching-in-sql), [tproger](https://tproger.ru/news/redis-protiv-postgres-v-roli-kewa--neozhidannye-itogi-benchmarka)) | Redis environ 3 fois plus rapide ; table *unlogged* jusqu'à 7 400 rps | Les protocoles diffèrent et ne sont pas reproductibles. |
| pnpm | npm 12.2.3 contre pnpm 11 et 12, lien émulé à 50 ms et 200 Mbps, meilleur de 3 runs, 29/11/2026 ([pnpm benchmarks](https://pnpm.io/benchmarks)) | 4,49 s contre 44,9 s en installation propre | Il est publié par l'éditeur, sans Yarn ni Bun. |
| Biome / oxlint / Vite | Chiffres des éditeurs ([biomejs.dev](https://biomejs.dev/), [oxc.rs](https://oxc.rs/docs/guide/usage/linter.html), [Vite 8](https://vite.dev/blog/announcing-vite8.html)) | Biome 35× plus rapide que Prettier ; oxlint 50 à 100× plus rapide qu'ESLint ; Rolldown 10 à 30× plus rapide que Rollup | Ce sont des chiffres d'éditeurs. Une mesure indépendante de Vite 8 donne ×5 seulement ([certificates.dev](https://certificates.dev/blog/migrating-to-vite-8-rolldown)). |
| Couverture d'axe | 2 000 audits, 13 000 pages, environ 300 000 problèmes ([Deque](https://www.deque.com/blog/automated-testing-study-identifies-57-percent-of-digital-accessibility-issues)) | 57,38 % des problèmes détectés automatiquement | Il est publié par l'éditeur d'axe, compte les problèmes en volume (et non en critères WCAG) et date de 2021. |
| Paraglide, montée en charge | Courbes de l'éditeur ([inlang](https://inlang.com/m/gerre34r/library-inlang-paraglideJs/scaling)) | Avec 2 langues, Paraglide devient plus léger qu'i18next au-delà de 1 250 messages | Il est publié par l'éditeur, et ce chiffre joue d'ailleurs contre lui à l'échelle d'AREA. |

Les téléchargements npm cités servent d'indicateur de taille d'écosystème, avec la réserve d'inflation déjà signalée.

| Paquet | Hebdomadaire (semaine finissant vers le 01/12/2026) | Mensuel (novembre 2026) |
|---|---|---|
| react / vue / svelte / angular | 252,5 M / 25,7 M / 9,7 M / 8,2 M | — |
| vite / webpack / @rsbuild/core | 270,0 M / 70,2 M / 2,6 M | — |
| vitest / jest / cypress | 178,0 M / 57,5 M / 7,0 M | — |
| @tanstack/react-query / zustand / react-router | 84,0 M / 88,5 M / 75,5 M | — |
| @nestjs/core / fastify / hono | 23,4 M / 22,6 M / 108,1 M | — |
| zod / valibot / class-validator | 432,1 M / 32,9 M / 17,0 M | — |
| drizzle-orm / kysely / prisma / typeorm | — | 206,0 M / 129,7 M / 108,8 M / 29,6 M |
| bullmq / pg-boss / graphile-worker | — | 57,8 M / 21,0 M / 5,5 M |

Sources : [API de téléchargements npm](https://api.npmjs.org/downloads/point/last-week/react), interrogée le 2 décembre 2026 par les notes de recherche.

## Risques : la vérification des développeurs Android en tête

**La vérification des développeurs Android est le risque le plus nouveau pour la soutenance.** Depuis le 30 septembre 2026, un appareil Android certifié n'installe plus une application dont le développeur n'est pas vérifié, au Brésil, en Indonésie, à Singapour et en Thaïlande. Google étend la mesure au monde entier en 2027. Un « parcours avancé », avec une attente de 24 heures selon la presse, et l'installation par ADB restent possibles. Des comptes à « distribution limitée » destinés aux étudiants et aux amateurs dispensent de la vérification d'identité ([Google, Android developer verification](https://support.google.com/android-developer-console/answer/16561738), [Android Developers Blog](https://android-developers.googleblog.com/2026/03/android-developer-verification-rolling-out-to-all-developers.html), [Android Authority](https://www.androidauthority.com/android-sideloading-changes-timeline-3679204/)). La France n'est pas concernée au 2 décembre 2026. Si la soutenance a lieu après l'extension de 2027, un évaluateur qui télécharge l'APK servi par le conteneur web sur son téléphone pourrait être bloqué. Il faut donc prévoir trois parades : `adb install`, un émulateur, ou l'enregistrement du keystore de démonstration sur un compte à distribution limitée. Il faut aussi les documenter dans le README avant la soutenance.

| Risque | Gravité pour AREA | Parade |
|---|---|---|
| Vérification des développeurs Android (2027, mondial) | Élevée si la soutenance a lieu après l'extension | ADB, émulateur, compte à distribution limitée ; documenter la procédure |
| Chaîne d'approvisionnement de la CI (Trivy, mars 2026) | Élevée | Actions épinglées par SHA, Renovate pour les tenir à jour, tokens au moindre privilège ([GHSA-69fq-xp46-6x23](https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23)) |
| Récupération lente de pg-boss (`expireInSeconds` de 15 min par défaut) ; double envoi de cron possible pendant une mise à jour progressive | Moyenne : la démonstration de crash échoue en direct | `heartbeatSeconds` à 30, handlers idempotents, cron à la minute ([pg-boss queues](https://github.com/timgit/pg-boss/blob/master/docs/api/queues.md), [pg-boss scheduling](https://github.com/timgit/pg-boss/blob/master/docs/api/scheduling.md)) |
| Drizzle en 0.x avec une 1.0 en RC qui casse l'API | Moyenne | Version exacte épinglée, pas de migration vers la 1.0 pendant le projet ([v1.0.0-rc.6](https://github.com/drizzle-team/drizzle-orm/releases/tag/v1.0.0-rc.6)) |
| Contrat incomplet : erreurs non documentées, OpenAPI 3.0 par défaut | Moyenne : Schemathesis échoue au premier run | Schéma `ErrorResponse` et décorateur composite ; 3.1 explicite ([API Evangelist](https://apievangelist.com/2026/10/09/a-year-after-openapi-3-2-most-api-tooling-cannot-read-it/)) |
| Rate limiting inopérant : throttler mal nommé, `trustProxy` numérique, compteur en mémoire | Moyenne : SEC-AUTH échoue | Throttler `default`, adresse du proxy, stockage PostgreSQL ([docs NestJS](https://raw.githubusercontent.com/nestjs/docs.nestjs.com/master/content/security/rate-limiting.md)) |
| Jeunesse de briques retenues : Node 26 LTS (5 semaines), React Flow 13 (2 semaines), Orval mis à jour chaque semaine | Faible à moyenne | Épinglage exact ; Node 24 en repli ; React Flow confiné à l'aperçu |
| Cadence Expo (3 à 4 SDK par an) : un SDK 59 peut sortir en cours de projet | Faible | Rester sur SDK 58 jusqu'au rendu ([Expo SDK 57](https://expo.dev/changelog/sdk-57)) |
| Gouvernance d'outils : nom de gitleaks contesté, Better Auth racheté par Vercel, images Flutter gelées, prom-client déprécié, TechEmpower archivé | Faible pour les choix retenus | gitleaks remplaçable par Betterleaks sans changer la configuration ; @prometheus-io/client déjà retenu |
| Point unique de défaillance : PostgreSQL porte tout l'état | Moyenne en production, faible en soutenance | Sauvegarde `pg_dump` testée (SYS-BACKUP) ; tables *unlogged* réservées aux compteurs |
| Automatisation de l'accessibilité partielle (au mieux 57 % selon Deque) | Moyenne : l'audit WCAG AA serait incomplet | Passage manuel au clavier, avec NVDA et TalkBack, consigné dans l'audit commité |
| Inflation des téléchargements npm (×2 à ×35 en un an) | Faible, mais fausse les arguments de popularité | Ne comparer que des paquets mesurés sur la même période |
| Rétention RGPD des jobs archivés de pg-boss (charges utiles utilisateur) | Moyenne pour SEC-GDPR | Régler la purge des archives et vérifier la suppression en cascade |

## Points non vérifiés

Ces affirmations reposent sur des résumés, des connaissances antérieures ou des sources inaccessibles pendant la recherche. Elles ne doivent pas figurer dans le dossier de l'équipe sans vérification directe.

| Point | État | Vérification à faire |
|---|---|---|
| Dernière version de correctif de Node 26 (26.13.0 n'est vue que dans le benchmark Drizzle) | Non confirmé | `docker pull node:26` puis `node -v`, ou nodejs.org |
| Scores officiels pondérés de krausest pour Chrome 158 | Page rendue en JavaScript ; ratios recalculés sans pondération | Page officielle chrome158.html |
| Score composite TechEmpower R23 | Pondérations non récupérées | Site TFB archivé |
| Taux de satisfaction et de rétention du State of JS 2025 par framework | Graphiques non extraits | Dépôt Devographics |
| Parts de React Native et de Flutter au SO Survey 2025 (14,51 % et 13,55 % selon un blog secondaire) | Non confirmé | Tableau officiel du SO Survey |
| Absence de frère natif pour Svelte (état de Svelte Native) | Non vérifié | Dépôt Svelte Native |
| Version de React embarquée par Expo SDK 58, JDK et compileSdk requis, suppression de l'ancienne architecture | Non confirmé | Changelog complet de SDK 58, documentation React Native 0.88 |
| Date de la dernière version d'AppAuth-Android (0.11.1) | Supposée 2022, non vérifiée | Tags GitHub |
| Compatibilité de react-intl, Lingui et Paraglide 3 avec React Native | Non vérifié | Documentation de chaque bibliothèque |
| Couverture des règles d'accessibilité, React Native et typées par Biome et oxlint ; existence et version d'eslint-plugin-jsx-a11y | Non vérifié | Listes de règles de Biome et d'oxc |
| Configuration Vitest générée par `nest new` (transformation SWC pour `emitDecoratorMetadata`) | Non inspecté | Projet généré par la CLI de NestJS 12 |
| Possibilité de faire émettre de l'OpenAPI 3.1 par @nestjs/swagger 12 et nestjs-zod sans retouche | Seul le défaut 3.0 est attesté | Test sur un projet minimal |
| Ajout automatique des erreurs dans le document OpenAPI par ASP.NET Core et Huma | Non confirmé | Documentation de chaque framework |
| Passage du `lookup` d'undici jusqu'à `net.connect` (alternative SSRF avec `fetch`) | Non vérifié | Documentation et code d'undici |
| Comportement de la limitation en périphérie (Traefik, nginx, Envoy), compteurs par instance | Connaissance antérieure | Documentation de chaque proxy |
| Risque de fuite de la clé pgcrypto dans les logs et dans `pg_stat_statements` ; licence BUSL de Vault | Inférence ou connaissance antérieure | Documentation de pgcrypto, LICENSE de Vault |
| Dépendance de @willsoto/nestjs-prometheus 7.0.0 envers prom-client ; ruptures entre prom-client 15 et @prometheus-io/client 0.16 | Non vérifié | `package.json` et CHANGELOG |
| Capacité du backend PostgreSQL de BullMQ à rejoindre la transaction de l'appelant | Non inspecté dans le code | Code source de BullMQ 6 |
| Lignes MySQL, MariaDB, MongoDB, CockroachDB et SurrealDB de la matrice des fonctions (hors DDL MySQL) | Non revérifiées sur sources primaires | Manuels de chaque moteur |
| Scores et rangs DB-Engines de décembre 2026 | Site inaccessible (erreur TLS) | db-engines.com |
| Chiffres du benchmark Prisma | Résumé automatique, page non relue | Article Prisma complet |
| Licences de JointJS+ et de GoJS | Non revérifiées | Sites des éditeurs |
| Rachat de Cirrus Labs par OpenAI | Seul l'avis du README (« une acquisition ») est primaire | Communiqué officiel |
| Quotas GitHub Actions et GHCR, limites de pull de Docker Hub en 2026 ; conditions de GitHub push protection | Non récupérés | Documentation GitHub et Docker |
| Durée du « parcours avancé » d'installation Android (24 h) | Rapportée par la presse | Page d'aide de Google |
| Version courante de Betterleaks et date réelle de sa v1.1.0 (tag du 5 mars, annonce du 19 mars) | Sources contradictoires | Releases GitHub de Betterleaks |
| Taille de l'image de build Android et durée d'un build d'APK à froid | Aucune mesure primaire (les 80 s d'Expo concernent un build debug sur M3 Pro) | Mesure pendant le PoC |

## Conclusion


L'enseignement principal de ce comparatif est que **la meilleure stack pour AREA se juge au nombre de services et de lignes qu'elle évite, pas aux benchmarks**. Les benchmarks sont soit archivés, soit publiés par les éditeurs, soit hors sujet pour une charge de quelques requêtes par seconde. Ce qui sépare réellement les candidats se vérifie en une ligne de documentation. pg-boss accepte une option `db` transactionnelle ; Graphile Worker n'a pas de dead-letter. openid-client figure sur la liste de l'OpenID Foundation ; better-auth n'y figure pas. Schemathesis échoue sur un code HTTP non déclaré. React Flow ne documente aucune connexion au clavier. `eas build --local` exige un compte. Plusieurs choix « par défaut » de 2025 deviennent faux en décembre 2026 pour des raisons factuelles et datées. prom-client est déprécié, Lucia et Arctic sont abandonnés, `npm i prisma` installe une RC, l'image Docker Flutter de référence est gelée, et NestJS génère désormais oxlint et Vitest.

En pratique, le dossier de stack de l'équipe gagne à présenter ses choix comme une chaîne de dépendances plutôt que comme une liste de préférences. **TypeScript partout** rend possible le partage du client Orval, des schémas Zod et des catalogues i18next avec Expo. **PostgreSQL seul** rend possibles la déduplication et l'enfilement atomiques, ce qui fait tomber Redis, l'outbox et un service à sauvegarder, et ancre six features optionnelles sur une même base. Chaque version doit être épinglée et datée, et chaque action CI épinglée par SHA. Le seul risque que l'équipe ne contrôle pas, la vérification des développeurs Android en 2027, se traite par une ligne de procédure dans le README, pas par un changement de stack.
