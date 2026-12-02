# Résultats PoC 08 — frameworks web

2026-12-02T00:05:57.370Z — Node v24.22.3, npm 12.2.3, 16 CPU. Timings provisional: shared CPU, warm npm cache. Build = median of 3.

| App | install (s) | paquets | node_modules (MB) | build médiane (s) (3 runs) | JS brut (KiB) | JS gzip -9 (KiB) | LOC src | axe WCAG 2.2 AA (nœuds) | parcours clavier |
|---|---|---|---|---|---|---|---|---|---|
| React 19 + Vite | 7.17 | 62 | 77.3 | 0.52 (0.52 / 0.65 / 0.29) | 444.2 | 138.8 | 132 | 0  | PASS |
| Vue 3 + Vite | 2.49 | 86 | 75 | 0.48 (0.83 / 0.46 / 0.48) | 226.3 | 78.1 | 126 | 0  | PASS |
| Svelte 5 + Vite | 3.26 | 159 | 60 | 1.62 (1.48 / 1.68 / 1.62) | 215.3 | 68.7 | 129 | 0  | PASS |
| SolidJS 2 + Vite | 0.59 | 101 | 73.4 | 0.33 (0.33 / 0.33 / 0.32) | 166.8 | 57.4 | 129 | 0  | PASS |
| Angular 22 (CLI, standalone) | 4.88 | 395 | 243.7 | 1.97 (1.97 / 1.64 / 2.19) | 198.2 | 62.4 | 192 | 0  | PASS |
| Preact 11 + Vite | 0.99 | 119 | 51.9 | 0.31 (0.31 / 0.31 / 0.26) | 76.6 | 26.6 | 128 | 0  | PASS |

## Versions installées

- **react** : i18next@27.2.10, react@19.3.1, react-aria-components@1.22.1, react-dom@19.3.1, react-i18next@18.0.3, @vitejs/plugin-react@6.3.0, vite@8.4.0
- **vue** : reka-ui@2.12.0, vue@3.5.46, vue-i18n@11.4.24, @vitejs/plugin-vue@6.1.0, vite@8.4.0
- **svelte** : @internationalized/date@3.12.4, bits-ui@2.22.0, svelte@5.59.2, svelte-i18n@4.0.1, @sveltejs/vite-plugin-svelte@7.3.2, vite@8.4.0
- **solid** : @kobalte/core@2.0.0, @solid-primitives/i18n@3.0.1, @solidjs/web@2.0.4, solid-js@2.0.4, @solidjs/vite-plugin@3.0.1, vite@8.4.0
- **angular** : @angular/aria@22.3.0, @angular/cdk@22.3.0, @angular/common@22.3.2, @angular/compiler@22.3.2, @angular/core@22.3.2, @angular/forms@22.3.2, @angular/platform-browser@22.3.2, @ngx-translate/core@18.1.0, rxjs@7.8.2, tslib@2.9.1, @angular/build@22.3.0, @angular/cli@22.3.0, @angular/compiler-cli@22.3.2, typescript@6.0.3
- **preact** : i18next@27.2.10, preact@11.2.0, react-i18next@18.0.3, @babel/core@7.29.16, @preact/preset-vite@2.10.6, vite@8.4.0

## Écosystème (npm, au moment du run)

| Catégorie | Paquet | Version | Dernière publication |
|---|---|---|---|
| headless a11y | react-aria-components | 1.22.1 | 2026-10-09 |
| headless a11y | @radix-ui/react-select | 2.4.1 | 2026-10-14 |
| headless a11y | reka-ui | 2.12.0 | 2026-11-27 |
| headless a11y | bits-ui | 2.22.0 | 2026-11-21 |
| headless a11y | @kobalte/core | 2.0.0 | 2026-11-29 |
| headless a11y | @angular/aria | 22.3.0 | 2026-11-18 |
| headless a11y | @angular/cdk | 22.3.0 | 2026-11-18 |
| i18n | react-i18next | 18.0.3 | 2026-11-19 |
| i18n | i18next | 27.2.10 | 2026-11-27 |
| i18n | vue-i18n | 11.4.24 | 2026-11-29 |
| i18n | svelte-i18n | 4.0.1 | 2024-10-21 |
| i18n | @inlang/paraglide-js | 3.2.2 | 2026-11-10 |
| i18n | @solid-primitives/i18n | 3.0.1 | 2026-11-24 |
| i18n | @ngx-translate/core | 18.1.0 | 2026-10-27 |
| i18n | @angular/localize | 22.3.2 | 2026-12-01 |
| i18n | preact-i18next | 11.8.5 | 2022-05-13 |
| flow/canvas | @xyflow/react | 13.0.3 | 2026-11-23 |
| flow/canvas | @xyflow/svelte | 2.0.3 | 2026-11-23 |
| flow/canvas | @vue-flow/core | 1.48.2 | 2026-01-28 |
| flow/canvas | rete | 2.0.6 | 2025-06-30 |
| mobile sibling | react-native | 0.88.1 | 2026-12-01 |
| mobile sibling | expo | 58.1.0 | 2026-11-27 |
| mobile sibling | @capacitor/core | 9.0.0 | 2026-12-01 |
| mobile sibling | nativescript | 9.1.2 | 2026-11-30 |
| mobile sibling | nativescript-vue | 3.1.3 | 2026-10-26 |
| mobile sibling | svelte-native | 1.0.29 | 2024-11-07 |
| mobile sibling | @lynx-js/react | 0.129.5 | 2026-11-28 |
| mobile sibling | @ionic/angular | 9.0.14 | 2026-12-01 |
