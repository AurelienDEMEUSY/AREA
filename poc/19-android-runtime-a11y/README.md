# PoC 19 : exécution Android réelle et accessibilité des 5 APK candidats

## Question

Le PoC 10 a prouvé que les 5 candidats mobiles produisent un APK signé dans Docker, mais aucun n'avait été lancé. Une fois installés sur un Android récent, **comment se comportent-ils réellement** (installation, démarrage à froid, mémoire, taille installée) ? Et surtout, **que voit un service d'accessibilité** (TalkBack) : libellés, état des interrupteurs, champ de saisie, ordre du focus au clavier, bascule FR/EN ? Le sujet AREA impose le niveau WCAG AA sur le client Android. Expo reste-t-il un bon choix face aux autres candidats ?

Date des mesures : 2026-12-02. Durée du run final : 744 s (image déjà construite), dont 40 s de démarrage de l'émulateur. Mesure de la **parole TalkBack** : 2026-12-03, 1 994 s (`scripts/talkback.sh`, section « Ce que TalkBack prononce »).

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
| TalkBack | **préinstallé** (`com.google.android.marvin.talkback` 16.0.0.738667889, avec Switch Access, Voice Access et Accessibility Menu) |
| Moteur TTS (ajout du 2026-12-03) | eSpeak NG 1.52.0, APK officiel `espeak-1.52.0-signed.apk` des releases GitHub d'espeak-ng, SHA-256 `741b46abf84d843f9b0cce80136f60ffee9b9fe591601b9701aa2a9ff99c9ddf` (vérifié par le script, copie dans `results/talkback/tts/`, ignorée par git comme les autres APK) |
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

Les données brutes sont dans `results/RESULTS.md`, `results/results.json`, `results/raw.json` et les dumps XML dans `results/dumps/<fw>/` (`en-main`, `en-main-toggled`, `en-settings`, `fr-*`, `en2-*`, `nav-*`, `talkback-*`, `meminfo-*`). La parole TalkBack est dans `results/talkback/` (voir plus bas).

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

### TalkBack (premier run, sans parole)

Lors du premier run (2026-12-02), TalkBack était activé mais **aucun énoncé n'a été capturé** : le logcat contenait `SpeechControllerImpl: TTS is not ready`, car le moteur `com.google.android.tts` ne s'initialisait pas. Les 5 applis démarraient pourtant avec TalkBack actif et leur arbre restait complet (actionnables étiquetés : 5/5, 5/5, 5/5, 5/5, 6/6). La section suivante corrige ce manque.

### Ce que TalkBack prononce (2026-12-03)

#### Méthode

`scripts/talkback.sh` lance un conteneur `poc-19-tb` à partir de la même image, avec le même démarrage (`boot.sh`). Il écrit uniquement dans `results/talkback/` (les résultats précédents ne sont pas touchés), puis exécute `scripts/talkback.py` :

1. **TTS** : installation d'eSpeak NG 1.52.0 (APK épinglé par SHA-256, `--bypass-low-target-sdk-block` car il cible l'API 33), lancement de son installeur de voix (`am start -a android.speech.tts.engine.INSTALL_TTS_DATA -n com.reecedunn.espeak/.DownloadVoiceData`) qui décompresse les 20 MB de données contenues dans l'APK, sans réseau. Ensuite `settings put secure tts_default_synth com.reecedunn.espeak`. L'appli eSpeak affiche alors « Voices installed : 141 ».
2. **Journal de TalkBack** : TalkBack est activé une fois pour créer ses préférences. On ajoute ensuite `pref_log_level = 2` (VERBOSE, le réglage « Niveau de journalisation » des options développeur) dans `/data/user_de/0/com.google.android.marvin.talkback/shared_prefs/…_preferences.xml`, puis on le réactive. En VERBOSE, TalkBack journalise chaque fragment envoyé au TTS : `SpeechControllerImpl: Speaking fragment text="…"`. C'est la source des énoncés. On accorde aussi `POST_NOTIFICATIONS` à TalkBack, sinon une boîte de dialogue de permission recouvre l'appli.
3. **Vérification sur une chaîne connue** : à l'activation, TalkBack doit dire « TalkBack on ». Mesuré : `said = [TalkBack on, Home, At a glance, View, Double-tap and hold to long press]`, 5 appels `nativeSynthesize` d'eSpeak et 5 « utterance completed ». La parole est donc bien produite. Le tout premier fragment logue encore `TTS is not ready` le temps que le moteur se connecte, puis il est prononcé.
4. **Navigation** : on utilise les raccourcis clavier de TalkBack (Alt+→ élément suivant, Alt+Entrée activer). Ils équivalent au balayage vers la droite et au double tap en navigation linéaire. **Les événements injectés par `input` (keyevent, keycombination, swipe, tap) n'atteignent jamais TalkBack** sur cette image : aucune ligne de log, focus inchangé. Les touches sont donc écrites comme de vrais événements noyau avec `sendevent` sur le clavier de l'émulateur (`/dev/input/event1`), et là TalkBack réagit. Conséquence : les indications prononcées sont celles du mode clavier (« Press Alt + ENTER to activate ») au lieu de « Double-tap to activate ».
5. **Par appli** : lancement à froid, puis Alt+→ jusqu'à ce que TalkBack revienne sur un arrêt déjà entendu ou reste muet deux fois. Une étape se termine quand la file de parole est vide depuis 2,5 s, ce qui inclut l'indication d'usage différée. On fait ensuite deux activations (Alt+Entrée) sur l'interrupteur GitHub (on, puis retour à off), avec un dump après chaque clic pour l'état `checked`. Enfin, ouverture de Réglages par TalkBack et parcours de l'écran. En fr-FR (même bascule de langue que le run principal), on parcourt l'écran d'accueil avec les deux activations. Piège évité : un `uiautomator dump` reconnecte TalkBack et remet son focus sur le premier élément. On ne fait donc jamais de dump entre un focus et un clic.

Une première tentative scriptée a échoué : l'appli eSpeak lancée seule n'avait pas décompressé ses voix (0 voix, `TTS is not ready`, 0 synthèse). C'est le lancement explicite de l'installeur de voix qui a réglé le problème. Ce run incomplet a été jeté.

#### Résultats (en-US, extrait ; tableaux complets dans `results/RESULTS.md`, chaînes brutes dans `results/talkback/TALKBACK.md`)

| Élément | Expo / RN CLI | Flutter | Kotlin/Compose | Capacitor |
|---|---|---|---|---|
| Onglet Réglages | « SETTINGS, Button » | « Settings, Button » | « Settings, Button » | « Settings, button » |
| Interrupteur (focus) | « OFF, Enable workflow GitHub → Discord, Switch » | « off., GitHub → Discord, Switch », précédé d'un **arrêt séparé** « Enable workflow GitHub → Discord » | « Off, Enable workflow GitHub → Discord, Switch » | « Off, Enable workflow GitHub → Discord, switch » |
| Après activation | « ON » | « on » | **rien** (l'état change bien : `checked` false → true) | « On, On, Enable workflow…, switch, 1 of 3 » |
| Champ URL | « Server URL » (arrêt texte), puis « http://10.0.2.2:8080. Edit box for Server URL » | « http://10.0.2.2:8080, Edit box., Server URL » | idem Flutter | « Server URL » (arrêt texte), puis « http://10.0.2.2:8080, Edit box. Server URL » |
| Bouton Enregistrer | « Save the server address, Button » | « Save the server address, Button », **sans indication d'activation** | « Save the server address, **Save**, Button » | « Save the server address, button » |
| Extra | - | - | - | arrêt « AREA PoC Capacitor, Webview » et 2 arrêts « No next Default » en fin d'écran |

En fr-FR, les libellés sont traduits chez tous les candidats (« Activer le workflow GitHub → Discord », « Réglages »). L'état et le rôle varient : Expo/RN disent « NON … Bouton » puis « OUI » ; Flutter « désactivé. … Bouton » puis « activé » ; Kotlin « Désactivé … Changer » et rien après l'activation ; Capacitor « Désactivé … interrupteur » puis « Activé ».

#### Verdict sur la parole (critères WCAG 4.1.2 nom, rôle, valeur ; 2.4.6 ; 3.3.2)

| Problème | Expo / RN CLI | Flutter | Kotlin/Compose | Capacitor |
|---|---|---|---|---|
| Libellé manquant | **non** : le champ est annoncé « Edit box for Server URL » (`accessibilityLabelledBy` fonctionne, le constat « champ sans libellé » de l'arbre était un faux positif) | non | non | non |
| État manquant | non : état dit au focus et annoncé après activation | non | état dit au focus, mais **le changement n'est pas annoncé** après activation | **non** : état dit et annoncé (réfute le constat de l'arbre) |
| Rôle incorrect | en fr, l'interrupteur est dit « Bouton » | en fr, « Bouton » ; bouton Enregistrer annoncé « Button » mais **non activable** (pas d'indication d'activation) | en fr, rôle « Changer » (traduction de « Switch ») | non (« interrupteur ») |
| Arrêts en double | libellé « Server URL » lu deux fois (arrêt texte puis champ), courant pour un `<Text>` + champ | **2 arrêts par ligne** (libellé seul, puis interrupteur sans le libellé explicite) | « Save the server address, Save » (libellé + texte enfant) | arrêt WebView + 2 arrêts « No next Default » ; libellé « Server URL » lu deux fois |
| Majuscules | **oui** : « SETTINGS », « WORKFLOWS », « RÉGLAGES », et l'état « OFF/ON », « NON/OUI » (textes par défaut du `Switch` Android) | non | non | non |

Constats de l'arbre, confrontés à la parole :
- Expo/RN, `<Button>` en majuscules (« SETTINGS ») : **confirmé**. C'est bien la chaîne envoyée au TTS. L'état des `Switch` sort aussi en majuscules (« OFF », « NON »).
- Capacitor, état de l'interrupteur non exposé : **réfuté**. Avec TalkBack actif, Chromium construit l'arbre complet. Le `ToggleButton` devient `checkable=true`, l'état est dit (« Off ») et le changement est annoncé (« On »). Le dump du premier run qui servait au constat avait été pris sans service d'accessibilité actif. Le dump `talkback-main.xml` de ce même run montrait d'ailleurs déjà `checkable="true"`.
- Flutter, 2 arrêts par ligne : **confirmé**. Le premier arrêt dit « Enable workflow GitHub → Discord » sans rôle ni état, le second « off., GitHub → Discord, Switch » sans le libellé explicite. Le bouton Enregistrer non actionnable est aussi confirmé : TalkBack ne propose pas d'action.
- Expo/RN, libellé du champ URL « non vérifié » : **vérifié, présent**.
- Nouveau : Kotlin/Compose n'annonce pas le nouvel état après activation (il n'est dit qu'au focus suivant). Aucun candidat n'annonce le changement d'écran à l'ouverture de Réglages : c'est un même défaut pour tous, à traiter dans l'appli (titre d'écran ou région live).

## Constats par candidat

- **Expo et RN CLI ont des arbres identiques** (même React Native 0.88.1) : Expo n'ajoute aucune pénalité d'accessibilité par rapport à RN « nu ». Les interrupteurs sont de vrais `android.widget.Switch` : checkable, état exposé, libellé explicite. Le `accessibilityLabel` du bouton est bien exposé. Le TAB suit l'ordre visuel. Trois défauts sont à corriger dans le code AREA, tous peu coûteux :
  1. Les composants `<Switch>` et `<Button>` par défaut ont des cibles sous 48 dp (27 dp et 35 dp de haut). Il faut utiliser `Pressable` ou des styles avec `minHeight: 48` / `hitSlop`.
  2. Le `TextInput` utilise `accessibilityLabelledBy`. Cette relation (`labeledBy`) n'apparaît pas dans le XML d'uiautomator, donc **non vérifié** ici. Il est plus sûr d'ajouter aussi un `accessibilityLabel` (ou un `placeholder`), visible dans l'arbre. *Mise à jour du 2026-12-03 : TalkBack dit bien « Edit box for Server URL », donc la relation fonctionne ; l'`accessibilityLabel` reste utile pour les outils qui lisent l'arbre.*
  3. `<Button>` met les titres en majuscules, y compris dans le content-desc (« SETTINGS »). Il vaut mieux des boutons maison.
- **Flutter** : les composants Material respectent les 48 dp, et le champ expose son libellé (`hint`). Mais le motif `Semantics(label:)` autour de `SwitchListTile` crée **deux arrêts par ligne** : le libellé explicite d'un côté, l'interrupteur avec le nom seul de l'autre. Et `Semantics(excludeSemantics: true)` autour du bouton Enregistrer a **retiré son action** : le nœud n'est pas clickable, donc pas activable de façon fiable avec TalkBack. Ce sont des erreurs de l'appli PoC, mais elles montrent qu'en Flutter l'arbre d'accessibilité est construit à la main, et qu'il est facile de le casser. Flutter a aussi le démarrage à froid le plus lent (402 ms, et ~500 ms avec TalkBack).
- **Kotlin/Compose** : c'est le meilleur résultat brut (18,5 MB de PSS, 0 règle enfreinte, libellés fusionnés correctement, 3,5 MB installés). Mais ce n'est pas du TypeScript (voir PoC 10).
- **Capacitor** : le contenu web est bien exposé à l'arbre Android (les `aria-label`, `<label for>` et la langue fonctionnent). En revanche, `role="switch"` devient un `ToggleButton` **non checkable** dans le dump pris sans service d'accessibilité actif. *Mise à jour du 2026-12-03 : avec TalkBack actif, il est `checkable=true`, et TalkBack dit l'état puis annonce son changement (« Off », puis « On »). Le constat est réfuté.* Les contrôles HTML par défaut sont minuscules (boutons de 21,7 dp de haut, sous les 24 px du critère WCAG 2.5.8 AA). La WebView ajoute un arrêt de focus annoncé par le titre du document. Enfin, c'est le PSS le plus élevé (63 MB).

## Verdict pour le client mobile AREA

**Expo reste le bon choix.** Sur un Android 16 réel (émulé), l'APK Expo s'installe, démarre à froid en ~0,3 s et occupe ~49 MB de PSS. Surtout, il produit un **arbre d'accessibilité natif et correct** : interrupteurs checkables avec état, libellés explicites, ordre TAB, bascule FR/EN sans relance de build. Les écarts relevés (cibles tactiles, libellé du champ, majuscules) se corrigent dans le code de l'appli, pas en changeant de framework.

Capacitor, l'alternative sérieuse du PoC 10 pour la vitesse de build, a passé le test de parole : l'état « activé / désactivé » est bien dit et son changement annoncé, ce qui lève la principale réserve du premier run. Il reste **moins bon sur ce qui compte pour WCAG AA** : cibles sous le minimum WCAG avec les styles par défaut, arrêts parasites (conteneur WebView, « No next Default »), mémoire la plus haute.

La mesure de la parole (2026-12-03) confirme le choix d'Expo : tout ce qui doit être dit l'est (libellés, rôle, état, changement d'état, libellé du champ). Les défauts restants viennent des composants par défaut : majuscules de `<Button>`, et état « OFF/ON » ou « NON/OUI » en majuscules issu du `Switch` natif. Il suffit de les remplacer par des composants maison (`Pressable` avec `accessibilityRole` et `accessibilityState`).

Kotlin/Compose est techniquement le meilleur, mais il est écarté pour la cohérence TypeScript de l'équipe (PoC 10). Flutter n'apporte pas d'avantage d'accessibilité qui compenserait Dart et son image de 9,9 GB.

À intégrer au client Expo AREA :
- une taille minimale de 48 dp pour tout contrôle ;
- un `accessibilityLabel` sur chaque `TextInput` ;
- pas de `<Button>` natif (majuscules) ; pour les interrupteurs, vérifier que l'état est dit « activé / désactivé » et pas « OUI / NON » ;
- annoncer le changement d'écran (titre d'écran focalisé ou `accessibilityLiveRegion`) ;
- un test de non-régression qui rejoue ce PoC : `run.sh` + règles de `analyze.py` sur l'APK de CI.

## Limites

- **L'émulateur n'est pas un appareil physique** : x86_64 contre ARM, rendu logiciel swiftshader, machine hôte partagée (16 CPU, 16 GB de RAM, d'autres agents actifs). Les temps et la mémoire servent à comparer les candidats entre eux, pas à prédire un téléphone réel. Un seul run final, plus deux runs préparatoires interrompus pour corriger le script, non comptés.
- **Parole** : les énoncés sont les fragments que TalkBack envoie au TTS (journal VERBOSE), et eSpeak les synthétise (vérifié sur la chaîne connue). Le son lui-même n'est pas enregistré (émulateur en `-no-audio`), donc la prononciation des mots en majuscules (mot ou épellation) n'est pas vérifiée. Les énoncés dépendent de la version de TalkBack (16.0) et pas du moteur TTS.
- **Navigation au clavier, pas au geste** : les gestes injectés par `input swipe` n'atteignent pas TalkBack, et les gestes tactiles via `sendevent` n'ont pas été essayés. Alt+→ suit le même ordre linéaire que le balayage, mais les indications d'usage sont celles du clavier.
- Les énoncés « au lancement » en fr-FR contiennent des restes de l'appli précédente (la parole en cours n'est pas coupée avant le lancement suivant). Ils ne sont pas utilisés dans les tableaux.
- Un seul run de parole, plus un run incomplet jeté (voix eSpeak non installées, voir la méthode).
- `uiautomator dump` n'exporte ni `labeledBy`/`labelFor`, ni `stateDescription`, ni les rôles. C'est pourquoi le champ Expo/RN et l'état des interrupteurs Capacitor étaient « non vérifiés » plutôt que « en échec ». La mesure de la parole (2026-12-03) a tranché : les deux sont corrects. De plus, Chromium n'expose l'arbre complet d'une WebView que si un service d'accessibilité est actif : un dump pris sans TalkBack sous-estime Capacitor.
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

Mesure de la parole TalkBack (après `run.sh`, qui construit l'image) :

```bash
scripts/talkback.sh            # ou : scripts/talkback.sh expo capacitor
```

Le script refuse de mesurer si l'hôte est en profil `power-saver`. Il télécharge et vérifie l'APK eSpeak NG épinglé, lance le conteneur `poc-19-tb` (supprimé à la fin), puis écrit `results/talkback/` : `talkback.json`, `TALKBACK.md`, `logs/`, `dumps/`, `host.txt` (profil d'énergie et fréquence CPU au début et à la fin). Durée mesurée : 1 994 s pour 5 applis en en-US et fr-FR.

`run.sh` construit l'image `poc-19-emulator`, lance le conteneur `poc-19-emu`, puis écrit `results/results.json`, `results/RESULTS.md`, `results/raw.json`, `results/dumps/` et `results/emulator.log`. Le conteneur est supprimé à la fin, même en cas d'échec ; l'image est conservée. Aucun port n'est publié : adb tourne dans le conteneur.
