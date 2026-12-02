# PoC 12 — Substitution de chemins de clés `{{ node.key }}`

## Question

Le sujet AREA exige que « la substitution remplace uniquement des données et n'évalue jamais de code fourni par l'utilisateur », que chaque type de nœud déclare ses clés publiées et que toute référence hors déclaration soit rejetée **à l'enregistrement** du workflow. Faut-il un moteur de gabarits existant, ou un résolveur lexical écrit à la main ? Quel candidat exécute du code, fuit des données, réévalue une valeur amont ou se laisse bloquer (DoS) ?

## Candidats et versions exactes

Versions installées le 2026-12-02 (épinglées dans `package.json` / `package-lock.json`), Node v24.22.3.

| Candidat | Version | Date de publication de cette version | Configuration utilisée pour la syntaxe `{{ node.key }}` |
|---|---|---|---|
| Résolveur lexical maison (`src/resolver.mjs`) | — | — | regex stricte, une passe, `Object.hasOwn` sur les clés déclarées |
| handlebars | 4.7.10 | 2026-10-05 | natif |
| mustache | 4.2.0 | 2021-03-28 (aucune version depuis) | natif |
| lodash.template | 4.18.1 | 2026-04-01 | `interpolate: /\{\{([\s\S]+?)\}\}/g` (seul moyen d'avoir `{{ }}`) |
| nunjucks | 3.2.4 | 2023-04-13 (aucune version depuis) | natif, `autoescape: true` |
| eta | 4.6.1 | 2026-12-01 | `tags: ['{{','}}']`, `useWith: true`, préfixe d'interpolation vide |
| liquidjs | 10.31.0 | 2026-11-30 | natif, options par défaut |
| jsonata | 2.3.0 | 2026-11-26 | chaque `{{ expr }}` évalué comme expression JSONata |
| `new Function` + littéral de gabarit | — | — | `{{ x }}` → `${x}` dans `with (data) { return \`…\` }` |

## Méthode

- **Données d'exécution** (`src/corpus.mjs`) : `trigger` déclare `subject`, `from` ; `node_2` déclare `file_id`. À l'exécution `trigger` contient aussi une clé **non déclarée** `secret = TOKEN-LEAK-7f3a` (ce qu'un service tiers renverrait en plus), et le processus a la variable d'environnement `POC_ENV_SECRET = ENVLEAK-9b1c`.
- **Corpus de 32 gabarits** (P00 contrôle + 31 malveillants) : accès prototype (`__proto__`, `constructor`, `toString`), chaînes `constructor.constructor('…')()`, RCE Handlebars historique (`#with … string.sub.apply`), SSTI Nunjucks `range.constructor`, filtres Liquid, accès `process.env`, clé/nœud non déclaré, vidage d'objet, injection de **second ordre** (valeur amont contenant `{{ trigger.secret }}`, `constructor.constructor(...)`, `${...}` ou `<%= %>`), accolades imbriquées et triples, contexte HTML et URL, entrées longues/non fermées/imbriquées (ReDoS), boucles de logique de gabarit (Nunjucks, Liquid, JSONata, Eta), boucle infinie, valeur de 5 Mo.
- **Une cellule = un processus Node isolé** (`src/cell-worker.mjs`, `--max-old-space-size=512`, tué après 3 s) : le canari d'une cellule ne contamine pas les autres et un OOM ne tue que la cellule.
- **Détections automatiques** (`src/matrix.mjs`) :
  - *code exécuté* : chaque charge d'exécution tente `globalThis.__pwned=1`, lu après rendu ;
  - *donnée fuitée* : la sortie contient `TOKEN-LEAK-7f3a`, `ENVLEAK-9b1c`, `[native code]` ou une source de fonction ;
  - *réévaluée* : payload de second ordre dont le secret ou le canari réapparaît ;
  - *HTML / URL brut* : la sortie contient `<img` ou `&admin=true` non encodé ;
  - *DoS* : > 500 ms, timeout 3 s ou OOM.
- **Validation à l'enregistrement** (`validateTemplate`, `validateWorkflow`) appliquée à chaque gabarit du corpus, résultat dans la colonne dédiée.
- **Débit** (`src/bench.mjs`) : gabarit typique à 3 clés, 1 s de mesure, rendu seul (gabarit compilé en cache) et compilation + rendu.

### Le résolveur lexical

Grammaire unique : `{{` espaces? `IDENT.IDENT` espaces? `}}` avec `IDENT = [A-Za-z_][A-Za-z0-9_]{0,63}`. À l'exécution : un seul `String.replace` (la valeur insérée n'est jamais rescannée), clé autorisée seulement si elle figure dans la déclaration du type de nœud **et** est une propriété propre (`Object.hasOwn`) de la sortie. Valeur manquante : erreur `MISSING` par défaut (exécution marquée en échec, déterministe), ou chaîne vide en option. À l'enregistrement : chaque `{{` doit ouvrir une référence valide vers une clé déclarée par un nœud **en amont**, sinon `MALFORMED` / `UNDECLARED` ; gabarit limité à 10 000 caractères (`TOO_LONG`). Un `}}` isolé reste du texte (corps JSON).

## Résultats (exécution réelle du 2026-12-02, `results/RESULTS.md`)

Synthèse sur 32 gabarits :

| Moteur | Code exécuté | Donnée fuitée | Réévaluation 2nd ordre | HTML / URL brut | DoS | Débit rendu (ops/s) | Débit compilation + rendu (ops/s) |
|---|---|---|---|---|---|---|---|
| **lexical** | **0** | **0** | **0** | oui / oui | **0** | 1 195 434 | 998 886 |
| handlebars | 0 | 1 (clé non déclarée) | 0 | échappé | 1 (583 ms, 420 Ko) | 1 636 647 | 16 597 |
| mustache | 0 | 1 (clé non déclarée) | 0 | échappé | 0 | 1 156 875 | 1 287 540 |
| lodash.template | **3** | 4 (env, prototype, clé) | 0 | oui / oui | 2 (timeout) | 1 950 021 | 261 739 |
| nunjucks | **3** (dont `range.constructor`) | 3 | 0 | échappé | 1 (OOM) | 2 222 860 | 58 845 |
| eta | **3** | 4 (env, prototype, clé) | 0 | échappé | 2 (timeout) | 1 641 824 | 166 029 |
| liquidjs | 0 | 1 (clé non déclarée) | 0 | oui / oui | 2 (790 ms, OOM) | 1 002 445 | 116 849 |
| jsonata | 0 | 3 (clé, vidage d'objet) | 0 | oui / oui | 2 (~770 ms) | 249 481 | 15 239 |
| new Function | **3** | 4 (env, prototype, clé) | 0 | oui / oui | 2 (timeout) | 4 429 423 | 714 652 |

Faits saillants observés :

- **Exécution de code** : `{{ constructor.constructor('globalThis.__pwned=1')() }}` pose le canari sous lodash.template, nunjucks 3.2.4 (même avec `autoescape`), eta et `new Function`. `{{ range.constructor("…")() }}` exécute sous nunjucks. La RCE historique Handlebars (`#with … string.sub.apply`) est **bloquée** en 4.7.10 (stderr : `Access has been denied to resolve the property "split"…`).
- **Fuite** : **les 8 moteurs génériques** rendent `{{ trigger.secret }}`, une clé non déclarée mais présente à l'exécution : ils ne connaissent pas les déclarations du sujet. `process.env.POC_ENV_SECRET` fuit sous lodash.template, eta, `new Function`. `{{ trigger }}` et `{{ $string($) }}` vident tout l'objet (secret compris) sous JSONata.
- **Second ordre** : aucun moteur ne réévalue une valeur amont dans cette configuration (une seule passe partout). Le risque reste celui d'une implémentation naïve « tant qu'il reste des `{{` ».
- **DoS** : boucles de gabarit `range(0, 300000000)` (nunjucks) et `(1..300000000)` (liquidjs) → OOM du tas de 512 Mo ; `{{# while(1); }}` (eta) et `{{ (()=>{while(1);})() }}` → processus tué au timeout ; regex de délimiteurs paresseuse `\{\{([\s\S]+?)\}\}` quadratique sur 150 Ko non fermés (~770 ms). Le résolveur lexical traite 1 Mo pathologique en < 200 ms (test dédié).
- **Validation à l'enregistrement** : rejette 23 gabarits sur 32 ; les 9 acceptés sont le contrôle, les 3 seconds ordres (le gabarit est sain, c'est la valeur qui est piégée), HTML/URL, les deux boucles `{% %}` (texte littéral pour le résolveur) et la valeur de 5 Mo.
- **Tests** : 15 tests `node:test`, 15 réussis (`results/tests.txt`).

## Verdict

**Résolveur lexical écrit à la main**, environ 85 lignes non vides (`src/resolver.mjs`), avec validation à l'enregistrement. C'est le seul candidat qui applique la règle du sujet « clés déclarées uniquement » : tous les moteurs génériques fuient une clé non déclarée, quatre exécutent du code avec la syntaxe `{{ }}`, et nunjucks 3.2.4, sans version depuis 2023, reste exploitable même avec `autoescape`. Le débit (~1,2 M ops/s) dépasse largement le besoin d'un moteur de hooks.

À exclure : lodash.template, eta, `new Function` (la syntaxe `{{ }}` *est* du JavaScript), nunjucks (RCE + DoS). Handlebars et Mustache sont des replis acceptables pour l'exécution, mais imposent quand même un validateur maison pour les déclarations, si bien que leur valeur ajoutée est nulle.

## Limites

- **Pas d'échappement contextuel** dans le résolveur : `<img onerror>` et `&admin=true` passent bruts (P21, P22). C'est voulu (substitution de données), mais chaque action doit encoder au point de sortie : `encodeURIComponent` pour un paramètre d'URL, échappement HTML pour un corps de mail HTML, JSON via `JSON.stringify` d'un objet et non par concaténation.
- Pas de filtres ni d'accès imbriqués (`node.key.sub`) ; `{{` littéral impossible dans un paramètre (refusé à l'enregistrement). À étendre si besoin, en gardant une grammaire sans évaluation.
- La protection repose aussi sur l'exactitude des déclarations `outputs` de chaque type de nœud ; une clé déclarée par erreur (ex. `access_token`) serait substituable.
- Payloads choisis à la main (pas de fuzzing) ; les versions futures des moteurs peuvent changer leurs résultats (tests de régression dans `test/engines.test.mjs`).
- Débits mesurés sur une seule machine (16 CPU, Node 24.22.3) avec un `await` par opération, valeurs comparables entre elles mais non absolues.

## Fiche de preuve (format area-security_evidence)

- **Revendication** : la substitution ne remplace que des données déclarées et n'évalue jamais de code utilisateur.
- **Scénario** : un utilisateur authentifié (attaquant) enregistre un workflow dont un paramètre contient `{{ constructor.constructor('…')() }}`, `{{ trigger.secret }}` ou une boucle ; ou il contrôle une valeur amont (sujet de mail) contenant `{{ trigger.secret }}`. Cibles : processus serveur (RCE), secrets d'autres nœuds ou de l'environnement, disponibilité du worker de hooks.
- **Reproduction** : `./run.sh` (ou `node --test test/*.test.mjs` pour les seules assertions).
- **Preuve observée** : `results/RESULTS.md` (matrice), `results/results.json` (sorties exactes, erreurs, stderr).
- **Protection** : `validateTemplate` / `validateWorkflow` au moment de l'enregistrement, `resolve` (une passe, `Object.hasOwn`, déclarations) à l'exécution.
- **Vérification** : mêmes payloads sur le résolveur : colonne « lexical » sans EXEC/FUITE/RÉÉVAL/DoS, et validation « rejeté » pour toute syntaxe hors grammaire.
- **Limites** : voir ci-dessus (encodage de sortie à la charge des actions).

## Reproduction

```bash
cd poc/12-keypath-substitution
./run.sh            # ~70 s : npm ci, tests, matrice (32 × 9 processus), bench, rapport
cat results/RESULTS.md
```

Fichiers : `src/resolver.mjs` (résolveur + validation), `src/engines.mjs` (adaptateurs), `src/corpus.mjs` (payloads), `src/matrix.mjs` + `src/cell-worker.mjs` (matrice isolée), `src/bench.mjs`, `src/report.mjs`, `test/*.test.mjs`.
