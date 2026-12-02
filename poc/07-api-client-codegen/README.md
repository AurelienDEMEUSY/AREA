# PoC 07 : génération du client API typé

## Question

Les clients web (React) et mobile (React Native / Expo) consomment l'API à travers un client typé **généré** depuis la description OpenAPI servie par le serveur (contrat du PoC 06). Quel générateur produire :

- un code qui compile en `tsc --strict` ;
- un appel qui fonctionne réellement depuis Node 24 (`fetch`) ;
- aucun global propre au DOM (compatibilité React Native) ;
- un bundle léger ;
- des hooks TanStack Query ;
- des **réponses d'erreur typées** ?

L'hypothèse de départ « @hey-api/openapi-ts » est **comparée**, pas supposée.

## Candidats et versions exactes

Entrée : la spec servie par l'implémentation **NestJS 12 + nestjs-zod** du PoC 06 (OpenAPI 3.0.0, 3 opérations, schémas `Workflow_Output`, `CreateWorkflow`, `Me_Output`, `Error_Output`).

| Outil | Version | Configuration |
|---|---|---|
| @hey-api/openapi-ts | 0.99.0 | plugins `@hey-api/client-fetch` + `@tanstack/react-query` |
| Orval | 8.51.0 | `client: 'react-query'`, `httpClient: 'fetch'` (`orval.config.ts`) |
| openapi-typescript + openapi-fetch | 7.13.0 + 0.17.0 | types seuls, client générique à l'exécution |
| openapi-generator-cli | Docker `openapitools/openapi-generator-cli:v7.28.0` | générateur `typescript-fetch` |
| Kubb | kubb 5.29.3, @kubb/adapter-oas 5.29.3, plugin-ts 6.0.5, plugin-fetch 6.7.5, plugin-react-query 5.14.4 | `kubb.config.ts` |
| swagger-typescript-api | 13.15.0 | client fetch par défaut |

Outillage : TypeScript 6.0.3, esbuild 0.28.2, @tanstack/react-query 5.108.4, Node 24.22.3.

## Méthode

`run.sh` démarre le serveur nest-zod du PoC 06 sur le port 44050 et télécharge `openapi.json`. `scripts/measure.mjs` fait ensuite, pour chaque outil :

1. **Génération** dans `gen/<outil>/`, chronométrée. Le temps inclut `npx`, et le démarrage du conteneur pour openapi-generator.
2. **Taille** : nombre de fichiers, lignes non vides et octets des fichiers `.ts` générés.
3. **Dépendances runtime** : imports nus (hors `node:`) du code généré et de l'exemple d'appel.
4. **`tsc --strict --noEmit`** sur le code généré + l'exemple, avec `lib: es2023 + dom` comme une app web. Puis une seconde passe **sans DOM** (`lib: es2023`, `types: node`), simple indice de dépendance aux types du navigateur.
5. **Globals DOM** : recherche de `window|document|XMLHttpRequest|localStorage|sessionStorage|navigator` hors commentaires.
6. **Bundle** : `esbuild samples/<outil>.ts --bundle --minify --platform=browser`, puis gzip -9. L'exemple importe **un seul appel** (`getWorkflow`).
7. **Appel réel** : ce même bundle est exécuté avec Node 24. Il appelle `GET /workflows/wf_1`, puis `GET /workflows/missing`. Succès si le nom vaut `Daily digest`, si le statut vaut 404 et si le message d'erreur est lu.
8. **Hooks TanStack** : présence de hooks ou de `queryOptions` important `@tanstack/react-query`.
9. **Erreurs typées** : lecture des exemples `samples/*.ts`. Le corps du 404 est-il accessible avec son type, sans cast ?

## Résultats (mesurés, `results/RESULTS.md`)

Run du 2026-12-02. Machine chargée par d'autres PoC (load average d'environ 16 à 20 sur 16 CPU) : **temps indicatifs**. `run.sh` complet : 70 s.

| Outil | Génération (s) | Fichiers (.ts) | LOC | Taille (Ko) | Dépendances runtime | tsc --strict (DOM) | tsc strict sans DOM | Appel Node 24 | Globals DOM | Bundle min / min+gzip (o) | Hooks TanStack | Erreurs typées |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| hey-api | 0,6 | 17 (17) | 1 883 | 59,7 | @tanstack/react-query (hooks seulement) | oui | non (`BodyInit`) | oui | 0 | 9 703 / 4 014 | oui | oui (`error: ErrorOutput`) |
| Orval | 0,6 | 1 (1) | 299 | 13,4 | @tanstack/react-query (hooks seulement) | oui | oui | oui | 0 | 408 / **300** | oui | oui (union discriminée par `status`) |
| openapi-typescript + openapi-fetch | 0,8 | 1 (1) | 174 | 4,3 | openapi-fetch | oui | oui | oui | 0 | 6 822 / 2 729 | non (*) | oui (`error: ErrorOutput`) |
| openapi-generator typescript-fetch | 33,4 (12 à 14 s lors d'autres runs) | 17 (9) | 925 | 32,9 | aucune | oui | non (`RequestCredentials`…) | oui | 0 | 6 241 / 2 149 | non | **non** (`ResponseError` + `Response` brute) |
| Kubb | 0,9 | 24 (24) | 2 076 | 89,8 | @tanstack/react-query (hooks seulement) | oui | oui | oui | 0 | 16 718 / 6 612 | oui | oui (`ErrorOutput \| EmptyErrorBody`, avec `throwOnError: false`) |
| swagger-typescript-api | 1,6 | 1 (1) | 332 | 9,9 | aucune | oui | oui | oui | 0 | 3 145 / 1 355 | non | partiel (type `HttpResponse<_, ErrorOutput>` généré, mais l'exception est `unknown` : cast requis) |

(*) Hooks disponibles via le paquet séparé `openapi-react-query`, non mesuré ici.

Constats :
- **Les 6 outils** compilent en strict avec DOM, réussissent l'appel réel depuis Node 24 et n'utilisent **aucun global DOM**. Aucun n'est donc éliminé sur la compatibilité React Native au sens du `grep`.
- **Pièges rencontrés** :
  - openapi-typescript 7.13.0 déclare `typescript ^5.x` en peer : avec TypeScript 6, `npm install` échoue (`ERESOLVE`) et il faut un bloc `overrides`.
  - Kubb 5 : le format v4 `input: { path }` est refusé (`KUBB_LEGACY_INPUT`).
  - Kubb 5 : `pluginClient({ client: 'fetch' })` génère sans erreur du code qui importe un runtime `.kubb/client` **absent**. Il faut `@kubb/plugin-fetch`.
  - Kubb 5 : les versions des plugins (5.x / 6.x) diffèrent de celle du CLI (5.29.3).
- `npm audit` (dépendances de **génération** uniquement) : 2 vulnérabilités hautes et 3 critiques, via `@hey-api/openapi-ts` → `@hey-api/json-schema-ref-parser` (js-yaml) et `cross-spawn`. Rien n'est embarqué dans le client généré.
- Orval injecte la `baseUrl` **au moment de la génération** (`http://127.0.0.1:44050` en dur dans le code). Pour changer d'environnement (web / Expo / prod), il faut un *mutator* personnalisé. hey-api, openapi-fetch, Kubb et swagger-typescript-api la configurent à l'exécution.

## Verdict

**@hey-api/openapi-ts est confirmé comme choix par défaut, avec Orval comme alternative sérieuse.**

- **hey-api** : erreurs typées sans cast (`{ data, error }`), hooks TanStack Query générés, client fetch embarqué (aucune dépendance runtime pour un appel), `baseUrl` et auth (`security: bearer`) configurables à l'exécution, ce qui convient au web comme à Expo. Coût : 1 883 LOC générées et un bundle de 4,0 Ko gzip pour un appel. Il dépend des types DOM (`BodyInit`), ce qui reste sans conséquence en React Native, dont les types déclarent `fetch` et `BodyInit`. Ce dernier point n'a pas été vérifié par compilation RN.
- **Orval** : le plus léger (300 o gzip, un seul fichier, compile sans DOM), hooks et erreurs typés par union sur `status`. Mais la `baseUrl` est figée à la génération, ce qui demande un mutator pour le multi-environnement.
- **openapi-typescript + openapi-fetch** : le plus petit en code généré (174 LOC de types), erreurs typées, mais pas de hooks générés.
- **Kubb** : fonctionnel mais le plus gros (6,6 Ko gzip, 2 076 LOC), configuration v5 piégeuse et versions de plugins désalignées.
- **openapi-generator typescript-fetch** : erreurs non typées, Java/Docker, génération la plus lente. **Écarté.**
- **swagger-typescript-api** : léger, mais l'erreur exige un cast, et pas de hooks. **Écarté** pour ce besoin.

## Limites

- Une seule spec, petite : 3 opérations, sans `oneOf`, enum, pagination, upload ni SSE. Le classement sur la taille peut s'inverser sur une vraie API.
- Le bundle mesure un seul appel sans hooks. Le coût de `@tanstack/react-query` n'est pas compté.
- La compatibilité React Native est vérifiée par `grep` et par un `tsc` sans DOM (avec types Node), **pas** par un build Metro / Expo réel.
- « Erreurs typées » est un jugement fondé sur ce que le code d'exemple peut écrire sans cast, vérifié par `tsc --strict`.
- Temps mesurés sur une machine chargée. openapi-generator a varié entre 12 et 33 s selon la charge Docker.

## Reproduction

```bash
cd poc/07-api-client-codegen
./run.sh   # environ 1 à 2 min ; dépend de ../06-openapi-contract/impls/nest-zod (npm ci + nest build)
```

Prérequis : Node 24, npm, Docker, curl. Port hôte 44050 libre. Conteneur `poc-07-openapi-generator` (`--rm`). Ne pas lancer en même temps que `06-openapi-contract/run.sh` : les deux font `npm ci` dans `impls/nest-zod`.

Sorties :
- `results/results.json` et `results/RESULTS.md` ;
- `gen/<outil>/` : code généré ;
- `build/` : tsconfig par outil et bundles ;
- `samples/<outil>.ts` : exemple d'appel par outil.
