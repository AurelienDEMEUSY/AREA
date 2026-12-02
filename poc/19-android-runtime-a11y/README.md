# PoC 19 : exécution Android réelle et accessibilité des 5 APK candidats

## Question

Le PoC 10 a prouvé que les 5 candidats mobiles produisent un APK signé dans Docker, mais aucun n'avait été lancé. Une fois installés sur un Android récent, **comment se comportent-ils réellement** (installation, démarrage à froid, mémoire, taille installée) ? Et surtout, **que voit un service d'accessibilité** (TalkBack) : libellés, état des interrupteurs, champ de saisie, ordre du focus au clavier, bascule FR/EN ? Le sujet AREA impose le niveau WCAG AA sur le client Android. Expo reste-t-il un bon choix face aux autres candidats ?

Date des mesures : 2026-12-02. Durée du run final : 744 s (image déjà construite), dont 40 s de démarrage de l'émulateur.

## Candidats et versions exactes

Les APK sont les APK release signés du rebuild chaud du PoC 10 (`../10-mobile-apk-build/results/<fw>-warm/<fw>.apk`), copiés dans `results/apks/`. Leurs sommes SHA-256 sont dans `results/apks/SHA256SUMS`.

| Candidat | Pile (voir PoC 10) | Package | APK |
|---|---|---|---|
| Expo | expo 58.1.0, react-native 0.88.1 (New Architecture, Hermes) | com.area.poc.expo | 67,0 MB (4 ABI) |
| RN CLI | react-native 0.88.1, @react-native-community/cli 21.1.0 | com.area.poc.rncli | 60,4 MB (4 ABI) |
| Flutter | Flutter 3.50.1 (Dart 3.14.0) | com.area.poc.area_poc_flutter | 48,2 MB (3 ABI) |
| Kotlin + Compose | Compose BOM 2026.11.01, AGP 9.5.3 | com.area.poc.kotlin | 1,6 MB |
| Capacitor | @capacitor/android 9.0.0, React 19.3.1 (WebView) | com.area.poc.capacitor | 1,2 MB |

Environnement d'exécution :

| Élément | Valeur relevée |
|---|---|
| Image système | `system-images;android-36;google_apis;x86_64`, révision 7 : **Android 16, API 36**, build `BE2A.250530.026.F3`, type `userdebug` (root adb disponible) |
| Émulateur | Android emulator 37.3.10.0 (build 16970787), KVM, `-no-window -gpu swiftshader_indirect -no-audio -no-snapshot -wipe-data`, 3 GB de RAM, 4 cœurs |
| Profil AVD | pixel_6 : 1080×2400, 420 dpi (1 dp = 2,625 px) |
| WebView système | com.google.android.webview 133.0.6943.137 |
| TalkBack | **préinstallé** (`com.google.android.marvin.talkback`, avec Switch Access, Voice Access et Accessibility Menu). Version non relevée. |
| Image Docker | `poc-19-emulator` construite depuis `eclipse-temurin:25.0.5.1_2-jre` (Ubuntu 26.04) + cmdline-tools 16111833 (sha1 vérifié). Taille : **9,47 GB**. |

Choix de l'image : une seule image système pour limiter le disque. L'image `google_apis` a été préférée à `google_apis_playstore` parce qu'elle autorise `adb root`, ce qui permet de changer la langue du système (`persist.sys.locale`) et de mesurer la taille installée. Il s'avère que TalkBack y est préinstallé : on n'a donc rien perdu côté accessibilité.

## Méthode

Tout passe par `run.sh`, qui est non interactif. Il copie les APK, construit l'image, lance le conteneur `poc-19-emu` (`--device /dev/kvm`, `--memory 6g`), puis exécute :

1. `scripts/boot.sh` : démarre l'émulateur sans fenêtre, attend `sys.boot_completed`, passe en `adb root`, coupe les animations et garde l'écran allumé.
2. `scripts/measure.py`, pour chaque APK :
   - `adb install -r -g` (réussite et durée) ;
   - 5 × `am start -W -S` : `TotalTime`, dont on garde la médiane. `-S` tue le processus, donc chaque lancement est un démarrage à froid (`LaunchState: COLD`) ;
   - 3 × (démarrage à froid, attente de 6 s, `dumpsys meminfo` → `TOTAL PSS`), dont on garde la médiane ;
   - `du -sk` du dossier de code installé (`/data/app/…` : APK, `lib/`, `oat/`) et de `/data/data/<pkg>` ;
   - `uiautomator dump` de l'écran d'accueil, puis tap sur le 1er interrupteur et nouveau dump (pour vérifier que l'état coché change), puis tap sur « Settings » et dump de l'écran Réglages ;
   - clavier : relance de l'application, tap dans une zone vide pour revenir en mode tactile, puis 10 × `KEYCODE_DPAD_DOWN` avec un dump après chaque appui. Même chose avec `KEYCODE_TAB`. L'attribut `focused="true"` donne le focus d'entrée.
3. Langue : `setprop persist.sys.locale fr-FR` puis redémarrage du framework (`stop`/`start`), attente de `fr-rFR` dans `am get-config`, puis dumps accueil et Réglages pour les 5 applis. On revient ensuite en `en-US` et on refait les dumps.
4. TalkBack : il est activé (`enabled_accessibility_services` + `accessibility_enabled 1`). On fait 3 démarrages à froid et un dump par appli, puis 6 balayages « élément suivant » (`input swipe`) en conservant le logcat de TalkBack. On désactive TalkBack à la fin.
5. `scripts/analyze.py` produit `results/results.json` et `results/RESULTS.md` à partir des dumps (contrôle interne : `analyze.py --selftest`). Les règles « type ATF » sont appliquées **par nos soins sur le dump**, car Accessibility Scanner et ATF ne sont pas automatisables via adb :
   - cible tactile < 48 dp sur un nœud clickable ou checkable ;
   - nœud actionnable sans libellé, c'est-à-dire sans texte ni content-desc propre ou des descendants. Pour un `EditText`, seuls hint, content-desc ou texte enfant comptent, car la valeur saisie n'est pas un libellé ;
   - libellés en double ;
   - content-desc posé sur un champ éditable.

## Résultats mesurés

Les données brutes sont dans `results/RESULTS.md`, `results/results.json`, `results/raw.json` et les dumps XML dans `results/dumps/<fw>/` (`en-main`, `en-main-toggled`, `en-settings`, `fr-*`, `en2-*`, `nav-*`, `talkback-*`, `meminfo-*`).

### Exécution

| | Expo | RN CLI | Flutter | Kotlin/Compose | Capacitor |
|---|---|---|---|---|---|
| Installation | ok (1,0 s) | ok (0,5 s) | ok (0,3 s) | ok (0,2 s) | ok (0,2 s) |
| Démarrage à froid, médiane de 5 (`TotalTime`) | **290 ms** [664, 208, 1805, 290, 252] | **169 ms** [174, 152, 163, 169, 169] | **402 ms** [463, 404, 402, 401, 389] | **251 ms** [296, 251, 235, 252, 243] | **236 ms** [306, 236, 217, 234, 237] |
| Mémoire PSS, médiane de 3 | 48,7 MB | 51,1 MB | 57,2 MB | **18,5 MB** | 63,0 MB |
| Taille installée (code : APK + lib + oat) | 68,2 MB | 69,7 MB | 46,8 MB | 3,5 MB | 1,9 MB |
| Données après les tests | 616 kB | 844 kB | 216 kB | 352 kB | 920 kB |
| Processus vivant, aucun crash (`logcat -b crash` vide) | oui | oui | oui | oui | oui |
| Démarrage à froid avec TalkBack actif (3 runs) | 222 / 184 / 156 ms | 218 / 161 / 156 ms | 613 / 502 / 541 ms | 378 / 259 / 237 ms | 305 / 315 / 340 ms |

`TotalTime` mesure le temps jusqu'à la première frame de l'activité, pas jusqu'au contenu JavaScript ou Dart affiché. Pour RN, Expo et Capacitor, le contenu arrive un peu après (le script attend son apparition dans le dump avant de mesurer l'accessibilité). L'essai Expo à 1 805 ms est une valeur isolée (machine partagée), d'où la médiane.

### Arbre d'accessibilité (en-US, `uiautomator dump`)

| | Expo | RN CLI | Flutter | Kotlin/Compose | Capacitor |
|---|---|---|---|---|---|
| Nœuds (accueil / Réglages) | 19 / 15 | 19 / 15 | 16 / 12 | 27 / 20 | 23 / 18 |
| Interactifs (clickable, checkable ou focusable) étiquetés, accueil | 6/6 | 6/6 | 9/9 | 5/5 | 6/6 |
| Actionnables étiquetés, accueil · Réglages | 5/5 · **3/4** | 5/5 · **3/4** | 5/5 · 3/3 | 5/5 · 4/4 | 5/5 · 4/4 |
| Interrupteurs exposés | 3 `android.widget.Switch` checkable | idem | 3 `android.widget.Switch` checkable | 3 nœuds checkable (`View`) | 3 **`ToggleButton` non checkable** |
| État coché qui passe de false à true après un tap | oui | oui | oui | oui | **non observable** (`checked` reste false, `checkable=false`) |
| Libellé explicite « Enable workflow X » sur le nœud interrupteur | 3/3 (content-desc) | 3/3 | **0/3** : le Switch porte « GitHub → Discord », le libellé explicite est sur un **2e nœud focusable séparé** | 3/3 (via un nœud enfant fusionné) | 3/3 (texte = `aria-label`) |
| Bouton « Save the server address » (libellé explicite) | oui, Button clickable | oui | libellé présent mais **nœud non actionnable** (`clickable=false`) | oui (clickable) | oui (Button clickable) |
| Champ URL : d'où vient le libellé | **aucun visible dans le dump** (texte voisin seulement, voir plus bas) | idem | `hint` = « Server URL » | texte enfant « Server URL » | `hint` = « Server URL » (`<label for>`) |
| Libellés visibles des boutons | **en MAJUSCULES** (« SETTINGS ») | idem | casse d'origine | casse d'origine | casse d'origine |
| Règles type ATF : cibles < 48 dp | **8** (interrupteurs 46,5×27 dp ; boutons hauts de 35,4 dp) | **8** | 0 | 0 | **9** (boutons hauts de **21,7 dp** et 23,2 dp, cases 33×33 dp, champ 45 dp) |
| Règles type ATF : actionnable sans libellé / doublons / content-desc sur champ éditable | 1 (le champ URL) / 0 / 0 | 1 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| WebView | - | - | - | - | contenu **exposé** : 2 nœuds `WebView` imbriqués (externe sans libellé ; interne focusable annoncé par le titre du document « AREA PoC Capacitor », 15 nœuds enfants) |

### Langue et clavier

| | Expo | RN CLI | Flutter | Kotlin/Compose | Capacitor |
|---|---|---|---|---|---|
| Chaînes en-US (accueil et Réglages) | ok | ok | ok | ok | ok |
| Passage en fr-FR : « Réglages », « Activer le workflow … », « Adresse du serveur », « Enregistrer l'adresse du serveur » | ok | ok | ok | ok | ok (`navigator.language` suit la langue du système après redémarrage) |
| Retour en en-US | ok | ok | ok | ok | ok |
| TAB : éléments atteints / ordre visuel | 5/5, oui | 5/5, oui | 5/5, oui | 5/5, oui | 5/5, oui (1er arrêt sur la WebView « AREA PoC Capacitor ») |
| DPAD_DOWN : éléments atteints | 4/5 | 4/5 | 4/5 | 4/5 | 4/5 |

La bascule de langue système (redémarrage du framework) a pris 28 s, à l'aller comme au retour. Avec DPAD_DOWN, aucun candidat n'atteint « Settings ». C'est le comportement attendu, puisque ce bouton est à droite de « Workflows » (il faudrait DPAD_RIGHT). Ce n'est pas un défaut. Avec TAB, la séquence est complète et boucle chez tous. Chez Flutter, le premier élément focalisé est le conteneur racine, qui concatène tout l'écran. Les séquences complètes sont dans `results/RESULTS.md`.

### TalkBack

TalkBack est présent et a bien été activé (`com.google.android.marvin.talkback/…TalkBackService`). Avec TalkBack actif, les 5 applis démarrent et leur arbre reste complet (actionnables étiquetés : 5/5, 5/5, 5/5, 5/5, 6/6). En revanche, **aucun énoncé n'a été capturé**. Le logcat de TalkBack contient `SpeechControllerImpl: TTS is not ready` : le moteur `com.google.android.tts` ne s'est pas initialisé pendant le run, donc aucune parole n'a été produite. Les 6 balayages « élément suivant » n'ont produit aucun texte journalisé (TalkBack ne journalise pas la parole par défaut).

## Constats par candidat

- **Expo et RN CLI ont des arbres identiques** (même React Native 0.88.1) : Expo n'ajoute aucune pénalité d'accessibilité par rapport à RN « nu ». Les interrupteurs sont de vrais `android.widget.Switch` : checkable, état exposé, libellé explicite. Le `accessibilityLabel` du bouton est bien exposé. Le TAB suit l'ordre visuel. Trois défauts sont à corriger dans le code AREA, tous peu coûteux :
  1. Les composants `<Switch>` et `<Button>` par défaut ont des cibles sous 48 dp (27 dp et 35 dp de haut). Il faut utiliser `Pressable` ou des styles avec `minHeight: 48` / `hitSlop`.
  2. Le `TextInput` utilise `accessibilityLabelledBy`. Cette relation (`labeledBy`) n'apparaît pas dans le XML d'uiautomator, donc **non vérifié** ici. Il est plus sûr d'ajouter aussi un `accessibilityLabel` (ou un `placeholder`), visible dans l'arbre.
  3. `<Button>` met les titres en majuscules, y compris dans le content-desc (« SETTINGS »). Il vaut mieux des boutons maison.
- **Flutter** : les composants Material respectent les 48 dp, et le champ expose son libellé (`hint`). Mais le motif `Semantics(label:)` autour de `SwitchListTile` crée **deux arrêts par ligne** : le libellé explicite d'un côté, l'interrupteur avec le nom seul de l'autre. Et `Semantics(excludeSemantics: true)` autour du bouton Enregistrer a **retiré son action** : le nœud n'est pas clickable, donc pas activable de façon fiable avec TalkBack. Ce sont des erreurs de l'appli PoC, mais elles montrent qu'en Flutter l'arbre d'accessibilité est construit à la main, et qu'il est facile de le casser. Flutter a aussi le démarrage à froid le plus lent (402 ms, et ~500 ms avec TalkBack).
- **Kotlin/Compose** : c'est le meilleur résultat brut (18,5 MB de PSS, 0 règle enfreinte, libellés fusionnés correctement, 3,5 MB installés). Mais ce n'est pas du TypeScript (voir PoC 10).
- **Capacitor** : le contenu web est bien exposé à l'arbre Android (les `aria-label`, `<label for>` et la langue fonctionnent). En revanche, `role="switch"` devient un `ToggleButton` **non checkable** : aucun état coché n'est visible dans l'arbre avant ou après le tap. L'état est peut-être transmis autrement (stateDescription), mais rien ne le prouve ici. Les contrôles HTML par défaut sont minuscules (boutons de 21,7 dp de haut, sous les 24 px du critère WCAG 2.5.8 AA). La WebView ajoute un arrêt de focus annoncé par le titre du document. Enfin, c'est le PSS le plus élevé (63 MB).

## Verdict pour le client mobile AREA

**Expo reste le bon choix.** Sur un Android 16 réel (émulé), l'APK Expo s'installe, démarre à froid en ~0,3 s et occupe ~49 MB de PSS. Surtout, il produit un **arbre d'accessibilité natif et correct** : interrupteurs checkables avec état, libellés explicites, ordre TAB, bascule FR/EN sans relance de build. Les écarts relevés (cibles tactiles, libellé du champ, majuscules) se corrigent dans le code de l'appli, pas en changeant de framework.

Capacitor, l'alternative sérieuse du PoC 10 pour la vitesse de build, est **moins bon sur ce qui compte pour WCAG AA** : état des interrupteurs non exposé à l'arbre, cibles sous le minimum WCAG avec les styles par défaut, mémoire la plus haute. On ne le retient pas tant qu'un test TalkBack avec parole n'a pas prouvé que l'état « activé / désactivé » est bien annoncé.

Kotlin/Compose est techniquement le meilleur, mais il est écarté pour la cohérence TypeScript de l'équipe (PoC 10). Flutter n'apporte pas d'avantage d'accessibilité qui compenserait Dart et son image de 9,9 GB.

À intégrer au client Expo AREA :
- une taille minimale de 48 dp pour tout contrôle ;
- un `accessibilityLabel` sur chaque `TextInput` ;
- pas de `<Button>` natif (majuscules) ;
- un test de non-régression qui rejoue ce PoC : `run.sh` + règles de `analyze.py` sur l'APK de CI.

## Limites

- **L'émulateur n'est pas un appareil physique** : x86_64 contre ARM, rendu logiciel swiftshader, machine hôte partagée (16 CPU, 16 GB de RAM, d'autres agents actifs). Les temps et la mémoire servent à comparer les candidats entre eux, pas à prédire un téléphone réel. Un seul run final, plus deux runs préparatoires interrompus pour corriger le script, non comptés.
- **La parole TalkBack n'est pas enregistrée** : le moteur TTS n'était pas initialisé (`TTS is not ready`). L'analyse porte sur l'arbre d'accessibilité exposé (ce que TalkBack lit), pas sur ce qu'il prononce. Le focus d'accessibilité TalkBack n'est pas visible dans le dump : seul le focus d'entrée (`focused`) est mesuré.
- `uiautomator dump` n'exporte ni `labeledBy`/`labelFor`, ni `stateDescription`, ni les rôles. C'est pourquoi le champ Expo/RN et l'état des interrupteurs Capacitor sont « non vérifiés » plutôt que « en échec ».
- Les règles « type ATF » sont une réimplémentation simplifiée (taille des cibles, libellé, doublons, content-desc sur champ éditable), pas l'Accessibility Test Framework de Google. Le contraste des couleurs n'est pas mesuré.
- Les seuils : 48 dp est la recommandation Android/ATF ; WCAG 2.2 AA (2.5.8) exige 24×24 px CSS. On considère 1 dp ≈ 1 px CSS, ce qui est le cas dans une WebView à l'échelle 1.
- `sdkmanager` ne permet pas d'épingler le paquet `emulator` ni la révision de l'image système : `run.sh` prend la dernière version disponible. Les versions effectivement utilisées sont relevées dans `results.json` (`device`).
- L'image Docker pèse 9,47 GB (image système décompressée + émulateur). Elle est conservée, comme demandé.

## Reproduction

Prérequis : Docker, `/dev/kvm` accessible, les APK du PoC 10 (`../10-mobile-apk-build/run.sh all`).

```bash
cd poc/19-android-runtime-a11y
./run.sh                       # ou : ./run.sh expo kotlin   (sous-ensemble)
# P10=/chemin/vers/10-mobile-apk-build/results ./run.sh   pour une autre source d'APK
python3 scripts/analyze.py --selftest   # contrôle des règles d'analyse
python3 scripts/analyze.py results      # ré-analyse des dumps sans émulateur
```

`run.sh` construit l'image `poc-19-emulator`, lance le conteneur `poc-19-emu`, puis écrit `results/results.json`, `results/RESULTS.md`, `results/raw.json`, `results/dumps/` et `results/emulator.log`. Le conteneur est supprimé à la fin, même en cas d'échec ; l'image est conservée. Aucun port n'est publié : adb tourne dans le conteneur.
