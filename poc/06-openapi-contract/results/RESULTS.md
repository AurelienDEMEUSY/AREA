# Résultats PoC 06 : contrat OpenAPI

Généré le 2026-12-02T00:18:30.790Z par `run.sh`. Charge machine au lancement : `22.98 19.21 18.25 21/2845 359654` (autres PoC en parallèle, les temps sont indicatifs).

## Spécifications générées

| Implémentation | OpenAPI | UI /docs | Réponses GET /workflows/{id} | POST /workflows | GET /me | Redocly minimal (err/warn) | Redocly recommended (err/warn) | LOC | Validation runtime des réponses (GET wf_1 en drift rename) |
|---|---|---|---|---|---|---|---|---|---|
| nest-swagger | 3.0.0 | 200 | 200, 404 | 201, 400 | 200, 401 | 0/6 | 6/1 | 72 | non (200, corps faux envoyé) |
| nest-zod | 3.0.0 | 200 | 200, 404 | 201, 400 | 200, 401 | 0/6 | 6/1 | 79 | oui (500) |
| fastify-typebox | 3.0.3 | 200 | 200, 404 | 201, 400 | 200, 401 | 0/10 | 6/5 | 67 | oui (500) |
| hono-zod-openapi | 3.0.3 | 200 | 200, 404 | 201, 400 | 200, 401 | 0/6 | 6/1 | 50 | non (200, corps faux envoyé) |
| fastapi | 3.1.0 | 200 | 200, 404, 422 | 201, 400, 422 | 200, 401 | 0/3 | 3/1 | 41 | oui (500) |
| orpc | 3.1.1 | 200 | 200, 404 | 201, 400 | 200, 401 | 1/5 | 6/2 | 60 | oui (500) |

## Matrice de détection (outil × drift)

Cellule = dérive détectée (nouvel échec par rapport à la version correcte). FP = échecs sur la version correcte. Temps en secondes (version correcte).

| Implémentation | Outil | FP (correct) | rename | omit | 409 non documenté | Temps (s) |
|---|---|---|---|---|---|---|
| nest-swagger | vitest | 0 | oui | oui | oui | 1.0 |
| nest-swagger | prism | 0 | oui | oui | oui | 23.0 |
| nest-swagger | schemathesis | 3 | oui | oui | oui | 33.8 |
| nest-swagger | dredd | n/a | n/a | n/a | n/a | 3.1 |
| nest-zod | vitest | 0 | oui | oui | oui | 1.1 |
| nest-zod | prism | 0 | oui | oui | oui | 23.1 |
| nest-zod | schemathesis | 2 | oui | oui | oui | 31.7 |
| nest-zod | dredd | n/a | n/a | n/a | n/a | 5.2 |
| fastify-typebox | vitest | 0 | oui | oui | oui | 1.4 |
| fastify-typebox | prism | 0 | oui | oui | oui | 23.0 |
| fastify-typebox | schemathesis | 4 | oui | oui | oui | 34.5 |
| fastify-typebox | dredd | n/a | n/a | n/a | n/a | 3.1 |
| hono-zod-openapi | vitest | 0 | oui | oui | oui | 1.8 |
| hono-zod-openapi | prism | 0 | oui | oui | oui | 23.5 |
| hono-zod-openapi | schemathesis | 3 | oui | oui | oui | 34.0 |
| hono-zod-openapi | dredd | n/a | n/a | n/a | n/a | 3.1 |
| fastapi | vitest | 0 | oui | oui | oui | 1.1 |
| fastapi | prism | 0 | oui | oui | oui | 23.5 |
| fastapi | schemathesis | 1 | oui | oui | oui | 34.0 |
| fastapi | dredd | n/a | n/a | n/a | n/a | 2.9 |
| orpc | vitest | 0 | oui | oui | oui | 1.8 |
| orpc | prism | 0 | oui | oui | oui | 22.0 |
| orpc | schemathesis | 2 | oui | oui | oui | 32.1 |
| orpc | dredd | n/a | n/a | n/a | n/a | 6.2 |

## Détail des faux positifs (version correcte)

- **nest-swagger / schemathesis** : `POST /workflows: ST204 Wrong response to undeclared method` ; `POST /workflows: ST202 Schema-valid request rejected` ; `GET /me: ST204 Wrong response to undeclared method`
- **nest-swagger / dredd** : outil non exécutable (voir `results/raw/nest-swagger/none/dredd.txt`)
- **nest-zod / schemathesis** : `POST /workflows: ST204 Wrong response to undeclared method` ; `GET /me: ST204 Wrong response to undeclared method`
- **nest-zod / dredd** : outil non exécutable (voir `results/raw/nest-zod/none/dredd.txt`)
- **fastify-typebox / schemathesis** : `POST /workflows: ST204 Wrong response to undeclared method` ; `POST /workflows: ST201 Schema-violating request accepted` ; `GET /me: ST204 Wrong response to undeclared method` ; `GET /workflows/{id}: ST204 Wrong response to undeclared method`
- **fastify-typebox / dredd** : outil non exécutable (voir `results/raw/fastify-typebox/none/dredd.txt`)
- **hono-zod-openapi / schemathesis** : `POST /workflows: ST204 Wrong response to undeclared method` ; `POST /workflows: ST105 Undocumented Content-Type` ; `GET /me: ST204 Wrong response to undeclared method`
- **hono-zod-openapi / dredd** : outil non exécutable (voir `results/raw/hono-zod-openapi/none/dredd.txt`)
- **fastapi / schemathesis** : `POST /workflows: ST201 Schema-violating request accepted`
- **fastapi / dredd** : outil non exécutable (voir `results/raw/fastapi/none/dredd.txt`)
- **orpc / schemathesis** : `POST /workflows: ST204 Wrong response to undeclared method` ; `GET /me: ST204 Wrong response to undeclared method`
- **orpc / dredd** : outil non exécutable (voir `results/raw/orpc/none/dredd.txt`)

## Règles Redocly déclenchées

- **nest-swagger** : minimal ["warn:no-empty-servers","warn:operation-summary","warn:security-defined"] ; recommended ["error:no-empty-servers","error:operation-summary","error:security-defined","warn:info-license"]
- **nest-zod** : minimal ["warn:no-empty-servers","warn:operation-summary","warn:security-defined"] ; recommended ["error:no-empty-servers","error:operation-summary","error:security-defined","warn:info-license"]
- **fastify-typebox** : minimal ["warn:no-empty-servers","warn:operation-summary","warn:no-unused-components","warn:security-defined"] ; recommended ["error:no-empty-servers","error:operation-summary","error:security-defined","warn:info-license","warn:no-unused-components"]
- **hono-zod-openapi** : minimal ["warn:no-empty-servers","warn:operation-summary","warn:security-defined"] ; recommended ["error:no-empty-servers","error:operation-summary","error:security-defined","warn:info-license"]
- **fastapi** : minimal ["warn:no-empty-servers","warn:security-defined"] ; recommended ["error:no-empty-servers","error:security-defined","warn:info-license"]
- **orpc** : minimal ["error:no-server-trailing-slash","warn:operation-summary","warn:security-defined"] ; recommended ["error:no-server-trailing-slash","error:operation-summary","error:security-defined","warn:info-license","warn:no-illogical-composition-keywords"]
