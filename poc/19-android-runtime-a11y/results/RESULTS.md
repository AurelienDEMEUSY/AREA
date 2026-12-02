# Résultats PoC 19 (mesurés)

Date : 2026-12-02T15:47:50 · Android 16 (API 36, userdebug) · sdk_gphone64_x86_64 x86_64 · 420 dpi · Physical size: 1080x2400
Image : `system-images;android-36;google_apis;x86_64` rév. 7 · Android emulator version 37.3.10.0 (build_id 16970787) (CL:N/A) · WebView com.google.android.webview, 133.0.6943.137 · boot_s=24
TalkBack présent : True (['package:com.android.systemui.accessibility.accessibilitymenu', 'package:com.google.android.accessibility.switchaccess', 'package:com.google.android.apps.accessibility.voiceaccess', 'package:com.google.android.marvin.talkbackoverlay', 'package:com.google.android.marvin.talkback', 'package:com.android.systemui.accessibility.accessibilitymenu.auto_generated_rro_product__'])

## Exécution

| Candidat | Install | Démarrage à froid médiane (5) | PSS médiane (3) | Taille installée (code) | Données | Vivant après lancement | Crash |
|---|---|---|---|---|---|---|---|
| expo | ok (1.0 s) | 290 ms [664, 208, 1805, 290, 252] | 48.7 MB | 68.2 MB | 616 kB | True | False |
| rncli | ok (0.5 s) | 169 ms [174, 152, 163, 169, 169] | 51.1 MB | 69.7 MB | 844 kB | True | False |
| flutter | ok (0.3 s) | 402 ms [463, 404, 402, 401, 389] | 57.2 MB | 46.8 MB | 216 kB | True | False |
| kotlin | ok (0.2 s) | 251 ms [296, 251, 235, 252, 243] | 18.5 MB | 3.5 MB | 352 kB | True | False |
| capacitor | ok (0.2 s) | 236 ms [306, 236, 217, 234, 237] | 63.0 MB | 1.9 MB | 920 kB | True | False |

## Arbre d'accessibilité (en-US)

| Candidat | Nœuds (accueil/réglages) | Interactifs* étiquetés (accueil) | Actionnables étiquetés (accueil/réglages) | Interrupteurs (nœuds / checkable) | État coché change après tap | Libellé explicite sur le nœud interrupteur | Bouton : libellé explicite (nœud actionnable) | Champ URL : source du libellé | Cibles < 48 dp | Sans libellé | Doublons | WebView |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| expo | 19/15 | 6/6 | 5/5 · 3/4 | 3 / 3 | True | 3/3 | True (True) | sibling-text-only | 8 | 1 | 0 | - |
| rncli | 19/15 | 6/6 | 5/5 · 3/4 | 3 / 3 | True | 3/3 | True (True) | sibling-text-only | 8 | 1 | 0 | - |
| flutter | 16/12 | 9/9 | 5/5 · 3/3 | 3 / 3 | True | 0/3 | True (False) | hint | 0 | 0 | 0 | - |
| kotlin | 27/20 | 5/5 | 5/5 · 4/4 | 3 / 3 | True | 3/3 | True (True) | child-text | 0 | 0 | 0 | - |
| capacitor | 23/18 | 6/6 | 5/5 · 4/4 | 3 / 0 | False | 3/3 | True (True) | hint | 9 | 0 | 0 | «  » (16 enfants) / « AREA PoC Capacitor » (15 enfants) |

\* interactifs = clickable, checkable ou focusable ; actionnables = clickable, checkable, long-clickable ou EditText.

## Langue et clavier

| Candidat | en-US | fr-FR | retour en-US | DPAD_DOWN : atteints / ordre | TAB : atteints / ordre |
|---|---|---|---|---|---|
| expo | True | True | True | 4/5 / oui | 5/5 / oui |
| rncli | True | True | True | 4/5 / oui | 5/5 / oui |
| flutter | True | True | True | 4/5 / oui | 5/5 / oui |
| kotlin | True | True | True | 4/5 / oui | 5/5 / oui |
| capacitor | True | True | True | 4/5 / oui | 5/5 / oui |

## TalkBack et cibles tactiles

Service activé : `com.google.android.marvin.talkback/com.google.android.marvin.talkback.TalkBackService`

| Candidat | Démarrage à froid avec TalkBack (3 runs) | Actionnables étiquetés avec TalkBack actif | Log TalkBack : lignes / « TTS is not ready » | Cibles < 48 dp (libellé : l × h dp) |
|---|---|---|---|---|
| expo | [222, 184, 156] | 5/5 | 181 / True | WORKFLOWS : 101.7×35.4; SETTINGS : 82.3×35.4; Enable workflow GitHub → Dis : 46.5×27.0; Enable workflow Gmail → Slac : 46.5×27.0; Enable workflow Timer → Webh : 46.5×27.0; WORKFLOWS : 101.7×35.4; SETTINGS : 82.3×35.4; Save the server address : 379.4×35.4 |
| rncli | [218, 161, 156] | 5/5 | 156 / True | WORKFLOWS : 101.7×35.4; SETTINGS : 82.3×35.4; Enable workflow GitHub → Dis : 46.5×27.0; Enable workflow Gmail → Slac : 46.5×27.0; Enable workflow Timer → Webh : 46.5×27.0; WORKFLOWS : 101.7×35.4; SETTINGS : 82.3×35.4; Save the server address : 379.4×35.4 |
| flutter | [613, 502, 541] | 5/5 | 156 / True | - |
| kotlin | [378, 259, 237] | 5/5 | 176 / True | - |
| capacitor | [305, 315, 340] | 6/6 | 65 / False | Workflows : 80.0×21.7; Settings : 65.1×21.7; Enable workflow GitHub → Dis : 33.1×32.8; Enable workflow Gmail → Slac : 33.1×32.8; Enable workflow Timer → Webh : 33.1×32.8; Workflows : 80.0×21.7; Settings : 65.1×21.7; Server URL : 365.0×45.3; Save the server address : 365.0×23.2 |

## Séquences de focus (état initial + 10 appuis)

- **expo DPAD_DOWN** : (aucun) → WORKFLOWS → Enable workflow GitHub → Discord → Enable workflow Gmail → Slack → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook
- **expo TAB** : (aucun) → WORKFLOWS → SETTINGS → Enable workflow GitHub → Discord → Enable workflow Gmail → Slack → Enable workflow Timer → Webhook → WORKFLOWS → SETTINGS → Enable workflow GitHub → Discord → Enable workflow Gmail → Slack → Enable workflow Timer → Webhook
- **rncli DPAD_DOWN** : (aucun) → WORKFLOWS → Enable workflow GitHub → Discord → Enable workflow Gmail → Slack → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook
- **rncli TAB** : (aucun) → WORKFLOWS → SETTINGS → Enable workflow GitHub → Discord → Enable workflow Gmail → Slack → Enable workflow Timer → Webhook → WORKFLOWS → SETTINGS → Enable workflow GitHub → Discord → Enable workflow Gmail → Slack → Enable workflow Timer → Webhook
- **flutter DPAD_DOWN** : (aucun) → Workflows Settings Enable workflow GitHub → Discord GitHub → Discord Enable workflow Gmail → Slack Gmail → Slack Enable workflow Timer → Webhook Timer → Webhook → Workflows → GitHub → Discord → Gmail → Slack → Timer → Webhook → Timer → Webhook → Timer → Webhook → Timer → Webhook → Timer → Webhook → Timer → Webhook
- **flutter TAB** : [initial] Workflows Settings Enable workflow GitHub → Discord GitHub → Discord Enable workflow Gmail → Slack Gmail → Slack Enable workflow Timer → Webhook Timer → Webhook → Workflows → Settings → GitHub → Discord → Gmail → Slack → Timer → Webhook → Workflows → Settings → GitHub → Discord → Gmail → Slack → Timer → Webhook
- **kotlin DPAD_DOWN** : (aucun) → Workflows → Enable workflow GitHub → Discord → Enable workflow Gmail → Slack → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook
- **kotlin TAB** : (aucun) → Workflows → Settings → Enable workflow GitHub → Discord → Enable workflow Gmail → Slack → Enable workflow Timer → Webhook → Workflows → Settings → Enable workflow GitHub → Discord → Enable workflow Gmail → Slack → Enable workflow Timer → Webhook
- **capacitor DPAD_DOWN** : [initial] AREA PoC Capacitor → Workflows → Enable workflow GitHub → Discord → Enable workflow Gmail → Slack → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook → Enable workflow Timer → Webhook
- **capacitor TAB** : [initial] AREA PoC Capacitor → Workflows → Settings → Enable workflow GitHub → Discord → Enable workflow Gmail → Slack → Enable workflow Timer → Webhook → None → Workflows → Settings → Enable workflow GitHub → Discord → Enable workflow Gmail → Slack
