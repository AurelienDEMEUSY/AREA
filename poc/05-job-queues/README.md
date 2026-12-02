# PoC 05 : file de jobs et planification pour AREA

## Question

Quelle brique porte le travail asynchrone d'AREA (hooks pollés, webhooks, exécution hors requête, retries + dead-letter + rejeu, nœud de revue humaine qui expire, plusieurs réplicas) ? On **challenge** le choix pressenti pg-boss sur PostgreSQL 18 face aux alternatives.

Exigences du sujet visées : ENG-ASYNC (« an existing broker or job queue carries pending work », worker séparé arrêté / file remplie / redémarré sans perte, capacité par configuration), ENG-RETRY (retries bornés à délais croissants, dead-letter inspectable et rejouable, « retries do not require a broker »), AI-REVIEW (survit à un redémarrage, expire après un délai configurable, 1 min chez l'évaluateur), SYS-K8S (plusieurs réplicas).

## Candidats et versions exactes

| Candidat | Versions | Licence |
|---|---|---|
| pg-boss | pg-boss 12.40.1, pg 8.23.1, PostgreSQL 18.7 (`postgres:18.7`) | MIT |
| BullMQ sur Valkey | bullmq 6.7.10, ioredis 6.1.0, Valkey 9.2.1 (`valkey/valkey:9.2.1`, AOF activé) | MIT / BSD-3-Clause |
| BullMQ backend PostgreSQL | bullmq 6.7.10 : `createPostgresBackend` passé en dernier argument de `Queue`/`Worker` (schéma `bullmq`, `migrate: true`) | MIT |
| Graphile Worker | graphile-worker 0.18.0, PostgreSQL 18.7 | MIT |
| SQL maison | `FOR UPDATE SKIP LOCKED` + bail de 10 s + heartbeat + backoff + statut `dead` (`src/adapters/skiplocked.js`, ~60 lignes) | code maison |
| RabbitMQ (baseline broker) | amqplib 2.4.3, RabbitMQ 4.4.1 (`rabbitmq:4.4.1-alpine`), files durables, confirms, DLX, file « delay » à TTL | MIT / MPL-2.0 |
| Baseline naïve | node-cron 4.6.0 dans chaque réplique (comportement de `@nestjs/schedule`) | ISC |

Node 24.22.3. Temporal (optionnel) : **non testé** (temps).

## Méthode

`src/run.js` pilote, pour chaque candidat, des **workers séparés** lancés par `child_process.fork` (`src/worker.js`). Les effets de bord sont écrits dans PostgreSQL : table `effects` à clé unique (compteur de doublons) et journal `execlog` (chaque exécution horodatée). Une seule interface d'adaptateur par candidat (`src/adapters/*.js`).

- (a) INSERT d'une ligne applicative + enqueue dans **une** transaction, ROLLBACK → le job doit être absent ; contrôle positif avec COMMIT. Sans API transactionnelle : démonstration du dual write (job orphelin).
- (b) Job de 3 s, worker tué par SIGKILL dès le début, nouveau worker lancé aussitôt (comme un redémarrage de pod) ; on mesure le délai jusqu'à la 2e exécution. 3 essais, médiane. Réglages : bail 10 s (SQL maison), `heartbeatSeconds: 10` (minimum pg-boss) avec `superviseIntervalSeconds: 5`, `lockDuration: 10000` / `stalledInterval: 5000` (BullMQ), défauts Graphile.
- (c) 2 workers démarrés puis arrêtés, 1000 jobs en file, 2 nouveaux workers : traités, doublons, manquants.
- (d) Job échouant 2 fois puis réussissant (backoff exponentiel base 1 s, délais observés), job toujours en échec (3 tentatives) → dead-letter ; on « corrige » (ligne dans `flags`) puis on rejoue.
- (e) 3 workers enregistrant le même planning « toutes les 10 s » pendant 60 s, exécutions par tick. Baseline naïve en parallèle.
- (f) Job à +60 s ; le worker est tué (SIGKILL) à 20 s, aucun worker de 20 à 30 s, relance à 30 s : déclenché une seule fois ?
- (g) Échauffement 200 jobs, latence à vide (50 jobs espacés de 40 ms), puis 3 runs de 20 000 jobs enqueue par lots de 1000 (API batch : `insert`, `addBulk`, `addJobs`, `unnest`) avec 2 processus × concurrence 5 déjà actifs ; médiane.
- (h) `docker stats` au repos et en pic pendant (g), conteneurs ajoutés, licences.

Les données des 3 conteneurs sont sur **tmpfs** : les autres PoC saturaient le disque partagé (pression IO ~30 %), ce qui faisait varier les débits liés au fsync d'un facteur 50 (ex. test (c) SQL maison : 205 ms ou 53 s selon le moment).

## Résultats

Chiffres réels du run de développement complet (journal : `results/run-dev-complet.log`) ; détail dans [`results/RESULTS.md`](results/RESULTS.md). **Provisoires** : machine chargée par d'autres agents (load ~20 / 16 CPU) ; le run officiel `run.sh` a été interrompu à la demande du coordinateur.

| | SQL maison | pg-boss | Graphile | BullMQ PG | BullMQ Valkey | RabbitMQ |
|---|---|---|---|---|---|---|
| (a) enqueue dans la transaction métier | **oui** | **oui** | **oui** | non (orphelin) | non (orphelin) | non (orphelin) |
| (b) reprise après SIGKILL | 10,0 s | 11,1 s | **jamais en 45 s** (verrou 4 h) | 10,3 s | 10,2 s | 0,14 s |
| (c) 1000 jobs après redémarrage | 1000, 0 doublon | 1000, 0 doublon | 1000, 0 doublon | 1000, 0 doublon | 1000, 0 doublon | 1000, 0 doublon |
| (d) délais observés (ms) | 1012 / 2016 | 1467 / 3501 | 4003 / 8009 (fixe) | 1005 / 2002 | 1029 / 2006 | 1004 / 2003 |
| (d) dead-letter + rejeu | oui / oui | oui / oui | oui / oui (contournement) | oui / oui | oui / oui | oui / oui |
| (e) exécutions par tick (3 répliques) | 1 partout | [3,1,1,1] | non mesuré, cron à la minute | 1 partout | 1 partout | non supporté |
| (f) job +60 s malgré crash | 1×, +78 ms | 1×, +179 ms | 1×, +924 ms | 1×, +19 ms | 1×, +85 ms | 1×, +15 ms |
| (g) enqueue jobs/s | 200 000 | 6 562 | 2 690 | 8 699 | 3 329 | 9 341 |
| (g) traitement jobs/s | 4 921 | 4 796 | 871 | 4 947 | 2 612 | 8 396 |
| (g) latence à vide p50 / p99 ms | 30 / 76 | 3 / 12 | 2 / 4 | 2 / 4 | 2 / 21 | 1 / 5 |
| (h) conteneurs en plus | 0 | 0 | 0 | 0 | 1 (15 → 65 Mio) | 1 (168 → 206 Mio) |

Baseline naïve node-cron : **[3,3,3,3,3,3]**, chaque tick exécuté 3 fois avec 3 réplicas.

Lecture des points saillants :
- **pg-boss (e)** : les 3 exécutions du premier « tick » ont le même `created_on` (une seule transaction) à ~30 s du démarrage, soit le passage du moniteur cron (`cronMonitorIntervalSeconds` = 30 s par défaut) qui envoie d'un coup les 3 occurrences échues ; ensuite 1 par tick. 6 exécutions pour 6 occurrences : pas de doublon entre réplicas, mais un retard / rafale au démarrage.
- **pg-boss réglages** : avec les défauts (lots de 1, notify), chaque worker attend un intervalle de polling après chaque job : mesuré ~40 jobs/s et 26 s pour vider 1000 jobs. Il faut `batchSize` + `burstWhenBatchFull` + `perJobResults` (codé dans `src/adapters/pgboss.js`).
- **Graphile Worker (b)** : un worker tué garde ses jobs verrouillés 4 h (`locked_at < now() - 4 hours`) ; reprise seulement via `forceUnlockWorkers(ids)` piloté de l'extérieur. Backoff non configurable (`exp(min(attempts,10))`). Bug 0.18.0 : `rescheduleJobs({attempts: 0})` ignore le 0.
- **BullMQ 6 backend PostgreSQL** : fonctionne (tests b à g OK, débit égal au meilleur PG), mais l'interface `IQueueBackend` « n'expose aucune connexion ni transaction » : pas d'enqueue transactionnel, donc même problème de dual write que Valkey.
- **Dual write (BullMQ, RabbitMQ)** : le job est publié alors que la transaction métier est annulée. Contournement : *transactional outbox* (insérer l'événement dans une table `outbox` dans la même transaction, un relais le publie puis le marque envoyé ; exactement une fois côté effet grâce à une clé d'idempotence). Cela réintroduit une table PostgreSQL et un relais à exploiter.

## Verdict

**pg-boss 12 sur PostgreSQL 18 est confirmé**, avec réserves de configuration :
- seul candidat « file existante » (ENG-ASYNC exige une file ou un broker existant, ce qui écarte la solution maison) qui passe (a), (b), (c), (d), (f) sans conteneur supplémentaire, avec dead-letter + `redrive` natifs pour ENG-RETRY (« retries do not require a broker » : rien d'autre que PostgreSQL) ;
- enqueue dans la transaction métier = pas de dual write, pas d'outbox à écrire ;
- job différé de 60 s qui survit au crash = support direct de l'expiration AI-REVIEW ;
- à régler explicitement : `heartbeatSeconds`, `superviseIntervalSeconds`, `batchSize`/`burstWhenBatchFull`, et accepter que la planification à la seconde démarre avec jusqu'à 30 s de retard (ou baisser `cronMonitorIntervalSeconds`, non testé).

Alternative crédible : **BullMQ 6 backend PostgreSQL** (meilleures latences, planification exacte dès le départ) si l'on accepte une outbox pour l'atomicité. **Graphile Worker** est éliminé pour SYS-K8S (perte de fait d'un job lors de la suppression d'un pod pendant 4 h). **RabbitMQ / Valkey** ajoutent un conteneur et le dual write sans gain fonctionnel pour AREA. La **baseline naïve** prouve qu'un `@nestjs/schedule` par réplique triple les exécutions : la planification des hooks doit passer par la file.

## Limites

- Chiffres provisoires, machine partagée très chargée ; le run officiel a été interrompu : `results/results.json` n'est **pas** présent, `results/RESULTS.md` est rédigé à la main depuis le journal du run complet.
- (e) Graphile non mesuré (crontab invalide `?fill=0` dans ce run, corrigé dans le code mais non re-mesuré). Améliorations du code après ce run (total vs occurrences attendues, 1re exécution, RAM hors tmpfs) non mesurées.
- tmpfs : supprime le coût réel du fsync disque ; les conceptions qui committent job par job (Graphile, SQL maison) perdront plus sur disque réel. Valkey est en AOF `everysec` (moins durable que PostgreSQL `synchronous_commit=on`).
- RAM PostgreSQL : instance partagée entre candidats, pic cumulatif, et mémoire tmpfs comptée dans le cgroup.
- RabbitMQ : TTL par message dans la file « delay » (blocage en tête de file si délais hétérogènes) ; le plugin delayed-message n'est pas utilisé.
- Un seul scénario de charge (jobs triviaux) ; pas de test de perte de PostgreSQL / Valkey eux-mêmes ; Temporal non testé.

## Reproduction

```bash
./run.sh            # npm ci, docker compose up --wait (healthchecks), tests, results/, docker compose down -v
CANDIDATES=pgboss,bullmq-pg TESTS=abcdg N_PERF=2000 RUNS=1 ./run.sh   # sous-ensemble rapide
```

Ports hôte 43050 (PostgreSQL), 43051 (Valkey), 43052 (RabbitMQ). Conteneurs `poc-05-*`, réseau `poc-05-net`. Durée attendue ~11-12 min (617 s de tests mesurés). Pré-requis : Docker, Node ≥ 22.
