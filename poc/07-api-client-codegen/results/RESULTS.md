# Résultats PoC 07 : génération du client API

Généré le 2026-12-02T00:22:04.973Z par `run.sh` (Node v24.22.3, charge machine `15.95 20.45 19.62 5/2687 459810` : temps indicatifs). Spec d'entrée : NestJS + nestjs-zod du PoC 06.

| Outil | Génération (s) | Fichiers (.ts) | LOC | Taille (Ko) | Dépendances runtime | tsc --strict (DOM) | tsc --strict sans DOM | Appel Node 24 OK | Globals DOM | Bundle min+gzip (o) | Hooks TanStack | Erreurs typées |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| hey-api | 0.6 | 17 (17) | 1883 | 59.7 | @tanstack/react-query | oui | non | oui | 0 | 4014 | oui | oui (error: ErrorOutput) |
| orval | 0.6 | 1 (1) | 299 | 13.4 | @tanstack/react-query | oui | oui | oui | 0 | 300 | oui | oui (union discriminée par status) |
| openapi-typescript | 0.8 | 1 (1) | 174 | 4.3 | openapi-fetch | oui | oui | oui | 0 | 2729 | non | oui (error: ErrorOutput) |
| openapi-generator | 33.4 | 17 (9) | 925 | 32.9 | aucune | oui | non | oui | 0 | 2149 | non | non (ResponseError + Response brute) |
| kubb | 0.9 | 24 (24) | 2076 | 89.8 | @tanstack/react-query | oui | oui | oui | 0 | 6612 | oui | oui (ErrorOutput | EmptyErrorBody, throwOnError:false) |
| swagger-typescript-api | 1.6 | 1 (1) | 332 | 9.9 | aucune | oui | oui | oui | 0 | 1355 | non | partiel (type généré, mais exception `unknown` : cast requis) |

## Détails

- **hey-api** tsc sans DOM : `gen/hey-api/client/client.gen.ts(232,26): error TS2304: Cannot find name 'BodyInit'. gen/hey-api/client/client.gen.ts(243,52): error TS2304: Cannot find name 'BodyInit'. npm notice run npx npm notice run 'tsc' -p build/tsconfig.hey-api.nodom.json`
- **hey-api** sortie de l'appel : `{"name":"Daily digest","status404":404,"message":"Workflow missing not found"}`
- **orval** sortie de l'appel : `{"name":"Daily digest","status404":404,"message":"Workflow missing not found"}`
- **openapi-typescript** sortie de l'appel : `{"name":"Daily digest","status404":404,"message":"Workflow missing not found"}`
- **openapi-generator** tsc sans DOM : `S2304: Cannot find name 'RequestCredentials'. gen/openapi-generator/runtime.ts(81,24): error TS2304: Cannot find name 'RequestCredentials'. gen/openapi-generator/runtime.ts(139,33): error TS2345: Argument of type 'Response | undefined' is not assignable to parameter of type 'Response'. Type 'undefined' is not assignable to type 'Response'. gen/openapi-generator/runtime.ts(232,31): error TS18048: '`
- **openapi-generator** sortie de l'appel : `{"name":"Daily digest","status404":404,"message":"Workflow missing not found"}`
- **kubb** sortie de l'appel : `{"name":"Daily digest","status404":404,"message":"Workflow missing not found"}`
- **swagger-typescript-api** sortie de l'appel : `{"name":"Daily digest","status404":404,"message":"Workflow missing not found"}`
