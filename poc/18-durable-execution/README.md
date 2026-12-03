# PoC 18 : moteurs d'exécution durable face à pg-boss

## Question

Pour l'exécution en arrière-plan d'AREA, un moteur d'exécution durable (Temporal, DBOS, Inngest, Hatchet) apporte-t-il assez par rapport à pg-boss (retenu au PoC 05) pour justifier de remplacer le moteur de workflows que l'équipe doit concevoir et défendre ?

Exigences visées : ENG-ASYNC (worker séparé, arrêt / file remplie / redémarrage sans perte, capacité par configuration), ENG-RETRY (retries bornés à délais croissants, sans broker obligatoire, dead-letter inspectable, rejeu), AI-REVIEW (un nœud de revue humaine suspend le run, survit à un redémarrage, expire après un délai configurable, 1 min chez l'évaluateur), SYS-K8S (plusieurs réplicas). Le sujet note le moteur écrit par l'équipe : un outil qui le remplace est un coût, mesuré quand même.

## Candidats et versions exactes

| Candidat | Versions | Licence |
|---|---|---|
| pg-boss + mini-moteur maison (référence) | pg-boss 12.40.1, pg 8.23.1, PostgreSQL 18.7 (`postgres:18.7`) | MIT |
| DBOS Transact | `@dbos-inc/dbos-sdk` 5.7.0 (bibliothèque), PostgreSQL 18.7 | MIT |
| Temporal | `@temporalio/client`/`worker`/`workflow` 1.27.0, `temporalio/server:1.32.2` (frontend, history, matching et worker dans un processus) sur PostgreSQL 18.7 (`DB=postgres12`, bases `temporal` et `temporal_visibility`), schéma créé par `temporalio/admin-tools:1.32.2` (conteneur ponctuel), comme le compose officiel `temporalio/samples-server` | MIT |
| Inngest (auto-hébergé) | `inngest` 4.27.0 (mode `connect`), `inngest/inngest:v1.53.0` (`inngest start`) + `valkey/valkey:9.2.1` + PostgreSQL 18.7 | SDK Apache-2.0 ; serveur SSPL-1.0 avec « Apache 2.0 Future License » (DOSP) |
| Hatchet | `@hatchet-dev/typescript-sdk` 1.49.2, `ghcr.io/hatchet-dev/hatchet/hatchet-lite:v0.122.0` (file de messages PostgreSQL) | MIT |
| Restate (optionnel) | non testé (temps) ; serveur sous BSL 1.1 (licence vérifiée sur le dépôt `restatedev/restate`), SDK MIT | — |

Node 24.22.3, Docker 29, 16 CPU, 16 Go RAM. Ports 50010 à 50061, conteneurs/volumes/réseau `poc-18-*`.

## Méthode

`src/run.js` démarre, pour chaque candidat, **uniquement ses conteneurs** (profils compose) après un redémarrage de PostgreSQL, puis lance les workers comme **processus séparés** (`src/worker.js`, `fork`, tués par SIGKILL au besoin). Toutes les étapes ont le même corps (`src/steps.js`) et écrivent dans la table applicative `execlog` : doublons et délais se lisent dans PostgreSQL, quel que soit le moteur. Workflow de base « two » : step1 puis step2. Un processus worker, concurrence 20. Chaque moteur a un adaptateur client (`src/<candidat>/client.js`) et un worker (`src/<candidat>/worker.js`).

Pour pg-boss, le « workflow » est un mini-moteur maison (`src/pgboss/engine.js`, 80 lignes) : une ligne `wf_runs` par run, une étape = un job ; le résultat de l'étape, l'état du run et l'enqueue de l'étape suivante sont commités dans **une** transaction (option `db` de `boss.send`), un job redélivré pour une étape déjà enregistrée est ignoré ; attente humaine = statut `waiting` + job différé de timeout, le signal et le timeout passent par une mise à jour conditionnelle (pas de course).

- (a) INSERT de la ligne applicative (dédup) + démarrage du workflow dans la même transaction, ROLLBACK : un workflow tourne-t-il quand même (orphelin) ? Contrôle positif avec COMMIT.
- (b) step2 dure 3 s ; le worker est tué (SIGKILL) pendant step2, un worker d'une **autre identité** démarre aussitôt (pod de Deployment). On mesure le délai jusqu'à la ré-exécution, les exécutions de step1/step2. Si rien en 60 s et que le moteur reprend par identité (DBOS), on relance un worker avec l'identité tuée. Réglages : `heartbeatSeconds: 10` (pg-boss), `startToCloseTimeout: 10s` (Temporal), défauts ailleurs.
- (c) Arrêt propre du worker, 200 workflows démarrés, redémarrage : tous terminés, une fois ?
- (d) Étape qui échoue 2 fois puis réussit (3 tentatives, base 1 s, facteur 2 quand c'est configurable) : délais observés. Étape toujours en échec : échec terminal visible par l'API du moteur, « correction » (ligne `flags`), rejeu par l'outil natif.
- (e) Revue humaine : deux runs attendent un signal avec délai de 60 s ; pendant l'attente, SIGKILL du worker **et** redémarrage du conteneur à état du moteur (PostgreSQL pour pg-boss/DBOS, serveur Temporal/Inngest/Hatchet) ; à ~20 s, le premier run reçoit la valeur éditée « edited-by-human », le second doit expirer vers 60 s avec un statut distinct d'un échec.
- (f) Empreinte : conteneurs en plus, taille des images, RAM (`docker stats` + RSS du worker) au repos et en pic pendant (g), temps de démarrage, licence.
- (g) 2000 workflows à 2 étapes triviales, débit et latence démarrage→fin (p50/p99), plafond 600 s par run, **3 runs** par candidat sur les mêmes conteneurs (même concurrence de worker, 20) : on donne la médiane et le min-max du débit, la médiane des p50/p99. `/proc/loadavg`, `powerprofilesctl get` et la fréquence CPU moyenne (`/proc/cpuinfo`) sont relevés au début et à la fin de chaque run (`results/RESULTS.md`).
- (h) Run AREA trigger → condition → 2 réactions (parallèles), condition vraie et fausse ; lignes de code (`src/<candidat>/area.js`, hors lignes vides/commentaires).

## Résultats

Chiffres réels, détail dans [`results/RESULTS.md`](results/RESULTS.md) et `results/results.json`. **Provenance** : la machine s'est mise en veille deux fois pendant le run complet de 17:03 UTC ; le run suivant (19:15 UTC, veille bloquée par `systemd-inhibit`) a été arrêté pendant Temporal (g). Les tests (a)…(e), (h) de pg-boss et DBOS viennent du run de 19:15, ceux d'Inngest et Hatchet du run de 17:03. **Reprise du 2 décembre, 21:44 à 22:10 UTC** (`results/run-rerun.log`) : Temporal remesuré entièrement (a)…(h) et (g) sur serveur + PostgreSQL (remplace le serveur de dev SQLite), puis (g) remesuré pour les cinq candidats, 3 runs chacun, à la suite, profil d'énergie `balanced` pendant tous les runs (loadavg 1,0 à 12,2 au départ des runs, CPU moyen 0,9 à 2,6 GHz : machine partagée avec d'autres agents). L'empreinte (f) vient aussi de la reprise.

| | pg-boss + moteur maison | DBOS | Temporal (serveur + PostgreSQL) | Inngest | Hatchet |
|---|---|---|---|---|---|
| (a) démarrage dans la transaction applicative | **oui**, pas d'orphelin | **oui** (`enqueueInTransaction`), pas d'orphelin | non : orphelin | non : orphelin | non : orphelin |
| (b) reprise après SIGKILL par un autre worker | 13,7 s | **jamais en 60 s** ; 4,2 s par le même `executorID` | 10,4 s | **non en 60 s**, reprise à 167 s, run non terminé à la fin | 46,3 s |
| (b) step1 ré-exécuté ? | non | non | non | non | non |
| (c) 200 workflows après redémarrage | 200/200, 0 doublon, 3,2 s | 200/200, 0 doublon, 4,5 s | 200/200, 0 doublon, 5,3 s | 200/200, 0 doublon, 9,2 s | 200/200, 0 doublon, 15,3 s |
| (d) délais observés (ms) | 2037 / 3479 | 1013 / 2038 | 1052 / 2053 | **18 037 / 56 106** (non réglable) | 2478 / 5071 |
| (d) échec terminal + rejeu | dead-letter + `redrive` | statut `ERROR` + `forkWorkflow` | `FAILED` + `resetWorkflowExecution` | `Failed` ; rejeu = renvoi de l'événement | `FAILED` + `runs.replay` |
| (e) signal → reprise après redémarrage | 194 ms, valeur reçue | 133 ms, valeur reçue | 198 ms, valeur reçue | 631 ms, valeur reçue | **50,9 s**, valeur reçue |
| (e) expiration (attendue 60 s), statut | 60,2 s, terminé « expired » | 60,1 s, terminé « expired » | 60,2 s, terminé « expired » | 60,1 s, terminé | **70,8 s**, terminé |
| (g) workflows/s médiane (min-max), p50 / p99 | 44 (42-45), 1,1 s / 3,3 s | **90** (79-97), 9,1 s / 17,7 s | 15 (14-15), 53,8 s / 100,6 s ; 35 (32-38) avec 512 shards | 58 (54-58), 19,8 s / 34,2 s | 12 (9-13), 83,2 s / 149,6 s |
| (g) terminés par run | 2000/2000 ×3 | 2000/2000 ×3 | 2000/2000 ×3 | 2000/2000 ×3 | 2000/2000 ×3 (plafond relevé à 600 s) |
| (f) conteneurs en plus | 0 | 0 | 1 (168 Mo) + 1 ponctuel de schéma (admin-tools, 426 Mo) | 2 (302 + 176 Mo) | 1 (320 Mo) |
| (f) RAM moteur repos → pic (Mio) | PG 112 → 269 | PG 54 → 141 | serveur 80 → 458, PG 153 → 339 | inngest 64 → 257, valkey 13 → 33, PG 45 → 437 | hatchet 75 → **1021**, PG 190 → **1390** |
| (f) RAM worker repos → pic (Mio) | 80 → 213 | 75 → 201 | 187 → 406 | 124 → 339 | 157 → 248 |
| (f) moteur prêt / worker prêt (ms) | 199 / 212 | 2883 / 346 | 9397 / 392 (volume neuf : schéma + namespace) | 3878 / 243 | 6497 / 604 |
| (h) lignes du run AREA | 13 **+ 80 de moteur maison** | 11 | 8 | 9 | 13 |

Temporal : le serveur de dev (`temporal server start-dev`, SQLite fichier) utilisé au départ plafonnait à ~4 workflows/s ((c) : 200 en 87 s, (g) en échec) ; en SQLite **en mémoire** (non durable, `src/bench-temporal.js`, `results/temporal-inmemory-bench.json`) il faisait 116 workflows/s. Il est remplacé par `temporalio/server` sur le PostgreSQL 18.7 du compose, persistance durable comme en production (un seul processus pour les quatre services, pas de réplicas). Avec la configuration par défaut du gabarit (`NUM_HISTORY_SHARDS` = 4) : 15 workflows/s, démarrages limités à 58/s (probablement la sérialisation des écritures sur 4 shards d'historique, non vérifié dans les métriques du serveur). Mesure complémentaire, volume neuf et `TEMPORAL_SHARDS=512` (valeur courante en production ; le nombre de shards est fixé à la création du cluster) : **35 workflows/s** (32-38), p50 23,4 s, p99 48,9 s, démarrages 312/s, serveur 701 Mio en pic (`results/temporal-512-shards.json`, `results/run-temporal-512-shards.log`) ; (a)…(e) n'ont pas été rejoués avec 512 shards. Les tests fonctionnels (b)…(e), (h) passent sur PostgreSQL ; en (e), seul le conteneur du serveur Temporal est redémarré (comme Inngest et Hatchet), pas PostgreSQL.

Hatchet : avec le plafond relevé de 150 s à 600 s, les 2000 workflows se terminent à chacun des 3 runs (l'ancien 1754/2000 venait du plafond) ; le débit reste de 9 à 13 workflows/s.

Ce que l'outil prend en charge pour (h) : DBOS, Temporal, Inngest et Hatchet mémorisent les étapes, gèrent retries, attente de signal avec délai, reprise et rejeu ; l'AREA tient en 8 à 13 lignes. Avec pg-boss, ces mécanismes sont les 80 lignes de `engine.js` (mémorisation d'étape, jointure des réactions parallèles, attente/signal/timeout), c'est-à-dire **le moteur que le sujet demande à l'équipe d'écrire et de défendre**.

Bug trouvé dans notre harnais pendant le développement (corrigé) : chez Inngest, l'événement de signal portait le même nom que le déclencheur de la fonction et démarrait un second run ; l'événement de décision s'appelle maintenant `area/review.decision`.

## Verdict pour AREA

**pg-boss 12 + moteur maison reste le choix ; les nouvelles mesures (Temporal sur PostgreSQL, (g) en 3 runs) ne changent pas le verdict.** C'est le seul candidat, avec DBOS, qui passe tous les tests (a)…(h) ; il démarre le run dans la transaction de dédup (pas d'outbox), reprend un crash avec un autre pod (SYS-K8S), tient la revue humaine (signal en 194 ms, expiration à 60,2 s distinguée d'un échec, après redémarrage de PostgreSQL et du worker), sans conteneur en plus. Le coût, 80 lignes de moteur, est précisément la partie notée : on l'écrit et on la défend.

- **DBOS** est techniquement le meilleur remplaçant (atomicité native, 0 conteneur, délais exacts, rejeu par `forkWorkflow`) mais il **remplace le moteur** noté, et sa reprise après crash dépend de l'identité du processus : un pod tué avec un nom aléatoire (Deployment) ne voit **jamais** ses workflows repris sans relancer le même `executorID` ou un service externe (Conductor). En Kubernetes il faudrait un StatefulSet ou de l'outillage maison.
- **Temporal** : modèle le plus mûr ; sur PostgreSQL il passe (b)…(e) et (h) (reprise 10,4 s, signal 198 ms, expiration 60,2 s, reset natif). Mais dual write (outbox à écrire), un serveur de plus (et un job de schéma), et un débit inférieur à pg-boss sur cette machine : 15 workflows/s par défaut, 35 avec 512 shards, contre 44 ; la production ajoute plusieurs services répliqués.
- **Inngest** : écarté. Dual write, 2 conteneurs, licence serveur SSPL, backoff non réglable (18 s puis 56 s), et une étape interrompue par un crash n'est reprise qu'après ~167 s.
- **Hatchet** : écarté. Dual write, reprise après crash à 46 s, signal traité 51 s après le redémarrage du moteur, expiration à 70,8 s au lieu de 60 s, débit 12 workflows/s (tout se termine, mais p50 83 s) et 1 Gio (Hatchet) + 1,4 Gio (PostgreSQL) en charge.

Débit (g) : DBOS (90 workflows/s) et Inngest (58) dépassent pg-boss (44), qui garde la plus faible latence (p50 1,1 s contre 9,1 s et 19,8 s) ; pour AREA, ce débit couvre largement la charge visée et n'était pas le critère décisif.

À reprendre de ces outils dans notre moteur : clé d'idempotence = id du run (Temporal/DBOS), statut d'expiration distinct de l'échec, rejeu à partir d'une étape (`forkWorkflow`).

## Limites

- Résultats fusionnés de trois sessions (voir Provenance) ; machine partagée et chargée (loadavg jusqu'à 12 pendant (g)), disque réel sans tmpfs (fsync à chaque commit, contrairement au PoC 05). Sur une même session l'écart (max - min) / médiane des 3 runs (g) va de 7 % (pg-boss, Temporal, Inngest) à 20 % (DBOS) et 33 % (Hatchet) ; entre sessions l'écart était plus grand (pg-boss 48 à 81, DBOS 79 à 189 avant la reprise), donc ne comparer que des valeurs de la même session. Les 3 runs (g) d'un candidat tournent sur les mêmes conteneurs, la base grossit d'un run à l'autre.
- Temporal : un seul processus serveur (pas les services séparés et répliqués d'une production), PostgreSQL partagé avec l'application.
- Un seul processus worker, concurrence 20, étapes triviales ; pas de test multi-réplica simultané ni de perte de PostgreSQL/Valkey eux-mêmes.
- Délais de détection laissés aux défauts sauf pg-boss (heartbeat 10 s) et Temporal (startToClose 10 s) ; Hatchet et Inngest ont peut-être des réglages de bail plus courts, non explorés.
- Inngest : rejeu par renvoi de l'événement (pas d'API de rejeu utilisée en auto-hébergé) ; statut/sortie lus via `/v1/events/{id}/runs`.
- DBOS : intervalle de polling de la file abaissé à 100 ms (défaut 1 s) ; `DBOS.migrate` appelé par le client.
- Restate non testé.

## Reproduction

```bash
./run.sh   # npm ci, docker compose pull, tests, results/, docker compose down -v (sommeil bloqué par systemd-inhibit ; durée non chronométrée en entier depuis le passage à 3 runs (g), la reprise seule a duré 25 min)
CANDIDATES=temporal TESTS=abcdheg MERGE=1 ./run.sh   # rejoue un candidat et fusionne dans results.json existant
TEMPORAL_SHARDS=512 CANDIDATES=temporal TESTS=g ./run.sh   # Temporal avec 512 shards (volume neuf) ; sans MERGE=1, results.json est remplacé
CANDIDATES=pgboss,dbos TESTS=abcdh REVIEW_S=15 N_G=200 ./run.sh   # sous-ensemble rapide
# Ancien serveur de dev Temporal en mémoire (mesure complémentaire, hors compose) :
docker run -d --rm --name poc-18-temporal-mem -p 127.0.0.1:50020:7233 temporalio/temporal:1.10.1 server start-dev --ip 0.0.0.0
docker compose up -d --wait postgres && N=2000 node src/bench-temporal.js
```

Prérequis : Docker, Node ≥ 22. Ports hôte 50010 (PostgreSQL), 50020 (Temporal), 50040/50041/50042 (Inngest, Valkey), 50060/50061 (Hatchet).
