# PoC 06 : contrat OpenAPI et tests de conformité

## Question

Le sujet impose que le serveur serve une description OpenAPI de son API HTTP avec une interface navigable, qu'elle couvre chaque endpoint appelé par les clients, réponses d'erreur comprises, et qu'**un test échoue quand l'implémentation et la description divergent**.

1. Quelle stack serveur produit cette description avec le moins d'effort et le moins de risque de dérive (source unique de vérité, erreurs documentées, validation à l'exécution) ?
2. Quel outil de test de contrat détecte réellement une dérive, avec combien de faux positifs et en combien de temps ?

L'hypothèse de départ « NestJS 12 + nestjs-zod + Schemathesis » est **mise à l'épreuve**, pas supposée.

## Candidats et versions exactes

Date : 2026-12-02. Machine : Linux x86_64, 16 CPU, Node 24.22.3, Python 3.14.10, Docker 29. TypeScript 6.0.3 partout (le dernier `latest` npm est TypeScript 7.0.2, mais `@nestjs/cli` 12.0.15 dépend de `typescript ~6.0.2` et `@nestjs/swagger` accepte `^5.5 || ^6`).

| Implémentation | Paquets (versions exactes, `package-lock.json` / `requirements.txt` versionnés) |
|---|---|
| `nest-swagger` | @nestjs/core, common, platform-express 12.6.3, @nestjs/swagger 12.1.3 (plugin CLI), class-validator 0.15.1, class-transformer 0.5.1, @nestjs/cli 12.0.15 |
| `nest-zod` | @nestjs/* 12.6.3, @nestjs/swagger 12.1.3, nestjs-zod 5.6.0, zod 4.6.7 |
| `fastify-typebox` | fastify 5.12.8, @fastify/swagger 9.9.5, @fastify/swagger-ui 6.1.5, typebox 1.4.7, @fastify/type-provider-typebox 6.3.0 |
| `hono-zod-openapi` | hono 4.13.23, @hono/zod-openapi 1.6.3, @hono/node-server 2.1.11, @hono/swagger-ui 0.6.2, zod 4.6.7 |
| `fastapi` | fastapi 0.165.0, pydantic 2.14.4, uvicorn 0.55.0 (starlette 1.10.0) |
| `orpc` (option 6) | @orpc/server, @orpc/openapi, @orpc/zod 1.17.3, zod 4.6.7 |

tsoa n'a qu'une 7.0.0-rc.0 et ts-rest n'a rien publié depuis juin 2025 : oRPC, actif (release la veille), a été retenu comme 6e candidat.

| Outil de contrat | Version |
|---|---|
| Vitest + ajv (test maison, `contract-tests/contract.test.ts`) | vitest 5.1.2, ajv 8.20.0, ajv-formats 3.0.1, @seriousme/openapi-schema-validator 2.12.0 |
| Prism (proxy de validation) | Docker `stoplight/prism:5.15.10` |
| Schemathesis | Docker `ghcr.io/schemathesis/schemathesis:v4.34.4` (= `stable` le 2026-12-02) |
| Dredd | npm `dredd@14.1.0` (dépôt `apiaryio/dredd` **archivé**, dernier push 2024-05-11) |
| Lint | @redocly/cli 2.86.0 |

## Méthode

- **La même API** dans les 6 implémentations : `GET /workflows/{id}` → 200 | 404, `POST /workflows` (validation du corps) → 201 | 400, `GET /me` avec bearer token → 200 | 401. Chaque serveur sert `/openapi.json` et une UI sur `/docs`. Le code est écrit de façon idiomatique, en documentant toutes les erreurs comme l'exige le sujet.
- **Dérives** (`DRIFT=` dans `drift.ts` / `drift.py`, harnais exclu du décompte de lignes) : `rename` (le champ `name` est renvoyé sous le nom `title`), `omit` (le champ requis `createdAt` est omis), `status409` (un POST valide renvoie un 409 non documenté). Pour injecter la dérive, le typage est contourné (`any`), ce qui simule des données venues d'une couche non typée.
- **Spécification** : export de `/openapi.json`, puis `redocly lint` en ruleset `minimal` (validité) et `recommended` (style).
- **Tests de contrat**, sur la version correcte et sur chaque dérive :
  - *Vitest + ajv* : 6 scénarios (workflow existant, absent, POST valide, POST invalide, `/me` sans et avec token). Chaque réponse doit avoir un statut documenté et un corps conforme au schéma du document servi, lui-même validé par `@seriousme/openapi-schema-validator`.
  - *Prism proxy* : les mêmes 6 scénarios, envoyés à travers `prism proxy`. Un test échoue si l'en-tête `sl-violations` contient une violation de **réponse**. Les violations de requête sont ignorées : elles sont attendues dans les tests négatifs.
  - *Schemathesis* : `--checks all`, `--max-examples 30`, `--seed 42`, avec un header `Authorization: Bearer …`.
  - *Dredd* : lancé sur chaque spec, en best effort.
- **Détection** : une dérive est « détectée » si l'outil produit au moins un échec absent de la version correcte. Les **FP** sont les échecs sur la version correcte.

## Résultats (mesurés, `results/RESULTS.md`)

Mesures du 2026-12-02. La machine était chargée par d'autres PoC (load average d'environ 20 sur 16 CPU) et les 6 implémentations tournent en parallèle : **les temps sont indicatifs**. `run.sh` complet : 173 s.

### Spécifications générées

| Implémentation | OpenAPI | 400/401/404 documentés | Effort pour documenter les erreurs | Validation des réponses à l'exécution (dérive `rename`) | Déclarations d'un champ | LOC | Redocly minimal (err/warn) |
|---|---|---|---|---|---|---|---|
| nest-swagger | 3.0.0 | oui | manuel : 3 décorateurs `@ApiXxxResponse` + `@ApiProperty` pour l'union | **non** : 200 avec `title` envoyé au client | 1 classe, mais type TS + décorateurs class-validator | 72 | 0/6 |
| nest-zod | 3.0.0 | oui | manuel : 3 `@ApiResponse` (`@ZodResponse` ne couvre que le succès) | **oui** : 500 | 1 (schéma Zod) | 79 | 0/6 |
| fastify-typebox | 3.0.3 | oui | manuel : 3 entrées `schema.response` | **oui** : 500 (sérialiseur) | 1 (TypeBox) | 67 | 0/10 |
| hono-zod-openapi | 3.0.3 | oui | manuel : 3 entrées `responses` | **non** : 200 avec corps faux | 1 (Zod) | 50 | 0/6 |
| fastapi | 3.1.0 | oui (+ 422 jamais renvoyé) | partiel : 422 automatique, mais le 400 exige un handler + 3 `responses=` | **oui** : 500 | 1 (Pydantic) | 41 | 0/3 |
| orpc | 3.1.1 | oui | manuel : 3 `.errors()` ; le 400 de validation **n'est pas documenté** tant que `BAD_REQUEST` n'est pas déclaré | **oui** : 500 | 1 (Zod) | 60 | 1/5 (`no-server-trailing-slash`) |

**Aucun framework ne documente 400/401/404 sans effort par route.** Le ruleset `recommended` de Redocly donne 3 à 6 erreurs partout. Ce sont des règles de style (`operation-summary`, `security-defined` sur les routes publiques, `no-empty-servers`), pas des erreurs de validité.

### Matrice de détection (outil × dérive)

Identique pour les 6 implémentations, d'où la synthèse ci-dessous. Le détail par implémentation est dans `results/RESULTS.md`.

| Outil | FP sur la version correcte | rename | omit | 409 non documenté | Temps par run (version correcte) |
|---|---|---|---|---|---|
| Vitest + ajv | **0** sur 6 implémentations | oui (6/6) | oui (6/6) | oui (6/6) | 1,0 à 1,8 s |
| Prism proxy | **0** sur 6 | oui (6/6) | oui (6/6) | oui (6/6) | 22 à 23,5 s (démarrage du conteneur inclus) |
| Schemathesis | **1 à 4** selon l'implémentation | oui (6/6) | oui (6/6) | oui (6/6) | 31,7 à 34,5 s (conteneur inclus) |
| Dredd 14.1.0 | non exécutable | n/a | n/a | n/a | refuse les 6 specs |

Comment les dérives se manifestent :
- Sur les frameworks qui valident les réponses (nest-zod, Fastify, FastAPI, oRPC), une dérive `rename` ou `omit` devient un **500**. Vitest et Prism signalent alors un statut non documenté, Schemathesis `ST101 Server error` + `ST103 Undocumented status code`.
- Sur nest-swagger et Hono, le corps faux part chez le client. Vitest le voit (« must have required property »), Prism aussi, et Schemathesis lève `ST108 Response violates schema`.

Échecs de Schemathesis sur la version **correcte**. Ce sont presque tous de **vrais écarts** que les autres outils ne voient pas :

| Implémentation | Échec | Nature |
|---|---|---|
| toutes sauf FastAPI | `ST204` : méthode non déclarée (TRACE…) → 404 au lieu de 405 | sémantique HTTP, hors contrat ; à exclure ou corriger (`--exclude-checks unsupported_method`) |
| nest-swagger | `ST202` : un corps avec une propriété en plus est refusé (`forbidNonWhitelisted`), alors que la spec ne déclare pas `additionalProperties: false` | vrai écart spec/implémentation |
| fastify-typebox | `ST201` : un corps avec propriété en plus est **accepté** (ajv de Fastify en `removeAdditional`), alors que la spec dit `additionalProperties: false` | vrai écart |
| hono-zod-openapi | `ST105` : un JSON mal formé renvoie un 400 en `text/plain` non documenté | vrai écart |
| fastapi | `ST201` : `{"enabled": 0}` est accepté (coercition laxiste de Pydantic) alors que la spec exige un booléen | vrai écart |

Dredd : `npm i dredd@14.1.0` réussit sur Node 24, mais les 6 specs sont rejetées à l'analyse (« Required URI parameter 'id' has no example or default value », puis « API description processing error »). Dredd ignore aussi `minLength` et `maxLength` en OAS 3. Il faudrait ajouter des `example` à la main. Le projet est archivé : **écarté**.

## Verdict

**Stack serveur : NestJS 12 + nestjs-zod reste un bon choix, avec une réserve de compatibilité.**
- *Pour* : un seul schéma Zod sert à la fois au type TS, à la validation d'entrée, à la **validation des réponses à l'exécution** et au document OpenAPI. Une dérive devient un 500 bruyant au lieu d'un corps faux silencieux. La spec 3.0 est propre (0 erreur Redocly minimal) et sert d'entrée au PoC 07.
- *Contre (mesuré)* : nestjs-zod 5.6.0 déclare `@nestjs/common ^10 || ^11` en peer. Sur Nest 12, `npm install` échoue (`ERESOLVE`) et il faut un bloc `overrides`, après quoi tout fonctionne dans ce PoC. Les erreurs restent à documenter à la main (`@ApiResponse` par code). Le code est le plus long des 6 (79 LOC).
- *Alternatives crédibles* : **Fastify + TypeBox** (validation à l'exécution, et le type provider refuse `reply.code(409)` à la compilation) et **oRPC** (500 à l'exécution, spec 3.1). **Hono + zod-openapi** est le plus concis côté TS (50 LOC) et refuse aussi un 409 non déclaré à la compilation, mais ne valide pas les réponses à l'exécution. **nest-swagger + class-validator** cumule double déclaration et absence de validation des réponses : à éviter. **FastAPI** est le plus court (41 LOC) mais impose un deuxième langage, et documente un 422 que le sujet ne veut pas.

**Test de contrat : Vitest + ajv dans la CI (exigence « un test échoue… ») + Schemathesis en complément.**
- Vitest + ajv : 100 % des dérives détectées, 0 FP, environ 1 à 2 s, sans Docker. Il valide les réponses que les scénarios provoquent réellement, ce qui rend la **couverture des scénarios** décisive.
- Schemathesis : détecte aussi 100 % des dérives et, en plus, trouve de **vrais écarts** que personne n'a écrits en test (propriétés en plus, coercition, content-type d'erreur). Il faut traiter `ST204` (renvoyer 405 ou exclure le check) et fournir des données de test : les IDs aléatoires donnent 404 (avertissement « Missing test data »), donc le chemin 200 de `GET /workflows/{id}` n'est atteint qu'à travers d'autres opérations.
- Prism proxy : même détection que Vitest + ajv sur le même trafic, pour environ 20 s de plus et deux pièges (voir Limites). Il n'apporte rien ici.
- Dredd : archivé et inutilisable sur ces specs.

## Limites

- API jouet de 3 routes, stockage en mémoire, un seul type d'erreur par route. Sur une vraie API, l'effort de documentation des erreurs (3 annotations ici) croît avec le nombre de routes.
- Dérives injectées en contournant le typage. Dans Fastify et Hono, un 409 non déclaré est refusé à la compilation (cast `as any` nécessaire) : une partie des dérives réelles serait donc stoppée avant tout test.
- La détection par Vitest et Prism dépend des scénarios écrits. Une dérive sur une route non couverte passe inaperçue.
- Schemathesis : 30 exemples par opération et une seed fixe. Les échecs `ST204` varient d'une opération à l'autre selon l'échantillonnage.
- Prism 5.15.10 (Docker) plante au démarrage en mode multiprocess (`Cannot read properties of undefined (reading 'isPrimary')`). Contournement : `-m false`. Il signale aussi les violations de *requête*, qu'il faut filtrer.
- Vite/Vitest réserve les variables d'environnement `MODE` et `BASE_URL` : un premier run avec ces noms a faussé les mesures Prism, corrigé (`CONTRACT_MODE`, `TARGET_URL`).
- Plugin CLI `@nestjs/swagger` : il n'agit que sur les fichiers `*.dto.ts` / `*.entity.ts`. Un fichier nommé `dto.ts` produit des schémas vides, sans aucun avertissement.
- Fastify : avec `Type.Ref`, l'inférence de type est perdue. Les schémas sont donc passés inline et apparaissent dupliqués inline dans la spec (`no-unused-components`).
- Temps mesurés sur une machine chargée, 6 implémentations en parallèle.

## Reproduction

```bash
cd poc/06-openapi-contract
./run.sh   # environ 3 à 8 min ; écrit results/results.json, results/RESULTS.md, results/specs/*.json, results/raw/**
```

Prérequis : Node 24, npm, uv (Python 3.14), Docker, curl, jq. Ports hôte 44011 à 44026 libres. Conteneurs `poc-06-*`, supprimés automatiquement (`--rm`).

Structure :
- `impls/<impl>/` : les 6 serveurs. `drift.ts` / `drift.py` est le harnais de dérive.
- `contract-tests/contract.test.ts` : test Vitest + ajv / Prism.
- `scripts/run-impl.sh` : variantes × outils pour une implémentation.
- `scripts/aggregate.mjs` : matrice et tableaux.
- `scripts/static.json` : constats issus de la lecture du code (effort de documentation des erreurs, déclarations, typage).
- `tools/dredd/` : installation isolée de Dredd.
