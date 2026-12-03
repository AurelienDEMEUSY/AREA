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
  ") ; (2) <b>19 PoC exécutés</b>, un dossier par question dans " + c("poc/") + ", chacun avec son " + c("run.sh") +
  ", son code et ses résultats bruts. <b>Conditions de mesure :</b> les PoC ont d'abord été développés en parallèle, "
  "puis <b>tous remesurés un par un sur la machine au repos</b> (16 CPU, 16 Go, charge &lt; 2) le 02/12/2026 entre 05h51 "
  "et 06h37 : 12 " + c("run.sh") + " sur 12 terminés sans erreur (journal dans " + c("poc/_rerun/") + "). Les PoC 14 à "
  "17, ajoutés ensuite, ont tourné ensemble juste après ; les builds Android du PoC 10 ont été remesurés un par un, "
  "puis les PoC 18 et 19 ont tourné seuls. Les chiffres restent ceux d'une seule machine : ils comparent des ordres de grandeur.", note)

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
   ["Cache / verrous", "Aucun Redis : PostgreSQL", "PoC 11 : limite partagée entre 2 instances via PostgreSQL", "Redis, Valkey, mémoire du processus, tables unlogged pour les sessions"],
   ["Authentification", "openid-client 6.9.1 (sans Passport)", "PoC 11 : 8 attaques rejetées ; seule lib Node certifiée OpenID", "Passport, better-auth, Auth.js, Arctic, Keycloak"],
   ["Rate limiting", "@nestjs/throttler 6.8 + rate-limiter-flexible 11.6 (PG)", "PoC 11 : 5/5 tentatives exactes sur 2 instances, Retry-After standard", "Stockage mémoire, express-rate-limit, limiteur better-auth, limitation en périphérie (nginx, Traefik)"],
   ["Substitution {{ }}", "Résolveur lexical maison (~85 lignes)", "PoC 12 : 0 exécution, 0 fuite sur 32 attaques", "lodash.template, Nunjucks, Eta, Handlebars, Liquid, JSONata"],
   ["Chiffrement", "AES-256-GCM (node:crypto), AAD par ligne", "PoC 13 : 100 % des altérations détectées ; pgcrypto fuit la clé dans les logs", "pgcrypto, AES-CBC, libsodium, @noble/ciphers"],
   ["SSRF", "safeFetch maison sur undici 8.14 + ipaddr.js", "PoC 14 : 0 attaque sur 25, rebinding bloqué, lenteur et taille bornées", "request-filtering-agent, ssrf-req-filter, contrôle DNS, fetch nu"],
   ["Monorepo et lint", "pnpm 12 + Turborepo 2.11, ESLint 10 (+ oxlint en pré-commit)", "PoC 15 : pnpm seul rapide et strict ; Turbo 0,05 s en cache ; ESLint 6/6 sans bruit", "npm, Yarn, Bun, Nx, Biome, oxlint seul"],
   ["Exploitation", "GitHub Actions + GHCR, git-cliff, Compose + kind, Prometheus + Grafana", "Recherche, PoC 16 et 17", "GitLab CI, release-please, k3d, VictoriaMetrics"]],
  [0.12, 0.22, 0.4, 0.26])
P("<b>Fil conducteur.</b> TypeScript partout permet de partager le client Orval, les schémas Zod et les traductions "
  "i18next entre web et mobile. PostgreSQL seul porte les données, la file, les compteurs et les verrous : la "
  "déduplication d'un événement et l'enfilement de son exécution tiennent dans une seule transaction, et il n'y a qu'un "
  "service à état à sauvegarder. Aucune brique n'est la plus rapide de sa catégorie, et ce n'est pas ce qui les départage : "
  "AREA attend des API tierces, sa charge est de quelques requêtes par seconde.")

# ---------------------------------------------------------------- 02 méthode
H1("Méthode, preuves et limites")
T([["PoC", "Question testée", "Candidats", "Statut"],
   ["01", "Même API (catalogue, validation, OpenAPI) dans 12 frameworks", "NestJS ×2, Fastify, Hono, Express, Adonis, Elysia, FastAPI, Spring, ASP.NET, Huma, Axum", "Complet (3 × 10 s, 914 s)"],
   ["02", "Runtimes : débit, mémoire, compatibilité NestJS / pg / pg-boss / Drizzle", "Node 22, 24, 26, Bun, Deno", "Complet (3 × 10 s)"],
   ["03", "Dédoublonnage concurrent, atomicité, DDL transactionnel, JSON, cascade, SKIP LOCKED", "PostgreSQL, MySQL 8.4 / 9.7, MariaDB, MongoDB, SQLite, CockroachDB", "Complet (1000 × 20, 3 runs)"],
   ["04", "ORM : dédoublonnage, enfilement transactionnel, JSONB, migrations, empreinte", "Drizzle, Prisma, TypeORM, Kysely, MikroORM, Sequelize, pg brut", "Complet (100 clés, 3 runs)"],
   ["05", "Files : transaction, crash, redémarrage, retries, DLQ, cron multi-réplicas, débit", "pg-boss, BullMQ PG, BullMQ Valkey, Graphile, RabbitMQ, SQL maison", "Complet (3 × 20 000 jobs)"],
   ["06", "Contrat OpenAPI et détection de dérive", "6 implémentations × Vitest, Prism, Schemathesis, Dredd", "Complet"],
   ["07", "Génération du client typé", "6 générateurs", "Complet"],
   ["08", "Même builder dans 6 frameworks : poids, axe, parcours clavier", "React, Vue, Svelte, Solid, Angular, Preact", "Complet"],
   ["09", "Accessibilité des builders graphe vs liste", "React Flow, Svelte Flow, Vue Flow, Rete, liste", "Complet"],
   ["10", "APK signé construit dans Docker", "Expo, Flutter, Kotlin, Capacitor, RN CLI", "5/5 (Expo et RN CLI remesurés seuls)"],
   ["11", "OIDC + PKCE : 8 attaques, liste de redirection, rate limiting", "openid-client, Passport, better-auth, Auth.js, Arctic × 2 IdP", "Complet (19/19 tests)"],
   ["12", "Substitution {{ }} face à 32 payloads", "9 moteurs", "Complet (15/15 tests)"],
   ["13", "Chiffrement des tokens au repos", "AES-GCM, XChaCha20 ×2, pgcrypto, AES-CBC", "Complet (8/8 tests)"],
   ["14", "SSRF : 25 attaques dont rebinding DNS et redirection", "fetch nu, contrôle DNS, request-filtering-agent, ssrf-req-filter, undici", "Complet (11/11 tests)"],
   ["15", "Gestionnaire de paquets, orchestrateur, lint et format", "npm, pnpm, Yarn ×2, Bun ; Turbo, Nx ; ESLint, Biome, oxlint", "Complet (692 s)"],
   ["16", "Sauvegarde et restauration", "pg_dump, pg_dumpall, postgres-backup-local, pgBackRest, WAL-G", "Complet"],
   ["17", "Métriques depuis une seule source", "@prometheus-io/client, sql_exporter, prom-client, OpenTelemetry", "Complet"],
   ["18", "Moteurs d'exécution durable contre pg-boss", "pg-boss, Temporal, DBOS, Inngest, Hatchet", "Complet"],
   ["19", "APK sur émulateur Android 16 : démarrage, mémoire, arbre d'accessibilité", "Expo, RN CLI, Flutter, Kotlin, Capacitor", "Complet (744 s)"]],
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
   ["React 19.3.1 + react-aria-components + react-i18next", "138,8 Kio", "62", "77 Mo", "0,27 s", "0", "réussi"],
   ["Vue 3.5.46 + reka-ui + vue-i18n", "78,1 Kio", "86", "75 Mo", "0,30 s", "0", "réussi"],
   ["Svelte 5.59.2 + bits-ui + svelte-i18n", "68,7 Kio", "159", "60 Mo", "1,08 s", "0", "réussi"],
   ["Solid 2.0.4 + Kobalte 2.0.0", "57,4 Kio", "101", "73 Mo", "0,24 s", "0", "réussi"],
   ["Angular 22.3.2 + @angular/aria + ngx-translate", "62,4 Kio", "395", "244 Mo", "1,31 s", "0", "réussi"],
   ["Preact 11.2.0", "26,6 Kio", "119", "52 Mo", "0,25 s", "0", "réussi"]],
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
   ["Routage", "React Router 8.5 mode data", "TanStack Router (bon, mais non partagé avec le mobile) ; wouter (pas de chargement de données) ; mode SPA du framework mode (rendu serveur au build) ; routeur maison sur l'History API (focus, chargements et erreurs à réécrire)"],
   ["Données serveur", "TanStack Query 5.108", "SWR (moins de fonctions, rien depuis 08/2026) ; RTK Query (impose Redux) ; Apollo (GraphQL seulement) ; fetch dans useEffect (ni cache, ni déduplication, ni réessai)"],
   ["État client", "Zustand 5.1", "Jotai (9× moins utilisé pour le même besoin) ; Redux Toolkit (lourd pour quelques écrans) ; Context seul (re-rendus) ; MobX (modèle observable différent des hooks partagés avec le mobile)"],
   ["i18n", "i18next 27 + react-i18next 18", "Paraglide (plus léger seulement au-delà de ~1 250 messages) ; react-intl ; Lingui (étape de compilation) ; vue/svelte-i18n (frameworks écartés)"],
   ["Tests front", "Vitest + Playwright + axe", "Jest (config séparée pour Vite ESM) ; Cypress (second exécuteur) ; pa11y et Lighthouse (compléments, pas des assertions par parcours) ; IBM accessibility-checker (moteur de règles redondant avec axe)"]],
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
   ["Expo SDK 58.1.0 (RN 0.88.1)", "5,41 Go", "236 s", "60 s", "5 645 Mio", "67,0 Mo (4 ABI)", "ok", "expo-auth-session 58.0.20 (officielle)"],
   ["React Native CLI 0.88.1", "5,41 Go", "194 s", "18 s", "4 572 Mio", "60,4 Mo (4 ABI)", "ok", "react-native-app-auth 9.1.0"],
   ["Flutter 3.50.1", "9,86 Go", "163 s", "26 s", "3 794 Mio", "48,2 Mo", "ok", "flutter_appauth 13.1.0"],
   ["Kotlin + Compose", "1,98 Go", "83 s", "41 s", "3 495 Mio", "1,6 Mo", "ok", "AppAuth-Android 0.11.1 (12/2021)"],
   ["Capacitor 9.0.0", "2,36 Go", "67 s", "10 s", "2 536 Mio", "1,2 Mo", "ok", "plugins communautaires (7.1.0)"]],
  [0.2, 0.08, 0.09, 0.1, 0.1, 0.12, 0.08, 0.23], hl=[1])
P("Les cinq candidats remesurés un par un, machine au repos, rebuild avec cache Gradle. Comportement à l'exécution sur "
  "émulateur Android : PoC 19.", tiny)
P("<b>Lecture honnête.</b> Expo reste le candidat le plus lourd (4 min à froid, ~5,6 Gio de pic, APK de 67 Mo avec "
  "quatre ABI), mais un rebuild avec cache ne prend qu'une minute, et l'APK peut être réduit en ne gardant que l'ABI "
  "arm64-v8a (à vérifier). Expo est retenu parce qu'il est le seul candidat qui réunit à la fois : du code partagé avec le "
  "web (client Orval, schémas Zod, i18next, TanStack Query), des widgets natifs lus par TalkBack, et une bibliothèque "
  "OIDC officielle, versionnée avec le SDK, qui charge la découverte OIDC à l'exécution (indispensable puisque l'adresse "
  "du serveur est configurable). Build : " + c("npx expo prebuild -p android") + " puis " + c("./gradlew assembleRelease") +
  ". " + c("eas build --local") + " est exclu : il exige " + c("EXPO_TOKEN") + " et contacte les serveurs d'Expo.")
P("<b>PoC 19.</b> Les cinq APK installés et lancés sur un émulateur Android 16 (API 36, KVM, profil Pixel 6, TalkBack "
  "préinstallé et activé pour un passage) : démarrage à froid (médiane de 5), mémoire PSS (médiane de 3), arbre "
  "d'accessibilité lu par TalkBack (uiautomator), navigation clavier et bascule de langue.")
T([["", "Expo", "RN CLI", "Flutter", "Kotlin", "Capacitor"],
   ["Démarrage à froid", "290 ms", "169 ms", "402 ms", "251 ms", "236 ms"],
   ["Mémoire (PSS)", "48,7 Mo", "51,1 Mo", "57,2 Mo", "18,5 Mo", "63,0 Mo"],
   ["Interrupteur : état prononcé par TalkBack", "oui (« OFF / ON », en capitales)", "oui (idem)", "partiel : 2 arrêts par ligne, le 1er sans rôle ni état", "oui, mais nouvel état non annoncé après bascule", "oui (« Off » puis « On »)"],
   ["Libellé du champ URL prononcé", "oui (« Edit box for Server URL »)", "oui", "oui", "oui", "oui"],
   ["Bouton Enregistrer", "lu en capitales", "lu en capitales", "<b>lu « Button » mais non activable</b>", "lu deux fois", "arrêts parasites (conteneur WebView)"],
   ["Libellé explicite du bouton exposé", "oui", "oui", "oui", "oui", "oui"],
   ["Cibles &lt; 48 dp (règle Android)", "8", "8", "0", "0", "9 (21,7 dp, sous les 24 px de WCAG 2.5.8)"],
   ["Tab parcourt 5/5 éléments dans l'ordre", "oui", "oui", "oui", "oui", "oui"],
   ["Bascule FR / EN visible", "oui", "oui", "oui", "oui", "oui"]],
  [0.3, 0.12, 0.12, 0.16, 0.12, 0.18], hl=[])
P("Parole TalkBack capturée pour les cinq applis, en anglais et en français : synthèse eSpeak NG 1.52 (141 voix), TalkBack "
  "en journal verbeux, navigation par raccourcis clavier TalkBack. Expo et React Native CLI disent exactement la même "
  "chose : Expo ne coûte rien en accessibilité. Leurs défauts viennent des composants par défaut et se corrigent dans le "
  "code de l'app : " + c("&lt;Button&gt;") + " natif et état du Switch lus en capitales (« SETTINGS », « OUI / NON »), "
  "cibles sous 48 dp. Aucune appli n'annonce le changement d'écran vers les réglages. Le premier relevé par arbre seul "
  "jugeait l'interrupteur Capacitor muet : avec TalkBack actif, Chromium expose l'état, et ce point est corrigé.", tiny)
VERDICT("Expo SDK 58 (React Native 0.88.1), expo-auth-session 58.0.20, image de build épinglée par digest, keystore de "
        "démonstration injecté par secret Compose, redirection OAuth par App Link HTTPS ou schéma en DNS inversé.")
REJ([["Capacitor 9", "Build le plus rapide et APK le plus léger (PoC 10), TalkBack lit bien l'état de l'interrupteur, mais le conteneur WebView ajoute des arrêts parasites, les boutons font 21,7 dp (sous WCAG 2.5.8), la mémoire est la plus haute (63 Mo, PoC 19), aucun code natif partagé, aucun plugin OIDC officiel ; exige JDK 21."],
     ["Flutter 3.50", "Image la plus lourde (9,86 Go, PoC 10) ; Dart, donc rien de partagé avec le web ; la 3.50 déprécie flutter_localizations ; l'image Docker de référence s'arrête à 3.44 ; APK sans permission INTERNET par défaut."],
     ["Kotlin + Compose", "Meilleur résultat brut : APK de 1,6 Mo, 18,5 Mo de mémoire, 0 défaut d'accessibilité (PoC 10 et 19). Mais nouveau langage, aucun code partagé avec le web, et AppAuth-Android n'a rien publié depuis 12/2021."],
     ["React Native CLI nu", "Build un peu plus rapide (194 s, PoC 10), mais perd expo-auth-session, les config plugins et prebuild ; son OIDC dépend d'AppAuth-Android, sans version depuis 12/2021."],
     [".NET MAUI / KMP / NativeScript / Lynx / Tauri", "C#, Kotlin ou Rust sans partage ; MAUI supporté ~18 mois par version ; Lynx et Tauri mobile trop jeunes ou sans OAuth mobile officiel."]])

# ---------------------------------------------------------------- 06 serveur
H1("Serveur : NestJS 12 sur l'adaptateur Express")
P("<b>Besoin.</b> OpenAPI complète, erreurs comprises, et testée ; connecteurs enregistrés au démarrage sans toucher au "
  "moteur (ENG-EXT) ; OAuth2/OIDC ; hooks autonomes ; charge dominée par les entrées-sorties vers les API tierces.")
P("<b>PoC 01.</b> La même API (catalogue de ~23 Ko, " + c("POST /workflows") + " validé, " + c("/openapi.json") + ") a été "
  "écrite dans 12 frameworks, puis chargée avec oha (50 connexions, 3 × 10 s, médiane ; serveur épinglé sur 2 CPU). Le "
  "contrat vérifie 201 avec id, et 400 listant les champs fautifs sous leur nom JSON.")
T([["Framework", "GET req/s", "POST req/s", "p99 POST", "RSS repos", "Image", "Dép.", "LOC", "DI / modules", "Contrat"],
   ["NestJS 12.6.3 (Express) + nestjs-zod", "17 019", "37 705", "1,83 ms", "120 Mo", "408 Mo", "105", "45", "oui", "OK"],
   ["NestJS 12.6.3 (Fastify) + nestjs-zod", "24 394", "64 886", "1,03 ms", "121 Mo", "420 Mo", "86", "46", "oui", "OK"],
   ["Fastify 5.12.8 + TypeBox", "25 603", "84 908", "0,85 ms", "115 Mo", "355 Mo", "58", "29", "non", "OK"],
   ["Hono 4.13.23 + zod-openapi", "25 120", "63 999", "1,01 ms", "101 Mo", "344 Mo", "8", "30", "non", "OK"],
   ["Express 5.3.0 + Zod + zod-openapi", "18 531", "46 563", "1,45 ms", "98 Mo", "343 Mo", "67", "40", "non", "OK"],
   ["AdonisJS 7.7.2 + VineJS", "12 850", "16 047", "3,73 ms", "138 Mo", "501 Mo", "380", "74", "oui", "OK, <b>pas de spec</b>"],
   ["Elysia 1.4.32 (Bun 1.4.5)", "59 137", "149 885", "0,54 ms", "51 Mo", "335 Mo", "20", "29", "non", "OK"],
   ["FastAPI 0.165 (uvicorn, 1 worker)", "985", "11 217", "4,78 ms", "56 Mo", "248 Mo", "20", "29", "partiel", "OK, 422 documenté"],
   ["Huma 2.41 (Go 1.27)", "15 551", "49 242", "3,07 ms", "13 Mo", "18 Mo", "2", "59", "non", "OK"],
   ["Spring Boot 4.2 + springdoc", "23 261", "72 219", "1,40 ms", "208 Mo", "543 Mo", "49", "56", "oui", "OK"],
   ["ASP.NET Core 11 minimal API", "41 854", "85 600", "1,48 ms", "78 Mo", "391 Mo", "2", "21", "oui", "<b>KO</b>"],
   ["Axum 0.8.9 + utoipa", "14 069", "147 021", "0,55 ms", "5 Mo", "120 Mo", "97", "68", "non", "OK"]],
  [0.26, 0.07, 0.08, 0.07, 0.07, 0.07, 0.05, 0.05, 0.08, 0.2], hl=[1])
P("Aucun des 12 ne documente seul l'erreur 400 dans sa spec. ASP.NET échoue au contrat parce qu'il rapporte les "
  "champs fautifs sous leur nom C# (" + c("Name") + ", " + c("Nodes[0].Type") + ") et non sous leur nom JSON ; Axum "
  "rapporte " + c("kind") + " au lieu de " + c("type") + ". nestjs-zod 5.6 ne s'installe qu'avec " + c("--legacy-peer-deps") +
  " (peer déclaré Nest ≤ 11).", small)
P("<b>Lecture honnête.</b> Aucun framework ne documente seul les réponses d'erreur : c'est un schéma " + c("ErrorResponse") +
  " commun et un décorateur composite qu'il faudra écrire, quel que soit le choix. Le débit ne départage rien : NestJS "
  "sur Express sert 17 000 req/s en GET et 37 700 en POST sur deux cœurs, soit des milliers de fois la charge d'AREA, "
  "qui attend des API tierces. Elysia et Axum sont 4× plus rapides, sans que cela serve ici. Parmi les frameworks qui "
  "offrent modules et injection de dépendances (NestJS, AdonisJS, Spring, ASP.NET), NestJS est le seul en TypeScript avec "
  "une spec générée : un type de nœud est un provider qui implémente une interface et s'enregistre au démarrage, "
  "exactement ce que demande ENG-EXT. L'adaptateur Fastify serait 1,4 à 1,7× plus rapide (PoC 01) ; l'adaptateur Express "
  "est gardé car, avec Fastify ≥ 5.12.1, un " + c("trustProxy") + " numérique ne fait confiance à aucun proxy et fausse le "
  "rate limiting. Le passage à Fastify reste possible sans toucher au code métier.")
VERDICT("NestJS 12.6.3, adaptateur Express, Vitest 5.1 + Supertest (défaut de NestJS 12), " + c("overrides") +
        " npm pour nestjs-zod tant que son peer ne déclare pas Nest 12.")
REJ([["Fastify 5", "Le plus rapide des frameworks Node en POST (84 900 req/s, PoC 01), mais ni modules ni injection : le registre de connecteurs serait à écrire ; reste disponible comme adaptateur de NestJS."],
     ["Hono 4", "Le plus léger (8 dépendances, PoC 01), mais sans injection de dépendances et il ne valide pas les réponses (PoC 06 : corps faux envoyé au client)."],
     ["Express 5 seul", "Contrat partiellement manuel (PoC 01) : deux sources de vérité, aucune structure imposée."],
     ["AdonisJS 7", "Le plus lent des Node (16 000 req/s POST), 380 paquets, et aucune spec OpenAPI officielle (PoC 01)."],
     ["FastAPI", "985 req/s en GET avec un worker uvicorn (PoC 01) ; documente un 422 qu'il ne renvoie pas ; Python, aucun type partagé avec les clients."],
     ["Elysia (Bun)", "Le plus rapide du banc (149 900 req/s POST), mais lié à Bun, sans LTS, et sans injection de dépendances."],
     ["Spring Boot / ASP.NET Core", "Modules et DI, mais Java ou C# : le partage de types avec les clients est perdu ; Spring pèse 208 Mo au repos, ASP.NET échoue au contrat sur les noms de champs (PoC 01)."],
     ["Go (Huma) / Rust (Axum)", "Les plus sobres (13 et 5 Mo de RAM), mais autre langage, pas de DI, et Axum renvoie un nom de champ faux (PoC 01)."]])

# ---------------------------------------------------------------- 07 runtime
H1("Runtime : Node.js 26 LTS")
P("<b>PoC 02.</b> Une application Hono et une application NestJS minimales, dans les images officielles, avec quatre "
  "contrôles de compatibilité (démarrage de NestJS 12, " + c("pg") + ", job pg-boss, requête Drizzle).")
T([["Runtime", "Hono req/s", "Hono p99", "NestJS req/s", "RSS repos (Hono)", "Compatibilité (4 contrôles)", "Fin de support"],
   ["Node 22.23.5", "23 637", "2,3 ms", "10 418", "67 Mo", "4/4", "30/04/2027"],
   ["Node 24.23.0", "25 386", "2,1 ms", "17 933", "67 Mo", "4/4", "30/04/2028 (maintenance)"],
   ["Node 26.14.0", "41 744", "1,4 ms", "19 450", "68 Mo", "4/4", "30/04/2029 (Active LTS)"],
   ["Bun 1.4.5", "55 255", "1,1 ms", "28 435", "34 Mo", "4/4", "pas de LTS"],
   ["Deno 2.9.8", "45 963", "1,2 ms", "21 166", "51 Mo", "4/4", "pas de LTS"]],
  [0.15, 0.12, 0.1, 0.12, 0.14, 0.18, 0.19], hl=[3])
P("oha, 50 connexions, 3 × 10 s, médiane, machine au repos. Node 26 est 1,6 à 1,9× plus rapide que Node 22.", tiny)
VERDICT("Node.js 26 LTS, le même runtime pour le serveur, le build web et le build de l'APK (Expo SDK 58 l'accepte). "
        "Node 24 reste le repli.")
REJ([["Node 22", "Fin de vie le 30/04/2027, débit le plus faible des Node (PoC 02)."],
     ["Node 24", "Fonctionne, mais en maintenance depuis le 20/10/2026 et un an de support de moins que Node 26."],
     ["Bun 1.4", "Le plus rapide (NestJS 28 400 req/s, PoC 02), le plus sobre (34 Mo) et compatible ici, mais pas de ligne LTS, async_hooks partiel (instrumentation), NestJS non supporté officiellement : un risque qu'on ne gagne rien à prendre pour une charge limitée par les E/S."],
     ["Deno 2.9", "Rapide et compatible (PoC 02), mais pas de LTS et aucun support officiel de NestJS ni de pg-boss."]])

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
P("<b>PoC 03.</b> Même harnais Node pour toutes les bases : 1 000 événements × 20 livraisons envoyées par 100 connexions "
  "concurrentes, 3 runs, médiane, machine au repos.")
T([["Test", "PostgreSQL 18.7", "MySQL 9.7 / 8.4", "MariaDB 11.8", "MongoDB 8.0", "SQLite 3.54", "CockroachDB 26.4"],
   ["Dédoublonnage exact, idiomatique", "<b>oui, 0 erreur, 14 931 ops/s</b>", "INSERT IGNORE : 185 / 98 deadlocks ; ON DUPLICATE KEY compte 20 000 gagnants pour 1 000", "<b>événements perdus</b> (990 à 1 000), jusqu'à 12 083 deadlocks", "oui, 9 080 ops/s", "oui, 13 056 ops/s (un seul processus)", "oui, 5 734 ops/s"],
   ["Rollback atomique", "oui", "oui", "oui", "oui (replica set requis)", "oui", "oui"],
   ["Migration annulée après échec (DDL transactionnel)", "<b>oui</b>", "<b>non</b>", "<b>non</b>", "oui", "oui", "<b>non</b> par défaut"],
   ["Cascade de suppression de compte", "oui", "<b>9.7 : 4 orphelins</b> par défaut", "oui", "non native (29 orphelins)", "clés étrangères désactivées par défaut", "oui"],
   ["SKIP LOCKED, 10 workers / 1000 jobs", "oui, 0 erreur, 636 ms", "1 009 deadlocks", "9 deadlocks", "non natif", "non", "oui (2,7 s)"],
   ["Licence", "PostgreSQL (permissive)", "GPLv2", "GPLv2", "SSPL (non OSI)", "domaine public", "propriétaire depuis 11/2024"]],
  [0.2, 0.14, 0.15, 0.13, 0.12, 0.13, 0.13], hl=[])
VERDICT("PostgreSQL 18.7 : seule base à passer tous les tests avec ses réglages par défaut. Ses vrais atouts pour AREA "
        "sont le DDL transactionnel, " + c("ON CONFLICT DO NOTHING RETURNING") + ", les index uniques partiels, JSONB + GIN, "
        + c("SKIP LOCKED") + ", LISTEN/NOTIFY et les verrous consultatifs. Compose : " + c("init: true") + " obligatoire "
        "(sinon un healthcheck expiré fait redémarrer PostgreSQL, observé pendant le PoC 04).")
REJ([["MySQL 9.7 / 8.4", "DDL non transactionnel ; dédoublonnage idiomatique en deadlock (98 à 185 par run) ; en 9.7, la cascade laisse 4 lignes orphelines avec le réglage par défaut (innodb_native_foreign_keys=OFF, reproduit à la main) ; SKIP LOCKED : 1 009 deadlocks pour 1 000 jobs."],
     ["MariaDB 11.8", "Perd des événements sous concurrence (990 à 1 000 au lieu de 1 000) avec des milliers de deadlocks, DDL non transactionnel, JSON = alias de LONGTEXT."],
     ["MongoDB 8", "Pas de clés étrangères ni de cascade (29 orphelins), replica set requis pour les transactions, licence SSPL, démarrage à froid de 90 s mesuré."],
     ["SQLite / Turso", "Un seul écrivain (84 échecs sans BEGIN IMMEDIATE), pas de SKIP LOCKED : incompatible avec plusieurs réplicas (SYS-K8S)."],
     ["CockroachDB", "DDL non transactionnel par défaut, licence propriétaire avec télémétrie obligatoire, conteneur sorti en erreur une fois au démarrage."],
     ["PostgreSQL 19", "Sorti le 19/11/2026, aucun ORM ne le mentionne encore : chemin de mise à jour, pas choix initial."]])

# ---------------------------------------------------------------- 10 ORM
H1("ORM : Drizzle 0.45.4")
P("<b>PoC 04</b> sur PostgreSQL 18.7 : 50 appels parallèles × 100 clés pour le dédoublonnage, transaction + "
  + c("pg-boss.send()") + " puis rollback forcé, banc de 10 000 inserts (lots de 100), 10 000 lectures par clé et 1 000 "
  "filtres JSONB ; 3 runs, médiane, machine au repos, profil d'énergie « performance » (run du 03/12, 255 s), avec les "
  "versions candidates Drizzle 1.0 RC et Prisma 8 RC.")
T([["ORM", "Dédoublonnage idiomatique", "Job pg-boss annulé avec le rollback", "Migrations SQL relisibles", "Insert l/s", "Select req/s", "JSONB req/s", "Runtime Mo / paquets"],
   ["<b>Drizzle 0.45.4</b>", "<b>exact, 0 erreur</b>, sait qui a gagné", "<b>oui</b> (fromDrizzle)", "oui, sans base", "31 694", "13 769", "10 153", "11 / 15"],
   ["Drizzle 1.0.0-rc.6", "exact, même code", "oui (fromDrizzle inchangé)", "oui, nouveau format de dossier", "23 238", "21 485", "9 817", "5,5 / 15"],
   ["Prisma 7.10.1", "<b>14 700 erreurs P2002</b> (upsert) ; contournements à 0 erreur", "oui (fromPrisma)", "oui", "14 952", "8 053", "<b>318</b> (index ignoré)", "78 / 23 (+ outils 285 / 156)"],
   ["Prisma 8.0.0-rc.36", "upsert sans erreur mais ne dit pas qui a gagné", "<b>fromPrisma cassé</b> (adaptateur maison)", "migrations en TypeScript", "21 809", "8 432", "6 202", "58 / <b>90</b>"],
   ["TypeORM 1.1.3", "exact (3 variantes)", "oui (adaptateur maison)", "oui (base requise)", "23 711", "12 171", "9 088", "24 / 42"],
   ["Kysely 0.29.9", "exact", "oui (fromKysely)", "<b>non</b> (à la main)", "25 657", "19 983", "9 460", "2,2 / 15"],
   ["MikroORM 7.2.13", "exact (em.upsert ne dit pas qui a gagné)", "oui via internals (42P02 sinon)", "oui (base requise)", "23 380", "8 269", "4 187", "5,2 / 22"],
   ["Sequelize 6.37.8", "exact", "oui (adaptateur maison)", "<b>non</b> (squelettes vides)", "22 706", "12 929", "<b>784</b> (index ignoré)", "17,4 / 36"],
   ["pg brut (référence)", "exact, 0 erreur", "oui", "non", "42 700", "25 220", "11 699", "0,5 / 14"]],
  [0.12, 0.2, 0.15, 0.12, 0.08, 0.08, 0.1, 0.15], hl=[1])
VERDICT("Drizzle ORM 0.45.4, version exacte épinglée (la 1.0 en RC casse encore l'API), avec drizzle-kit 0.31.11. Seul "
        "point faible : pas d'opérateur JSONB typé, le filtre passe par un template " + c("sql") + " (qui utilise bien "
        "l'index GIN).")
REJ([["Prisma 7", "L'upsert naturel casse le dédoublonnage en concurrence (14 700 P2002 sur 3 runs, PoC 04) ; filtre JSON 32× plus lent que Drizzle faute d'index ; étape de codegen ; " + c("npm i prisma") + " installe aujourd'hui une 8.0 RC."],
     ["Prisma 8 RC", "Corrige l'upsert et le filtre JSON de Prisma 7, mais réécrit toute l'API, casse l'adaptateur pg-boss fromPrisma, écrit ses migrations en TypeScript et tire 90 paquets à l'exécution (PoC 04)."],
     ["Drizzle 1.0 RC", "Même code et mêmes résultats que la 0.45 (PoC 04), outillage plus léger, mais RC qui casse encore l'API entre versions : migration triviale plus tard (imports et drizzle-kit up)."],
     ["Kysely", "Rival le plus proche (exact, adaptateur pg-boss, un peu plus rapide), mais aucune migration générée depuis un schéma : tout le schéma s'écrit à la main."],
     ["TypeORM 1.1", "Fonctionne et indexe bien le JSON, mais aucun adaptateur pg-boss (à écrire) et 18 issues ouvertes sur upsert."],
     ["MikroORM 7", "L'enfilement pg-boss ne passe que par ses internals (42P02 sinon) ; select par clé 2× plus lent que Drizzle."],
     ["Sequelize 6", "Filtre JSON non indexé (741 req/s), migrations non générées, v7 toujours en alpha."]])

# ---------------------------------------------------------------- 11 jobs
H1("File de jobs : pg-boss 12.40.1")
P("<b>PoC 05</b> (run complet de 500 s, machine au repos ; débit : 20 000 jobs, 2 processus × concurrence 5, 3 runs).")
T([["Test", "SQL maison", "<b>pg-boss</b>", "Graphile", "BullMQ (PG)", "BullMQ (Valkey)", "RabbitMQ"],
   ["(a) Job dans la transaction de l'app", "oui", "<b>oui</b>", "oui", "<b>non</b> (orphelin)", "<b>non</b> (orphelin)", "<b>non</b> (orphelin)"],
   ["(b) Relance après SIGKILL", "10,0 s", "11,1 s", "<b>échec</b> (verrou 4 h)", "10,1 s", "10,1 s", "immédiate"],
   ["(c) 1 000 jobs après redémarrage", "1000, 0 doublon", "1000, 0 doublon", "1000, 0 doublon", "1000, 0 doublon", "1000, 0 doublon", "1000, 0 doublon"],
   ["(d) Dead-letter puis rejeu", "oui", "oui (redrive)", "oui (contournement SQL)", "oui", "oui", "oui"],
   ["(e) 3 réplicas, 60 s : exécutions / attendues", "7 / 6", "6 / 6 (rattrapage groupé à 30 s)", "1 / 1 (cron à la minute)", "6 / 6", "7 / 7", "pas de planificateur"],
   ["(f) Job à +60 s, crash à 20 s", "1×", "1×", "1×", "1×", "1×", "1×"],
   ["(g) Traitement (jobs/s)", "4 995", "10 005", "9 872", "8 061", "9 980", "41 841"],
   ["(g) Latence p99 sous rafale", "3 231 ms", "477 ms", "1 003 ms", "1 137 ms", "685 ms", "162 ms"],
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
     ["RabbitMQ 4.4", "Le plus rapide (41 800 jobs/s) et la meilleure relance, mais broker en plus (233 Mo au repos), message orphelin au rollback, pas de planificateur ; ENG-RETRY dit « sans broker »."],
     ["SQL maison (SKIP LOCKED)", "Fonctionne (PoC 05), mais ENG-ASYNC demande un broker ou une file existante et justifiée ; ce serait du code à maintenir."],
     ["Temporal / DBOS / Inngest / Hatchet", "Testés au PoC 18 (ci-dessous) : remplaceraient le moteur de workflow que l'équipe doit concevoir et défendre, et trois sur quatre lancent un workflow orphelin quand la transaction de l'application est annulée."]])
H2("Moteurs d'exécution durable contre pg-boss (PoC 18)")
P("Même harnais pour les cinq : (a) déduplication puis démarrage du workflow dans une transaction annulée, (b) worker "
  "tué au milieu d'une étape, (c) arrêt, 200 workflows, redémarrage, (d) relances et rejeu, (e) revue humaine qui "
  "attend un signal 60 s, survit à un redémarrage puis reprend ou expire, (g) 2 000 workflows à 2 étapes. Machine seule, "
  "Temporal sur PostgreSQL 18 (serveur 1.32.2), profil d'alimentation « balanced », (g) en 3 runs avec médiane (min-max), "
  "même concurrence de 20 pour tous.", small)
T([["Candidat", "(a) rien de lancé si rollback", "(b) reprise par un autre worker", "(e) revue : signal / expiration à 60 s", "(g) workflows/s, médiane (min-max), p99", "Conteneurs en plus", "Licence"],
   ["<b>pg-boss 12.40 + moteur maison (~80 lignes)</b>", "<b>oui</b>", "13,7 s", "194 ms / 60,2 s", "44 (42-45), <b>3,3 s</b>", "0", "MIT"],
   ["DBOS Transact 5.7", "oui", "<b>jamais en 60 s</b> (même worker seulement)", "133 ms / 60,1 s", "90 (79-97), 17,7 s", "0", "MIT"],
   ["Temporal 1.32 sur PostgreSQL", "<b>non</b> (orphelin)", "10,4 s", "198 ms / 60,2 s", "15 (14-15), 100,6 s ; 35 avec 512 shards", "1 (+1 pour le schéma)", "MIT"],
   ["Inngest (auto-hébergé)", "<b>non</b> (orphelin)", "<b>167 s</b>", "631 ms / 60,1 s", "58 (54-58), 34,2 s", "2 (dont Valkey)", "SSPL (serveur)"],
   ["Hatchet (hatchet-lite)", "<b>non</b> (orphelin)", "46,3 s", "<b>50,9 s / 70,8 s</b>", "12 (9-13), 149,6 s ; 1 Gio de RAM", "1", "MIT"]],
  [0.22, 0.12, 0.16, 0.14, 0.2, 0.09, 0.07], hl=[1])
P("pg-boss est confirmé : seul candidat avec DBOS à refuser de lancer un workflow quand la transaction de l'application "
  "échoue, sans conteneur en plus, et la logique de workflow reste le code de l'équipe (ce que le sujet évalue). DBOS est "
  "le seul rival sérieux, mais après un crash il ne reprend le travail que sur le même identifiant de worker, ce qui "
  "pose problème avec plusieurs réplicas (SYS-K8S), et il prendrait en charge le moteur lui-même. DBOS et Inngest ont un "
  "débit supérieur, mais pg-boss a la latence de loin la plus basse (p99 de 3,3 s contre 17 à 150 s) et le débit n'est "
  "pas le critère d'AREA, dont la charge est de quelques workflows par minute.", tiny)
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
   ["<b>AES-256-GCM (node:crypto), AAD = id de ligne</b>", "<b>287/287</b>", "<b>oui</b>", "≈ 208 000 ops/s"],
   ["XChaCha20-Poly1305 (sodium-native / @noble)", "299/299", "oui", "≈ 377 000 / 112 000"],
   ["AES-256-CBC sans MAC (contrôle)", "256 corruptions silencieuses", "non", "≈ 250 000"],
   ["pgcrypto pgp_sym_encrypt", "oui", "<b>non</b>", "≈ 5 100 (serveur)"]],
  [0.42, 0.2, 0.2, 0.18], hl=[1])
P("Avec pgcrypto et " + c("log_statement=all") + ", <b>la clé apparaît dans 206 lignes du journal PostgreSQL</b>, même en "
  "requêtes paramétrées. Rotation v1 → v2 de 5 000 lignes en 538 ms avec 2 782 lectures concurrentes et 0 échec. Un "
  + c("pg_dump") + " expose 3/3 tokens en clair, 0/3 chiffrés. Réglage à garder : " + c("log_parameter_max_length = 0") +
  " sur le rôle applicatif (0 occurrence dans tous les logs).", small)
H2("SSRF sur les nœuds HTTP (PoC 14)")
P("Réseau isolé (namespace Linux sans sortie), DNS de test servant un nom à rebinding, serveur canari interne qui "
  "enregistre chaque requête qui l'atteint : 25 attaques (boucle locale, métadonnées cloud 169.254.169.254, plages "
  "privées, IPv6 mappée et NAT64, IP encodées, identifiants dans l'URL, redirection 302 vers l'interne, rebinding DNS, "
  "schémas file/gopher/data), 2 cas limites et 5 cibles légitimes.", small)
T([["Candidat", "Attaques ayant atteint le canari (sur 25)", "Légitimes OK", "Cible lente stoppée", "Réponse de 100 Mio stoppée"],
   ["fetch natif sans protection", "<b>20</b> (le faux secret des métadonnées revient)", "5/5", "non", "non"],
   ["Contrôle DNS puis fetch", "2 (redirection 302 et rebinding)", "5/5", "non", "non"],
   ["request-filtering-agent 3.3.1 + axios", "0", "5/5", "<b>non</b> (le timeout axios ne voit que le silence)", "oui"],
   ["request-filtering-agent + fetch natif", "<b>20</b> (agent ignoré en silence)", "5/5", "non", "non"],
   ["ssrf-req-filter 1.1.1 + axios", "0", "5/5", "<b>non</b>", "oui"],
   ["undici Agent avec seulement connect.lookup", "15 (IP littérales non vérifiées)", "5/5", "non", "non"],
   ["<b>safeFetch (undici 8.14 + ipaddr.js 2.5)</b>", "<b>0</b>", "<b>5/5</b>", "<b>oui</b> (5 s)", "<b>oui</b> (1 Mio)"]],
  [0.3, 0.29, 0.1, 0.17, 0.14], hl=[7])
VERDICT("un " + c("safeFetch") + " d'environ 110 lignes sur le " + c("fetch") + " et l'" + c("Agent") + " d'undici : "
        "adresse vérifiée dans le lookup DNS qui sert à la connexion (pas de seconde résolution, donc pas de rebinding), "
        "IP littérales vérifiées dans " + c("connect") + ", seules les adresses publiques autorisées, redirections "
        "manuelles revalidées (3 au plus), schémas http/https seulement, identifiants dans l'URL refusés, 5 s et 1 Mio "
        "au plus, chaque refus journalisé (" + c("outbound_call_blocked") + "). Ce PoC renverse le choix initial de "
        "request-filtering-agent, inopérant avec " + c("fetch") + ".")
H2("Autres couches de sécurité (recherche)")
T([["Couche", "Retenu", "Écartés et raison"],
   ["Scans", "pnpm audit + OSV-Scanner 2.7 + Trivy 0.77 + gitleaks 8.30 + Renovate, actions épinglées par SHA", "Snyk (compte, quotas) ; Grype (doublon) ; Dependabot seul ; TruffleHog seul. Trivy-action a été compromis en 03/2026 (CVE-2026-33634)"],
   ["Hachage", "argon2 0.45.2, Argon2id", "bcrypt (héritage, 72 octets) ; scrypt (repli OWASP si Argon2id indisponible) ; PBKDF2 (seulement si FIPS exigé, 600 000 itérations) ; @node-rs/argon2 (équivalent)"]],
  [0.12, 0.34, 0.54])

# ---------------------------------------------------------------- 13 exploitation
H1("Exploitation et outillage")
H2("Gestionnaire de paquets, orchestrateur de tâches, lint (PoC 15)")
P("Monorepo généré à partir des PoC 06, 08 et 10 (4 paquets, 213 fichiers TS/TSX, 11 039 lignes), médiane de 3 runs.", small)
T([["Gestionnaire", "Install propre", "Lockfile + cache chaud", "Import non déclaré", "Build Nest / Vite", "Metro (expo export)"],
   ["npm 12.2.3", "19,2 s", "6,7 s", "<b>passe</b> (non détecté)", "oui / oui", "oui"],
   ["<b>pnpm 12.25.1</b>", "10,9 s", "<b>0,5 s</b>", "<b>bloqué</b>", "oui / oui", "oui"],
   ["Yarn 4.19 node-modules", "12,9 s", "4,8 s", "<b>passe</b>", "oui / oui", "oui"],
   ["Yarn 4.19 PnP", "10,1 s", "2,2 s", "bloqué", "oui / oui", "<b>échec</b>"],
   ["Bun 1.4.5", "23,4 s", "0,8 s", "bloqué", "oui / oui", "oui"]],
  [0.22, 0.14, 0.18, 0.18, 0.13, 0.15], hl=[2])
T([["Tâches (11 : build, lint, test)", "Froid", "Second run sans changement", "Config"],
   ["pnpm -r (aucun orchestrateur)", "10,9 s", "10,7 s", "0 ligne"],
   ["<b>Turborepo 2.11.13</b>", "8,5 s", "<b>0,05 s</b>", "8 lignes"],
   ["Nx 24.1.0", "9,8 s", "0,35 s", "8 lignes"]],
  [0.4, 0.15, 0.3, 0.15], hl=[2])
T([["Lint", "Durée", "6 défauts plantés détectés", "Remarque"],
   ["<b>ESLint 10.16 + typescript-eslint 8.74 + jsx-a11y</b>", "9,0 s", "6/6", "0 bruit sur le code réel ; typescript-eslint bloque TypeScript ≥ 6.1"],
   ["Biome 2.6.9", "0,52 s", "6/6 (règles nursery)", "~490 remarques de style ; 82 erreurs de parsing sur les décorateurs NestJS sans option"],
   ["oxlint 1.96 (sans types)", "0,05 s", "4/6", "rate les deux défauts de promesses"],
   ["oxlint 1.96 --type-aware", "0,38 s", "6/6", "163 remarques sur le code réel ; mode encore jeune"]],
  [0.33, 0.08, 0.17, 0.42], hl=[1])
VERDICT("pnpm 12 (seul à la fois rapide et strict sur les imports non déclarés, compatible Metro), Turborepo 2.11, ESLint "
        "+ typescript-eslint en CI et oxlint sans types en pré-commit (0,05 s), Prettier pour le format.")
H2("Sauvegarde et restauration, SYS-BACKUP (PoC 16)")
P("Base de 131 Mo : 1 000 utilisateurs, 2 000 tokens chiffrés, 5 000 workflows, 200 000 exécutions, schéma pg-boss réel "
  "avec 5 000 jobs. Scénario de l'évaluateur : TRUNCATE des tables produit et DROP du schéma pg-boss, puis une seule "
  "commande de restauration. Les 5 candidats restaurent à l'identique (comptes et sommes de contrôle), le token connu se "
  "déchiffre, pg-boss reprend un job restauré, et le token en clair n'apparaît dans aucune sauvegarde.", small)
T([["Candidat", "Config (lignes)", "Sauvegarde", "Taille", "Restauration", "PITR", "Perte au crash (conteneur et volume supprimés)"],
   ["<b>pg_dump -Fc + cron sidecar</b>", "29", "0,9 s", "15,9 Mo", "1,7 s", "non", "écritures depuis le dernier dump (1 h si horaire)"],
   ["pg_dumpall", "29", "1,0 s", "16,4 Mo", "2,2 s", "non", "idem"],
   ["postgres-backup-local", "19", "0,6 s", "18,2 Mo", "3,0 s", "non", "idem"],
   ["pgBackRest 2.60.1", "56", "4,0 s", "55,1 Mo", "3,8 s", "oui", "8,7 s (archive_timeout 20 s)"],
   ["WAL-G 3.0.10", "67", "2,4 s", "82,6 Mo", "3,4 à 10,3 s", "oui", "9,7 s"]],
  [0.22, 0.09, 0.1, 0.09, 0.11, 0.06, 0.33], hl=[1])
VERDICT("pg_dump en format custom par un conteneur cron, vers un dossier hors du conteneur de base, restauré par un seul "
        "script ; perte maximale annoncée = l'intervalle du planning. pgBackRest est la montée en gamme documentée si l'on "
        "veut le PITR (perte de quelques secondes), au prix d'une image dédiée et de l'archivage WAL. Piège mesuré : un "
        "healthcheck " + c("pg_isready") + " par socket Unix déclare la base prête trop tôt sur un volume neuf, il faut le "
        "faire en TCP.")
H2("Métriques et observabilité, SYS-OBS (PoC 17)")
P("Deux instances par mode, scrapées par Prometheus 3.16, Grafana 13 provisionné (6 panneaux), 200 600 exécutions "
  "terminées en base.", small)
T([["Mode", "Total rapporté", "Après redémarrage", "Une seule source", "Latence de scrape"],
   ["<b>@prometheus-io/client, calcul au scrape depuis la table</b>", "200 600", "200 600", "<b>oui</b>", "17 ms (index partiel couvrant)"],
   ["sql_exporter (requêtes SQL, sans code)", "200 600", "200 600", "oui", "≈ 20 ms"],
   ["prom-client, compteurs en mémoire", "120 et 80 par instance", "<b>0</b>", "non", "0,6 ms"],
   ["OpenTelemetry SDK + exporteur Prometheus", "120 et 80 par instance", "<b>0</b>", "non", "0,6 ms"]],
  [0.4, 0.17, 0.15, 0.12, 0.16], hl=[1])
VERDICT("métriques calculées au moment du scrape depuis la table " + c("executions") + " avec @prometheus-io/client "
        "(agrégation " + c("max by") + " sur deux réplicas, sinon " + c("sum") + " double le total), trigger et droits "
        "par colonne qui interdisent de réécrire une exécution terminée (10 tests sur 10). Les compteurs en mémoire "
        "divergent entre réplicas et repartent de zéro : ils violent l'exigence « une seule source ». Écartés aussi sur recherche : VictoriaMetrics (gain de RAM inutile ici) et SigNoz (ClickHouse, licence mixte).")
T([["Couche", "Retenu", "Écartés et raison"],
   ["CI/CD + registre", "GitHub Actions + GHCR (images taguées par SHA)", "GitLab CI (équivalent, autre forge) ; Woodpecker (auto-hébergé) ; Jenkins (auto-hébergé, plugins à maintenir) ; Docker Hub (compte séparé)"],
   ["Release", "Workflow sur tag + git-cliff 2.14", "release-please (c'est la PR qui crée le tag, l'inverse du sujet) ; semantic-release (sans relecture) ; changesets (pour paquets npm) ; manuelle"],
   ["Orchestration", "Docker Compose + kind 0.33 (SYS-K8S)", "k3d (rien depuis 6 mois) ; minikube (plus lourd) ; Nomad (licence non OSI) ; Swarm (ne satisfait pas SYS-K8S)"],
   ["Observabilité", "Prometheus 3.16 + Grafana 13.3 provisionné, @prometheus-io/client 0.16, pino 10 / nestjs-pino 5", "prom-client (déprécié) ; VictoriaMetrics (gain inutile ici) ; SigNoz (ClickHouse, licence mixte) ; winston (rien depuis un an)"],
   ["Monorepo", "pnpm 12.25 workspaces + Turborepo 2.11", "npm et Yarn node-modules (laissent passer les imports non déclarés, PoC 15) ; Yarn PnP (Metro échoue) ; Bun (2× plus lent sur réseau) ; Nx (équivalent, 7× plus lent en cache)"],
   ["Lint / format", "ESLint 10 + typescript-eslint + Prettier 3.10, oxlint en pré-commit", "Biome (bruit, parsing des décorateurs NestJS) ; oxlint --type-aware seul (jeune) ; oxfmt ; formateur Biome à la place de Prettier (97 % compatible, diffs parasites)"]],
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
   ["SEC-SSRF", "safeFetch sur undici : vérification dans le lookup, redirections revalidées, 5 s / 1 Mio, refus journalisés", "PoC 14"],
   ["SYS-OBS", "Table des exécutions, métriques au scrape, trigger d'immuabilité, Grafana provisionné", "PoC 17"],
   ["SYS-BACKUP", "pg_dump -Fc par un conteneur cron, script de restauration unique ; pgBackRest pour le PITR", "PoC 16"],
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
   ["Build Expo lourd (4 min à froid, ~5,6 Gio de pic)", "Faible à moyenne", "Cache Gradle en CI (rebuild 60 s), une seule ABI, machine de build ≥ 8 Go"],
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
   ["SSRF", "request-filtering-agent (recherche)", "safeFetch maison sur undici", "PoC 14 : l'agent est ignoré par fetch et ne borne pas une cible lente"],
   ["Release", "non précisé", "git-cliff sur tag (release-please inverse le flux)", "Sujet SYS-RELEASE"],
   ["Outillage", "npm, prom-client", "pnpm + Turborepo, @prometheus-io/client, argon2id", "Recherche"]],
  [0.14, 0.24, 0.32, 0.3])

# ---------------------------------------------------------------- 17 limites
H1("Limites et points non vérifiés")
B("Toutes les mesures viennent d'une seule machine (16 CPU, 16 Go). Les PoC 01 à 13 ont été remesurés un par un, "
  "machine au repos ; chaque " + c("run.sh") + " permet de les rejouer ailleurs.",
  "PoC 19 : émulateur Android 16, pas un téléphone physique ; la parole TalkBack est capturée depuis ses journaux, sans "
  "enregistrer l'audio ; navigation au clavier, pas aux gestes tactiles ; un seul run.",
  "Non testé : compatibilité Metro/Expo réelle du client Orval (vérifiée par "
  "compilation sans DOM seulement).",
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
   ["poc/13-token-encryption", "./run.sh", "≈ 15 s à 3 min"],
   ["poc/14-ssrf-protection", "./run.sh (namespace réseau non privilégié)", "≈ 1 min 30"],
   ["poc/15-monorepo-tooling", "./run.sh (ou ./run.sh lint)", "≈ 12 min"],
   ["poc/16-backup-restore", "./run.sh", "≈ 5 min 30"],
   ["poc/17-metrics-observability", "./run.sh", "≈ 40 s à 2 min"],
   ["poc/18-durable-execution", "./run.sh", "≤ 20 min"],
   ["poc/19-android-runtime-a11y", "./run.sh (KVM requis)", "≈ 12 min + image de 9,5 Go"],
   ["poc/_rerun", "./run_all.sh (PoC 01 à 13 sauf 10, un par un)", "≈ 45 min"]],
  [0.35, 0.4, 0.25])
P("Ce document est généré par " + c("python3 docs/stack/build_pdf.py AREA_choix_stack_final.pdf") + ".", tiny)

doc.build(S)
print("ok", OUT)
