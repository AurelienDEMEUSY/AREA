# PoC 15 — résultats bruts (2026-12-02T05:50:53.628Z)

Médiane de 3 exécutions ; « exit » signale un code de sortie non nul.

## A. Gestionnaires de paquets

| | version | disposition | install propre (sans cache ni lockfile) | lockfile + cache froid | lockfile + cache chaud | node_modules (projet) | fichiers | cache | lockfile (lignes) | dépendance fantôme | nest build | vite build | Metro (expo export android) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| npm | 12.2.3 | hoisted | 19.2 s | 13.9 s | 6.7 s | 454 MB | 43442 | 160 MB | 9840 | PHANTOM_RESOLVED | PASS (1.2 s) | PASS | PASS (7.7 s) |
| pnpm | 12.25.1 | isolated-pnpm | 10.9 s | 8.1 s | 0.5 s | 451 MB | 44276 | 555 MB | 6947 | PHANTOM_BLOCKED ERR_MODULE_NOT_FOUND | PASS (1.4 s) | PASS | PASS (7.1 s) |
| yarn-nm | 4.19.0 | hoisted | 12.9 s | 8.8 s | 4.8 s | 463 MB | 44732 | 495 MB | 7495 | PHANTOM_RESOLVED | PASS (1.7 s) | PASS | PASS (4.3 s) |
| yarn-pnp | 4.19.0 | pnp | 10.1 s | 7.6 s | 2.2 s | 211 MB | 7380 | 495 MB | 7495 | PHANTOM_BLOCKED MODULE_NOT_FOUND | PASS (1.9 s) | PASS | FAIL (1.3 s (exit 1)) |
| bun | 1.4.5 | isolated-bun | 23.4 s | 18.7 s | 0.8 s | 446 MB | 43095 | 446 MB | 1503 | PHANTOM_BLOCKED ERR_MODULE_NOT_FOUND | PASS (1.1 s) | PASS | PASS (6.2 s) |

## B. Orchestrateurs (build + lint + test, 4 tâches en parallèle)

| | version | lignes de config | à froid | 2e exécution (cache) | preuve de cache | taille installée |
|---|---|---|---|---|---|---|
| aucun (`pnpm -r`) | n/a | 0 | 10.9 s | 10.7 s | n/a | n/a |
| turbo | 2.11.13 | 8 | 8.5 s | 0.0 s | Cached: 11 cached, 11 total | 63 MB |
| nx | 24.1.0 | 8 | 9.8 s | 0.4 s | Nx read the output from the cache instead of running the command for 11 out of 11 tasks | 51 MB |

## C. Lint et format (213 fichiers TS/TSX, 11039 lignes)

| outil | version | temps |
|---|---|---|
| lint eslint | 10.16.0 | 9.0 s (exit 1) |
| lint biome | 2.6.9 | 0.5 s (exit 1) |
| lint oxlint | 1.96.0 | 0.1 s (exit 1) |
| lint oxlint-type-aware | 1.96.0 + tsgolint 7.0.2009 | 0.4 s (exit 1) |
| lint oxlint+eslint-typed | 1.96.0 + 10.16.0 | 5.9 s (exit 1) |
| format prettier (--check) | 3.10.1 | 1.1 s (exit 1) |
| format biome (--check) | 2.6.9 | 0.1 s (exit 1) |
| format oxfmt (--check) | 0.81.0 | 0.0 s (exit 1) |

### Couverture des règles (fixture `apps/web/seeds/seeded.tsx`)

| défaut semé | ESLint + typescript-eslint + react-hooks + jsx-a11y | Biome | oxlint (sans types) | oxlint --type-aware | oxlint + ESLint typé seul (pré-passe) |
|---|---|---|---|---|---|
| floating (l. 9) | ✅ @typescript-eslint/no-floating-promises | ✅ lint/nursery/noFloatingPromises | ❌ | ✅ typescript(no-floating-promises) | ✅ @typescript-eslint/no-floating-promises |
| misused (l. 13) | ✅ @typescript-eslint/no-misused-promises | ✅ lint/nursery/noMisusedPromises | ❌ | ✅ typescript(no-misused-promises) | ✅ @typescript-eslint/no-misused-promises |
| unused (l. 20) | ✅ @typescript-eslint/no-unused-vars | ✅ lint/correctness/noUnusedVariables | ✅ eslint(no-unused-vars) | ✅ eslint(no-unused-vars) | ✅ eslint(no-unused-vars) |
| hooks (l. 26) | ✅ react-hooks/rules-of-hooks | ✅ lint/correctness/useHookAtTopLevel | ✅ react-hooks(rules-of-hooks) | ✅ react-hooks(rules-of-hooks) | ✅ react-hooks(rules-of-hooks) |
| img-alt (l. 32) | ✅ jsx-a11y/alt-text | ✅ lint/a11y/useAltText | ✅ jsx-a11y(alt-text) | ✅ jsx-a11y(alt-text) | ✅ jsx-a11y(alt-text) |
| div-click (l. 36) | ✅ jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions | ✅ lint/a11y/noStaticElementInteractions, lint/a11y/useKeyWithClickEvents | ✅ jsx-a11y(click-events-have-key-events), jsx-a11y(no-static-element-interactions) | ✅ jsx-a11y(click-events-have-key-events), jsx-a11y(no-static-element-interactions) | ✅ jsx-a11y(click-events-have-key-events), jsx-a11y(no-static-element-interactions) |
| autres diagnostics | 0 | 0 | 0 | 0 | 0 |
