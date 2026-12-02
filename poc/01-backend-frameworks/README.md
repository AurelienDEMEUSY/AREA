# PoC 01 — Quel framework serveur pour AREA ?

## Question

Le stack candidat est **NestJS 12 sur Node 24 avec Zod (nestjs-zod)**. Est-ce le bon choix face aux
alternatives TypeScript (Fastify, Hono, Express, AdonisJS, Elysia) et hors JavaScript (FastAPI, Go, Spring,
ASP.NET Core, Rust) ? Le sujet AREA exige surtout un **contrat** : une description OpenAPI du serveur,
erreurs comprises, avec un test qui échoue en cas de dérive ; puis des workflows, des hooks, OAuth2/OIDC et des
connecteurs extensibles. On compare donc la performance brute **et** ce que chaque framework donne pour ce contrat.

## Candidats (versions exactes)

| Dossier | Framework | Runtime / image | Validation → OpenAPI |
|---|---|---|---|
| `nest-express` | NestJS 12.6.3 + @nestjs/platform-express 12.6.3 | `node:24.23.0-slim` | nestjs-zod 5.6.0 + Zod 4.6.7 → @nestjs/swagger 12.1.3 |
| `nest-fastify` | NestJS 12.6.3 + @nestjs/platform-fastify 12.6.3 | `node:24.23.0-slim` | idem |
| `fastify` | Fastify 5.12.8 | `node:24.23.0-slim` | TypeBox 1.4.7 + @fastify/type-provider-typebox 6.3.0 → @fastify/swagger 9.9.5 |
| `hono` | Hono 4.13.23 + @hono/node-server 2.1.11 | `node:24.23.0-slim` | Zod 4.6.7 → @hono/zod-openapi 1.6.3 |
| `express` | Express 5.3.0 | `node:24.23.0-slim` | Zod 4.6.7 → zod-openapi 6.0.3 (document écrit à la main) |
| `adonis` | AdonisJS 7.7.2 (starter `api` de create-adonisjs 3.4.1) | `node:24.23.0-slim` | VineJS 4.4.0 → **aucun générateur officiel** |
| `elysia` | Elysia 1.4.32 | `oven/bun:1.4.5-slim` | `t` (TypeBox 0.34.52) → @elysiajs/openapi 1.4.17 |
| `fastapi` | FastAPI 0.165.0, Starlette 1.10.0, uvicorn 0.55.0 (uvloop, httptools) | `python:3.14.10-slim` | Pydantic 2.14.4 |
| `go-huma` | Huma 2.41.0 (adaptateur net/http) | `golang:1.27.4` → distroless static | tags de struct |
| `spring` | Spring Boot 4.2.0 (webmvc, Tomcat) | `maven:3.9.16-eclipse-temurin-25` → `eclipse-temurin:25.0.5.1_2-jre` | Jakarta Validation → springdoc-openapi 3.2.1 |
| `aspnet` | ASP.NET Core 11.0 minimal API | `dotnet/sdk:11.0.100` → `dotnet/aspnet:11.0.0` | DataAnnotations + `AddValidation()` → Microsoft.AspNetCore.OpenApi 11.0.0 |
| `rust-axum` | Axum 0.8.9, Tokio 1.54.1 | `rust:1.100.1-slim` → `debian:trixie-slim` | validator 0.21.0 + utoipa 6.0.0 / utoipa-axum 0.3.0 |

Toutes les dépendances sont épinglées (versions exactes + lockfile : `package-lock.json`, `bun.lock`,
`requirements.txt` gelé, `go.sum`, `Cargo.lock`, parent Maven fixé, `PackageReference` fixé).

## API implémentée (identique partout)

- `GET /about.json` : catalogue statique (~23 Ko, `shared/about.json`, généré par `shared/gen-about.py`),
  chargé au démarrage puis sérialisé à chaque requête par le framework.
- `POST /workflows` : corps `{ name: string 1..100, nodes: [1..20] de { id: string ≥1, type: trigger|reaction|condition, params: object } }`.
  `201` + objet créé (avec `id` UUID) ou `400` + erreur structurée listant les champs fautifs.
- `GET /openapi.json` : généré par l'outillage idiomatique du framework. **On ne déclare jamais la réponse 400 à la main**,
  pour mesurer ce que l'outil documente tout seul.

## Méthode

`run.sh` → `bench.py` (Python, bibliothèque standard) :

1. **Build** de chaque image (`candidates/<c>/Dockerfile`, contexte = ce dossier), 4 en parallèle. Un échec est enregistré avec son erreur.
2. **Démarrage à froid** : de `State.StartedAt` du conteneur (lancement du processus) au premier `200` sur `/about.json`,
   sondé toutes les 10 ms ; médiane de 3 démarrages. La latence du démon Docker est exclue.
3. **Test de contrat** : `GET /about.json` = 200 ; `POST` valide = 201 avec `id` ; `POST` invalide = 400 et le corps cite `name` et `nodes` ;
   `GET /openapi.json` = 200, puis lecture des codes de réponse documentés pour `POST /workflows`.
4. **Mémoire** : `VmRSS` au repos (2 s après le test) et `VmHWM` (pic) après la charge, lus dans `/proc/<pid>/status` du processus principal.
5. **Charge** : oha 1.17.0 dans Docker, sur le même réseau bridge (`poc-01-net`, pas de docker-proxy), 50 connexions,
   **3 s de chauffe puis 3 × 10 s**, médiane de chaque métrique ; même outil pour tous. Serveur épinglé sur
   **2 cœurs** (`--cpuset-cpus 2-3`), oha sur 4 autres (`8-11`). Node, Bun et Python n'utilisent qu'un cœur pour le JS/Python ;
   Go, Java, .NET et Rust peuvent utiliser les deux : c'est le comportement réel sur une petite VM à 2 vCPU.
6. **Dépendances / taille d'installation** (calculées dans l'étape de build, fichier `/meta.json` de l'image) :
   paquets dans `node_modules` de production (Node/Bun), `*.dist-info` (Python), modules Go compilés, crates `cargo tree`,
   JAR de `BOOT-INF/lib` (Spring), paquets NuGet transitifs (.NET). La « taille » est celle de ce répertoire de dépendances.
7. **LOC** : lignes non vides des fichiers écrits à la main (liste dans `bench.py`), hors fichiers générés et hors squelette du starter Adonis.
8. **Source unique** et **DI/modules** : lus dans le code, pas mesurés (justification ci-dessous).

## Résultats

Voir `results/RESULTS.md` (run complet **interrompu** ; seuls Hono et Huma ont été chargés, en essai court 1 × 3 s).

Ce qui est établi :

- **Contrat** : les 12 candidats implémentent l'API et renvoient 201 / 400 structuré (smoke tests). Mais **aucun outil ne
  documente le 400 automatiquement** : NestJS + nestjs-zod, Fastify, Hono, Express, Spring/springdoc et ASP.NET Core ne publient
  que `201` ; Huma publie `default` ; **FastAPI publie `422` alors que le serveur renvoie 400 (dérive)** ; Adonis n'a pas d'OpenAPI.
  → Quel que soit le framework, il faut déclarer les erreurs et garder un test de dérive (exigence du sujet).
- **NestJS 12 + nestjs-zod** : fonctionne, mais nestjs-zod 5.6.0 (nov. 2026) déclare encore `@nestjs/common ^10 || ^11` :
  installation uniquement avec `--legacy-peer-deps`. @nestjs/swagger 12.1.3 exige TypeScript ^5.5 || ^6 (pas TS 7).
- **Performance (essai court, machine chargée)** : Hono/Node 24 ≈ 21 k req/s sur GET 23 Ko, Huma/Go ≈ 11 k req/s
  (2 cœurs) ; p99 < 15 ms partout. Go : 9 Mo RSS au repos contre 96 Mo pour Node.

## Verdict (provisoire)

Pour AREA, qui est limité par les I/O (API tierces à 100-500 ms par appel), un écart de quelques milliers de req/s ou de
quelques ms de p99 est négligeable : 10 000 req/s couvrent très largement la charge d'un projet étudiant. Le critère décisif
est le **contrat et la structure** : validation + OpenAPI depuis une seule source, DI/modules pour des connecteurs extensibles,
écosystème OAuth2/files d'attente.

- **NestJS 12 (adaptateur Fastify) + Zod** reste un choix défendable (DI/modules, source unique Zod), **sous réserve** de
  documenter les erreurs à la main et d'accepter un nestjs-zod pas encore officiellement compatible Nest 12.
- **Hono + @hono/zod-openapi** est l'alternative la plus légère (30 LOC, 8 dépendances, source unique), sans DI.
- À écarter pour ce besoin : AdonisJS (pas d'OpenAPI officiel), Express (document OpenAPI écrit à la main), FastAPI
  (dérive 422/400 par défaut + second langage). Go/Spring/.NET/Rust sont solides mais ajoutent un langage au projet.

Les chiffres des 10 autres candidats sont **non mesurés, interrompus** : relancer `./run.sh`.

## Limites

- Chiffres **provisoires** : mesurés pendant que d'autres PoC chargeaient la machine (charge moyenne 15-20 sur 16 cœurs,
  démon Docker lent). Le coordinateur relancera `run.sh` séquentiellement ; seuls les ordres de grandeur comptent ici.
- Charge synthétique sans I/O : aucune base de données ni appel sortant. Pour AREA, la latence est dominée par PostgreSQL
  et les API tierces (100-500 ms par appel Gmail/GitHub/Discord), soit 2 à 3 ordres de grandeur au-dessus des écarts mesurés ici.
- Une seule instance par candidat, sans cluster Node ni réglage JVM/GC : configuration par défaut de chaque framework.
- « Dépendances » et « taille d'installation » ne se comparent qu'au sein d'un même écosystème (un JAR, un module Go et
  un paquet npm n'ont pas la même granularité ; le runtime .NET/ASP.NET est dans l'image de base et n'est pas compté).
- AdonisJS est mesuré avec son **starter API complet** (auth, Lucid, session, shield), ce qu'un projet réel utiliserait ;
  `better-sqlite3` (driver du starter, inutilisé ici) est installé sans script natif (`--ignore-scripts`) faute de binaire précompilé.
- `GET /openapi.json` n'est servi ni par Adonis (pas d'outil officiel ; seule une lib communautaire,
  `@outloud/adonis-openapi` 1.2.3, sans README, existe) : le critère OpenAPI y est donc « absent ».

## Reproduction

```bash
./run.sh                                   # ~15 min avec images en cache, +6-8 min au premier build
CANDIDATES="hono fastify" RUNS=1 DURATION=3s ./run.sh   # essai rapide
```

Prérequis : Docker et `python3`. Ports hôte 41001-41012 (un par candidat, `127.0.0.1` seulement). Conteneurs, réseau
et images préfixés `poc-01-` ; conteneurs et réseau supprimés en fin de script, images conservées.
Résultats : `results/results.json` (toutes les mesures, y compris chaque run) et `results/RESULTS.md`.
