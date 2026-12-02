# PoC 18 : moteurs d'exécution durable face à pg-boss

## Question

Pour l'exécution en arrière-plan d'AREA, un moteur d'exécution durable (Temporal, DBOS, Inngest, Hatchet) apporte-t-il assez par rapport à pg-boss (retenu au PoC 05) pour justifier de remplacer le moteur de workflows que l'équipe doit concevoir et défendre ?

Exigences visées : ENG-ASYNC (worker séparé, arrêt / file remplie / redémarrage sans perte, capacité par configuration), ENG-RETRY (retries bornés à délais croissants, sans broker obligatoire, dead-letter inspectable, rejeu), AI-REVIEW (un nœud de revue humaine suspend le run, survit à un redémarrage, expire après un délai configurable, 1 min chez l'évaluateur), SYS-K8S (plusieurs réplicas). Le sujet note le moteur écrit par l'équipe : un outil qui le remplace est un coût, mesuré quand même.

## Candidats et versions exactes

| Candidat | Versions | Licence |
|---|---|---|
| pg-boss + mini-moteur maison (référence) | pg-boss 12.40.1, pg 8.23.1, PostgreSQL 18.7 (`postgres:18.7`) | MIT |
| DBOS Transact | `@dbos-inc/dbos-sdk` 5.7.0 (bibliothèque), PostgreSQL 18.7 | MIT |
| Temporal | `@temporalio/client`/`worker`/`workflow` 1.27.0, `temporalio/temporal:1.10.1` (`temporal server start-dev`, SQLite sur volume) | MIT |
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
- (g) 2000 workflows à 2 étapes triviales, débit et latence démarrage→fin (p50/p99), plafond 150 s.
- (h) Run AREA trigger → condition → 2 réactions (parallèles), condition vraie et fausse ; lignes de code (`src/<candidat>/area.js`, hors lignes vides/commentaires).

## Résultats

Chiffres réels, détail dans [`results/RESULTS.md`](results/RESULTS.md) et `results/results.json`. **Provenance** : la machine s'est mise en veille deux fois pendant le run complet de 17:03 UTC (Temporal (e) a duré 1 h 50) ; le run suivant (19:15 UTC, veille bloquée par `systemd-inhibit`) a été arrêté pendant Temporal (g) pour tenir le délai. pg-boss, DBOS et Temporal (a)…(h) viennent du run de 19:15 ; Inngest et Hatchet du run complet de 17:03 (exécutés après les mises en veille), transcrits depuis son rapport. Machine partagée avec d'autres agents : les débits varient (pg-boss 48 à 81 workflows/s, DBOS 79 à 189 selon le run).

| | pg-boss + moteur maison | DBOS | Temporal | Inngest | Hatchet |
|---|---|---|---|---|---|
| (a) démarrage dans la transaction applicative | **oui**, pas d'orphelin | **oui** (`enqueueInTransaction`), pas d'orphelin | non : orphelin | non : orphelin | non : orphelin |
| (b) reprise après SIGKILL par un autre worker | 14,1 s | **jamais en 60 s** ; 3,5 s par le même `executorID` | 10,4 s | **non en 60 s**, reprise à 167 s, run non terminé à la fin | 46,3 s |
| (b) step1 ré-exécuté ? | non | non | non | non | non |
| (c) 200 workflows après redémarrage | 200/200, 0 doublon, 1,6 s | 200/200, 0 doublon, 1,5 s | 200/200, 0 doublon, **87 s** | 200/200, 0 doublon, 9,2 s | 200/200, 0 doublon, 15,3 s |
| (d) délais observés (ms) | 1502 / 2501 | 1002 / 2003 | 1110 / 2045 | **18 037 / 56 106** (non réglable) | 2478 / 5071 |
| (d) échec terminal + rejeu | dead-letter + `redrive` | statut `ERROR` + `forkWorkflow` | `FAILED` + `resetWorkflowExecution` | `Failed` ; rejeu = renvoi de l'événement | `FAILED` + `runs.replay` |
| (e) signal → reprise après redémarrage | 21 ms, valeur reçue | 17 ms, valeur reçue | 767 ms, valeur reçue | 631 ms, valeur reçue | **50,9 s**, valeur reçue |
| (e) expiration (attendue 60 s), statut | 60,1 s, terminé « expired » | 60 s, terminé « expired » | 60,4 s, terminé « expired » | 60,1 s, terminé | **70,8 s**, terminé |
| (g) workflows/s, p50 / p99 | 48, 1,1 s / 2,5 s (81 au run de 17:03) | 79, 8,9 s / 18,2 s (189 au run de 17:03) | **échec** : ~4 workflows/s avec SQLite fichier (voir ci-dessous) | 31, 34,9 s / 64,4 s | **10**, 1754/2000 en 150 s, p50 94,6 s |
| (f) conteneurs en plus | 0 | 0 | 1 (182 Mo) | 2 (302 + 176 Mo) | 1 (320 Mo) |
| (f) RAM moteur repos → pic (Mio) | PG 110 → 248 | PG 55 → 131 | serveur 96 → ? | inngest 57 → 226, valkey 19 → 36, PG 64 → 200 | hatchet 99 → 454, PG 201 → **1294** |
| (f) RAM worker repos → pic (Mio) | 80 → 155 | 74 → 145 | 184 → ? | 121 → 322 | 157 → 234 |
| (f) moteur prêt / worker prêt (ms) | 710 / 1073 | 3056 / 1108 | 7763 / 3740 | 5320 / 2201 | 15 851 / 3333 |
| (h) lignes du run AREA | 13 **+ 80 de moteur maison** | 11 | 8 | 9 | 13 |

Temporal (g) : le serveur de dev persiste dans un fichier SQLite ; sur ce disque chargé il plafonne à ~4 workflows/s (c) : 200 en 87 s). Mesure complémentaire hors `run.sh` (`src/bench-temporal.js`, `results/temporal-inmemory-bench.json`) : même test avec SQLite **en mémoire** (non durable, donc inutilisable pour (e)) : 2000 workflows en 17,2 s, **116 workflows/s**. Un Temporal de production demande PostgreSQL/Cassandra et plusieurs services (frontend, history, matching, worker), non mesuré ici.

Ce que l'outil prend en charge pour (h) : DBOS, Temporal, Inngest et Hatchet mémorisent les étapes, gèrent retries, attente de signal avec délai, reprise et rejeu ; l'AREA tient en 8 à 13 lignes. Avec pg-boss, ces mécanismes sont les 80 lignes de `engine.js` (mémorisation d'étape, jointure des réactions parallèles, attente/signal/timeout), c'est-à-dire **le moteur que le sujet demande à l'équipe d'écrire et de défendre**.

Bug trouvé dans notre harnais pendant le développement (corrigé) : chez Inngest, l'événement de signal portait le même nom que le déclencheur de la fonction et démarrait un second run ; l'événement de décision s'appelle maintenant `area/review.decision`.

## Verdict pour AREA

**pg-boss 12 + moteur maison reste le choix.** C'est le seul candidat, avec DBOS, qui passe tous les tests (a)…(h) ; il démarre le run dans la transaction de dédup (pas d'outbox), reprend un crash avec un autre pod (SYS-K8S), tient la revue humaine (signal en 21 ms, expiration à 60,1 s distinguée d'un échec, après redémarrage de PostgreSQL et du worker), sans conteneur en plus. Le coût, 80 lignes de moteur, est précisément la partie notée : on l'écrit et on la défend.

- **DBOS** est techniquement le meilleur remplaçant (atomicité native, 0 conteneur, délais exacts, rejeu par `forkWorkflow`) mais il **remplace le moteur** noté, et sa reprise après crash dépend de l'identité du processus : un pod tué avec un nom aléatoire (Deployment) ne voit **jamais** ses workflows repris sans relancer le même `executorID` ou un service externe (Conductor). En Kubernetes il faudrait un StatefulSet ou de l'outillage maison.
- **Temporal** : modèle le plus mûr (reprise 10,4 s, reset natif) mais dual write (outbox à écrire), un serveur de plus, et en mode dev durable le débit s'effondre ; la production exige une base et plusieurs services.
- **Inngest** : écarté. Dual write, 2 conteneurs, licence serveur SSPL, backoff non réglable (18 s puis 56 s), et une étape interrompue par un crash n'est reprise qu'après ~167 s.
- **Hatchet** : écarté. Dual write, reprise après crash à 46 s, signal traité 51 s après le redémarrage du moteur, expiration à 70,8 s au lieu de 60 s, débit 10 workflows/s et PostgreSQL à 1,3 Gio en charge.

À reprendre de ces outils dans notre moteur : clé d'idempotence = id du run (Temporal/DBOS), statut d'expiration distinct de l'échec, rejeu à partir d'une étape (`forkWorkflow`).

## Limites

- Résultats fusionnés de deux runs (voir Provenance) ; Temporal (g) non mesuré dans `run.sh` ; machine partagée et chargée (variations ×2 de débit entre runs), disque réel sans tmpfs (fsync à chaque commit, contrairement au PoC 05).
- Un seul processus worker, concurrence 20, étapes triviales ; pas de test multi-réplica simultané ni de perte de PostgreSQL/Valkey eux-mêmes.
- Délais de détection laissés aux défauts sauf pg-boss (heartbeat 10 s) et Temporal (startToClose 10 s) ; Hatchet et Inngest ont peut-être des réglages de bail plus courts, non explorés.
- Inngest : rejeu par renvoi de l'événement (pas d'API de rejeu utilisée en auto-hébergé) ; statut/sortie lus via `/v1/events/{id}/runs`.
- DBOS : intervalle de polling de la file abaissé à 100 ms (défaut 1 s) ; `DBOS.migrate` appelé par le client.
- Restate non testé.

## Reproduction

```bash
./run.sh   # npm ci, docker compose pull, tests, results/, docker compose down -v (≈ 21 min, sommeil bloqué par systemd-inhibit)
CANDIDATES=pgboss,dbos TESTS=abcdh REVIEW_S=15 N_G=200 ./run.sh   # sous-ensemble rapide
# Temporal en mémoire (mesure complémentaire) :
docker run -d --rm --name poc-18-temporal-mem -p 127.0.0.1:50020:7233 temporalio/temporal:1.10.1 server start-dev --ip 0.0.0.0
docker compose up -d --wait postgres && N=2000 node src/bench-temporal.js
```

Prérequis : Docker, Node ≥ 22. Ports hôte 50010 (PostgreSQL), 50020/50021 (Temporal), 50040/50041/50042 (Inngest, Valkey), 50060/50061 (Hatchet).
