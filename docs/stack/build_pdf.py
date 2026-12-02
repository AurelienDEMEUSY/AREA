"""Génère AREA_choix_stack_final.pdf. Usage : python3 docs/stack/build_pdf.py AREA_choix_stack_final.pdf"""
import sys
from pathlib import Path
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer, Table,
                                TableStyle, CondPageBreak)

HERE = Path(__file__).parent
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "AREA_choix_stack_final.pdf")

for name, f in [("Fira", "Regular"), ("Fira-B", "Bold"), ("Fira-SB", "SemiBold"),
                ("Fira-L", "Light"), ("Fira-I", "Italic")]:
    pdfmetrics.registerFont(TTFont(name, str(HERE / "fonts" / f"FiraSans-{f}.ttf")))
pdfmetrics.registerFont(TTFont("Mono", "/usr/share/fonts/TTF/DejaVuSansMono.ttf"))
pdfmetrics.registerFontFamily("Fira", normal="Fira", bold="Fira-SB", italic="Fira-I", boldItalic="Fira-B")

NAVY = colors.HexColor("#14234a"); BLUE = colors.HexColor("#2c6bd6"); INK = colors.HexColor("#1d2433")
GREY = colors.HexColor("#5b6578"); CARD = colors.HexColor("#eef3fb"); LINE = colors.HexColor("#d5dcea")
HEAD = colors.HexColor("#e6ebf3"); NEW = colors.HexColor("#fff4e0"); NEWINK = colors.HexColor("#7a4a00")
WIN = colors.HexColor("#e7f5ec")

W, H = A4
M = 15 * mm
CW = W - 2 * M

body = ParagraphStyle("body", fontName="Fira", fontSize=8.5, leading=11.4, textColor=INK, spaceAfter=3)
small = ParagraphStyle("small", parent=body, fontSize=7.4, leading=9.6)
tiny = ParagraphStyle("tiny", parent=body, fontSize=6.8, leading=8.6, textColor=GREY)
bullet = ParagraphStyle("bullet", parent=body, leftIndent=10, bulletIndent=2, spaceAfter=2)
h1 = ParagraphStyle("h1", fontName="Fira-SB", fontSize=12.5, leading=15, textColor=INK, spaceBefore=8, spaceAfter=4)
h2 = ParagraphStyle("h2", fontName="Fira-SB", fontSize=9.6, leading=12, textColor=NAVY, spaceBefore=5, spaceAfter=2)
cell = ParagraphStyle("cell", parent=body, fontSize=7.1, leading=8.9, spaceAfter=0)
cellh = ParagraphStyle("cellh", parent=cell, fontName="Fira-SB", textColor=NAVY)
note = ParagraphStyle("note", parent=small, textColor=NEWINK, backColor=NEW, borderPadding=(5, 6, 5, 6),
                      spaceAfter=8, spaceBefore=4)
win = ParagraphStyle("win", parent=small, backColor=WIN, borderPadding=(4, 6, 4, 6), spaceAfter=6, spaceBefore=3)


def c(t):
    return f'<font name="Mono" size="6.9">{t}</font>'


S = []
_n = [0]


def H1(t):
    _n[0] += 1
    S.append(CondPageBreak(35 * mm))
    S.append(Paragraph(f'<font color="#2c6bd6">{_n[0]:02d}</font>  {t}', h1))


def H2(t):
    S.append(Paragraph(t, h2))


def P(t, st=body):
    S.append(Paragraph(t, st))


def B(*items):
    for t in items:
        S.append(Paragraph(t, bullet, bulletText="•"))


def VERDICT(t):
    S.append(Paragraph("<b>Retenu.</b> " + t, win))


def T(rows, widths, hl=None):
    data = [[Paragraph(x, cellh if i == 0 else cell) for x in r] for i, r in enumerate(rows)]
    t = Table(data, colWidths=[w * CW for w in widths], repeatRows=1)
    st = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -1), 0.4, LINE),
          ("TOPPADDING", (0, 0), (-1, -1), 2.5), ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
          ("LEFTPADDING", (0, 0), (-1, -1), 3.5), ("RIGHTPADDING", (0, 0), (-1, -1), 3.5),
          ("BACKGROUND", (0, 0), (-1, 0), HEAD)]
    for r in (hl or []):
        st.append(("BACKGROUND", (0, r), (-1, r), WIN))
    t.setStyle(TableStyle(st))
    S.append(t)
    S.append(Spacer(1, 5))


def REJ(rows):
    T([["Concurrent écarté", "Pourquoi pas pour AREA (preuve)"]] + rows, [0.2, 0.8])


def on_page(cv, doc):
    cv.saveState()
    if doc.page == 1:
        cv.setFillColor(NAVY); cv.rect(0, H - 40 * mm, W, 40 * mm, stroke=0, fill=1)
        cv.setFillColor(colors.HexColor("#8fb4f5")); cv.setFont("Fira-SB", 7.2)
        cv.drawString(M, H - 12 * mm, "EPITECH  ·  PROJET AREA  ·  MILESTONE 1 : PLAN  ·  VERSION FINALE DU 02/12/2026 (REMPLACE LES V1 DU 23/11 ET V2 DU 24/11)")
        cv.setFillColor(colors.white); cv.setFont("Fira-B", 22)
        cv.drawString(M, H - 23 * mm, "Choix de la stack technique")
        cv.setFillColor(colors.HexColor("#b9c6e0")); cv.setFont("Fira-L", 9.6)
        cv.drawString(M, H - 31 * mm, "React + Vite (web)  ·  Expo (mobile)  ·  NestJS 12 sur Node 26 (serveur)  ·  PostgreSQL 18 + Drizzle + pg-boss (données)")
    cv.setStrokeColor(LINE); cv.line(M, 11 * mm, W - M, 11 * mm)
    cv.setFont("Fira", 7); cv.setFillColor(GREY)
    cv.drawString(M, 7.5 * mm, "Epitech · AREA · Choix de stack · version finale · preuves : poc/ et research_notes/")
    cv.drawRightString(W - M, 7.5 * mm, str(doc.page))
    cv.restoreState()


doc = BaseDocTemplate(str(OUT), pagesize=A4, leftMargin=M, rightMargin=M, topMargin=13 * mm, bottomMargin=15 * mm,
                      title="Choix de la stack technique (version finale)", author="Projet AREA",
                      subject="Milestone 1 : Plan")
doc.addPageTemplates([
    PageTemplate("first", [Frame(M, 15 * mm, CW, H - 15 * mm - 45 * mm)], onPage=on_page, autoNextPageTemplate="rest"),
    PageTemplate("rest", [Frame(M, 15 * mm, CW, H - 28 * mm)], onPage=on_page)])

# ---------------------------------------------------------------- intro
P("<b>Comment lire ce document.</b> Chaque choix est remis en cause face à <b>au moins quatre concurrents</b>, avec deux "
  "types de preuves : (1) une recherche documentaire sur sources primaires (documentations, dépôts, registres npm/PyPI et "
  "API GitHub interrogés les 1er et 2 décembre 2026, synthèse dans " + c("reports/Meilleure stack AREA comparatif.md") +
  ") ; (2) <b>13 PoC exécutés</b>, un dossier par question dans " + c("poc/") + ", chacun avec son " + c("run.sh") +
  ", son code et ses résultats bruts. <b>Avertissement sur les chiffres :</b> les 13 PoC ont tourné <b>en parallèle sur "
  "la même machine</b> (16 CPU, 16 Go, charge moyenne 15 à 30). Les durées et débits sont donc <b>indicatifs</b> : ils "
  "servent à comparer des ordres de grandeur, pas des valeurs absolues. Les résultats fonctionnels (passe / échoue, "
  "détecté / non détecté, perte / pas de perte) ne dépendent pas de la charge. Trois PoC ont été écourtés (01, 04, 05) : "
  "les cases non mesurées sont indiquées comme telles.", note)

# ---------------------------------------------------------------- 01 synthèse
H1("La stack retenue en une page")
T([["Couche", "Retenu (version au 02/12/2026)", "Preuve décisive", "Concurrents écartés"],
   ["Client web", "React 19.3.1 + Vite 8.4.0", "PoC 08 : accessibilité égale partout ; seul React partage son code avec le mobile retenu", "Vue, Svelte, Solid, Angular, Preact, Qwik, Lit"],
   ["Builder", "Liste d'étapes (React Aria Components 1.22.1)", "PoC 09 : seule approche connectable au clavier", "React Flow, Svelte Flow, Vue Flow, Rete.js"],
   ["Mobile", "Expo SDK 58 (React Native 0.88.1)", "PoC 10 : APK signé en Docker sans compte ; recherche : TalkBack natif, OIDC intégré", "Flutter, Kotlin/Compose, Capacitor, RN CLI, MAUI, KMP"],
   ["Serveur", "NestJS 12.6.3 (adaptateur Express)", "PoC 01 : 12 frameworks construits ; NestJS seul à offrir modules + DI pour ENG-EXT", "Fastify, Hono, Express, AdonisJS, Elysia, FastAPI, Spring, ASP.NET, Go, Axum"],
   ["Runtime", "Node.js 26 LTS", "PoC 02 : le plus rapide des Node, support jusqu'au 30/04/2029", "Node 22, Node 24, Bun, Deno"],
   ["Contrat OpenAPI", "Zod 4.6.7 + nestjs-zod 5.6.0, OpenAPI 3.1", "PoC 06 : réponses validées à l'exécution, une seule source", "class-validator + swagger, TypeBox, Hono zod-openapi, FastAPI, oRPC"],
   ["Test de contrat", "Vitest + ajv (bloquant) et Schemathesis 4.34", "PoC 06 : 3 dérives sur 3 détectées, 0 faux positif (Vitest)", "Prism, Dredd (archivé), Pact, EvoMaster"],
   ["Client généré", "Orval 8.51.0", "PoC 07 : 300 o gzip, compile sans DOM, erreurs typées, hooks TanStack", "hey-api, openapi-typescript, openapi-generator, Kubb, swagger-ts-api"],
   ["Base de données", "PostgreSQL 18.7", "PoC 03 : seule base à passer tous les tests avec les réglages par défaut", "MySQL 8.4/9.7, MariaDB 11.8, MongoDB 8, SQLite, CockroachDB"],
   ["ORM", "Drizzle 0.45.4 (épinglé)", "PoC 04 : dédoublonnage exact, enfilement transactionnel pg-boss, SQL relisible", "Prisma 7, TypeORM, Kysely, MikroORM, Sequelize"],
   ["File de jobs", "pg-boss 12.40.1", "PoC 05 : seul outil prêt à l'emploi qui passe transaction + crash + DLQ sans conteneur", "BullMQ (Valkey / PG), Graphile Worker, RabbitMQ, SQL maison, Temporal"],
   ["Cache / verrous", "Aucun Redis : PostgreSQL", "PoC 11 : limite partagée entre 2 instances via PostgreSQL", "Redis, Valkey, mémoire du processus"],
   ["Authentification", "openid-client 6.9.1 (sans Passport)", "PoC 11 : 8 attaques rejetées ; seule lib Node certifiée OpenID", "Passport, better-auth, Auth.js, Arctic, Keycloak"],
   ["Rate limiting", "@nestjs/throttler 6.8 + rate-limiter-flexible 11.6 (PG)", "PoC 11 : 5/5 tentatives exactes sur 2 instances, Retry-After standard", "Stockage mémoire, express-rate-limit, limiteur better-auth"],
   ["Substitution {{ }}", "Résolveur lexical maison (~85 lignes)", "PoC 12 : 0 exécution, 0 fuite sur 32 attaques", "lodash.template, Nunjucks, Eta, Handlebars, Liquid, JSONata"],
   ["Chiffrement", "AES-256-GCM (node:crypto), AAD par ligne", "PoC 13 : 100 % des altérations détectées ; pgcrypto fuit la clé dans les logs", "pgcrypto, AES-CBC, libsodium, @noble/ciphers"],
   ["Exploitation", "GitHub Actions + GHCR, git-cliff, Compose + kind, Prometheus + Grafana, pnpm + Turborepo", "Recherche (section 15)", "GitLab CI, release-please, k3d, VictoriaMetrics, Nx, npm"]],
  [0.12, 0.22, 0.4, 0.26])
P("<b>Fil conducteur.</b> TypeScript partout permet de partager le client Orval, les schémas Zod et les traductions "
  "i18next entre web et mobile. PostgreSQL seul porte les données, la file, les compteurs et les verrous : la "
  "déduplication d'un événement et l'enfilement de son exécution tiennent dans une seule transaction, et il n'y a qu'un "
  "service à état à sauvegarder. Aucune brique n'est la plus rapide de sa catégorie, et ce n'est pas ce qui les départage : "
  "AREA attend des API tierces, sa charge est de quelques requêtes par seconde.")

# ---------------------------------------------------------------- 02 méthode
H1("Méthode, preuves et limites")
T([["PoC", "Question testée", "Candidats", "Statut"],
   ["01", "Même API (catalogue, validation, OpenAPI) dans 12 frameworks", "NestJS ×2, Fastify, Hono, Express, Adonis, Elysia, FastAPI, Spring, ASP.NET, Huma, Axum", "Tous construits ; charge mesurée pour 2 seulement (interrompu)"],
   ["02", "Runtimes : débit, mémoire, compatibilité NestJS / pg / pg-boss / Drizzle", "Node 22, 24, 26, Bun, Deno", "Complet (1 run court)"],
   ["03", "Dédoublonnage concurrent, atomicité, DDL transactionnel, JSON, cascade, SKIP LOCKED", "PostgreSQL, MySQL 8.4 / 9.7, MariaDB, MongoDB, SQLite, CockroachDB", "PostgreSQL complet ; autres à taille réduite"],
   ["04", "ORM : dédoublonnage, enfilement transactionnel, JSONB, migrations, empreinte", "Drizzle, Prisma, TypeORM, Kysely, MikroORM, Sequelize, pg brut", "Partiel : fonctionnel complet, bench non concluant"],
   ["05", "Files : transaction, crash, redémarrage, retries, DLQ, cron multi-réplicas, débit", "pg-boss, BullMQ PG, BullMQ Valkey, Graphile, RabbitMQ, SQL maison", "Run de développement complet (617 s)"],
   ["06", "Contrat OpenAPI et détection de dérive", "6 implémentations × Vitest, Prism, Schemathesis, Dredd", "Complet"],
   ["07", "Génération du client typé", "6 générateurs", "Complet"],
   ["08", "Même builder dans 6 frameworks : poids, axe, parcours clavier", "React, Vue, Svelte, Solid, Angular, Preact", "Complet"],
   ["09", "Accessibilité des builders graphe vs liste", "React Flow, Svelte Flow, Vue Flow, Rete, liste", "Complet"],
   ["10", "APK signé construit dans Docker", "Expo, Flutter, Kotlin, Capacitor, RN CLI", "4/5 (RN CLI interrompu)"],
   ["11", "OIDC + PKCE : 8 attaques, liste de redirection, rate limiting", "openid-client, Passport, better-auth, Auth.js, Arctic × 2 IdP", "Complet (19/19 tests)"],
   ["12", "Substitution {{ }} face à 32 payloads", "9 moteurs", "Complet (15/15 tests)"],
   ["13", "Chiffrement des tokens au repos", "AES-GCM, XChaCha20 ×2, pgcrypto, AES-CBC", "Complet (8/8 tests)"]],
  [0.05, 0.37, 0.36, 0.22])
P("Chaque dossier " + c("poc/NN-*/") + " contient un README (question, versions, méthode, résultats, verdict, limites), un "
  + c("run.sh") + " non interactif et " + c("results/") + ". Les notes de recherche (5 volets) sont dans "
  + c("research_notes/Meilleure stack AREA comparatif/") + ".", small)

# ---------------------------------------------------------------- 03 web
H1("Client web : React 19 + Vite 8")
P("<b>Besoin.</b> SPA séparée du serveur (le sujet déconseille les frameworks full-stack), builder de workflows, WCAG AA, "
  "deux langues, client OpenAPI généré, et un maximum de code commun avec le client Android.")
P("<b>PoC 08.</b> Le même builder (déclencheur, réactions ajoutées et supprimées, condition à deux branches, mapping de "
  "clés, validation, bascule FR/EN) a été écrit dans six frameworks, avec la bibliothèque de composants accessibles de "
  "chaque écosystème.")
T([["Application", "JS gzip", "Paquets", "node_modules", "Build (médiane 3)", "Violations axe WCAG 2.2 AA", "Parcours clavier"],
   ["React 19.3.1 + react-aria-components + react-i18next", "138,8 Kio", "62", "77 Mo", "0,52 s", "0", "réussi"],
   ["Vue 3.5.46 + reka-ui + vue-i18n", "78,1 Kio", "86", "75 Mo", "0,48 s", "0", "réussi"],
   ["Svelte 5.59.2 + bits-ui + svelte-i18n", "68,7 Kio", "159", "60 Mo", "1,62 s", "0", "réussi"],
   ["Solid 2.0.4 + Kobalte 2.0.0", "57,4 Kio", "101", "73 Mo", "0,33 s", "0", "réussi"],
   ["Angular 22.3.2 + @angular/aria + ngx-translate", "62,4 Kio", "395", "244 Mo", "1,97 s", "0", "réussi"],
   ["Preact 11.2.0", "26,6 Kio", "119", "52 Mo", "0,31 s", "0", "réussi"]],
  [0.36, 0.09, 0.08, 0.1, 0.12, 0.14, 0.11], hl=[1])
P("<b>Lecture honnête.</b> L'accessibilité ne départage pas les frameworks : les six obtiennent 0 violation et passent le "
  "parcours clavier. React est le plus lourd (environ deux fois le JS de Vue, Svelte ou Angular) et le plus lent du "
  "js-framework-benchmark (1,79× le JavaScript pur, contre 1,11 à 1,26 pour Solid, Svelte et Vue). Il est retenu pour une "
  "seule raison, propre à AREA : c'est le seul dont le frère natif (React Native / Expo) réutilise tel quel le client API "
  "généré, les hooks TanStack Query et les catalogues i18next. Le PoC a aussi trouvé trois pièges réels : Solid 2 rend "
  + c("aria-invalid={true}") + " vide (lu comme faux), Angular Aria exige trois réglages non documentés, et la syntaxe "
  + c("{{ }}") + " du sujet entre en collision avec les templates Vue/Angular et l'interpolation des bibliothèques i18n.")
VERDICT("React 19.3.1, Vite 8.4.0, React Router 8.5 en mode data (pas le mode framework), TanStack Query 5.108, Zustand 5.1, "
        "i18next 27 + react-i18next 18, Vitest 5.1 + Playwright 1.65 + @axe-core/playwright 4.14.")
REJ([["Vue 3.5", "Meilleur second : 2× plus léger, accessible (PoC 08). Mais sa voie mobile passe par NativeScript-Vue (niche) ou Capacitor (WebView, voir mobile) : le partage de code avec le mobile est perdu."],
     ["Svelte 5", "Léger et accessible (PoC 08), mais aucun client natif ne réutilise son code ; svelte-i18n n'a rien publié depuis 2024."],
     ["Solid 2.0", "Le plus rapide (1,11×), mais sa v2 date du 17/11/2026 et Kobalte 2.0 du 28/11 ; bug aria-invalid trouvé par le PoC 08 ; aucun frère natif."],
     ["Angular 22", "395 paquets et 244 Mo de node_modules (PoC 08), réglages Angular Aria piégeux, mobile seulement via WebView."],
     ["Preact 11", "Le plus léger (26,6 Kio), mais React Native ne l'utilise pas et l'écosystème passe par preact/compat ; preact-i18next figé depuis 2022."],
     ["Qwik / Lit", "Qwik conçu pour le SSR, v2 en RC depuis plus d'un an, 3,01× ; Lit sans primitives accessibles comparables."]])
H2("Couches web secondaires")
T([["Couche", "Retenu", "Écartés et raison"],
   ["Build", "Vite 8.4.0 (Rolldown)", "Rsbuild/Rspack (intérêt = compat webpack, inutile ici) ; Webpack (héritage) ; Parcel (aucune version depuis 02/2026) ; Turbopack (lié à Next.js)"],
   ["Routage", "React Router 8.5 mode data", "TanStack Router (bon, mais non partagé avec le mobile) ; wouter (pas de chargement de données) ; mode SPA du framework mode (rendu serveur au build)"],
   ["Données serveur", "TanStack Query 5.108", "SWR (moins de fonctions, rien depuis 08/2026) ; RTK Query (impose Redux) ; Apollo (GraphQL seulement)"],
   ["État client", "Zustand 5.1", "Jotai (9× moins utilisé pour le même besoin) ; Redux Toolkit (lourd pour quelques écrans) ; Context seul (re-rendus)"],
   ["i18n", "i18next 27 + react-i18next 18", "Paraglide (plus léger seulement au-delà de ~1 250 messages) ; react-intl ; Lingui (étape de compilation) ; vue/svelte-i18n (frameworks écartés)"],
   ["Tests front", "Vitest + Playwright + axe", "Jest (config séparée pour Vite ESM) ; Cypress (second exécuteur) ; pa11y et Lighthouse (compléments, pas des assertions par parcours)"]],
  [0.14, 0.22, 0.64])
P("L'automatisation ne détecte au mieux que 57 % des problèmes (chiffre de Deque, éditeur d'axe) : l'audit WCAG commité "
  "ajoutera un passage clavier, NVDA, TalkBack, zoom 200/400 % et reflow à 320 px.", small)

# ---------------------------------------------------------------- 04 builder
H1("Builder : une liste d'étapes, pas un canvas")
P("Le modèle du sujet (chaîne linéaire, au plus une condition à deux branches qui ne se rejoignent pas) est une liste avec "
  "au plus une bifurcation, pas un graphe. Le PoC 09 a testé quatre bibliothèques de graphes et une liste d'étapes avec "
  "Playwright, axe-core et l'arbre d'accessibilité de Chromium.")
T([["Critère", "React Flow 13.0.3", "Svelte Flow 2.0.3", "Vue Flow 1.48.2", "Rete.js 2.0.6", "Liste (React Aria)"],
   ["Violations axe", "1 grave (contraste)", "1 grave (contraste)", "0", "0", "0"],
   ["Ajouter un nœud au clavier", "oui", "oui", "oui", "oui", "oui"],
   ["<b>Connecter au clavier</b> (WCAG 2.1.1)", "<b>échec</b>", "<b>échec</b>", "<b>échec</b>", "<b>échec</b>", "<b>oui</b> (implicite)"],
   ["Connecter sans glisser (WCAG 2.5.7)", "oui (clic-clic)", "oui", "oui", "oui", "oui"],
   ["Nœuds / poignées / arêtes focusables", "6 / 0 / 4", "6 / 0 / 4", "6 / 0 / 0", "0 / 0 / 0", "sans objet"],
   ["Noms accessibles", "nœud sans nom, poignées sans nom", "poignées « Handle »", "comme React Flow", "aucun", "titres, groupes « Si vrai », boutons libellés"],
   ["Annonce vocale", "« x: 655, y: 50 »", "idem", "idem", "aucune", "« Réaction 2 ajoutée. »"]],
  [0.24, 0.15, 0.14, 0.14, 0.13, 0.2], hl=[])
VERDICT("éditeur en liste ordonnée de cartes (React Aria Components 1.22.1) : boutons « Ajouter une étape », carte "
        "Condition qui se divise en deux sous-listes étiquetées, ComboBox pour insérer les clés déclarées en amont. "
        "React Flow 13 au plus en aperçu en lecture seule. La liste rend aussi impossibles les cycles et fusions que le "
        "serveur devrait rejeter.")
REJ([["React Flow 13", "Aucune poignée dans l'ordre de tabulation : connexion au clavier impossible (PoC 09), la v13 n'ajoute aucune fonction d'accessibilité ; annonce de positions x/y inutile au lecteur d'écran."],
     ["Svelte Flow 2", "Même échec que React Flow (même cœur xyflow), framework écarté."],
     ["Vue Flow / @xyflow/vue", "Même échec ; dépôt archivé, devenu @xyflow/vue 2.0.0 le 16/11/2026."],
     ["Rete.js 2", "Rien de focusable ni de nommé (PoC 09), aucune version depuis 17 mois."],
     ["Drawflow, Reaflow, JointJS, GoJS", "Abandonnés (Drawflow 2024, Reaflow 04/2025) ou fonctions avancées sous licence commerciale."]])

# ---------------------------------------------------------------- 05 mobile
H1("Mobile : Expo SDK 58")
P("<b>Besoin.</b> Android (iOS en bonus) : lister, activer et désactiver les workflows, voir l'historique et les revues, "
  "configurer l'adresse du serveur, OIDC avec PKCE via le navigateur système (RFC 8252), TalkBack, deux langues, et un "
  "APK installable produit par Docker Compose.")
P("<b>PoC 10.</b> Une application minimale (liste avec interrupteurs, écran de réglages avec URL persistée, bouton avec "
  "libellé d'accessibilité, FR/EN) a été construite en APK release signé dans Docker, sans aucun compte en ligne.")
T([["Candidat", "Image", "Build froid", "Rebuild chaud", "Pic mémoire", "APK", "apksigner", "Bibliothèque OIDC/PKCE"],
   ["Expo SDK 58.1.0 (RN 0.88.1)", "5,16 Go", "493 s", "237 s*", "4 936 Mio", "67,0 Mo (4 ABI)", "ok", "expo-auth-session 58.0.20 (officielle)"],
   ["Flutter 3.50.1", "9,86 Go", "338 s", "110 s", "3 605 Mio", "48,2 Mo", "ok", "flutter_appauth 13.1.0"],
   ["Kotlin + Compose", "1,98 Go", "127 s", "99 s", "3 115 Mio", "1,6 Mo", "ok", "AppAuth-Android 0.11.1 (12/2021)"],
   ["Capacitor 9.0.0", "2,36 Go", "112 s", "33 s", "2 366 Mio", "1,2 Mo", "ok", "plugins communautaires (7.1.0)"],
   ["React Native CLI 0.88.1", "5,41 Go", "interrompu", "—", "—", "—", "—", "react-native-app-auth 9.1.0"]],
  [0.2, 0.08, 0.09, 0.1, 0.1, 0.12, 0.08, 0.23], hl=[1])
P("* rebuild Expo mesuré sans cache Gradle (313 tâches sur 341 relancées), donc pessimiste. Un seul run par candidat, "
  "machine partagée. Aucune application n'a été lancée sur appareil.", tiny)
P("<b>Lecture honnête.</b> Expo est le candidat le plus lourd à construire (8 min à froid, ~4,9 Gio de pic, APK de 67 Mo "
  "avec quatre ABI). Ce coût est payé une fois en CI avec cache, et l'APK peut être réduit en ne gardant que l'ABI "
  "arm64-v8a (à vérifier). Expo est retenu parce qu'il est le seul candidat qui réunit à la fois : du code partagé avec le "
  "web (client Orval, schémas Zod, i18next, TanStack Query), des widgets natifs lus par TalkBack, et une bibliothèque "
  "OIDC officielle, versionnée avec le SDK, qui charge la découverte OIDC à l'exécution (indispensable puisque l'adresse "
  "du serveur est configurable). Build : " + c("npx expo prebuild -p android") + " puis " + c("./gradlew assembleRelease") +
  ". " + c("eas build --local") + " est exclu : il exige " + c("EXPO_TOKEN") + " et contacte les serveurs d'Expo.")
VERDICT("Expo SDK 58 (React Native 0.88.1), expo-auth-session 58.0.20, image de build épinglée par digest, keystore de "
        "démonstration injecté par secret Compose, redirection OAuth par App Link HTTPS ou schéma en DNS inversé.")
REJ([["Capacitor 9", "Build le plus rapide et APK le plus léger (PoC 10), mais l'interface est une WebView : TalkBack annonce le conteneur et perd le focus (workarounds documentés par Ionic) ; aucun plugin OIDC officiel ; exige JDK 21."],
     ["Flutter 3.50", "Image la plus lourde (9,86 Go, PoC 10) ; Dart, donc rien de partagé avec le web ; la 3.50 déprécie flutter_localizations ; l'image Docker de référence s'arrête à 3.44 ; APK sans permission INTERNET par défaut."],
     ["Kotlin + Compose", "Build et APK les plus légers (PoC 10), meilleure fidélité TalkBack, mais nouveau langage, aucun code partagé, et AppAuth-Android n'a rien publié depuis 12/2021."],
     ["React Native CLI nu", "Perd expo-auth-session, les config plugins et prebuild, qui rendent le build reproductible ; même image que Expo, build interrompu."],
     [".NET MAUI / KMP / NativeScript / Lynx / Tauri", "C#, Kotlin ou Rust sans partage ; MAUI supporté ~18 mois par version ; Lynx et Tauri mobile trop jeunes ou sans OAuth mobile officiel."]])

# ---------------------------------------------------------------- 06 serveur
H1("Serveur : NestJS 12 sur l'adaptateur Express")
P("<b>Besoin.</b> OpenAPI complète, erreurs comprises, et testée ; connecteurs enregistrés au démarrage sans toucher au "
  "moteur (ENG-EXT) ; OAuth2/OIDC ; hooks autonomes ; charge dominée par les entrées-sorties vers les API tierces.")
P("<b>PoC 01.</b> La même API (catalogue de ~23 Ko, " + c("POST /workflows") + " validé, " + c("/openapi.json") + ") a été "
  "écrite dans 12 frameworks. Tous se construisent et renvoient 201 / 400 structuré. Le banc de charge complet a été "
  "interrompu ; seuls Hono (≈ 20 900 req/s GET) et Huma/Go (≈ 10 900 req/s) ont été mesurés sur un essai court.")
T([["Framework", "Construit, 201/400", "OpenAPI servie", "Erreur 400 documentée seule", "Remarque mesurée"],
   ["NestJS 12 Express / Fastify + nestjs-zod", "oui", "oui (3.0 par défaut)", "non (201 seulement)", "nestjs-zod exige --legacy-peer-deps (peer Nest ≤ 11)"],
   ["Fastify 5 + TypeBox", "oui", "oui", "non", "handler d'erreur à écrire"],
   ["Hono 4 + zod-openapi", "oui", "oui", "non", "≈ 20 900 req/s GET, 8 dépendances"],
   ["Express 5 + Zod", "oui", "document écrit à la main", "non", "aucune génération"],
   ["AdonisJS 7.7", "oui", "<b>non</b> (aucun outil officiel)", "—", "380 paquets, image 500 Mo"],
   ["Elysia 1.4 (Bun)", "oui", "oui", "non", "422 à convertir en 400"],
   ["FastAPI 0.165", "oui", "oui", "422 documenté mais 400 renvoyé", "dérive spec / serveur"],
   ["Spring Boot 4.2", "oui", "oui (springdoc)", "non", "image 543 Mo"],
   ["ASP.NET Core 11", "oui", "oui", "non", "ProblemDetails natif, image 391 Mo"],
   ["Huma 2.41 (Go)", "oui", "oui", "« default » seulement", "≈ 10 900 req/s, 9 Mo de RAM"],
   ["Axum 0.8 + utoipa", "oui", "oui", "non", "erreur rapportée sous le nom Rust kind au lieu de type"]],
  [0.24, 0.1, 0.17, 0.19, 0.3], hl=[1])
P("<b>Lecture honnête.</b> Aucun framework ne documente seul les réponses d'erreur : c'est un schéma " + c("ErrorResponse") +
  " commun et un décorateur composite qu'il faudra écrire, quel que soit le choix. Le débit ne départage rien : même le "
  "pire chiffre TechEmpower de NestJS (5 384 mises à jour/s, round 23, dernier round avant l'archivage du projet en mars "
  "2026) dépasse de loin la charge d'AREA. NestJS est retenu pour ses modules et son injection de dépendances : un type de "
  "nœud est un provider qui implémente une interface et s'enregistre au démarrage, exactement ce que demande ENG-EXT. "
  "L'adaptateur Express est gardé car, avec Fastify ≥ 5.12.1, un " + c("trustProxy") + " numérique ne fait confiance à "
  "aucun proxy et fausse le rate limiting.")
VERDICT("NestJS 12.6.3, adaptateur Express, Vitest 5.1 + Supertest (défaut de NestJS 12), " + c("overrides") +
        " npm pour nestjs-zod tant que son peer ne déclare pas Nest 12.")
REJ([["Fastify 5", "4× plus rapide en JSON (TechEmpower R23), mais ni modules ni injection : le registre de connecteurs serait à écrire ; reste disponible comme adaptateur de NestJS."],
     ["Hono 4", "Le plus léger et « contrat d'abord » (PoC 01), mais sans injection de dépendances et ne valide pas les réponses (PoC 06 : corps faux envoyé au client)."],
     ["Express 5 seul", "OpenAPI à écrire à la main (PoC 01) : deux sources de vérité."],
     ["AdonisJS 7", "Aucune OpenAPI officielle (PoC 01 : /openapi.json en 404), 380 paquets."],
     ["FastAPI", "Spec en dérive avec le serveur (422 documenté, 400 renvoyé, PoC 01) ; Python, donc aucun type partagé avec les clients."],
     ["Elysia", "Lié à Bun, que NestJS et OpenTelemetry ne supportent pas officiellement."],
     ["Spring Boot / ASP.NET Core / Go / Axum", "Fonctionnent (PoC 01), ASP.NET est le meilleur hors TypeScript ; écartés pour le langage, qui casse le partage de types avec les clients ; Axum en 0.x."]])

# ---------------------------------------------------------------- 07 runtime
H1("Runtime : Node.js 26 LTS")
P("<b>PoC 02.</b> Une application Hono et une application NestJS minimales, dans les images officielles, avec quatre "
  "contrôles de compatibilité (démarrage de NestJS 12, " + c("pg") + ", job pg-boss, requête Drizzle).")
T([["Runtime", "Hono req/s", "Hono p99", "NestJS req/s", "RSS repos (Hono)", "Compatibilité (4 contrôles)", "Fin de support"],
   ["Node 22.23.5", "12 122", "11,3 ms", "1 261*", "67 Mo", "4/4", "30/04/2027"],
   ["Node 24.23.0", "19 532", "5,1 ms", "8 791", "67 Mo", "4/4", "30/04/2028 (maintenance)"],
   ["Node 26.14.0", "27 987", "5,1 ms", "10 159", "69 Mo", "4/4", "30/04/2029 (Active LTS)"],
   ["Bun 1.4.5", "12 925", "11,5 ms", "9 567", "34 Mo", "4/4", "pas de LTS"],
   ["Deno 2.9.8", "31 769", "2,6 ms", "13 407", "51 Mo", "4/4", "pas de LTS"]],
  [0.15, 0.12, 0.1, 0.12, 0.14, 0.18, 0.19], hl=[3])
P("* probablement du bruit dû à la charge de la machine. Un seul essai de 3 s par cellule.", tiny)
VERDICT("Node.js 26 LTS, le même runtime pour le serveur, le build web et le build de l'APK (Expo SDK 58 l'accepte). "
        "Node 24 reste le repli.")
REJ([["Node 22", "Fin de vie le 30/04/2027, débit le plus faible des Node (PoC 02)."],
     ["Node 24", "Fonctionne, mais en maintenance depuis le 20/10/2026 et un an de support de moins que Node 26."],
     ["Bun 1.4", "Passe les 4 contrôles et consomme le moins de mémoire (PoC 02), mais pas de ligne LTS, async_hooks partiel (instrumentation), NestJS non supporté officiellement."],
     ["Deno 2.9", "Le plus rapide et compatible ici (PoC 02), mais pas de LTS et aucun support officiel de NestJS ni de pg-boss : un risque qu'on ne gagne rien à prendre pour une charge limitée par les E/S."]])

# ---------------------------------------------------------------- 08 contrat
H1("Contrat OpenAPI, tests de contrat et client généré")
P("<b>Exigence du sujet.</b> La description OpenAPI couvre tous les endpoints, erreurs comprises, et un test échoue quand "
  "l'implémentation et la description divergent.")
P("<b>PoC 06.</b> Même API dans six piles, puis trois dérives introduites (champ renommé, champ requis omis, statut 409 "
  "non documenté) et trois outils de détection.")
T([["Pile", "Réponses validées à l'exécution", "Erreurs documentées sans annotation", "LOC"],
   ["NestJS + @nestjs/swagger + class-validator", "non (corps faux envoyé)", "non", "72 (type écrit deux fois)"],
   ["NestJS + nestjs-zod (Zod v4)", "<b>oui</b> (500 en cas de dérive)", "non", "79"],
   ["Fastify + TypeBox", "oui", "non", "67"],
   ["Hono + zod-openapi", "non (corps faux envoyé)", "non", "50"],
   ["FastAPI", "oui", "422 documenté mais jamais envoyé", "41"],
   ["oRPC", "oui", "non (400 absent tant que non déclaré)", "60"]],
  [0.38, 0.24, 0.26, 0.12], hl=[2])
T([["Outil de détection", "Dérives détectées (renommé / omis / 409)", "Échecs sur la version correcte", "Durée"],
   ["Vitest + ajv (validateur de réponses)", "3/3 sur les 6 piles", "0", "1 à 2 s"],
   ["Prism 5.15 (proxy)", "3/3 sur les 6 piles", "0", "≈ 23 s"],
   ["Schemathesis 4.34.4", "3/3 sur les 6 piles", "1 à 4 (vrais écarts : 404 au lieu de 405, propriétés en trop, coercition)", "≈ 33 s"],
   ["Dredd 14.1", "non exécutable (dépôt archivé)", "—", "—"]],
  [0.3, 0.27, 0.31, 0.12])
VERDICT("Zod 4.6.7 + nestjs-zod 5.6.0 comme source unique (types, validation des requêtes et des réponses, spec, JSON "
        "Schema de " + c("about.json") + "), OpenAPI 3.1 forcée explicitement (3.0 par défaut). En CI : un test Vitest + "
        "ajv bloquant (rapide, 0 faux positif) et Schemathesis en complément, qui trouve des écarts que les autres ratent.")
REJ([["@nestjs/swagger + class-validator", "Ne valide pas les réponses (PoC 06) et déclare chaque champ deux fois ; le plugin CLI ne lit que les fichiers *.dto.ts et produit sinon des schémas vides."],
     ["Fastify + TypeBox / oRPC", "Replis crédibles (PoC 06), mais sortent de NestJS ; oRPC est jeune et sa spec a 1 erreur Redocly."],
     ["Hono + zod-openapi", "Ne valide pas les réponses : une dérive part chez le client (PoC 06)."],
     ["Dredd / Prism seul / Pact", "Dredd archivé et inexécutable ; Prism n'apporte rien de plus que Vitest ici ; Pact teste des contrats consommateur, pas la conformité OpenAPI."]])
H2("Client API généré (PoC 07)")
T([["Générateur", "LOC", "Bundle min+gzip d'un appel", "Compile sans DOM (React Native)", "Hooks TanStack", "Erreurs typées"],
   ["<b>Orval 8.51.0</b>", "299", "<b>300 o</b>", "<b>oui</b>", "oui", "oui (union par statut)"],
   ["@hey-api/openapi-ts 0.99.0", "1 883", "4 014 o", "non (BodyInit)", "oui", "oui"],
   ["openapi-typescript 7.13 + openapi-fetch", "174", "2 729 o", "oui", "non", "oui"],
   ["openapi-generator 7.28 (Docker)", "925", "2 149 o", "non", "non", "non"],
   ["Kubb 5.29", "2 076", "6 612 o", "oui", "oui", "oui"],
   ["swagger-typescript-api 13.15", "332", "1 355 o", "oui", "non", "partiel (cast)"]],
  [0.3, 0.08, 0.16, 0.19, 0.12, 0.15], hl=[1])
VERDICT("Orval 8.51.0 : le plus petit code, compile sans types DOM (donc partageable avec Expo), erreurs typées, hooks "
        "TanStack Query. Son URL de base est figée à la génération : un mutator de quelques lignes la lit à l'exécution, "
        "ce qu'exige de toute façon l'adresse de serveur configurable du mobile.")
P("hey-api est écarté : encore en 0.x, rien publié depuis 06/2026, échec de compilation sans DOM, et 3 vulnérabilités "
  "critiques dans ses dépendances de génération (PoC 07).", small)

# ---------------------------------------------------------------- 09 BDD
H1("Base de données : PostgreSQL 18.7")
P("<b>PoC 03.</b> Même harnais Node pour toutes les bases. PostgreSQL a été mesuré à pleine taille (1 000 événements × 20 "
  "livraisons, 100 connexions, 3 runs), les autres à taille réduite (100 × 20 ou 1 000 × 20, un run).")
T([["Test", "PostgreSQL 18.7", "MySQL 9.7 / 8.4", "MariaDB 11.8", "MongoDB 8.0", "SQLite 3.54", "CockroachDB 26.4"],
   ["Dédoublonnage exact, idiomatique", "<b>oui</b>, 0 erreur, 7 619 ops/s", "oui avec INSERT IGNORE ; ON DUPLICATE KEY compte 20 fois trop de gagnants", "oui (IGNORE) ; 22 et 571 deadlocks sur 2 variantes", "oui", "84 échecs « database is locked » sans BEGIN IMMEDIATE", "oui"],
   ["Rollback atomique", "oui", "oui", "oui", "oui (replica set requis)", "oui", "oui"],
   ["Migration annulée après échec (DDL transactionnel)", "<b>oui</b>", "<b>non</b>", "<b>non</b>", "oui", "oui", "<b>non</b> par défaut"],
   ["Cascade de suppression de compte", "oui", "<b>9.7 : 4 orphelins</b> par défaut", "oui", "non native (29 orphelins)", "clés étrangères désactivées par défaut", "oui"],
   ["SKIP LOCKED, 10 workers / 1000 jobs", "oui, 0 erreur", "8.4 : 1 009 deadlocks", "3 deadlocks", "non natif", "non", "oui (10,5 s)"],
   ["Licence", "PostgreSQL (permissive)", "GPLv2", "GPLv2", "SSPL (non OSI)", "domaine public", "propriétaire depuis 11/2024"]],
  [0.2, 0.14, 0.15, 0.13, 0.12, 0.13, 0.13], hl=[])
VERDICT("PostgreSQL 18.7 : seule base à passer tous les tests avec ses réglages par défaut. Ses vrais atouts pour AREA "
        "sont le DDL transactionnel, " + c("ON CONFLICT DO NOTHING RETURNING") + ", les index uniques partiels, JSONB + GIN, "
        + c("SKIP LOCKED") + ", LISTEN/NOTIFY et les verrous consultatifs. Compose : " + c("init: true") + " obligatoire "
        "(sinon un healthcheck expiré fait redémarrer PostgreSQL, observé pendant le PoC 04).")
REJ([["MySQL 9.7 / 8.4", "DDL non transactionnel ; en 9.7, la cascade laisse 4 lignes orphelines avec le réglage par défaut (innodb_native_foreign_keys=OFF, reproduit à la main) ; SKIP LOCKED en 8.4 : 1 009 deadlocks pour 1 000 jobs."],
     ["MariaDB 11.8", "DDL non transactionnel, deadlocks sur le dédoublonnage, JSON = alias de LONGTEXT."],
     ["MongoDB 8", "Pas de clés étrangères ni de cascade (29 orphelins), replica set requis pour les transactions, licence SSPL, démarrage à froid de 90 s mesuré."],
     ["SQLite / Turso", "Un seul écrivain (84 échecs sans BEGIN IMMEDIATE), pas de SKIP LOCKED : incompatible avec plusieurs réplicas (SYS-K8S)."],
     ["CockroachDB", "DDL non transactionnel par défaut, licence propriétaire avec télémétrie obligatoire, conteneur sorti en erreur une fois au démarrage."],
     ["PostgreSQL 19", "Sorti le 19/11/2026, aucun ORM ne le mentionne encore : chemin de mise à jour, pas choix initial."]])

# ---------------------------------------------------------------- 10 ORM
H1("ORM : Drizzle 0.45.4")
P("<b>PoC 04</b> (partiel : les tests fonctionnels sont complets pour Drizzle, Prisma et pg brut, plus TypeORM, MikroORM, "
  "Kysely et Sequelize en exploratoire ; le banc de débit n'est pas concluant, avec des écarts jusqu'à 80× entre runs).")
T([["ORM", "Dédoublonnage idiomatique (50 appels //)", "Sait qui a gagné", "Job pg-boss dans la transaction", "Migrations SQL relisibles", "Runtime (Mo / paquets)", "Codegen"],
   ["<b>Drizzle 0.45.4</b>", "<b>exact, 0 erreur</b> (onConflictDoNothing().returning())", "oui", "<b>oui</b> (fromDrizzle)", "oui, sans base", "11 / 15", "non"],
   ["Prisma 7.10.1", "<b>461 à 490 erreurs P2002</b> (upsert) ; contournements à 0 erreur", "selon la variante", "oui (fromPrisma)", "oui", "78 / 23 (+ outils 285 / 156)", "oui (≈ 1,5 s)"],
   ["TypeORM 1.1.3", "exact (exploratoire)", "oui", "adaptateur maison", "oui (base requise)", "24 / 42", "non"],
   ["Kysely 0.29.9", "exact (exploratoire)", "oui", "oui (fromKysely)", "<b>non</b> (à la main)", "2,2 / 15", "non"],
   ["MikroORM 7.2.13", "exact (exploratoire)", "oui", "erreur 42P02 sauf via internals", "oui (base requise)", "5,2 / 22", "non"],
   ["Sequelize 6.37.8", "exact (exploratoire)", "oui", "adaptateur maison", "<b>non</b> (squelettes vides)", "17,4 / 36", "non"],
   ["pg brut", "exact, 0 erreur", "oui", "oui", "non", "0,5 / 14", "non"]],
  [0.13, 0.25, 0.09, 0.15, 0.13, 0.15, 0.1], hl=[1])
VERDICT("Drizzle ORM 0.45.4, version exacte épinglée (la 1.0 en RC casse encore l'API), avec drizzle-kit 0.31.11. Seul "
        "point faible : pas d'opérateur JSONB typé, le filtre passe par un template " + c("sql") + " (qui utilise bien "
        "l'index GIN).")
REJ([["Prisma 7", "L'upsert naturel casse le dédoublonnage en concurrence (461 à 490 P2002, PoC 04) ; filtre JSON jamais indexé ; étape de codegen ; " + c("npm i prisma") + " installe aujourd'hui une 8.0 RC."],
     ["Kysely", "Rival le plus proche (exact, adaptateur pg-boss), mais aucune migration générée depuis un schéma."],
     ["TypeORM 1.1", "Fonctionne, mais aucun adaptateur pg-boss (à écrire) et 18 issues ouvertes sur upsert."],
     ["MikroORM 7", "L'enfilement pg-boss échoue (42P02) sauf en passant par ses internals ; modèle unit of work plus lourd."],
     ["Sequelize 6", "Filtre JSON non indexé, migrations non générées, v7 toujours en alpha."]])

# ---------------------------------------------------------------- 11 jobs
H1("File de jobs : pg-boss 12.40.1")
P("<b>PoC 05</b> (run de développement complet de 617 s, machine chargée, données sur tmpfs).")
T([["Test", "SQL maison", "<b>pg-boss</b>", "Graphile", "BullMQ (PG)", "BullMQ (Valkey)", "RabbitMQ"],
   ["(a) Job dans la transaction de l'app", "oui", "<b>oui</b>", "oui", "<b>non</b> (orphelin)", "<b>non</b> (orphelin)", "<b>non</b> (orphelin)"],
   ["(b) Relance après SIGKILL", "10,0 s", "11,1 s", "<b>échec</b> (verrou 4 h)", "10,3 s", "10,2 s", "0,14 s"],
   ["(c) 1 000 jobs après redémarrage", "1000, 0 doublon", "1000, 0 doublon", "1000, 0 doublon", "1000, 0 doublon", "1000, 0 doublon", "1000, 0 doublon"],
   ["(d) Dead-letter puis rejeu", "oui", "oui (redrive)", "oui (contournement SQL)", "oui", "oui", "oui"],
   ["(e) 3 réplicas, exécutions par tick", "1", "1 (rattrapage initial)", "non mesuré", "1", "1", "pas de planificateur"],
   ["(f) Job à +60 s, crash à 20 s", "1×", "1×", "1×", "1×", "1×", "1×"],
   ["(g) Traitement (jobs/s)", "4 921", "4 796", "871", "4 947", "2 612", "8 396"],
   ["(h) Conteneurs en plus", "0", "0", "0", "0", "1", "1"]],
  [0.24, 0.11, 0.13, 0.13, 0.13, 0.13, 0.13], hl=[])
P("Référence naïve : un cron dans chaque réplica (ce que fait " + c("@nestjs/schedule") + ") exécute chaque tick "
  "<b>3 fois</b> avec 3 réplicas.", small)
VERDICT("pg-boss 12.40.1 : seul outil prêt à l'emploi qui passe la transaction, le crash, le redémarrage, la dead-letter "
        "et les jobs différés sans aucun conteneur en plus. Réglages obligatoires mesurés : " + c("heartbeatSeconds") +
        " et " + c("superviseIntervalSeconds") + " (sinon relance après 15 min), " + c("batchSize") + " + " +
        c("burstWhenBatchFull") + " (≈ 40 jobs/s avec les défauts), handlers idempotents, purge des archives (RGPD).")
REJ([["BullMQ 6 (Valkey ou PostgreSQL)", "Le job survit au rollback de l'application (orphelin, PoC 05) : il faudrait une outbox ; Valkey ajoute un conteneur. Second choix si l'on accepte l'outbox."],
     ["Graphile Worker 0.18", "Après SIGKILL, le job n'est pas relancé (verrou de 4 h, PoC 05) : incompatible avec SYS-K8S ; backoff non configurable, rejeu buggé en 0.18."],
     ["RabbitMQ 4.4", "Le plus rapide et la meilleure relance (0,14 s), mais broker en plus, message orphelin au rollback, pas de planificateur ; ENG-RETRY dit « sans broker »."],
     ["SQL maison (SKIP LOCKED)", "Fonctionne (PoC 05), mais ENG-ASYNC demande un broker ou une file existante et justifiée ; ce serait du code à maintenir."],
     ["Temporal / DBOS / Inngest / Hatchet", "Non testés : ajoutent des services (ou des licences SSPL/BSL) et remplaceraient le moteur de workflow que l'équipe doit concevoir et défendre."]])
P("<b>Redis : non.</b> Sessions, state OAuth, vérificateurs PKCE, compteurs de rate limiting et verrous tiennent dans "
  "PostgreSQL (PoC 11 : limite partagée exacte entre deux instances). Valkey n'aurait d'usage qu'avec BullMQ.")

# ---------------------------------------------------------------- 12 sécurité
H1("Sécurité")
H2("Authentification OIDC + PKCE (PoC 11)")
P("Deux fournisseurs locaux (oidc-provider 9.16 et Keycloak 26.8.2), cinq clients, huit scénarios d'attaque chacun : "
  "rejeu du callback, callback non sollicité, state modifié, verifier faux ou absent, nonce faux, code volé injecté.")
T([["Client", "Login PKCE S256", "8 attaques", "state / nonce envoyés", "LOC", "Constat"],
   ["<b>openid-client 6.9.1 direct</b>", "oui", "<b>toutes rejetées</b>", "oui / oui", "25", "seule bibliothèque Node certifiée OpenID"],
   ["openid-client/passport", "oui", "rejetées", "<b>non / non</b>", "14", "ne repose que sur PKCE ; Passport figé (0.7.0)"],
   ["better-auth 1.7.29", "oui", "rejetées", "oui / oui", "12", "non certifié, 429 avec X-Retry-After"],
   ["Auth.js 0.41.3", "oui", "rejetées", "oui / oui", "11", "en maintenance, centré Next.js"],
   ["Arctic 3.7.0", "oui", "rejetées", "oui / oui", "25", "<b>ne vérifie pas l'ID token</b>, déprécié"]],
  [0.22, 0.1, 0.13, 0.15, 0.06, 0.34], hl=[1])
P("Les deux fournisseurs comparent l'URI de redirection exactement (10 variantes proches refusées). Un client Keycloak "
  "configuré avec un joker " + c("https://app.example.com/*") + " accepte un chemin ou un " + c("?next=") + " en plus : "
  "jamais de joker. Sur mobile, un code intercepté est inutilisable sans le verifier.", small)
VERDICT("openid-client 6.9.1 appelé directement depuis des guards NestJS, sans Passport ; argon2 (Argon2id, m=19456, t=2, "
        "p=1, paramètres OWASP) pour les mots de passe.")
H2("Rate limiting (PoC 11)")
T([["Configuration", "Résultat mesuré"],
   ["@nestjs/throttler, throttler sans nom", "429 + Retry-After standard"],
   ["@nestjs/throttler, throttler nommé", "429 + Retry-After-burst seulement : non conforme à SEC-AUTH"],
   ["Stockage mémoire, 2 instances, limite 5", "<b>10 tentatives sur 12 passent</b>"],
   ["rate-limiter-flexible 11.6.2 sur PostgreSQL, 2 instances", "<b>exactement 5 passent</b>, puis 429 + Retry-After: 10 ; login légitime réussi ensuite"]],
  [0.45, 0.55], hl=[4])
H2("Substitution des clés {{ node.key }} (PoC 12)")
T([["Moteur", "Code exécuté", "Donnée non déclarée fuitée", "Déni de service"],
   ["<b>Résolveur lexical maison</b>", "<b>0</b>", "<b>0</b>", "<b>0</b> (≈ 1,2 M ops/s)"],
   ["lodash.template 4.18.1 / new Function", "3 / 3", "4 / 4", "2 / 2"],
   ["Nunjucks 3.2.4 (même en autoescape)", "3", "3", "1 (mémoire épuisée)"],
   ["Eta 4.6.1", "3", "4", "2"],
   ["Handlebars 4.7.10 / Mustache / Liquid / JSONata", "0", "1 à 3", "0 à 2"]],
  [0.4, 0.17, 0.25, 0.18], hl=[1])
P("Sur 32 payloads. Aucun moteur ne réévalue une valeur amont (pas d'injection de second ordre). La validation à "
  "l'enregistrement refuse 23 des 32 templates ; les 9 acceptés sont inoffensifs. Limite : le résolveur n'échappe pas "
  "HTML/URL, chaque action encode à sa sortie.", small)
H2("Chiffrement des tokens au repos (PoC 13)")
T([["Chiffrement", "Octets altérés détectés", "Échange entre lignes détecté", "Débit chiffrement"],
   ["<b>AES-256-GCM (node:crypto), AAD = id de ligne</b>", "<b>287/287</b>", "<b>oui</b>", "≈ 154 000 ops/s"],
   ["XChaCha20-Poly1305 (sodium-native / @noble)", "299/299", "oui", "≈ 283 000 / 63 000"],
   ["AES-256-CBC sans MAC (contrôle)", "256 corruptions silencieuses", "non", "≈ 144 000"],
   ["pgcrypto pgp_sym_encrypt", "oui", "<b>non</b>", "≈ 4 300 (serveur)"]],
  [0.42, 0.2, 0.2, 0.18], hl=[1])
P("Avec pgcrypto et " + c("log_statement=all") + ", <b>la clé apparaît dans 206 lignes du journal PostgreSQL</b>, même en "
  "requêtes paramétrées. Rotation v1 → v2 de 5 000 lignes en 538 ms avec 2 782 lectures concurrentes et 0 échec. Un "
  + c("pg_dump") + " expose 3/3 tokens en clair, 0/3 chiffrés. Réglage à garder : " + c("log_parameter_max_length = 0") +
  " sur le rôle applicatif (0 occurrence dans tous les logs).", small)
H2("Autres couches de sécurité (recherche)")
T([["Couche", "Retenu", "Écartés et raison"],
   ["SSRF", "request-filtering-agent 3.3.1 sur http.Agent, redirections désactivées, délai et taille bornés", "ssrf-req-filter (rien depuis 2024) ; contrôle DNS puis fetch (rebinding) ; liste noire (contournable, OWASP) ; filtrage réseau seul (pas de trace applicative)"],
   ["Scans", "pnpm audit + OSV-Scanner 2.7 + Trivy 0.77 + gitleaks 8.30 + Renovate, actions épinglées par SHA", "Snyk (compte, quotas) ; Grype (doublon) ; Dependabot seul ; TruffleHog seul. Trivy-action a été compromis en 03/2026 (CVE-2026-33634)"],
   ["Hachage", "argon2 0.45.2, Argon2id", "bcrypt (héritage, 72 octets) ; scrypt et PBKDF2 (replis OWASP) ; @node-rs/argon2 (équivalent)"]],
  [0.12, 0.34, 0.54])

# ---------------------------------------------------------------- 13 exploitation
H1("Exploitation et outillage")
T([["Couche", "Retenu", "Écartés et raison"],
   ["CI/CD + registre", "GitHub Actions + GHCR (images taguées par SHA)", "GitLab CI (équivalent, autre forge) ; Woodpecker et Jenkins (auto-hébergés) ; Docker Hub (compte séparé)"],
   ["Release", "Workflow sur tag + git-cliff 2.14", "release-please (c'est la PR qui crée le tag, l'inverse du sujet) ; semantic-release (sans relecture) ; changesets (pour paquets npm) ; manuelle"],
   ["Orchestration", "Docker Compose + kind 0.33 (SYS-K8S)", "k3d (rien depuis 6 mois) ; minikube (plus lourd) ; Nomad (licence non OSI) ; Swarm (ne satisfait pas SYS-K8S)"],
   ["Observabilité", "Prometheus 3.16 + Grafana 13.3 provisionné, @prometheus-io/client 0.16, pino 10 / nestjs-pino 5", "prom-client (déprécié) ; VictoriaMetrics (gain inutile ici) ; SigNoz (ClickHouse, licence mixte) ; winston (rien depuis un an)"],
   ["Monorepo", "pnpm 12.25 workspaces + Turborepo 2.11", "npm workspaces (10× plus lent en installation propre, non strict) ; Yarn 4 ; Nx (plus lourd)"],
   ["Lint / format", "ESLint 10 + typescript-eslint + Prettier 3.10", "Biome (couverture a11y / React Native / règles typées non vérifiée) ; oxlint (plugins JS en alpha) ; double configuration"]],
  [0.14, 0.33, 0.53])
P("SYS-OBS impose une seule source pour l'historique, les métriques et les vues : les métriques sont calculées au moment "
  "du scrape depuis la table des exécutions PostgreSQL (inférence de conception).", small)

# ---------------------------------------------------------------- 14 features
H1("Les features optionnelles reposent presque toutes sur PostgreSQL")
T([["Feature", "Brique qui la porte", "Preuve"],
   ["ENG-ASYNC", "pg-boss : second processus NestJS qui appelle work(), concurrence en variable d'environnement", "PoC 05 (c) : 1000/1000 après redémarrage"],
   ["ENG-RETRY", "retryLimit, retryBackoff, file deadLetter + redrive, handlers idempotents", "PoC 05 (d)"],
   ["ENG-EXT", "Modules NestJS : un provider par type de nœud, registre au démarrage, schéma Zod → about.json", "PoC 01, 06"],
   ["AI-REVIEW", "État persisté + job différé startAfter ; aucun appel de modèle donc aucun SDK LLM", "PoC 05 (f)"],
   ["SYS-K8S", "kind ; pg-boss multi-réplicas ; rate limiting et sessions dans PostgreSQL", "PoC 05 (e), PoC 11"],
   ["SEC-AUTH", "openid-client (state, nonce, PKCE), expo-auth-session, throttler sans nom + rate-limiter-flexible", "PoC 11"],
   ["SEC-CRYPTO", "AES-256-GCM, AAD par ligne, trousseau versionné monté en secret", "PoC 13"],
   ["SEC-SSRF", "request-filtering-agent, redirections désactivées, délai et taille bornés, trace pino", "recherche (OWASP)"],
   ["SYS-OBS", "Table des exécutions, métriques au scrape, Grafana provisionné", "recherche"],
   ["SYS-RELEASE", "GitHub Actions + GHCR, git-cliff, kubectl rollout undo", "recherche"]],
  [0.13, 0.62, 0.25])

# ---------------------------------------------------------------- 15 risques
H1("Risques")
T([["Risque", "Gravité", "Parade"],
   ["Vérification des développeurs Android par Google : bloquante dans 4 pays depuis le 30/09/2026, mondiale en 2027", "Élevée si soutenance après l'extension", "adb install, émulateur, ou compte à distribution limitée ; procédure dans le README"],
   ["Chaîne d'approvisionnement CI (Trivy compromis en mars 2026)", "Élevée", "Actions épinglées par SHA, Renovate, tokens au moindre privilège"],
   ["Relance pg-boss lente par défaut (15 min) et débit faible sans réglages", "Moyenne", "heartbeatSeconds, batchSize, burstWhenBatchFull (mesurés au PoC 05)"],
   ["nestjs-zod 5.6 déclare un peer Nest ≤ 11", "Moyenne", "overrides npm, à retirer dès la mise à jour"],
   ["Drizzle en 0.x, 1.0 en RC", "Moyenne", "Version exacte épinglée, pas de migration pendant le projet"],
   ["Contrat incomplet (erreurs non documentées, 3.0 par défaut)", "Moyenne", "ErrorResponse commun, décorateur composite, 3.1 explicite, test Vitest + ajv"],
   ["Build Expo lourd (8 min, ~4,9 Gio)", "Faible à moyenne", "Cache Gradle en CI, une seule ABI, machine de build ≥ 8 Go"],
   ["Joker de redirection dans l'IdP", "Moyenne", "Liste exacte, jamais de joker (PoC 11)"],
   ["Clé ou tokens dans les logs PostgreSQL", "Moyenne", "log_parameter_max_length = 0 sur le rôle applicatif (PoC 13)"],
   ["PostgreSQL point unique de défaillance", "Faible en soutenance", "pg_dump testé (SYS-BACKUP)"],
   ["Accessibilité automatisée partielle (≤ 57 %)", "Moyenne", "Audit manuel clavier, NVDA, TalkBack"]],
  [0.45, 0.17, 0.38])

# ---------------------------------------------------------------- 16 diff
H1("Ce qui change par rapport aux versions précédentes")
T([["Sujet", "v1 (23/11) / v2 (24/11)", "Version finale (02/12)", "Preuve"],
   ["Runtime", "Node 22 puis Node 24", "Node 26 LTS", "Node 26 Active LTS depuis le 28/10 ; PoC 02"],
   ["Mobile", "absent puis Expo", "Expo confirmé, coût de build chiffré", "PoC 10"],
   ["File de jobs", "BullMQ puis pg-boss", "pg-boss + réglages obligatoires", "PoC 05"],
   ["Client généré", "non nommé puis @hey-api", "Orval", "PoC 07 : compile sans DOM, 300 o"],
   ["Auth", "Passport + openid-client", "openid-client direct, sans Passport", "PoC 11 : la stratégie Passport n'envoie ni state ni nonce"],
   ["Rate limiting", "throttler + stockage partagé à préciser", "throttler sans nom + rate-limiter-flexible PostgreSQL", "PoC 11"],
   ["Test de contrat", "Schemathesis", "Vitest + ajv bloquant + Schemathesis", "PoC 06"],
   ["Builder", "rejet de React Flow", "rejet de tous les canvas testés", "PoC 09"],
   ["Release", "non précisé", "git-cliff sur tag (release-please inverse le flux)", "Sujet SYS-RELEASE"],
   ["Outillage", "npm, prom-client", "pnpm + Turborepo, @prometheus-io/client, argon2id", "Recherche"]],
  [0.14, 0.24, 0.32, 0.3])

# ---------------------------------------------------------------- 17 limites
H1("Limites et points non vérifiés")
B("Les 13 PoC ont tourné en parallèle sur une seule machine chargée : les chiffres de temps et de débit sont indicatifs. "
  "Chaque " + c("run.sh") + " permet de les remesurer sur une machine au repos.",
  "PoC 01 : banc de charge mesuré pour 2 frameworks sur 12. PoC 04 : banc de débit non concluant. PoC 05 : le "
  + c("run.sh") + " officiel n'a pas été rejoué en entier (run de développement complet utilisé). PoC 10 : React Native "
  "CLI interrompu, aucune application lancée sur appareil.",
  "Non testés : Temporal, Drizzle 1.0 RC, Prisma 8 RC, sauvegarde et restauration, compatibilité Metro/Expo réelle du "
  "client Orval (vérifiée par compilation sans DOM seulement), TalkBack réel.",
  "Les benchmarks publics cités sont soit archivés (TechEmpower R23), soit publiés par les éditeurs (Drizzle, Prisma, "
  "Graphile, pnpm, Biome) ; les téléchargements npm ont été multipliés par 2 à 35 en un an et ne servent qu'à comparer "
  "des paquets sur une même période.",
  "Liste complète des points non vérifiés : section dédiée de " + c("reports/Meilleure stack AREA comparatif.md") + ".")

# ---------------------------------------------------------------- annexe
H1("Annexe : reproduire les preuves")
T([["Dossier", "Commande", "Durée indicative"],
   ["poc/01-backend-frameworks", "./run.sh", "> 15 min (builds + charge)"],
   ["poc/02-runtimes", "./run.sh", "≈ 5 min"],
   ["poc/03-database-dedup", "./run.sh", "> 15 min sous charge"],
   ["poc/04-orm", "./run.sh (ORMS=drizzle,prisma,…)", "≈ 5 min"],
   ["poc/05-job-queues", "./run.sh", "≈ 12 min"],
   ["poc/06-openapi-contract", "./run.sh", "≈ 3 min"],
   ["poc/07-api-client-codegen", "./run.sh", "≈ 1 min"],
   ["poc/08-web-frameworks", "./run.sh", "≈ 2 min"],
   ["poc/09-builder-accessibility", "./run.sh", "≈ 1 min"],
   ["poc/10-mobile-apk-build", "./run.sh expo|flutter|kotlin|capacitor|all", "≈ 1 h 30 pour tous"],
   ["poc/11-auth-oidc-pkce", "./run.sh", "≈ 2 min"],
   ["poc/12-keypath-substitution", "./run.sh", "≈ 70 s"],
   ["poc/13-token-encryption", "./run.sh", "≈ 3 min"]],
  [0.35, 0.4, 0.25])
P("Ce document est généré par " + c("python3 docs/stack/build_pdf.py AREA_choix_stack_final.pdf") + ".", tiny)

doc.build(S)
print("ok", OUT)
