# PoC 09 — Accessibilité des approches de builder (WCAG 2.2 AA)

## Question

Le builder de workflows AREA (un déclencheur, des réactions en chaîne, au plus une condition à deux branches qui ne se rejoignent pas) peut-il être réalisé en **canevas nœuds/arêtes** (React Flow, Svelte Flow, Vue Flow, Rete.js) tout en restant conforme WCAG 2.2 AA, ou faut-il une **liste d’étapes** ? Le candidat à challenger était « liste d’étapes React + React Aria, React Flow rejeté pour l’accessibilité » : ce rejet est-il fondé, et les autres bibliothèques de canevas font-elles mieux ?

## Candidats (versions exactes, résolues par `npm ci`)

| Builder | Paquet principal | Autres dépendances |
|---|---|---|
| React Flow | `@xyflow/react` 13.0.3 | react / react-dom 19.3.1, vite 8.4.0 |
| Svelte Flow | `@xyflow/svelte` 2.0.3 | svelte 5.59.2, vite 8.4.0 |
| Vue Flow | `@vue-flow/core` 1.48.2 | vue 3.5.46, vite 8.4.0 |
| Rete.js v2 | `rete` 2.0.6 + `rete-area-plugin` 2.3.2, `rete-connection-plugin` 2.0.5, `rete-react-plugin` 2.1.2, `rete-render-utils` 2.0.3 | react 19.3.1, styled-components 6.7.0 |
| Liste d’étapes | `react-aria-components` 1.22.1 | react 19.3.1, react-i18next 18.0.3, i18next 27.2.10 |

Outils de test : Playwright 1.65.2 (Chromium headless), `@axe-core/playwright` / axe-core 4.14.1, Node 24.22.3.

## Méthode

Chaque builder est une page minimale (`apps/<builder>/`) : déclencheur → réaction 1 → condition → « Reaction 2 (if true) » / « Reaction 3 (if false) », plus un bouton **« Add reaction »** hors canevas qui crée un nœud **non relié** (« Reaction 4 ») que l’utilisateur doit relier à « Reaction 2 ». Pour les canevas, **aucun `aria-label` personnalisé** n’est ajouté aux poignées : on mesure ce que la bibliothèque fournit par défaut. La liste d’étapes est l’application du PoC 08 (React + React Aria), initialisée avec la même structure ; ajouter une réaction à une branche **est** la connexion (elle est insérée après la précédente).

`bench/a11y.mjs` exécute pour chaque builder :

- **(a)** axe-core avec les tags `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa`, à l’état initial, après le parcours clavier et après une connexion à la souris ; on relève aussi les résultats « incomplete » (à vérifier manuellement).
- **(b)** clavier seul (Tab / Entrée / Espace / flèches, aucune souris) : atteindre « Add reaction » et l’activer ; inventaire de tous les arrêts de tabulation (nœuds, poignées, arêtes) ; tentative de connexion « Tab jusqu’à la poignée source de Reaction 2 → Entrée (puis Espace) → Tab jusqu’à la poignée cible de Reaction 4 → Entrée » ; à défaut, focus du nœud, Entrée, flèches (pour documenter ce que propose un nœud focalisé).
- **(c)** pointeur : connexion par **clic sur la source puis clic sur la cible** (alternative à pointeur unique, SC 2.5.7) puis, sur une page neuve, par **glisser** ; une connexion est réussie si le nombre d’arêtes du DOM augmente.
- **(d)** rôle et nom accessible **calculés par Chromium** (arbre d’accessibilité via CDP `Accessibility.getPartialAXTree`) d’un nœud, d’une poignée source, d’une poignée cible et d’une arête.
- **(e)** toutes les mutations de texte dans les régions `aria-live` / `role=status|alert|log` (MutationObserver), plus les textes `aria-describedby`.

Captures : `results/<builder>-initial.png`, `-keyboard.png`, `-click-connect.png`, `-drag-connect.png` ; données brutes : `results/<builder>.json` ; synthèse : `results/RESULTS.md` et `results/results.json`.

## Résultats (run du 2026-12-02, Chromium headless)

Les valeurs ci-dessous sont recopiées de `results/RESULTS.md` (régénéré par `run.sh`).

| Critère | React Flow | Svelte Flow | Vue Flow | Rete.js | Liste React Aria |
|---|---|---|---|---|---|
| (a) violations axe | 1 serious (`color-contrast` du lien d’attribution « React Flow ») | 1 serious (`color-contrast`, lien d’attribution) | 0 | 0 | 0 |
| (a) axe « à vérifier » | 8 (color-contrast) | 10 (color-contrast, target-size) | 2 (color-contrast) | 9 (color-contrast) | 4 (color-contrast) |
| (b) ajouter un nœud au clavier | PASS | PASS | PASS | PASS | PASS |
| (b) **relier** le nœud au clavier | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **PASS** (implicite) |
| arrêts Tab : nœuds / poignées / arêtes | 6 / 0 / 4 | 6 / 0 / 4 | 6 / 0 / 0 | 0 / 0 / 0 | — (boutons, sélecteurs) |
| nœud déplaçable aux flèches | oui | oui | oui | non (non focalisable) | sans objet |
| (c) connexion clic-clic (pointeur unique) | PASS | PASS | PASS | PASS | PASS (boutons) |
| (c) connexion par glisser | PASS | PASS | PASS | PASS | sans objet |
| (c) glisser **obligatoire** pour relier ? | non | non | non | non | non |
| (d) nom du nœud | `group` sans nom | `group` sans nom | `group` sans nom | `generic` sans nom | `heading` « Reaction 1 — Send a Discord message », branche `group` « If true » |
| (d) nom des poignées | `generic` sans nom | `button` « Handle » (identique pour toutes, non focalisable) | `generic` sans nom | `generic` sans nom | sans objet |
| (d) nom des arêtes | `group` « Edge from t to r1 » (identifiants techniques) | idem | `group` « Edge from t to r1 » (non focalisable) | `image` sans nom | sans objet (ordre de la liste) |
| (e) annonces | région `assertive` : « Moved selected node right. New position, x: 655, y: 50 » ; rien à la connexion | idem | idem (x: 650…) | aucune région live | `status` : « Reaction 2 added. » |
| JS gzip -9 | 148,3 KiB | 74,8 KiB | 72,3 KiB | 98,4 KiB | 138,8 KiB |

Détails observés :

- **Aucune** des quatre bibliothèques de canevas ne met les poignées dans l’ordre de tabulation : la connexion — l’opération centrale du builder — est **impossible au clavier** sans développer une interface parallèle (échec SC 2.1.1 Clavier). Ce n’est donc pas un défaut propre à React Flow : Svelte Flow et Vue Flow (même famille xyflow) et Rete.js sont dans le même cas ; Rete.js n’offre en plus **aucun** élément focalisable, aucun nom ni région live.
- Les trois bibliothèques xyflow offrent un vrai socle : nœuds focalisables, instructions `aria-describedby` (« Press enter or space to select a node… »), déplacement aux flèches, suppression au clavier, région live. Mais les annonces portent sur des **coordonnées en pixels**, inutiles à un utilisateur de lecteur d’écran, et rien n’est annoncé lors d’une connexion. Les nœuds ont un rôle `group` **sans nom** (le contenu ne nomme pas un `group`) : il faut renseigner `ariaLabel` sur chaque nœud et `ariaLabelConfig` pour franciser/humaniser les libellés d’arêtes (« Edge from t to r1 » expose des identifiants).
- **SC 2.5.7 (mouvements de glisser)** : la connexion a une alternative à pointeur unique (clic source puis clic cible, `connectOnClick` activé par défaut dans xyflow ; flux « classic » de Rete). En revanche le **déplacement** des nœuds ne se fait qu’en glissant (ou aux flèches, ce qui n’est pas une alternative pointeur) : acceptable seulement si la position est purement cosmétique, ce qui est le cas pour AREA.
- axe ne détecte **aucun** des problèmes clavier ci-dessus : « 0 violation axe » ne veut pas dire « accessible ». Les seules violations relevées sont le contraste du lien d’attribution xyflow (corrigeable en CSS).

## Verdict

- Pour la structure imposée par le sujet (chaîne linéaire, au plus une condition, branches qui ne se rejoignent pas), les connexions sont **implicites** : une liste d’étapes les exprime sans aucune arête à tracer. Le builder **liste d’étapes React + React Aria** est le seul à réussir tous les critères mesurés (clavier complet, noms, annonces, aucun glisser).
- Le rejet de React Flow « pour l’accessibilité » est **confirmé mais doit être reformulé** : ce n’est pas React Flow en particulier, c’est tout canevas nœuds/poignées testé (React Flow, Svelte Flow, Vue Flow, Rete.js) qui échoue au clavier sur l’opération de connexion. Parmi les canevas, xyflow (React/Svelte/Vue) est nettement meilleur que Rete.js.
- Option défendable si l’équipe veut un rendu visuel : **liste d’étapes comme éditeur**, et un canevas xyflow en **lecture seule** (aperçu, `ariaLabel` sur les nœuds, ou masqué aux technologies d’assistance avec un équivalent textuel), sans en faire le seul moyen d’édition.

## Limites

- Mesures automatiques sur Chromium headless uniquement ; **pas de test avec un vrai lecteur d’écran** (NVDA, Orca, TalkBack) : les annonces sont déduites du DOM (régions live, noms calculés par Chromium).
- Tentatives clavier génériques (Tab/Entrée/Espace/flèches) : une combinaison non documentée pourrait exister ; la documentation de chaque bibliothèque n’a pas été relue en détail (la limite de requêtes web a été atteinte pendant le PoC).
- Les canevas sont testés **avec leurs réglages par défaut** : on pourrait ajouter des `aria-label`/`tabindex` sur les poignées et un gestionnaire clavier maison, mais cela revient à développer et maintenir soi-même la connexion accessible.
- La liste d’étapes ne crée pas d’arêtes : la comparaison « connexion » est donc fonctionnelle (le nouvel élément est bien inséré après le précédent), pas identique techniquement.
- Le « à vérifier » axe (contraste sur fonds composites, taille de cible) n’a pas été vérifié manuellement.

## Reproduction

```bash
cd poc/09-builder-accessibility
./run.sh            # npm ci + build de chaque builder, Playwright + axe, ~1 min
# résultats : results/RESULTS.md, results/results.json, results/*.png
```

Prérequis : Node ≥ 22 (testé 24.22.3), npm, accès au registre npm ; `run.sh` installe Chromium pour Playwright. Ports utilisés : 45021-45025 (127.0.0.1).
