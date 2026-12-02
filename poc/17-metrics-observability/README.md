# PoC 17 — Métriques et observabilité des exécutions (SYS-OBS)

## Question

SYS-OBS demande que chaque run de workflow soit persisté (AREA, utilisateur, durée, nœuds avec entrées/sorties, résultat), que les runs terminés ne soient **jamais réécrits** (et que ce soit expliqué), que le nombre de runs, le taux d'échec et la durée soient exposés en HTTP dans un format qu'un outil du marché lit **sans adaptation**, qu'un tableau de bord **provisionné** apparaisse avec la pile sans configuration manuelle, et surtout que **l'historique, les métriques et les vues web lisent un seul et même magasin d'exécutions**.

Quelle façon d'exposer les métriques respecte vraiment « un seul magasin », avec 2 répliques du serveur et des redémarrages ? Combien coûte un scrape avec 200 000 exécutions ? Comment garantir l'immuabilité ?

## Candidats et versions exactes

| Candidat | Version | Principe |
|---|---|---|
| (1) `@prometheus-io/client` + collecteur maison | 0.16.1 (2026-08-27, successeur officiel de prom-client) | à chaque scrape, deux requêtes SQL agrègent la table `executions` ; aucun compteur en mémoire |
| (2) `prom-client` | 15.1.3 (dépréciée : « replaced by @prometheus-io/client ») | `Counter` + `Histogram` en mémoire, incrémentés à la fin de chaque run |
| (3) OpenTelemetry metrics SDK + exportateur Prometheus | `@opentelemetry/sdk-metrics` 3.1.1, `@opentelemetry/exporter-prometheus` 0.301.2, `@opentelemetry/api` 1.10.0 | compteur + histogramme OTel en mémoire, exposés en pull au format Prometheus |
| (4) `sql_exporter` (burningalchemist) | image `burningalchemist/sql_exporter:0.24.14` | requêtes SQL déclarées en YAML, aucun code applicatif |

Pile commune : PostgreSQL 18.7 (`postgres:18.7`), Prometheus 3.16.0 (`prom/prometheus:v3.16.0`), Grafana 13.2.7 (`grafana/grafana:13.2.7`), Node v24.22.3, `pg` 8.23.1. Les empreintes d'images sont dans `results/RESULTS.md`.

`postgres_exporter` n'a pas été retenu comme 4ᵉ candidat : son option de requêtes personnalisées `extend.query-path` est marquée « DEPRECATED » dans son README ; sql_exporter est l'outil prévu pour des requêtes SQL arbitraires.

## Méthode

- **Magasin unique** (`sql/schema.sql`) : table `executions` (AREA, utilisateur, `started_at`, `finished_at`, `duration_s` colonne générée, `nodes` JSONB avec entrées/sorties, `error`, statut). Jeu de données : 200 000 runs terminés sur 30 jours, 500 AREA ; l'AREA 42 échoue à 70 %, les autres à 8 %.
- **Application** (`src/app.mjs`, `node:http` pour rester minimal ; dans NestJS ce serait un contrôleur `/metrics`) : `POST /run` insère un run `running`, simule les nœuds (5 à 50 ms), puis le termine par **un seul UPDATE**. `GET /stats` (vue web : combien de runs sur une période, quelle AREA échoue le plus) et `GET /runs/:id` (historique) lisent la même table. `GET /metrics` dépend du mode (`src/metrics/*.mjs`).
- **Divergence** (`src/bench.mjs`) : chaque mode tourne en **2 instances** (A et B) scrapées par Prometheus toutes les 2 s. On envoie 120 runs sur A et 80 sur B pour chaque mode (l'AREA 7 échoue une fois sur deux), puis on compare la base, le `/metrics` de chaque instance et plusieurs requêtes PromQL. On **redémarre ensuite l'instance A** de chaque mode et on recommence.
- **Latence de scrape** : 50 requêtes `/metrics` par cible, en alternance, avec Prometheus en pause. Mesure sans index dédié, puis avec l'index partiel couvrant `executions (area_id, status) INCLUDE (duration_s) WHERE status <> 'running'` après `VACUUM ANALYZE`. Médiane de 5 `EXPLAIN ANALYZE` des deux requêtes.
- **Compatibilité** : état des 7 cibles dans `/api/v1/targets` de Prometheus 3 ; Grafana démarre avec la datasource et le tableau de bord provisionnés par fichiers (`grafana/provisioning`, `grafana/dashboards/area-runs.json`, accès anonyme en lecture, tableau de bord d'accueil). Le banc lit le tableau de bord en anonyme puis exécute chaque requête de panneau via `/api/ds/query` (le chemin qu'emprunte le navigateur) sur les 15 dernières minutes.
- **Immuabilité** : trigger `BEFORE UPDATE OR DELETE` (refuse toute modification d'une ligne dont le statut n'est plus `running`) et `BEFORE TRUNCATE`, plus droits par colonne pour le rôle applicatif (`GRANT UPDATE (status, finished_at, nodes, error)`, ni DELETE ni TRUNCATE). On tente 10 opérations avec 3 rôles : applicatif, superutilisateur propriétaire, et `area_append_only` (variante « REVOKE UPDATE », INSERT seul).

## Résultats (exécution réelle du 2026-12-02, `results/RESULTS.md`, run complet 37 s images en cache)

### Un seul magasin ? (200 600 runs terminés en base, 2 instances par mode)

Chaque mode a reçu 120 runs sur l'instance A et 80 sur B ; la base en contient 200 600 (200 000 historiques + 600 du test, tous modes confondus). La vue web `/stats` lit la même table : `{"runs":200600,"failed":16220,"most_failing_area":42}`.

| Mode | `/metrics` A / B | PromQL `sum()` | `sum(max by (area_id,status))` | après redémarrage de A : `/metrics` A / B | dédoublonné après redémarrage | AREA la plus en échec selon la métrique |
|---|---|---|---|---|---|---|
| (1) calcul au scrape (`@prometheus-io/client`) | 200 600 / 200 600 | **401 200** (double comptage) | **200 600** = base | 200 600 / 200 600 | **200 600** = base | 42 = base |
| (2) prom-client en mémoire | 120 / 80 | 200 | 120 | **0** / 80 | 80 | 7 |
| (3) OpenTelemetry en mémoire | 120 / 80 | 200 | 120 | **0** / 80 | 80 | 7 |
| (4) sql_exporter | 200 600 (1 cible) | 200 600 | 200 600 = base | 200 600 | 200 600 = base | 42 = base |

- Les modes en mémoire ne voient **que les runs que leur processus a exécutés depuis son démarrage** : ni l'historique (200 000 runs), ni ceux de l'autre réplique (seule une somme les recompose), et l'instance redémarrée repart à 0. Leur « AREA qui échoue le plus » (7) n'est pas celle de l'historique (42).
- Piège observé avec les compteurs en mémoire : `increase()` a donné **0** pour les deux modes en mémoire. Les 600 runs ont pris 0,8 s, entre deux scrapes. Chaque série (`area_id`, `status`) est donc née avec sa valeur finale, et Prometheus n'a jamais vu le 0 de départ. Lors d'un premier run (images non en cache, runs étalés sur 3,9 s), on avait obtenu 75 au lieu de 200. Les compteurs calculés depuis la base n'ont pas ce problème, puisque leur série existe déjà avec l'historique.
- Piège du calcul au scrape avec 2 répliques : chaque instance renvoie **la même** valeur, donc `sum()` **double**. Les requêtes du tableau de bord utilisent `max by (...)`. On peut aussi ne scraper qu'une instance, ou passer par sql_exporter, qui n'a qu'une cible.
- `increase()` sur une fenêtre courte est extrapolé : 684 pour 600 runs réels (fenêtre de 17 s), et 635 sur 15 min dans Grafana pour 601 runs en base. Pour des chiffres exacts (« combien de runs sur la période »), la vue web interroge la table et non Prometheus.

### Latence de scrape (50 requêtes par cible, en alternance, Prometheus en pause)

| Mode | Lignes de code / config | p50 / p95 sans index dédié | p50 / p95 avec l'index partiel couvrant | Taille de la réponse |
|---|---|---|---|---|
| (1) calcul au scrape | 32 (JS) | 20,2 / 21,1 ms | 17,0 / 19,0 ms | 52,6 ko (≈ 1 000 séries `area_id`×`status`) |
| (2) prom-client | 12 (JS) | 0,6 / 0,7 ms | n/a | 0,7 ko |
| (3) OpenTelemetry | 13 (JS) | 0,5 / 0,7 ms | n/a | 0,2 ko |
| (4) sql_exporter | 44 (YAML) + 1 conteneur | 20,4 / 22,2 ms | 17,9 / 19,6 ms | 52,8 ko |

`EXPLAIN ANALYZE` (médiane de 5) : comptes par AREA en 14,1 ms (Parallel Seq Scan), puis 12,1 ms en Index Only Scan sur `executions_metrics_idx` ; histogramme en 10,6 ms, puis 8,8 ms. L'index partiel `(area_id, status) INCLUDE (duration_s) WHERE status <> 'running'` gagne environ 15 %. Avec 200 000 lignes, un agrégat complet reste rapide sans lui. Lors du premier run, où Prometheus scrapait en parallèle et où les cibles n'étaient pas interrogées en alternance, la mesure était bruitée : l'index semblait plus lent (41 ms contre 23 ms). C'est pourquoi la méthode a été corrigée.

### Compatibilité

- **Prometheus 3.16.0** scrape les 7 cibles sans erreur (`health: up`), aux formats texte de `@prometheus-io/client`, prom-client, OpenTelemetry et sql_exporter.
- OpenTelemetry ajoute un label `otel_scope_name="area"` et une série `target_info` (`service_name="unknown_service:/usr/bin/node"` faute de ressource configurée) : les requêtes restent les mêmes. La série du compteur s'appelle `area_runs_total` (suffixe ajouté par l'exportateur).
- sql_exporter ne connaît pas le type « histogram » : les `_bucket`/`_sum`/`_count` sont déclarés `counter`. `histogram_quantile` fonctionne quand même, mais les métadonnées de type sont fausses.
- **Grafana 13.2.7** démarre avec la datasource et le tableau de bord provisionnés (`meta.provisioned = true`). Le tableau de bord est lisible **en anonyme** (HTTP 200) et sert de page d'accueil. Les 6 panneaux, exécutés via `/api/ds/query` sur 15 min, renvoient tous des données : 635 runs sur la période, taux d'échec 0,110, p95 0,105 s, 200 600 runs au total, runs/min par statut, et AREA 7 en tête des échecs de la période (la base donne aussi 7 sur 15 min).

### Immuabilité des runs terminés

10 tentatives sur 10 donnent le résultat attendu :

| Rôle | Action | Résultat |
|---|---|---|
| `area_app` (applicatif, non propriétaire) | UPDATE d'un run terminé | refusé par le trigger (`run 41 terminé (failed), réécriture interdite`) |
| `area_app` | DELETE / TRUNCATE | refusé (`permission denied`, aucun droit) |
| `area_app` | `ALTER TABLE … DISABLE TRIGGER` | refusé (`must be owner`) |
| `area_app` | cycle normal `running` → `succeeded` | **accepté** |
| `postgres` (superutilisateur propriétaire) | UPDATE d'un run terminé / TRUNCATE | refusés par les triggers |
| `postgres` | `DISABLE TRIGGER` puis UPDATE (dans une transaction annulée) | **accepté** : le propriétaire peut contourner |
| `area_append_only` (variante REVOKE UPDATE) | UPDATE d'un run terminé | refusé (`permission denied`) |
| `area_append_only` | cycle `running` → `succeeded` | **refusé aussi** : REVOKE seul impose un modèle « insertion unique en fin de run » |

## Verdict

**(1) `@prometheus-io/client` avec un collecteur qui calcule les métriques au scrape depuis la table `executions`**, servi par le serveur NestJS sur `/metrics`, avec **le trigger d'immuabilité + droits par colonne** :

- C'est le seul choix « dans l'application » qui respecte « un seul magasin » : historique, vue web (`/stats`) et métriques lisent la même table. La valeur ne bouge pas après un redémarrage ou un ajout de réplique, et elle inclut l'historique. Un compteur Prometheus construit sur `count(*)` reste monotone **parce que** les runs terminés ne sont jamais réécrits ni supprimés : l'immuabilité devient une propriété dont dépendent les métriques.
- Coût : environ 20 ms par scrape à 200 000 exécutions (17 ms avec l'index partiel couvrant, à créer), 32 lignes, et un format texte que Prometheus 3 lit sans adaptation.
- Règle à documenter : avec plusieurs répliques, dédoublonner (`max by (area_id, status)`) ou ne scraper qu'une instance. C'est déjà fait dans le tableau de bord provisionné.
- **(4) sql_exporter** donne les mêmes garanties, avec la même latence et sans code applicatif. C'est l'alternative si l'on préfère ne pas toucher au serveur, au prix d'un conteneur de plus, de 44 lignes de YAML et de métadonnées d'histogramme incorrectes. Rejeté ici seulement parce que le serveur expose déjà un `/metrics` et que le rôle de l'exporteur ferait doublon.
- **(2) prom-client** (déprécié) et **(3) OpenTelemetry** en mémoire : rejetés **pour SYS-OBS**. Ce sont deux magasins qui divergent de la base : 120 et 80 au lieu de 200 600, 0 après redémarrage, `increase()` à 0 pour des séries nées entre deux scrapes. Ils restent pertinents pour des métriques techniques (latence HTTP, boucle d'événements), qui ne sont pas des exécutions.
- **Immuabilité** : le trigger (`BEFORE UPDATE OR DELETE` + `BEFORE TRUNCATE`) s'applique à tous les rôles, propriétaire compris, et laisse passer la transition légitime `running` → terminé. Le rôle applicatif n'a ni DELETE, ni TRUNCATE, ni la propriété de la table : il ne peut pas désactiver le trigger. REVOKE UPDATE seul bloquerait aussi la fin de run.

## Limites

- Le propriétaire de la table (ou un superutilisateur) peut toujours désactiver le trigger : l'immuabilité vaut contre l'application et ses bugs, pas contre un administrateur de la base. Il faut le dire à l'évaluateur. Des migrations sous un rôle distinct et des journaux d'audit réduisent ce risque.
- Le calcul au scrape agrège toute la table : environ 20 ms à 200 000 lignes, et ce coût croît linéairement. Au-delà de quelques millions de runs, il faudra une table de cumul tenue par trigger dans la même transaction (toujours un seul magasin), ou borner la fenêtre.
- Cardinalité : un label `area_id` donne une série par AREA et par statut (1 000 ici, 52 ko par scrape). C'est acceptable pour un projet étudiant, à surveiller sinon.
- `increase()`/`rate()` sont extrapolés par Prometheus. Les chiffres exacts (« combien de runs sur la période ») viennent de la vue web qui lit la table.
- Mesures sur une seule machine (16 CPU), PostgreSQL en Docker local, application en `node:http` brut (NestJS ajoute un faible surcoût par requête, non mesuré). Scrape toutes les 2 s pour la mesure ; 15 à 30 s suffisent en production.
- Panneaux Grafana vérifiés par leurs requêtes (`/api/ds/query`), pas par une capture d'écran du rendu.

## Reproduction

```bash
cd poc/17-metrics-observability
./run.sh            # npm ci, pile Docker poc-17-* (ports 48010-48026, supprimée à la fin), banc, rapport (~40 s à 2 min selon le cache d'images)
cat results/RESULTS.md
```

Pour regarder le tableau de bord pendant un run, ouvrir http://127.0.0.1:48014 (accès anonyme) ; Prometheus est sur http://127.0.0.1:48013.
