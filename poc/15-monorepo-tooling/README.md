# PoC 15 : outillage du monorepo (gestionnaire de paquets, orchestrateur, lint/format)

## Question

Pour le monorepo TypeScript AREA (`apps/web` React + Vite, `apps/mobile` Expo / React Native, `apps/server` NestJS 12, `packages/shared` client d'API + schémas Zod + i18n), la proposition actuelle tient-elle face aux alternatives ?

- **Proposition challengée** : pnpm workspaces + Turborepo, ESLint 10 + typescript-eslint + Prettier.
- **A. Gestionnaires de paquets** : npm, pnpm, Yarn 4 (node-modules et PnP), Bun.
- **B. Orchestrateurs** : aucun (`pnpm -r`), Turborepo, Nx.
- **C. Lint / format** : ESLint + typescript-eslint (règles typées) + react-hooks + jsx-a11y + Prettier ; Biome ; oxlint (avec et sans `--type-aware`, et en pré-passe d'ESLint) ; oxfmt.

Date des mesures : 2026-12-02. Durée totale de `./run.sh` : 692 s (11 min 32 s), sur une machine au repos (lancé après la fin des autres benchmarks).

## Candidats et versions exactes

| Rôle | Candidat | Version |
|---|---|---|
| Runtime | Node.js | 24.22.3 |
| Gestionnaire | npm | 12.2.3 |
| Gestionnaire | pnpm (via corepack 0.36.0) | 12.25.1 |
| Gestionnaire | Yarn Berry (via corepack), `nodeLinker: node-modules` et `nodeLinker: pnp` | 4.19.0 |
| Gestionnaire | Bun | 1.4.5 |
| Orchestrateur | Turborepo | 2.11.13 |
| Orchestrateur | Nx | 24.1.0 |
| Lint | ESLint, @eslint/js, typescript-eslint, eslint-plugin-react-hooks, eslint-plugin-jsx-a11y, globals | 10.16.0, 10.0.1, 8.74.0, 7.1.1, 6.10.2, 17.15.0 |
| Lint + format | Biome | 2.6.9 |
| Lint | oxlint, oxlint-tsgolint (pour `--type-aware`) | 1.96.0, 7.0.2009 |
| Format | Prettier | 3.10.1 |
| Format | oxfmt | 0.81.0 |

Dépendances des applications (identiques pour tous les gestionnaires) : TypeScript 6.0.3, Vitest 5.1.2, React 19.3.0, Vite 8.4.0, @vitejs/plugin-react 6.3.0, react-aria-components 1.22.1, Expo 58.1.0, React Native 0.88.1, NestJS 12.6.3, @nestjs/cli 12.0.15, nestjs-zod 5.6.0, Zod 4.6.7, i18next 27.2.10, react-i18next 18.0.3.

## Méthode

**Code mesuré.** `scripts/gen.mjs` copie `template/` (sources reprises en lecture seule de `08-web-frameworks/apps/react`, `06-openapi-contract/impls/nest-zod` et `10-mobile-apk-build/apps/expo-app`, adaptées pour importer `@area/shared`), puis duplique ces fichiers : 60 composants web, 40 modules Nest (contrôleur + schémas), 30 descripteurs de services Zod, 20 écrans mobiles. Résultat : **213 fichiers TS/TSX, 11 039 lignes**, 4 paquets de workspace liés par `workspace:*` (`*` pour npm, qui n'a pas ce protocole).

**A. Gestionnaires de paquets** (`scripts/pm.sh`). Chaque candidat installe le même monorepo, avec un cache privé dans `.cache/pm-<pm>` (les caches globaux `~/.npm`, `~/.bun`, store pnpm et dossier global Yarn ne sont pas touchés).
- *Install propre* : pas de lockfile, cache supprimé, `node_modules` supprimés.
- *Lockfile + cache froid* : lockfile restauré, cache supprimé (`npm ci`, `pnpm install --frozen-lockfile`, `yarn install --immutable`, `bun install --frozen-lockfile`).
- *Lockfile + cache chaud* : idem, cache conservé.
- Taille et nombre de fichiers : `du -scb` et `find -type f` sur tous les `node_modules` du projet (+ `.yarn`, `.pnp.*`). Les liens durs ne sont comptés qu'une fois.
- *Dépendance fantôme* : `packages/shared/phantom.mjs` importe `rxjs`, déclaré seulement par `apps/server`. « BLOCKED » veut dire que l'import échoue, donc que l'erreur est détectée.
- *Compatibilité* : `tsc` (shared), `nest build`, `vite build` et `expo export --platform android` (bundle Metro complet, sans Gradle), lancés par le `run` du gestionnaire.
- pnpm ≥ 11 refuse par défaut les scripts de build non approuvés (`strictDepBuilds`). Il est configuré à `false` pour ignorer ces scripts, comme Bun le fait par défaut.

**B. Orchestrateurs** (`scripts/runners.sh`). Le workspace `work/bench` est installé avec pnpm. La commande lance `build`, `lint` (ESLint typé, par paquet) et `test` (Vitest) sur les 4 paquets, avec `build`/`lint`/`test` qui dépendent de `^build`. La concurrence est fixée à 4 partout (`--workspace-concurrency=4`, `--concurrency=4`, `--parallel=4`), le démon Nx est désactivé et il n'y a pas de cache distant. *À froid* : `dist`, `.turbo`, `.nx` et les caches Vite sont supprimés. *2e exécution* : relancée immédiatement sans modification. Le cache est vérifié dans les logs (« Cached: 11 cached, 11 total » pour Turbo, « 11 out of 11 tasks » pour Nx).

**C. Lint / format** (`scripts/lint.sh`). Chaque outil tourne sur `apps packages` depuis la racine. Les configurations se trouvent dans `configs/`. Chaque outil est configuré pour ce dont AREA a besoin : ESLint en `recommendedTypeChecked` + `react-hooks` (recommandé) + `jsx-a11y` (recommandé) ; Biome avec ses règles nursery `noFloatingPromises`/`noMisusedPromises`, plus les hooks et l'a11y ; oxlint avec les plugins `typescript`, `react`, `jsx-a11y` et les mêmes règles. La *pré-passe* enchaîne `oxlint` puis ESLint limité aux règles typées (`recommendedTypeCheckedOnly`). Le format est mesuré en mode vérification (`--check` / `biome format` sans `--write`).
- *Couverture* : la fixture `apps/web/seeds/seeded.tsx` contient 6 défauts volontaires, chacun sur une ligne marquée `SEED:` : promesse flottante, promesse dans une condition, variable inutilisée, hook appelé conditionnellement, `<img>` sans `alt`, `<div onClick>` sans rôle ni clavier. Un outil « attrape » un défaut s'il émet un diagnostic sur la ligne exacte.

Toutes les durées sont des **médianes de 3 exécutions** (sauf les builds de compatibilité de la partie A : 1 exécution).

## Résultats mesurés

Chiffres bruts : `results/results.json`, `results/RESULTS.md`, `results/raw/` (timings, logs, sorties des linters).

### A. Gestionnaires de paquets

| | npm 12.2.3 | **pnpm 12.25.1** | Yarn 4.19.0 node-modules | Yarn 4.19.0 PnP | Bun 1.4.5 |
|---|---|---|---|---|---|
| Disposition obtenue | hoistée | isolée (`.pnpm`) | hoistée | PnP | isolée (`.bun`), par défaut |
| Install propre (sans cache ni lockfile) | 19,2 s | 10,9 s | 12,9 s | **10,1 s** | 23,4 s |
| Lockfile + cache froid | 13,9 s | 8,1 s | 8,8 s | **7,6 s** | 18,7 s |
| Lockfile + cache chaud | 6,7 s | **0,5 s** | 4,8 s | 2,2 s | 0,8 s |
| `node_modules` du projet | 454 MB | 451 MB | 463 MB | **211 MB** | 446 MB |
| Fichiers | 43 442 | 44 276 | 44 732 | **7 380** | 43 095 |
| Cache après install | 160 MB | 555 MB | 495 MB | 495 MB | 446 MB |
| Lockfile (lignes) | 9 840 | 6 947 | 7 495 | 7 495 | 1 503 |
| Dépendance fantôme (`rxjs` non déclaré) | **résolue (non détectée)** | bloquée | **résolue (non détectée)** | bloquée | bloquée |
| `nest build` | ok (1,2 s) | ok (1,4 s) | ok (1,7 s) | ok (1,9 s) | ok (1,1 s) |
| `vite build` | ok | ok | ok | ok | ok |
| Metro : `expo export --platform android` | ok (7,7 s) | ok (7,1 s) | ok (4,3 s) | **échec** | ok (6,2 s) |

- Le bundle Metro fait 2 368 910 octets avec npm, Yarn nm et Bun, et 2 368 911 avec pnpm. Le contenu est donc identique quelle que soit la disposition.
- **Échec Yarn PnP + Expo** : `@babel/plugin-transform-flow-strip-types tried to access @babel/core (a peer dependency) but it isn't provided by its ancestors` (log `results/raw/logs/pm_yarn-pnp_expo-export.log`). La chaîne Babel d'Expo repose sur des pairs implicites que PnP strict refuse. Le reste (Nest, Vite, tsc) passe sous PnP.
- Bun a été le plus lent sur les installations réseau (propre et cache froid), mais le 2e plus rapide à chaud. npm reste le plus lent à chaud, car `npm ci` réécrit tout `node_modules`.

### B. Orchestrateurs (build + lint + test, 11 tâches, 4 en parallèle)

| | aucun (`pnpm -r`) | **Turborepo 2.11.13** | Nx 24.1.0 |
|---|---|---|---|
| À froid | 10,9 s | **8,5 s** | 9,8 s |
| 2e exécution sans changement | 10,7 s (pas de cache) | **0,05 s** (11/11 en cache) | 0,35 s (11/11 en cache) |
| Lignes de config | 0 | 8 (`turbo.json`) | 8 (`nx.json`) |
| Taille installée (paquet + binaires natifs, sans les dépendances JS) | - | 63 MB | 51 MB |

Les deux orchestrateurs battent `pnpm -r` à froid grâce au graphe de tâches : `lint`/`test` d'un paquet démarrent dès que `shared` est construit, sans attendre la fin de tous les `build`. Turbo affiche un avertissement sans effet (`no output files found for task @area/mobile#build`, car le `build` mobile est un `tsc --noEmit`).

### C. Lint et format (213 fichiers, 11 039 lignes)

| Outil | Médiane |
|---|---|
| ESLint 10 + typescript-eslint (typé) + react-hooks + jsx-a11y | 9,0 s |
| oxlint + ESLint limité aux règles typées (pré-passe) | 5,9 s |
| Biome 2.6.9 `lint` | 0,52 s |
| oxlint 1.96.0 `--type-aware` (tsgolint 7.0.2009) | 0,38 s |
| oxlint 1.96.0 (sans types) | 0,05 s |
| Prettier 3.10.1 `--check` | 1,09 s |
| Biome 2.6.9 `format` | 0,08 s |
| oxfmt 0.81.0 `--check` | 0,04 s |

Tous les linters sortent en code 1, ce qui est attendu (fixture semée). Le format sort aussi en code 1, car le code dupliqué n'a pas été formaté au préalable : 185 fichiers sont signalés par Prettier comme par oxfmt.

**Couverture des 6 défauts semés** (✅ = diagnostic sur la ligne exacte) :

| Défaut | ESLint + ts-eslint + hooks + a11y | Biome | oxlint sans types | oxlint `--type-aware` | oxlint + ESLint typé |
|---|---|---|---|---|---|
| Promesse flottante (`fetchUser();`) | ✅ `no-floating-promises` | ✅ `nursery/noFloatingPromises` | ❌ | ✅ `no-floating-promises` | ✅ |
| Promesse dans une condition (`if (fetchUser())`) | ✅ `no-misused-promises` | ✅ `nursery/noMisusedPromises` | ❌ | ✅ `no-misused-promises` | ✅ |
| Variable inutilisée | ✅ | ✅ | ✅ | ✅ | ✅ |
| Hook conditionnel | ✅ `rules-of-hooks` | ✅ `useHookAtTopLevel` | ✅ | ✅ | ✅ |
| `<img>` sans `alt` | ✅ `alt-text` | ✅ `useAltText` | ✅ | ✅ | ✅ |
| `<div onClick>` sans rôle ni clavier | ✅ (2 règles) | ✅ (2 règles) | ✅ (2 règles) | ✅ (2 règles) | ✅ |
| Faux positifs dans la fixture | 0 | 0 | 0 | 0 | 0 |

Diagnostics **hors fixture**, sur le code réel dupliqué, avec chaque configuration :
- ESLint : **0**. Le code adapté passe `recommendedTypeChecked`.
- oxlint : 122 `jsx-a11y/prefer-tag-over-role`. Le code React d'origine utilise `role="group"` et `role="status"`, et cette règle est active dans la catégorie `correctness`.
- oxlint `--type-aware` : les mêmes 122, plus 41 `no-misused-spread` (`{ ...body }` sur un DTO Nest).
- Biome : 306 `noNonNullAssertion`, 123 `useImportType`, 61 `useSemanticElements`, etc. Ce sont des règles de style recommandées par défaut, qu'il faudrait désactiver ou corriger.

### Constats annexes (observés pendant le PoC)

- **Biome + NestJS** : sans `javascript.parser.unsafeParameterDecoratorsEnabled: true`, Biome 2.6.9 ne parse pas les décorateurs de paramètres (`@Param('id')`, `@Body()`). Il produit 82 erreurs `parse` et n'analyse pas ces fichiers. L'option est activée dans `configs/biome.json`.
- **Biome** : la clé `linter.rules.recommended` est dépréciée en 2.6 (avertissement), elle a été retirée de la config. Les règles de promesses sont en **nursery** (non stables).
- **eslint-plugin-jsx-a11y 6.10.2** déclare `eslint: ^3 … || ^9` en peer et pas `^10`. pnpm signale le conflit, mais le plugin fonctionne avec ESLint 10.16.0 (les 2 défauts a11y sont détectés).
- **typescript-eslint 8.74.0** exige `typescript >=4.8.4 <6.1.0` : il bloquera le passage à TypeScript 7 tant qu'une version compatible n'existe pas. oxlint `--type-aware` s'appuie, lui, sur tsgolint (moteur typescript-go).
- **pnpm 12** : `strictDepBuilds` est vrai par défaut. Sans la ligne `strictDepBuilds: false`, l'install échoue sur les scripts non approuvés (`nx`, `@scarf/scarf` restent « en attente d'approbation »). En production, il faut une liste `allowBuilds` explicite.

## Verdict

- **Gestionnaire de paquets : pnpm confirmé.** C'est le plus rapide avec cache chaud (0,5 s, le cas courant en local et en CI avec cache) et il est dans le peloton de tête à froid. Il bloque les dépendances fantômes, et Metro/Expo, Nest et Vite passent sans configuration particulière. Bun est le challenger le plus proche (isolé par défaut, 0,8 s à chaud), mais il était 2× plus lent sur les installations réseau ici, et il est moins répandu dans l'écosystème Expo/EAS. **Yarn PnP est éliminé** (Metro échoue). npm et Yarn node-modules sont éliminés eux aussi : ils laissent passer la dépendance fantôme et sont 10× plus lents à chaud.
- **Orchestrateur : Turborepo confirmé, Nx équivalent.** Turbo a été le plus rapide à froid (8,5 s contre 9,8 s) et en cache (0,05 s contre 0,35 s), pour la même config (8 lignes). Les écarts absolus sont faibles à cette taille. Le gain réel vient du cache (près de 11 s économisés par run sans changement), ce qui justifie un orchestrateur plutôt que `pnpm -r`.
- **Lint : ESLint + typescript-eslint confirmé comme garde-fou CI, mais oxlint `--type-aware` est un challenger sérieux.** Sur la fixture, les trois outils configurés couvrent les 6 défauts. oxlint `--type-aware` le fait **24× plus vite** (0,38 s contre 9,0 s). ESLint est le seul des trois à passer le code réel sans bruit avec sa configuration recommandée, ses règles typées sont stables (celles de Biome sont en nursery) et il ne demande pas d'option spéciale pour NestJS. Recommandation : garder ESLint en CI et ajouter oxlint (sans types, 0,05 s) en pré-commit ou dans l'éditeur pour un retour instantané. Il faut réévaluer oxlint `--type-aware` comme remplaçant au moment du passage à TypeScript 7, que typescript-eslint 8.74 ne supporte pas encore. La pré-passe oxlint + ESLint typé seul ne fait gagner que 3 s (9,0 → 5,9 s), car le coût d'ESLint vient du programme TypeScript, pas du nombre de règles.
- **Format : Prettier confirmé.** 1,1 s sur 213 fichiers, c'est négligeable. Biome et oxfmt sont 14 à 28× plus rapides, sans que ce soit un critère à cette taille.

## Limites

- Les durées d'installation dépendent du réseau (registre npm public, un seul poste). Les écarts entre runs vont jusqu'à 2× (npm cache froid : 7,7 à 15,2 s, pnpm propre : 9,6 à 16,2 s). Seules les médianes de 3 runs sont comparées, et les écarts inférieurs à ~20 % ne sont pas significatifs.
- Le code est **dupliqué** (213 fichiers, 4 paquets), pas l'application AREA réelle. Les temps de lint typé et d'orchestration grandiront avec le vrai code.
- Les tests de compatibilité Metro et Nest ne sont lancés qu'une fois, et Metro est testé jusqu'au bundle JS Android seulement (pas de Gradle ni d'APK, couverts par le PoC 10).
- Les scripts d'installation des dépendances ne sont pas exécutés par pnpm (`strictDepBuilds: false`) ni par Bun (défaut). Ils le sont par npm et Yarn, ce qui peut avantager pnpm et Bun.
- Les tailles pnpm et Bun comptent les fichiers liés en dur depuis le store une seule fois, dans `node_modules` : sur un même disque, la place réelle est partagée avec le cache. Le cache Yarn contient des archives zip compressées.
- La taille installée de Nx et Turbo ne compte que le paquet et ses binaires natifs, pas ses dépendances JavaScript.
- Turbo et Nx sont mesurés avec leur cache local seulement. Le cache distant (Vercel, Nx Cloud) n'a pas été testé, et le démon Nx est désactivé. pnpm et Yarn sont appelés via des scripts corepack (coût identique pour tous les orchestrateurs).
- La couverture des règles est mesurée sur 6 cas dans un seul fichier. Elle ne prouve pas l'équivalence générale des jeux de règles (typescript-eslint a plus de règles typées que Biome et oxlint).
- `--check` en format : le code n'était pas préformaté, et Prettier traite aussi CSS, JSON et HTML, alors que les autres outils n'ont pas exactement le même périmètre.
- ESLint est mesuré sans `--cache`.

## Reproduction

```bash
./run.sh                       # tout : A + B + C, ~12 min, écrit results/results.json et results/RESULTS.md
./run.sh lint                  # une seule partie (pm | runners | lint), remplace seulement ses lignes
RUNS=1 PMS="pnpm bun" ./run.sh pm   # sous-ensemble rapide
KEEP=1 ./run.sh pm             # conserve work/pm-<pm> (≈ 0,5 à 1 GB chacun) pour inspection
```

Prérequis : Node 24 avec corepack, npm, Bun, git, accès au registre npm. Docker n'est pas utilisé. Les caches sont créés dans `.cache/` (~2,4 GB) et les workspaces générés dans `work/` (~0,9 GB). Les deux dossiers sont ignorés par git et peuvent être supprimés.

## Sources

- `template/` : monorepo de base (copies adaptées des PoC 06, 08 et 10).
- `scripts/gen.mjs` : duplication en 213 fichiers.
- `scripts/env.sh` : versions, caches privés, chronométrage.
- `scripts/pm.sh`, `scripts/runners.sh`, `scripts/lint.sh`, `scripts/bench-setup.sh`, `scripts/summarize.mjs`.
- `configs/` : `eslint.config.js`, `eslint.typed-only.config.js`, `biome.json`, `.oxlintrc.json`, `.prettierrc.json`, `.oxfmtrc.json`, `turbo.json`, `nx.json`.
- `apps/web/seeds/seeded.tsx` (dans `template/`) : fixture de couverture.
