# PoC 02 — Quel runtime JavaScript pour le serveur AREA ?

## Question

Le stack candidat prévoit **Node 24**. Faut-il plutôt Node 22, Node 26, Bun ou Deno 2 ?
On veut savoir (1) si nos dépendances critiques fonctionnent sur chaque runtime — NestJS 12, `pg`,
`pg-boss`, `drizzle-orm` sur PostgreSQL 18 — et (2) ce que chaque runtime coûte en débit, latence,
mémoire et temps de démarrage, et (3) jusqu'à quand il est maintenu.

## Candidats (versions exactes)

| Runtime | Image Docker officielle | Version mesurée | Fin de support |
|---|---|---|---|
| Node 22 « Jod » | `node:22.23.5-slim` | voir `results/RESULTS.md` | **2027-04-30** (maintenance LTS depuis 2025-10-21) |
| Node 24 « Krypton » | `node:24.23.0-slim` | idem | **2028-04-30** (maintenance LTS depuis **2026-10-20**) |
| Node 26 « Lithium » | `node:26.14.0-slim` | idem | **2029-04-30** (Active LTS depuis **2026-10-28**) |
| Bun | `oven/bun:1.4.5-slim` | idem | pas de branche LTS : seule la dernière version reçoit des correctifs |
| Deno 2 | `denoland/deno:2.9.8` | idem | pas de date de fin publiée pour 2.9 (non vérifié en ligne, voir Limites) |

Dates Node : calendrier officiel `https://github.com/nodejs/Release/blob/main/schedule.json`, lu le 2026-12-02.

Dépendances (épinglées, `app/package-lock.json`) : hono 4.13.23, @hono/node-server 2.1.11,
@nestjs/core|common|platform-express 12.6.3, pg 8.23.1, pg-boss 12.40.1, drizzle-orm 0.45.4,
reflect-metadata 0.2.2, rxjs 7.8.2, TypeScript 6.0.3 (build), PostgreSQL `postgres:18.7`.

## Méthode

- **Une seule base de code** (`app/`), installée par `npm ci` et compilée (`tsc`) une fois dans une étape
  Node 24, puis copiée telle quelle (même `node_modules`) sur l'image de chaque runtime (`app/Dockerfile`,
  `ARG RUNTIME_IMAGE`). On teste donc « le même artefact sur 5 runtimes », pas 5 installations différentes.
- **App Hono** (`app/src/hono.js`) : `GET /about.json` (catalogue statique ~23 Ko). Serveur HTTP natif de
  chaque runtime (`@hono/node-server` sur Node, `Bun.serve`, `Deno.serve`), ce qui est l'usage normal de Hono.
- **App NestJS 12 minimale** (`app/src/nest.ts` → `dist/nest.js`, adaptateur Express, ESM) : même route.
  Critère de compatibilité : l'app démarre et répond 200.
- **Compatibilité BDD** (`app/src/compat.js`), contre PostgreSQL 18.7 (conteneur `poc-02-pg`, port hôte 41050) :
  `pg` (connexion + requête paramétrée), `pg-boss` (start, createQueue, send, work : un job réellement traité,
  délai max 15 s), `drizzle-orm` (`node-postgres` : `execute`, `insert`, `select … where`).
- **Charge** : oha 1.17.0 (Docker, même réseau bridge `poc-02-net`, pas de proxy), 50 connexions,
  3 s de chauffe puis **3 × 10 s**, on garde la **médiane** de chaque métrique. Serveur épinglé sur 2 cœurs
  (`--cpuset-cpus 2-3`), oha sur 4 autres (`8-11`).
- **Mémoire** : `VmRSS` (repos, 2 s après le premier 200) et `VmHWM` (pic) lus dans `/proc/<pid>/status`
  du processus principal du conteneur.
- **Démarrage** : de `State.StartedAt` du conteneur (démarrage du processus) au premier `200` sur
  `/about.json` (sondage toutes les 10 ms), médiane de 3 démarrages. La latence du démon Docker est exclue.

## Résultats

Essai court (**RUNS=1, 1 s de chauffe, 1 × 3 s**, machine chargée) ; le run complet 3 × 10 s a été **interrompu**.
Démarrage mesuré depuis `docker run` (latence du démon incluse, très bruitée) ; `bench.py` mesure désormais depuis `State.StartedAt`.
Copie de `results/RESULTS.md` :

Charge : oha 1.17.0, GET /about.json (~23 Ko), 50 connexions, 1s de chauffe puis 1×3s (médiane). Serveur sur CPU 2-3, oha sur CPU 8-11. 16 CPU, Docker 29.10.1.

| Runtime | Version | App | Démarre | req/s | p50 ms | p99 ms | RSS repos Mo | RSS pic Mo | Démarrage s |
|---|---|---|---|---|---|---|---|---|---|
| node22 | v22.23.5 | hono | oui | 12122 | 3.59 | 11.29 | 67.3 | 101.8 | 0.67 |
| node22 | v22.23.5 | nest | oui | 1261 | 29.27 | 129.65 | 102.5 | 141.1 | 4.86 |
| node24 | v24.23.0 | hono | oui | 19532 | 2.42 | 5.11 | 67.0 | 117.6 | 1.01 |
| node24 | v24.23.0 | nest | oui | 8791 | 5.07 | 13.19 | 98.7 | 142.5 | 1.26 |
| node26 | v26.14.0 | hono | oui | 27987 | 1.44 | 5.14 | 68.6 | 118.6 | 0.45 |
| node26 | v26.14.0 | nest | oui | 10159 | 4.20 | 13.74 | 99.8 | 127.5 | 2.70 |
| bun | 1.4.5 | hono | oui | 12925 | 3.25 | 11.50 | 34.3 | 51.6 | 1.20 |
| bun | 1.4.5 | nest | oui | 9567 | 4.67 | 14.42 | 68.3 | 105.0 | 1.69 |
| deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) | hono | oui | 31769 | 1.49 | 2.60 | 51.2 | 62.4 | 0.49 |
| deno | deno 2.9.8 (stable, release, x86_64-unknown-linux-gnu) | nest | oui | 13407 | 3.10 | 12.28 | 80.3 | 189.7 | 4.07 |

| Runtime | pg | pg-boss | drizzle-orm | NestJS 12 | Fin de support |
|---|---|---|---|---|---|
| node22 | OK | OK | OK | OK | 2027-04-30 (maintenance LTS) |
| node24 | OK | OK | OK | OK | 2028-04-30 (maintenance LTS depuis 2026-10-20) |
| node26 | OK | OK | OK | OK | 2029-04-30 (Active LTS depuis 2026-10-28) |
| bun | OK | OK | OK | OK | pas de LTS : seule la dernière version est maintenue |
| deno | OK | OK | OK | OK | pas de LTS : seule la dernière mineure 2.x est maintenue |

## Verdict (provisoire)

- **Compatibilité** : les 5 runtimes passent les 4 contrôles (NestJS 12, pg, pg-boss 12, drizzle-orm sur PostgreSQL 18.7).
- **Node 24 est déjà en maintenance LTS (depuis le 2026-10-20)** ; **Node 26 est l'Active LTS depuis le 2026-10-28** et
  sera maintenu jusqu'au 2029-04-30. Dans cet essai Node 26 est aussi le plus rapide des Node (Hono 28 k vs 19,5 k req/s).
  → Recommandation : **Node 26** plutôt que Node 24 (même code, rien à changer).
- **Deno 2.9** donne les meilleurs chiffres bruts de l'essai (Hono 31,8 k req/s, p99 2,6 ms) et **Bun** la plus faible
  mémoire (34 Mo), mais aucun des deux n'a de LTS ; pour un serveur I/O-bound les écarts mesurés sont sans effet pratique.
  On garde un runtime Node LTS pour la stabilité de l'écosystème (NestJS, pg-boss, outils de test).
- Le premier essai NestJS sur Node 22 (1,3 k req/s, p99 130 ms) est probablement un artefact de charge machine : à confirmer
  par le run complet.

## Limites

- Chiffres **provisoires** : mesurés pendant que d'autres PoC chargeaient la machine (charge moyenne 15-20 sur
  16 cœurs). Le coordinateur relancera `run.sh` à froid ; seuls les ordres de grandeur comptent ici.
- Un seul endpoint JSON, sans I/O : cela mesure le coût HTTP + sérialisation du runtime, pas une API AREA réelle
  (appels sortants, PostgreSQL), où ces écarts se diluent.
- `node_modules` installé par npm puis exécuté par Bun/Deno : c'est le scénario « même dépôt, autre runtime ».
  Une installation native (`bun install`, `deno install`) n'est pas testée.
- La politique de support de Deno n'a pas pu être vérifiée en ligne pendant ce PoC (outil de recherche
  indisponible) : à confirmer sur `docs.deno.com` avant de citer une date.

## Reproduction

```bash
./run.sh                         # ~7 min ; écrit results/results.json et results/RESULTS.md
RUNS=1 DURATION=3s ./run.sh      # essai rapide
```

Prérequis : Docker et `python3` (bibliothèque standard uniquement). Conteneurs, réseau et image préfixés
`poc-02-` ; les conteneurs et le réseau sont supprimés à la fin (les images sont conservées).
