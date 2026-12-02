# Résultats PoC 09 — accessibilité des builders

2026-12-02T00:06:51.492Z — Node v24.22.3, Playwright 1.65.2, axe-core 4.14.1 (tags wcag2a/aa, wcag21a/aa, wcag22aa), Chromium headless.

## Matrice pass/fail

| Builder | version | (a) axe violations (impact) | axe « à vérifier » | (b) ajout clavier | (b) connexion clavier | nœuds / poignées / arêtes focusables | (c) connexion clic-clic (sans glisser) | (c) connexion par glisser | (c) glisser obligatoire ? | JS gzip (KiB) |
|---|---|---|---|---|---|---|---|---|---|---|
| React Flow | 13.0.3 | 1 (color-contrast : {"serious":1}) | 8 color-contrast | PASS | FAIL | 6 / 0 / 4 | PASS | PASS | non | 148.3 |
| Svelte Flow | 2.0.3 | 1 (color-contrast : {"serious":1}) | 10 color-contrast, target-size | PASS | FAIL | 6 / 0 / 4 | PASS | PASS | non | 74.8 |
| Vue Flow | 1.48.2 | 0  | 2 color-contrast | PASS | FAIL | 6 / 0 / 0 | PASS | PASS | non | 72.3 |
| Rete.js v2 (React render) | 2.0.6 | 0  | 9 color-contrast | PASS | FAIL | 0 / 0 / 0 | PASS | PASS | non | 98.4 |
| Liste d’étapes React + React Aria | 1.22.1 | 0  | 4 color-contrast | PASS | PASS | 0 / 0 / 0 | PASS | n/a | non | 138.8 |

## (d) Noms accessibles calculés (arbre AX Chromium)

| Builder | nœud | poignée source | poignée cible | arête |
|---|---|---|---|---|
| React Flow | group « (vide) » | generic « (vide) » | generic « (vide) » | group « Edge from t to r1 » |
| Svelte Flow | group « (vide) » | button « Handle » | button « Handle » | group « Edge from t to r1 » |
| Vue Flow | group « (vide) » | generic « (vide) » | generic « (vide) » | group « Edge from t to r1 » |
| Rete.js v2 (React render) | generic « (vide) » | generic « (vide) » | generic « (vide) » | image « (vide) » |
| Liste d’étapes React + React Aria | étape : heading « Reaction 1 — Send a Discord message » ; branche : group « If true » | sélecteur de mapping : button « Choose a value Message content » | bouton : button « Remove reaction 1 » | (pas d’arête : ordre de la liste) |

## (b) Tentatives de connexion au clavier

- **React Flow** : Tab to source handle, Enter, Tab to target handle, Enter → {"sourceHandleReachable":false,"targetHandleReachable":false,"edgeCreated":false} ; Tab to source handle, Space, Tab to target handle, Space → {"sourceHandleReachable":false,"targetHandleReachable":false,"edgeCreated":false} ; Tab to previous node, Enter, ArrowRight x3 (node selection / keyboard move) → {"nodeReachable":true,"nodeMovedWithArrows":true,"edgeCreated":false}
- **Svelte Flow** : Tab to source handle, Enter, Tab to target handle, Enter → {"sourceHandleReachable":false,"targetHandleReachable":false,"edgeCreated":false} ; Tab to source handle, Space, Tab to target handle, Space → {"sourceHandleReachable":false,"targetHandleReachable":false,"edgeCreated":false} ; Tab to previous node, Enter, ArrowRight x3 (node selection / keyboard move) → {"nodeReachable":true,"nodeMovedWithArrows":true,"edgeCreated":false}
- **Vue Flow** : Tab to source handle, Enter, Tab to target handle, Enter → {"sourceHandleReachable":false,"targetHandleReachable":false,"edgeCreated":false} ; Tab to source handle, Space, Tab to target handle, Space → {"sourceHandleReachable":false,"targetHandleReachable":false,"edgeCreated":false} ; Tab to previous node, Enter, ArrowRight x3 (node selection / keyboard move) → {"nodeReachable":true,"nodeMovedWithArrows":true,"edgeCreated":false}
- **Rete.js v2 (React render)** : Tab to source handle, Enter, Tab to target handle, Enter → {"sourceHandleReachable":false,"targetHandleReachable":false,"edgeCreated":false} ; Tab to source handle, Space, Tab to target handle, Space → {"sourceHandleReachable":false,"targetHandleReachable":false,"edgeCreated":false} ; Tab to previous node, Enter, ArrowRight x3 (node selection / keyboard move) → {"nodeReachable":false,"nodeMovedWithArrows":null,"edgeCreated":false}
- **Liste d’étapes React + React Aria** : Implicit: "Add reaction (if true)" appends the step after the last step of the branch (Enter on a button).

## (e) Annonces lecteur d’écran (régions live)

- **React Flow** : régions = ["assertive"] ; annonces après parcours clavier = ["Moved selected node right. New position, x: 655, y: 50","Moved selected node right. New position, x: 660, y: 50","Moved selected node right. New position, x: 665, y: 50"] ; après connexion pointeur = [] ; descriptions (aria-describedby) = ["Press enter or space to select an edge. You can then press delete to remove it or escape to cancel.","Press enter or space to select a node. You can then use the arrow keys to move the node around. Press delete to remove it and escape to cancel."]
- **Svelte Flow** : régions = ["assertive"] ; annonces après parcours clavier = ["Moved selected node right. New position, x: 655, y: 50","Moved selected node right. New position, x: 660, y: 50","Moved selected node right. New position, x: 665, y: 50"] ; après connexion pointeur = [] ; descriptions (aria-describedby) = ["Press enter or space to select an edge. You can then press delete to remove it or escape to cancel.","Press enter or space to select a node. You can then use the arrow keys to move the node around. Press delete to remove it and escape to cancel."]
- **Vue Flow** : régions = ["assertive"] ; annonces après parcours clavier = ["Moved selected node right. New position, x: 650, y: 50","Moved selected node right. New position, x: 655, y: 50","Moved selected node right. New position, x: 660, y: 50"] ; après connexion pointeur = [] ; descriptions (aria-describedby) = ["Press enter or space to select an edge. You can then press delete to remove it or press escape to cancel.","Press enter or space to select a node. You can then use the arrow keys to move the node around. You can then use the arrow keys to move the node around, press delete to remove it and press escape to cancel."]
- **Rete.js v2 (React render)** : régions = [] ; annonces après parcours clavier = [] ; après connexion pointeur = [] ; descriptions (aria-describedby) = []
- **Liste d’étapes React + React Aria** : régions = ["status"] ; annonces après parcours clavier = ["Reaction 2 added."] ; après connexion pointeur = ["Reaction 2 added."] ; descriptions (aria-describedby) = []

Captures : `results/<builder>-initial.png`, `-keyboard.png`, `-click-connect.png`, `-drag-connect.png`. Détail brut : `results/<builder>.json`.
