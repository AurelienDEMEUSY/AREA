# PoC 10 : build APK Android reproductible dans Docker

## Question

Quel framework mobile permet de produire, **dans Docker, sans compte ni service cloud**, un APK Android signé et installable pour le client mobile AREA (liste de workflows, activation, réglage de l'adresse serveur, OIDC/PKCE, TalkBack, FR/EN) ? Le candidat « Expo + `expo prebuild` + Gradle » est challengé, pas présupposé.

Date des mesures : 2026-12-02. Durée totale du PoC : environ 1 h 30 (builds séquentiels, machine partagée avec d'autres agents).

## Candidats et versions exactes

| Candidat | Versions | JDK / Android SDK dans l'image |
|---|---|---|
| Expo | expo 58.1.0 (SDK 58), react-native 0.88.1 (New Architecture, Hermes), React 19.3.0, AGP 9.2.1, Gradle 9.4.1, Node 24.23.0 | Temurin 17.0.21.1+2 ; cmdline-tools 16111833, platform-tools, platforms;android-37.0, build-tools 37.0.0 et 36.0.0, NDK 27.1.12297006, CMake 3.22.1 |
| Flutter | Flutter 3.50.1 stable (Dart 3.14.0), AGP 9.3.1, Gradle 9.5.0, KGP 2.4.20 (template `flutter create`) | Temurin 17 ; platforms;android-36 et 35, build-tools 36.0.0, NDK 28.2.13676358, CMake 3.22.1 |
| Kotlin + Compose | AGP 9.5.3, Gradle 9.9.3 (wrapper, sha256 vérifié), Kotlin compose plugin 2.4.21, Compose BOM 2026.11.01, activity-compose 1.13.0 | Temurin 17 ; platforms;android-37.2, build-tools 36.0.0 |
| Capacitor | @capacitor/core/cli/android 9.0.0 (sorti le 2026-12-01), Vite 8.4.0, React 19.3.1, AGP 9.4.1, Gradle 9.8.2, Node 24.23.0 | **Temurin 21.0.13.1+2** ; platforms;android-37.0, build-tools 36.0.0 |
| React Native CLI (optionnel) | react-native 0.88.1, @react-native-community/cli 21.1.0 (init), Gradle 9.4.1 | identique à Expo |

i18n : i18next 27.2.10 + react-i18next 18.0.3 (+ expo-localization 58.0.5 / react-native-localize 3.8.0), `gen-l10n` + ARB (Flutter), `res/values-fr` (Kotlin). Stockage local : AsyncStorage 2.2.0 (version imposée par Expo SDK 58) / 3.1.1 (RN CLI), shared_preferences 2.5.6, SharedPreferences Android, @capacitor/preferences 9.0.2.

Images Android publiques examinées puis **non retenues** (images maison, versions épinglées et sommes de contrôle vérifiées) :
- `ghcr.io/cirruslabs/flutter` : dernière étiquette 3.44.0, alors que Flutter stable est en 3.50.1 → périmée.
- `reactnativecommunity/react-native-android` : v22.0 du 2026-10-08 (1,85 GB compressé), maintenue.
- `cimg/android` : 2026.11.4 du 2026-11-19 (3,05 à 4,67 GB), maintenue.

## Méthode

- `apps/<fw>/` : appli minimale identique partout (liste de 3 workflows codés en dur avec un interrupteur chacun, écran Réglages avec champ d'URL serveur persisté, bouton avec libellé d'accessibilité explicite, chaînes FR/EN).
- `docker/<fw>.Dockerfile` : image outillage seule (JDK + SDK Android + Node/Flutter). Le code est monté en lecture seule et copié dans un volume `poc-10-<fw>-work`. Les caches Gradle/npm/pub vont dans `poc-10-<fw>-cache`.
- **Build froid** : volumes supprimés (aucun cache Gradle/npm/pub, aucune sortie précédente), puis toute la chaîne : `npm ci` → `expo prebuild` / `cap add` + `cap sync` / `flutter create` + `pub get` → `assembleRelease` → signature.
- **Rebuild chaud** : une ligne de commentaire est ajoutée au fichier source principal, avec tous les caches présents.
- Gradle est bridé (machine partagée) : `-Xmx3g`, `workers.max=4`, pas de daemon, Kotlin in-process, `org.gradle.caching=true` (activé après le premier run Expo) ; conteneur limité à `--memory 8g`. Le script attend au moins 6 GiB de RAM disponible avant chaque build.
- **Signature** : même stratégie pour tous. Un keystore RSA 2048 jetable est généré dans le conteneur (`keytool`, mot de passe aléatoire), puis `apksigner sign` re-signe la sortie Gradle (en remplaçant la signature debug d'Expo et de Flutter). En production, il faut monter un keystore stable en secret Docker et lancer la même commande. Vérification par `apksigner verify --print-certs`, `aapt2 dump badging` et `zipalign -c -P 16` (alignement 16 KB des `.so`).
- Pic mémoire : échantillonnage `docker stats` toutes les ~2 s (peut rater des pics courts).
- Les paquets SDK téléchargés par Gradle pendant le build sont détectés dans les logs. Ils ont été ajoutés ensuite aux Dockerfiles (voir Limites).

## Résultats mesurés

Les chiffres bruts se trouvent dans `results/results.json`, `results/RESULTS.md` et `results/<fw>-<mode>/` (logs, badging, apksigner).

| | Expo | Flutter | Kotlin/Compose | Capacitor | RN CLI |
|---|---|---|---|---|---|
| Image (taille disque / compressée) | 5,16 GB / 1,43 GB* | 9,86 GB / 3,1 GB* | 1,98 GB / 652 MB | 2,36 GB / 737 MB* | 5,41 GB / 1,5 GB |
| Instructions Dockerfile | 7 | 7 | 6 | 7 | 7 |
| Build de l'image (1er build) | 169 s | ~6 min (non chronométré précisément) | 105 s | 237 s | 1 s (couches partagées avec Expo) |
| Build froid (total) | **493 s** (Gradle 446 s) | **338 s** (`flutter build` 327 s) | **127 s** | **112 s** | **interrompu** |
| Rebuild chaud | 237 s (Gradle 220 s, 313/341 tâches rejouées, sans cache de build) | 110 s | 99 s | 33 s | - |
| Pic mémoire du conteneur (froid) | 4 936 MiB | 3 605 MiB | 3 115 MiB | 2 366 MiB | - |
| APK release signé | 67,0 MB (4 ABI) | 48,2 MB (3 ABI) | 1,6 MB (R8 activé) | 1,2 MB (sans `.so`) | - |
| `apksigner verify` (v2) | ok | ok | ok | ok | - |
| Alignement 16 KB | ok | ok | ok | ok | - |
| Package | com.area.poc.expo | com.area.poc.area_poc_flutter | com.area.poc.kotlin | com.area.poc.capacitor | - |
| minSdk / targetSdk | 24 / 36 | 24 / 36 | 24 / 36 | 26 / 37 | - |
| Compte ou jeton en ligne requis | **aucun** (pas d'EXPO_TOKEN ni de login, EAS non utilisé) | aucun | aucun | aucun | aucun |

\* Image mesurée **avant** l'ajout des paquets SDK que Gradle avait téléchargés pendant le build (build-tools 36, platform-tools, etc.). Le build froid de ce run inclut donc ce téléchargement (quelques secondes). L'image Expo corrigée mesure 5,41 GB (comme RN CLI).

Bibliothèques OIDC/PKCE (non implémentées) :

| Candidat | Bibliothèque (dernière version) | Remarque |
|---|---|---|
| Expo | `expo-auth-session` 58.0.20 (+ `expo-web-browser` 58.1.0) ; ou `react-native-app-auth` 9.1.0 via prebuild | PKCE par défaut, navigateur système (Custom Tabs) |
| Flutter | `flutter_appauth` 13.1.0 (2026-11-26) | encapsule AppAuth |
| Kotlin | `net.openid:appauth` 0.11.1 | **dernière publication le 2021-12-22** (non maintenue, mais c'est aussi ce qu'encapsulent flutter_appauth et react-native-app-auth) |
| Capacitor | `@capacitor-community/generic-oauth2` 7.1.0 (peer `@capacitor/core >=7`) ; `@capgo/capacitor-social-login` 9.0.0 | aucun plugin officiel ; plugins communautaires |
| RN CLI | `react-native-app-auth` 9.1.0 (peer RN >= 0.86) | |

## Verdict

1. **Expo via `expo prebuild` + Gradle dans Docker fonctionne entièrement hors ligne côté compte** : aucun jeton, aucun EAS, APK signé et vérifié. C'est le candidat le plus cohérent avec une équipe TypeScript, avec le meilleur écosystème OIDC (`expo-auth-session`). Le coût est réel : c'est le build le plus lent (8 min à froid, 4 min à chaud) et le plus gourmand (pic de ~4,9 GiB, image de 5,4 GB), et l'APK est le plus gros (67 MB, 4 ABI, C++ New Architecture). Ce coût reste acceptable pour un `docker compose build` ponctuel.
2. **Capacitor** est le plus léger et le plus rapide (112 s à froid, 33 s à chaud, APK de 1,2 MB) et reste en TypeScript/React, partageable avec le client web. Ses inconvénients : rendu WebView (accessibilité TalkBack à valider sur le HTML), JDK 21 obligatoire, pas de plugin OIDC officiel, et une version 9.0.0 sortie la veille des mesures.
3. **Kotlin/Compose** offre la meilleure chaîne native (image de 2 GB, APK de 1,6 MB), mais pas de TypeScript, et AppAuth n'est plus publié depuis 2021.
4. **Flutter** fonctionne, mais l'image publique de référence est périmée, l'image maison pèse 9,9 GB, et le langage est Dart.

Recommandation : **Expo (prebuild + Gradle) reste un bon choix** si l'équipe accepte un build lent. Prévoir des caches Gradle/npm persistants (volume BuildKit) et éventuellement `reactNativeArchitectures=arm64-v8a,x86_64` pour réduire le temps et la taille. **Capacitor est l'alternative sérieuse** si la vitesse de build et le partage de code avec le web priment. Il faut alors un test TalkBack réel avant de trancher.

## Limites

- **RN CLI : build interrompu** pendant `gradle assembleRelease` (cold, après `npm ci` en 17,5 s) sur demande d'arrêt du coordinateur. Pas de chiffre.
- Les images Expo, Flutter et Capacitor ont été corrigées **après** leur run mesuré, car Gradle avait téléchargé des paquets SDK absents : platform-tools et build-tools 36 (Expo, Capacitor) ; platform-tools, platforms;android-35 et CMake 3.22.1 (Flutter). Ces images corrigées n'ont pas été re-mesurées. `./run.sh` les reconstruira et doit afficher `sdk_autoinstalled: []` dans `results.json`.
- Le run Expo a été fait **sans** `org.gradle.caching` (ajouté ensuite). Son rebuild chaud (313 tâches sur 341 rejouées) est donc pessimiste.
- Un seul run par mesure, sur une machine partagée (16 CPU, 16 GB, d'autres agents actifs) : prévoir ±20 %. Le pic mémoire Flutter « chaud » (531 MiB) est probablement sous-échantillonné.
- Appli non lancée sur un émulateur ou un appareil (pas de test TalkBack réel). Les APK sont seulement vérifiés statiquement.
- Pièges relevés : l'APK release Flutter **n'a pas la permission INTERNET** (elle n'est que dans le manifeste debug), et le manifeste Kotlin minimal non plus. Il faut l'ajouter. Pour Flutter, cela implique de versionner `android/` plutôt que de le régénérer. Expo ajoute par défaut `SYSTEM_ALERT_WINDOW`, `READ/WRITE_EXTERNAL_STORAGE` et `VIBRATE` (à bloquer via `android.blockedPermissions`). Compose BOM 2026.11.01 exige compileSdk 37.1+ (corrigé en 37.2). Capacitor 9 exige le JDK 21.
- Keystore jetable : chaque build produit une signature différente. Pour publier des mises à jour, il faut un keystore persistant fourni en secret.

## Reproduction

Prérequis : Docker, bash, python3. Depuis un clone propre :

```bash
cd poc/10-mobile-apk-build
./run.sh expo          # ou flutter | kotlin | capacitor | rncli | all
# variables optionnelles : MEM_LIMIT=8g MIN_FREE_GB=6
```

Pour chaque framework, le script construit l'image `poc-10-<fw>`, supprime les volumes de cache, lance le build froid puis le rebuild chaud (conteneur `poc-10-<fw>-build`, supprimé ensuite), puis écrit `results/results.json` et `results/RESULTS.md`. Les APK se trouvent dans `results/<fw>-<mode>/<fw>.apk` (hors git). Les dossiers natifs régénérables (`android/` d'Expo, Capacitor et Flutter) sont exclus de git. Celui de RN CLI est versionné, car il fait partie du source.
