# PoC 08 — Comparaison des frameworks front-end web

## Question

Pour le client web AREA (SPA, builder de workflows en liste d’étapes, WCAG 2.x AA, deux langues, partage maximal avec le client Android), React 19 + Vite est-il réellement le meilleur choix, ou un autre écosystème (Vue, Svelte, Solid, Angular, Preact) fait-il aussi bien ou mieux sur le poids, l’outillage et surtout l’accessibilité ?

## Candidats (versions exactes, résolues par `npm ci`)

| App | Framework | Composants accessibles (headless) | i18n | Build |
|---|---|---|---|---|
| `apps/react` | react / react-dom 19.3.1 | react-aria-components 1.22.1 (Select) | i18next 27.2.10 + react-i18next 18.0.3 | vite 8.4.0, @vitejs/plugin-react 6.3.0 |
| `apps/vue` | vue 3.5.46 | reka-ui 2.12.0 (Select) | vue-i18n 11.4.24 | vite 8.4.0, @vitejs/plugin-vue 6.1.0 |
| `apps/svelte` | svelte 5.59.2 (sans SvelteKit) | bits-ui 2.22.0 (+ @internationalized/date 3.12.4, peer) | svelte-i18n 4.0.1 | vite 8.4.0, @sveltejs/vite-plugin-svelte 7.3.2 |
| `apps/solid` | solid-js / @solidjs/web 2.0.4 | @kobalte/core 2.0.0 (Select) | @solid-primitives/i18n 3.0.1 | vite 8.4.0, @solidjs/vite-plugin 3.0.1 |
| `apps/angular` | @angular/* 22.3.2 (standalone, zoneless, CLI 22.3.0) | @angular/aria 22.3.0 (Combobox + Listbox) + @angular/cdk 22.3.0 | @ngx-translate/core 18.1.0 | @angular/build 22.3.0, typescript 6.0.3 |
| `apps/preact` | preact 11.2.0 | aucun (pas de lib headless dominante) → `<select>` natif | i18next 27.2.10 + react-i18next 18.0.3 via preact/compat | vite 8.4.0, @preact/preset-vite 2.10.6, @babel/core 7.29.16 |

Notes de choix : `@angular/localize` produit un build par langue (pas de bascule FR/EN à chaud) → ngx-translate, l’usage courant pour un changement de langue à l’exécution. `preact-i18next` n’a plus été publié depuis 2022 (peer `preact ^10`) → react-i18next via `preact/compat`. Pour Svelte, `svelte-i18n` (dernière publication 2024-10) a été retenu par simplicité ; Paraglide JS 3.2.2 est l’alternative maintenue, non testée ici.

## Méthode

**La même mini-application** est écrite dans chaque framework : titre, bascule FR/EN (met aussi à jour `<html lang>`), champ « nom » obligatoire avec message d’erreur (`aria-invalid` + `aria-describedby`), carte déclencheur (publie `trigger.subject`, `trigger.from`), liste ordonnée de réactions (« ajouter » / « supprimer »), « ajouter une condition » qui crée deux branches étiquetées (`role="group"` + titre) avec leur propre bouton d’ajout, et sur chaque réaction un **sélecteur de mapping** qui ne liste que les clés déclarées en amont (`{{ trigger.subject }}`, `{{ node_1.message_id }}`…), région `role="status"` pour les annonces. Même feuille de style partagée (`shared/styles.css`, copiée dans chaque app).

`run.sh` → `bench/measure.mjs`, pour chaque app :

- `rm -rf node_modules dist` puis **temps de `npm ci`** (cache npm chaud) ;
- **nombre de paquets** (entrées `node_modules/` du `package-lock.json`) et **taille de `node_modules`** (`du -sb`) ;
- **3 builds de production** (`npm run build`), médiane retenue ; pour les apps Vite le build ne fait **pas** de vérification de types, alors que le build Angular inclut la compilation AOT/type-check : les temps ne sont pas strictement comparables ;
- **JS livré** : somme des `.js` de `dist`, brut et gzip niveau 9 ;
- **LOC** : lignes non vides de `src/` (`.ts .tsx .vue .svelte .html`, CSS exclu ; les dictionnaires FR/EN ≈ 25 lignes sont inclus) ;
- `bench/e2e.mjs` (Playwright 1.65.2, Chromium headless) sur le build servi en statique : **axe-core 4.14.1** (`wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa`) à 5 états (initial, erreur de validation, condition ajoutée, mapping choisi, interface en français) et **parcours au clavier seul** (uniquement Tab/Entrée/flèches/saisie) : Enregistrer avec nom vide → erreur visible + `aria-invalid="true"` ; saisir le nom ; ajouter 4 réactions ; ajouter une condition (deux groupes « If true » / « If false ») ; choisir `{{ trigger.subject }}` dans le sélecteur de la réaction 1 ; passer en français (titre traduit et `<html lang="fr">`).

## Résultats (run du 2026-12-02, provisoires : CPU partagé, cache npm chaud)

| App | install (s) | paquets | node_modules (Mo) | build médiane (s) (3 runs) | JS brut (KiB) | JS gzip -9 (KiB) | LOC src | violations axe WCAG 2.2 AA | parcours clavier |
|---|---|---|---|---|---|---|---|---|---|
| React 19 + Vite | 7,17 | 62 | 77,3 | 0,52 (0,52 / 0,65 / 0,29) | 444,2 | 138,8 | 132 | 0 | PASS |
| Vue 3 + Vite | 2,49 | 86 | 75,0 | 0,48 (0,83 / 0,46 / 0,48) | 226,3 | 78,1 | 126 | 0 | PASS |
| Svelte 5 + Vite | 3,26 | 159 | 60,0 | 1,62 (1,48 / 1,68 / 1,62) | 215,3 | 68,7 | 129 | 0 | PASS |
| SolidJS 2 + Vite | 0,59 | 101 | 73,4 | 0,33 (0,33 / 0,33 / 0,32) | 166,8 | 57,4 | 129 | 0 | PASS |
| Angular 22 (CLI) | 4,88 | 395 | 243,7 | 1,97 (1,97 / 1,64 / 2,19) | 198,2 | 62,4 | 192 | 0 | PASS |
| Preact 11 + Vite (`<select>` natif) | 0,99 | 119 | 51,9 | 0,31 (0,31 / 0,31 / 0,26) | 76,6 | 26,6 | 128 | 0 | PASS |

Les temps d’installation varient fortement d’un run à l’autre (React : 3,2 s au premier run, 7,2 s au second) : seuls les ordres de grandeur sont fiables. Détails et versions : `results/RESULTS.md`, `results/results.json`, captures `results/<app>.png`, journaux de parcours `results/<app>.e2e.json`.

### Problèmes réels rencontrés (corrigés, chacun détecté par le test clavier)

- **Solid 2** : `aria-invalid={true}` est rendu `aria-invalid=""`, ce qui vaut **faux** pour les technologies d’assistance (Solid 2 traite les attributs booléens par présence/absence). Il faut passer la chaîne `'true'`. Solid 2.0.0 date du 2026-11-17 et Kobalte 2.0.0 de fin novembre : écosystème en pleine migration (`vite-plugin-solid` renommé `@solidjs/vite-plugin`).
- **Angular Aria** : trois réglages non évidents pour obtenir un select utilisable — l’attribut `readonly` rend le combobox totalement inerte ; sans `selectionMode="explicit"` la liste sélectionne la première option dès l’ouverture (sélection qui suit le focus) et se referme ; `focusMode="activedescendant"` est nécessaire pour que le combobox expose `aria-activedescendant`.
- **Angular zoneless** et **Preact** mettent à jour le DOM / `<html lang>` de façon asynchrone : le test doit attendre (sondage ≤ 2 s), sans impact pour l’utilisateur.
- **Collision de syntaxe `{{ }}`** : la syntaxe de mapping du sujet (`{{ trigger.subject }}`) est aussi celle de l’interpolation des templates Vue et Angular, et des messages i18next, ngx-translate et @solid-primitives/i18n. Dans toutes les apps, la chaîne est construite en code (`'{{ ' + key + ' }}'`) plutôt qu’écrite dans un template ou un message.

## Écosystème (versions npm au 2026-12-02)

| Écosystème | Headless accessible | i18n | Canevas « flow » | Client mobile frère | Ce qui peut être partagé avec Android |
|---|---|---|---|---|---|
| React | react-aria-components 1.22.1, @radix-ui/react-select 2.4.1 | react-i18next 18.0.3 / i18next 27.2.10 | @xyflow/react 13.0.3, rete 2.0.6 | react-native 0.88.1 / expo 58.1.0, @lynx-js/react 0.129.5 | TypeScript, client API généré depuis l’OpenAPI, types, i18next + fichiers de traduction, hooks/état (logique non visuelle). Pas l’UI : React Aria ne cible pas React Native. |
| Vue | reka-ui 2.12.0 | vue-i18n 11.4.24 | @vue-flow/core 1.48.2 | nativescript-vue 3.1.3 (nativescript 9.1.2), Capacitor 9.0.0 / Ionic | Client API, types, messages vue-i18n, composables ; avec Capacitor, l’UI web entière dans une WebView. |
| Svelte | bits-ui 2.22.0 | svelte-i18n 4.0.1 (2024), @inlang/paraglide-js 3.2.2 | @xyflow/svelte 2.0.3 | svelte-native 1.0.29 (dernière publication 2024-11), Capacitor | Client API, types, messages ; natif peu maintenu → en pratique WebView Capacitor. |
| Solid | @kobalte/core 2.0.0 | @solid-primitives/i18n 3.0.1 | (pas de lib majeure) | aucun runtime natif courant → Capacitor | Client API, types ; UI seulement via WebView. |
| Angular | @angular/aria 22.3.0, @angular/cdk 22.3.0 | @ngx-translate/core 18.1.0, @angular/localize 22.3.2 | (pas de lib officielle) | Ionic Angular 9.0.14 + Capacitor, NativeScript | Services, client API, traductions ; UI en WebView (Ionic). |
| Preact | (aucune dominante) | react-i18next via compat (preact-i18next 11.8.5 figé en 2022) | — | — | Comme React pour la logique, sans React Native. |

Les colonnes « mobile » et « partage » sont une analyse documentaire, **non mesurée** dans ce PoC.

## Verdict

- **Accessibilité** : à application identique, les six frameworks obtiennent **0 violation axe** et réussissent le **parcours clavier complet**. L’accessibilité dépend du code écrit et de la bibliothèque headless, pas du framework ; elle ne départage pas les candidats. Les pièges trouvés sont dans les écosystèmes les plus jeunes (Solid 2, Angular Aria).
- **Poids** : React + React Aria est le plus lourd (138,8 KiB gzip), environ 2× Vue/Svelte/Angular (62–78 KiB) et 5× Preact avec `<select>` natif (26,6 KiB). Pour une SPA de back-office chargée une fois, l’écart est acceptable mais réel ; le coût de React Aria seul n’a pas été isolé.
- **Outillage** : Angular est de loin le plus lourd à installer (395 paquets, 244 Mo) ; les apps Vite se construisent en moins de 2 s ; la taille du code est équivalente partout (126–132 LOC, Angular 192).
- **React 19 + Vite reste un choix défendable**, mais pas pour l’accessibilité ni la performance : son argument décisif est le partage avec un client Android en **React Native/Expo** (même langage, i18next et ses fichiers de traduction, client API et logique partagés) et la maturité de React Aria. Si le client Android était fait en Kotlin natif ou en WebView Capacitor, **Vue 3 + Reka UI** ou **Svelte 5 + Bits UI** offriraient le même niveau d’accessibilité pour environ la moitié du JS. **Solid 2** est trop récent (deux semaines) pour un projet noté ; **Angular** est viable mais plus lourd sans gain mesuré.

## Limites

- Timings provisoires (CPU partagé avec d’autres agents, cache npm chaud) ; à refaire par le coordinateur. Builds Vite sans vérification de types, build Angular avec : temps non comparables à l’identique.
- axe ne détecte qu’une partie des problèmes WCAG ; pas de test avec un vrai lecteur d’écran, pas de vérification manuelle du contraste ni du zoom/reflow.
- Le parcours clavier repose sur un nom accessible approché (aria-labelledby > aria-label > label > texte), pas sur l’arbre AX complet.
- Mini-application sans routage, sans appels réseau ni formulaire d’inscription : la taille du bundle d’une vraie application sera plus grande.
- Preact n’utilise pas de bibliothèque headless : son poids n’est pas directement comparable aux cinq autres.

## Reproduction

```bash
cd poc/08-web-frameworks
./run.sh             # toutes les apps (≈ 2-4 min)
./run.sh vue solid   # sous-ensemble
# résultats : results/RESULTS.md, results/results.json, results/<app>.png, results/<app>.e2e.json
```

Prérequis : Node ≥ 22.12 (testé 24.22.3), npm (testé 12.2.3), accès au registre npm (le tableau d’écosystème est interrogé avec `npm view` à chaque run) ; `run.sh` installe Chromium pour Playwright. Ports utilisés : 45011-45016 (127.0.0.1).
