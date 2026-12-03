# TalkBack : énoncés mesurés (PoC 19)

Date : 2026-12-03T07:28:06 · TalkBack ['versionName=16.0.0.738667889'] · TTS `com.reecedunn.espeak` ['targetSdk=33', 'versionName=1.52.0'] · voix eSpeak installées : 141

Vérification sur une chaîne connue (activation de TalkBack) : {'said': ['TalkBack on', 'Home', 'At a glance', 'View', 'Double-tap and hold to long press'], 'not_ready_seen': True, 'espeak_synthesize_calls': 5, 'utterances_completed': 5} → **speech_ok=True**

Une ligne = un appui (Alt+→ élément suivant, Alt+Entrée activer) ; fragments séparés par « / ».

## expo/en-US

- au lancement : AREA PoC Expo / WORKFLOWS / Button / Double-tap to activate
- accueil 1 (Alt+Right) : SETTINGS / Button / Press Alt + ENTER to activate
- accueil 2 (Alt+Right) : GitHub → Discord
- accueil 3 (Alt+Right) : OFF / Enable workflow GitHub → Discord / Switch / Press Alt + ENTER to toggle
- accueil 4 (Alt+Right) : Gmail → Slack
- accueil 5 (Alt+Right) : OFF / Enable workflow Gmail → Slack / Switch / Press Alt + ENTER to toggle
- accueil 6 (Alt+Right) : Timer → Webhook
- accueil 7 (Alt+Right) : OFF / Enable workflow Timer → Webhook / Switch / Press Alt + ENTER to toggle
- accueil 8 (Alt+Right) : (silence)
- accueil 9 (Alt+Right) : WORKFLOWS / Button / Press Alt + ENTER to activate
- accueil 10 (Alt+Right) : SETTINGS / Button / Press Alt + ENTER to activate
- interrupteur GitHub, état avant (classe, checkable, checked) : [('Switch', 'true', 'false'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- focus 1 : OFF / Enable workflow GitHub → Discord / Switch / Press Alt + ENTER to toggle → Alt+Entrée : ON → état après : [('Switch', 'true', 'true'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- focus 2 : ON / Enable workflow GitHub → Discord / Switch / Press Alt + ENTER to toggle → Alt+Entrée : OFF → état après : [('Switch', 'true', 'false'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- ouverture des réglages : SETTINGS / Button / Press Alt + ENTER to activate → Alt+Entrée : (silence)
- réglages 1 (Alt+Right) : SETTINGS / Button / Press Alt + ENTER to activate
- réglages 2 (Alt+Right) : Server URL
- réglages 3 (Alt+Right) : http://10.0.2.2:8080. Edit box for Server URL / Press Alt + ENTER to edit text. Press Alt + Shift + ENTER to long press
- réglages 4 (Alt+Right) : Save the server address / Button / Press Alt + ENTER to activate
- réglages 5 (Alt+Right) : (silence)
- réglages 6 (Alt+Right) : WORKFLOWS / Button / Press Alt + ENTER to activate
- réglages 7 (Alt+Right) : SETTINGS / Button / Press Alt + ENTER to activate

## rncli/en-US

- au lancement : Home / AreaPocRn / WORKFLOWS / Button / Press Alt + ENTER to activate
- accueil 1 (Alt+Right) : SETTINGS / Button / Press Alt + ENTER to activate
- accueil 2 (Alt+Right) : GitHub → Discord
- accueil 3 (Alt+Right) : OFF / Enable workflow GitHub → Discord / Switch / Press Alt + ENTER to toggle
- accueil 4 (Alt+Right) : Gmail → Slack
- accueil 5 (Alt+Right) : OFF / Enable workflow Gmail → Slack / Switch / Press Alt + ENTER to toggle
- accueil 6 (Alt+Right) : Timer → Webhook
- accueil 7 (Alt+Right) : OFF / Enable workflow Timer → Webhook / Switch / Press Alt + ENTER to toggle
- accueil 8 (Alt+Right) : (silence)
- accueil 9 (Alt+Right) : WORKFLOWS / Button / Press Alt + ENTER to activate
- accueil 10 (Alt+Right) : SETTINGS / Button / Press Alt + ENTER to activate
- interrupteur GitHub, état avant (classe, checkable, checked) : [('Switch', 'true', 'false'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- focus 1 : OFF / Enable workflow GitHub → Discord / Switch / Press Alt + ENTER to toggle → Alt+Entrée : ON → état après : [('Switch', 'true', 'true'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- focus 2 : ON / Enable workflow GitHub → Discord / Switch / Press Alt + ENTER to toggle → Alt+Entrée : OFF → état après : [('Switch', 'true', 'false'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- ouverture des réglages : SETTINGS / Button / Press Alt + ENTER to activate → Alt+Entrée : (silence)
- réglages 1 (Alt+Right) : SETTINGS / Button / Press Alt + ENTER to activate
- réglages 2 (Alt+Right) : Server URL
- réglages 3 (Alt+Right) : http://10.0.2.2:8080. Edit box for Server URL / Press Alt + ENTER to edit text. Press Alt + Shift + ENTER to long press
- réglages 4 (Alt+Right) : Save the server address / Button / Press Alt + ENTER to activate
- réglages 5 (Alt+Right) : (silence)
- réglages 6 (Alt+Right) : WORKFLOWS / Button / Press Alt + ENTER to activate
- réglages 7 (Alt+Right) : SETTINGS / Button / Press Alt + ENTER to activate

## flutter/en-US

- au lancement : Home / area_poc_flutter / Workflows / Button / Press Alt + ENTER to activate
- accueil 1 (Alt+Right) : Settings / Button / Press Alt + ENTER to activate
- accueil 2 (Alt+Right) : Enable workflow GitHub → Discord
- accueil 3 (Alt+Right) : off.  / GitHub → Discord / Switch / Press Alt + ENTER to toggle
- accueil 4 (Alt+Right) : Enable workflow Gmail → Slack
- accueil 5 (Alt+Right) : off.  / Gmail → Slack / Switch / Press Alt + ENTER to toggle
- accueil 6 (Alt+Right) : Enable workflow Timer → Webhook
- accueil 7 (Alt+Right) : off.  / Timer → Webhook / Switch / Press Alt + ENTER to toggle
- accueil 8 (Alt+Right) : (silence)
- accueil 9 (Alt+Right) : Workflows / Button / Press Alt + ENTER to activate
- accueil 10 (Alt+Right) : Settings / Button / Press Alt + ENTER to activate
- interrupteur GitHub, état avant (classe, checkable, checked) : [('Switch', 'true', 'false'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- focus 1 : off.  / GitHub → Discord / Switch / Press Alt + ENTER to toggle → Alt+Entrée : on → état après : [('Switch', 'true', 'true'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- focus 2 : on.  / GitHub → Discord / Switch / Press Alt + ENTER to toggle → Alt+Entrée : off → état après : [('Switch', 'true', 'false'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- ouverture des réglages : Settings / Button / Press Alt + ENTER to activate → Alt+Entrée : (silence)
- réglages 1 (Alt+Right) : Settings / Button / Press Alt + ENTER to activate
- réglages 2 (Alt+Right) : http://10.0.2.2:8080 / Edit box.  / Server URL / Press Alt + ENTER to edit text
- réglages 3 (Alt+Right) : Save the server address / Button
- réglages 4 (Alt+Right) : (silence)
- réglages 5 (Alt+Right) : Workflows / Button / Press Alt + ENTER to activate
- réglages 6 (Alt+Right) : Settings / Button / Press Alt + ENTER to activate

## kotlin/en-US

- au lancement : Home / AREA PoC Kotlin / Workflows / Button / Press Alt + ENTER to activate
- accueil 1 (Alt+Right) : Settings / Button / Press Alt + ENTER to activate
- accueil 2 (Alt+Right) : GitHub → Discord
- accueil 3 (Alt+Right) : Off / Enable workflow GitHub → Discord / Switch / Press Alt + ENTER to toggle
- accueil 4 (Alt+Right) : Gmail → Slack
- accueil 5 (Alt+Right) : Off / Enable workflow Gmail → Slack / Switch / Press Alt + ENTER to toggle
- accueil 6 (Alt+Right) : Timer → Webhook
- accueil 7 (Alt+Right) : Off / Enable workflow Timer → Webhook / Switch / Press Alt + ENTER to toggle
- accueil 8 (Alt+Right) : (silence)
- accueil 9 (Alt+Right) : Workflows / Button / Press Alt + ENTER to activate
- accueil 10 (Alt+Right) : Settings / Button / Press Alt + ENTER to activate
- interrupteur GitHub, état avant (classe, checkable, checked) : [('View', 'true', 'false'), ('View', 'true', 'false'), ('View', 'true', 'false')]
- focus 1 : Off / Enable workflow GitHub → Discord / Switch / Press Alt + ENTER to toggle → Alt+Entrée : (silence) → état après : [('View', 'true', 'true'), ('View', 'true', 'false'), ('View', 'true', 'false')]
- focus 2 : On / Enable workflow GitHub → Discord / Switch / Press Alt + ENTER to toggle → Alt+Entrée : (silence) → état après : [('View', 'true', 'false'), ('View', 'true', 'false'), ('View', 'true', 'false')]
- ouverture des réglages : Settings / Button / Press Alt + ENTER to activate → Alt+Entrée : (silence)
- réglages 1 (Alt+Right) : Settings / Button / Press Alt + ENTER to activate
- réglages 2 (Alt+Right) : http://10.0.2.2:8080 / Edit box.  / Server URL / Press Alt + ENTER to edit text. Press Alt + Shift + ENTER to long press
- réglages 3 (Alt+Right) : Save the server address / Save / Button / Press Alt + ENTER to activate
- réglages 4 (Alt+Right) : (silence)
- réglages 5 (Alt+Right) : Workflows / Button / Press Alt + ENTER to activate
- réglages 6 (Alt+Right) : Settings / Button / Press Alt + ENTER to activate

## capacitor/en-US

- au lancement : Home / AREA PoC Capacitor
- accueil 1 (Alt+Right) : Workflows / button / Window AREA PoC Capacitor / Press Alt + ENTER to activate
- accueil 2 (Alt+Right) : Settings / button / Press Alt + ENTER to activate
- accueil 3 (Alt+Right) : GitHub → Discord / 1 of 3. 3 items
- accueil 4 (Alt+Right) : Off / Enable workflow GitHub → Discord / switch / Press Alt + ENTER to toggle
- accueil 5 (Alt+Right) : Gmail → Slack / 2 of 3
- accueil 6 (Alt+Right) : Off / Enable workflow Gmail → Slack / switch / Press Alt + ENTER to toggle
- accueil 7 (Alt+Right) : Timer → Webhook / 3 of 3
- accueil 8 (Alt+Right) : Off / Enable workflow Timer → Webhook / switch / Press Alt + ENTER to toggle
- accueil 9 (Alt+Right) : No next Default
- accueil 10 (Alt+Right) : No next Default / AREA PoC Capacitor / Webview
- accueil 11 (Alt+Right) : Workflows / button / Press Alt + ENTER to activate
- accueil 12 (Alt+Right) : Settings / button / Press Alt + ENTER to activate
- interrupteur GitHub, état avant (classe, checkable, checked) : [('ToggleButton', 'true', 'false'), ('ToggleButton', 'true', 'false'), ('ToggleButton', 'true', 'false')]
- focus 1 : Off / Enable workflow GitHub → Discord / switch / Press Alt + ENTER to toggle → Alt+Entrée : On / On / Enable workflow GitHub → Discord / switch / 1 of 3 / Press Alt + ENTER to toggle → état après : [('ToggleButton', 'true', 'true'), ('ToggleButton', 'true', 'false'), ('ToggleButton', 'true', 'false')]
- focus 2 : On / Enable workflow GitHub → Discord / switch / Press Alt + ENTER to toggle → Alt+Entrée : Off / Off / Enable workflow GitHub → Discord / switch / 1 of 3 / Press Alt + ENTER to toggle → état après : [('ToggleButton', 'true', 'false'), ('ToggleButton', 'true', 'false'), ('ToggleButton', 'true', 'false')]
- ouverture des réglages : Settings / button / Press Alt + ENTER to activate → Alt+Entrée : Settings / button / Press Alt + ENTER to activate
- réglages 1 (Alt+Right) : Server URL / Window AREA PoC Capacitor
- réglages 2 (Alt+Right) : http://10.0.2.2:8080 / Edit box. Server URL / Press Alt + ENTER to edit text
- réglages 3 (Alt+Right) : Save the server address / button / Press Alt + ENTER to activate
- réglages 4 (Alt+Right) : No next Default
- réglages 5 (Alt+Right) : No next Default / AREA PoC Capacitor / Webview
- réglages 6 (Alt+Right) : Workflows / button / Press Alt + ENTER to activate
- réglages 7 (Alt+Right) : Settings / button / Press Alt + ENTER to activate

## expo/fr-FR

- au lancement : AREA PoC Expo / WORKFLOWS / Bouton / Appuyer deux fois pour activer
- accueil 1 (Alt+Right) : RÉGLAGES / Bouton / Appuyer sur Alt + ENTER pour activer.
- accueil 2 (Alt+Right) : GitHub → Discord
- accueil 3 (Alt+Right) : NON / Activer le workflow GitHub → Discord / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 4 (Alt+Right) : Gmail → Slack
- accueil 5 (Alt+Right) : NON / Activer le workflow Gmail → Slack / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 6 (Alt+Right) : Timer → Webhook
- accueil 7 (Alt+Right) : NON / Activer le workflow Timer → Webhook / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 8 (Alt+Right) : (silence)
- accueil 9 (Alt+Right) : WORKFLOWS / Bouton / Appuyer sur Alt + ENTER pour activer.
- accueil 10 (Alt+Right) : RÉGLAGES / Bouton / Appuyer sur Alt + ENTER pour activer.
- interrupteur GitHub, état avant (classe, checkable, checked) : [('Switch', 'true', 'false'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- focus 1 : NON / Activer le workflow GitHub → Discord / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner → Alt+Entrée : OUI → état après : [('Switch', 'true', 'true'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- focus 2 : OUI / Activer le workflow GitHub → Discord / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner → Alt+Entrée : NON → état après : [('Switch', 'true', 'false'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]

## rncli/fr-FR

- au lancement : AREA PoC Expo / WORKFLOWS / Bouton / Accueil / AreaPocRn / WORKFLOWS / Bouton / Appuyer deux fois pour activer
- accueil 1 (Alt+Right) : RÉGLAGES / Bouton / Appuyer sur Alt + ENTER pour activer.
- accueil 2 (Alt+Right) : GitHub → Discord
- accueil 3 (Alt+Right) : NON / Activer le workflow GitHub → Discord / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 4 (Alt+Right) : Gmail → Slack
- accueil 5 (Alt+Right) : NON / Activer le workflow Gmail → Slack / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 6 (Alt+Right) : Timer → Webhook
- accueil 7 (Alt+Right) : NON / Activer le workflow Timer → Webhook / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 8 (Alt+Right) : (silence)
- accueil 9 (Alt+Right) : WORKFLOWS / Bouton / Appuyer sur Alt + ENTER pour activer.
- accueil 10 (Alt+Right) : RÉGLAGES / Bouton / Appuyer sur Alt + ENTER pour activer.
- interrupteur GitHub, état avant (classe, checkable, checked) : [('Switch', 'true', 'false'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- focus 1 : NON / Activer le workflow GitHub → Discord / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner → Alt+Entrée : OUI → état après : [('Switch', 'true', 'true'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- focus 2 : OUI / Activer le workflow GitHub → Discord / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner → Alt+Entrée : NON → état après : [('Switch', 'true', 'false'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]

## flutter/fr-FR

- au lancement : AreaPocRn / WORKFLOWS / Bouton / Accueil / area_poc_flutter / Workflows / Bouton / Appuyer deux fois pour activer
- accueil 1 (Alt+Right) : Réglages / Bouton / Appuyer sur Alt + ENTER pour activer.
- accueil 2 (Alt+Right) : Activer le workflow GitHub → Discord
- accueil 3 (Alt+Right) : désactivé.  / GitHub → Discord / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 4 (Alt+Right) : Activer le workflow Gmail → Slack
- accueil 5 (Alt+Right) : désactivé.  / Gmail → Slack / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 6 (Alt+Right) : Activer le workflow Timer → Webhook
- accueil 7 (Alt+Right) : désactivé.  / Timer → Webhook / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 8 (Alt+Right) : (silence)
- accueil 9 (Alt+Right) : Workflows / Bouton / Appuyer sur Alt + ENTER pour activer.
- accueil 10 (Alt+Right) : Réglages / Bouton / Appuyer sur Alt + ENTER pour activer.
- interrupteur GitHub, état avant (classe, checkable, checked) : [('Switch', 'true', 'false'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- focus 1 : désactivé.  / GitHub → Discord / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner → Alt+Entrée : activé → état après : [('Switch', 'true', 'true'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]
- focus 2 : activé.  / GitHub → Discord / Bouton / Appuyer sur Alt + ENTER pour cocher ou désélectionner → Alt+Entrée : désactivé → état après : [('Switch', 'true', 'false'), ('Switch', 'true', 'false'), ('Switch', 'true', 'false')]

## kotlin/fr-FR

- au lancement : area_poc_flutter / Workflows / Bouton / Accueil / AREA PoC Kotlin / Workflows / Bouton / Appuyer deux fois pour activer
- accueil 1 (Alt+Right) : Réglages / Bouton / Appuyer sur Alt + ENTER pour activer.
- accueil 2 (Alt+Right) : GitHub → Discord
- accueil 3 (Alt+Right) : Désactivé / Activer le workflow GitHub → Discord / Changer / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 4 (Alt+Right) : Gmail → Slack
- accueil 5 (Alt+Right) : Désactivé / Activer le workflow Gmail → Slack / Changer / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 6 (Alt+Right) : Timer → Webhook
- accueil 7 (Alt+Right) : Désactivé / Activer le workflow Timer → Webhook / Changer / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 8 (Alt+Right) : (silence)
- accueil 9 (Alt+Right) : Workflows / Bouton / Appuyer sur Alt + ENTER pour activer.
- accueil 10 (Alt+Right) : Réglages / Bouton / Appuyer sur Alt + ENTER pour activer.
- interrupteur GitHub, état avant (classe, checkable, checked) : [('View', 'true', 'false'), ('View', 'true', 'false'), ('View', 'true', 'false')]
- focus 1 : Désactivé / Activer le workflow GitHub → Discord / Changer / Appuyer sur Alt + ENTER pour cocher ou désélectionner → Alt+Entrée : (silence) → état après : [('View', 'true', 'true'), ('View', 'true', 'false'), ('View', 'true', 'false')]
- focus 2 : Activé / Activer le workflow GitHub → Discord / Changer / Appuyer sur Alt + ENTER pour cocher ou désélectionner → Alt+Entrée : (silence) → état après : [('View', 'true', 'false'), ('View', 'true', 'false'), ('View', 'true', 'false')]

## capacitor/fr-FR

- au lancement : AREA PoC Kotlin / Workflows / Bouton / Accueil / AREA PoC Capacitor
- accueil 1 (Alt+Right) : Workflows / bouton / Fenêtre AREA PoC Capacitor / Appuyer sur Alt + ENTER pour activer.
- accueil 2 (Alt+Right) : Réglages / bouton / Appuyer sur Alt + ENTER pour activer.
- accueil 3 (Alt+Right) : GitHub → Discord / 1 sur 3. 3 éléments
- accueil 4 (Alt+Right) : Désactivé / Activer le workflow GitHub → Discord / interrupteur / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 5 (Alt+Right) : Gmail → Slack / 2 sur 3
- accueil 6 (Alt+Right) : Désactivé / Activer le workflow Gmail → Slack / interrupteur / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 7 (Alt+Right) : Timer → Webhook / 3 sur 3
- accueil 8 (Alt+Right) : Désactivé / Activer le workflow Timer → Webhook / interrupteur / Appuyer sur Alt + ENTER pour cocher ou désélectionner
- accueil 9 (Alt+Right) : Aucun élément de type "Par défaut" suivant
- accueil 10 (Alt+Right) : Aucun élément de type "Par défaut" suivant / AREA PoC Capacitor / Vue Web
- accueil 11 (Alt+Right) : Workflows / bouton / Appuyer sur Alt + ENTER pour activer.
- accueil 12 (Alt+Right) : Réglages / bouton / Appuyer sur Alt + ENTER pour activer.
- interrupteur GitHub, état avant (classe, checkable, checked) : [('ToggleButton', 'true', 'false'), ('ToggleButton', 'true', 'false'), ('ToggleButton', 'true', 'false')]
- focus 1 : Désactivé / Activer le workflow GitHub → Discord / interrupteur / Appuyer sur Alt + ENTER pour cocher ou désélectionner → Alt+Entrée : Activé / Activé / Activer le workflow GitHub → Discord / interrupteur / 1 sur 3 / Appuyer sur Alt + ENTER pour cocher ou désélectionner → état après : [('ToggleButton', 'true', 'true'), ('ToggleButton', 'true', 'false'), ('ToggleButton', 'true', 'false')]
- focus 2 : Activé / Activer le workflow GitHub → Discord / interrupteur / Appuyer sur Alt + ENTER pour cocher ou désélectionner → Alt+Entrée : Désactivé / Désactivé / Activer le workflow GitHub → Discord / interrupteur / 1 sur 3 / Appuyer sur Alt + ENTER pour cocher ou désélectionner → état après : [('ToggleButton', 'true', 'false'), ('ToggleButton', 'true', 'false'), ('ToggleButton', 'true', 'false')]
